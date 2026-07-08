import type { BoxCreateInput, BoxUpdateInput, Deterioration } from '../types/box'

export type BoxRef = { current: number }

export type Command =
  | { kind: 'create'; ref: BoxRef; payload: BoxCreateInput }
  | { kind: 'update'; ref: BoxRef; before: BoxUpdateInput; after: BoxUpdateInput }
  | { kind: 'deteriorations'; ref: BoxRef; before: Deterioration[]; after: Deterioration[] }
  | { kind: 'delete'; ref: BoxRef; snapshot: BoxCreateInput }
  | { kind: 'batch'; commands: Command[] }

export type AffectedBox = { boxId: number; deleted: boolean }

export type UndoRedoHandlers = {
  create: (payload: BoxCreateInput) => Promise<{ id: number }>
  update: (boxId: number, input: BoxUpdateInput) => Promise<unknown>
  setDeteriorations: (boxId: number, deteriorations: Deterioration[]) => Promise<unknown>
  remove: (boxId: number) => Promise<unknown>
}

export class UndoRedoStack {
  private undoStack: Command[] = []
  private redoStack: Command[] = []
  private refsByBoxId = new Map<number, BoxRef>()
  private handlers: UndoRedoHandlers
  private batchBuffer: Command[] | null = null

  constructor(handlers: UndoRedoHandlers) {
    this.handlers = handlers
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0
  }

  private getRef(boxId: number): BoxRef {
    let ref = this.refsByBoxId.get(boxId)
    if (!ref) {
      ref = { current: boxId }
      this.refsByBoxId.set(boxId, ref)
    }
    return ref
  }

  private rekey(ref: BoxRef, newId: number): void {
    this.refsByBoxId.delete(ref.current)
    ref.current = newId
    this.refsByBoxId.set(newId, ref)
  }

  private push(command: Command): void {
    if (this.batchBuffer) {
      this.batchBuffer.push(command)
      return
    }
    this.undoStack.push(command)
    this.redoStack = []
  }

  /** Groups every record* call made until endBatch() into a single undo/redo step. */
  startBatch(): void {
    this.batchBuffer = []
  }

  endBatch(): void {
    const commands = this.batchBuffer ?? []
    this.batchBuffer = null
    if (commands.length > 0) {
      this.undoStack.push({ kind: 'batch', commands })
      this.redoStack = []
    }
  }

  recordCreate(boxId: number, payload: BoxCreateInput): void {
    this.push({ kind: 'create', ref: this.getRef(boxId), payload })
  }

  recordUpdate(boxId: number, before: BoxUpdateInput, after: BoxUpdateInput): void {
    this.push({ kind: 'update', ref: this.getRef(boxId), before, after })
  }

  recordDeteriorations(boxId: number, before: Deterioration[], after: Deterioration[]): void {
    this.push({ kind: 'deteriorations', ref: this.getRef(boxId), before, after })
  }

  recordDelete(boxId: number, snapshot: BoxCreateInput): void {
    this.push({ kind: 'delete', ref: this.getRef(boxId), snapshot })
  }

  async undo(): Promise<AffectedBox[]> {
    const command = this.undoStack.pop()
    if (!command) return []
    const affected = await this.applyInverse(command)
    this.redoStack.push(command)
    return affected
  }

  async redo(): Promise<AffectedBox[]> {
    const command = this.redoStack.pop()
    if (!command) return []
    const affected = await this.applyForward(command)
    this.undoStack.push(command)
    return affected
  }

  private async applyInverse(command: Command): Promise<AffectedBox[]> {
    switch (command.kind) {
      case 'create':
        await this.handlers.remove(command.ref.current)
        return [{ boxId: command.ref.current, deleted: true }]
      case 'update':
        await this.handlers.update(command.ref.current, command.before)
        return [{ boxId: command.ref.current, deleted: false }]
      case 'deteriorations':
        await this.handlers.setDeteriorations(command.ref.current, command.before)
        return [{ boxId: command.ref.current, deleted: false }]
      case 'delete': {
        const created = await this.handlers.create(command.snapshot)
        this.rekey(command.ref, created.id)
        return [{ boxId: command.ref.current, deleted: false }]
      }
      case 'batch': {
        const results: AffectedBox[] = []
        for (const sub of [...command.commands].reverse()) {
          results.push(...(await this.applyInverse(sub)))
        }
        return results
      }
    }
  }

  private async applyForward(command: Command): Promise<AffectedBox[]> {
    switch (command.kind) {
      case 'create': {
        const created = await this.handlers.create(command.payload)
        this.rekey(command.ref, created.id)
        return [{ boxId: command.ref.current, deleted: false }]
      }
      case 'update':
        await this.handlers.update(command.ref.current, command.after)
        return [{ boxId: command.ref.current, deleted: false }]
      case 'deteriorations':
        await this.handlers.setDeteriorations(command.ref.current, command.after)
        return [{ boxId: command.ref.current, deleted: false }]
      case 'delete':
        await this.handlers.remove(command.ref.current)
        return [{ boxId: command.ref.current, deleted: true }]
      case 'batch': {
        const results: AffectedBox[] = []
        for (const sub of command.commands) {
          results.push(...(await this.applyForward(sub)))
        }
        return results
      }
    }
  }
}
