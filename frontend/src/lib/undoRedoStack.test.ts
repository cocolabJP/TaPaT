import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { BoxCreateInput } from '../types/box'
import { UndoRedoStack } from './undoRedoStack'

const PAYLOAD: BoxCreateInput = { x: 1, y: 2, w: 3, h: 4, block_type: 'guiding', deteriorations: ['normal'] }

function makeHandlers() {
  let nextId = 100
  return {
    create: vi.fn(async (_payload: BoxCreateInput) => ({ id: nextId++ })),
    update: vi.fn(async () => undefined),
    setDeteriorations: vi.fn(async () => undefined),
    remove: vi.fn(async () => undefined),
  }
}

describe('UndoRedoStack', () => {
  let handlers: ReturnType<typeof makeHandlers>
  let stack: UndoRedoStack

  beforeEach(() => {
    handlers = makeHandlers()
    stack = new UndoRedoStack(handlers)
  })

  it('undo of a create deletes the box; redo re-creates it', async () => {
    stack.recordCreate(1, PAYLOAD)
    expect(stack.canUndo).toBe(true)

    const undoResult = await stack.undo()
    expect(handlers.remove).toHaveBeenCalledWith(1)
    expect(undoResult).toEqual([{ boxId: 1, deleted: true }])
    expect(stack.canRedo).toBe(true)

    const redoResult = await stack.redo()
    expect(handlers.create).toHaveBeenCalledWith(PAYLOAD)
    expect(redoResult).toEqual([{ boxId: 100, deleted: false }])
  })

  it('undo/redo of an update applies before/after', async () => {
    stack.recordUpdate(1, { x: 0, y: 0 }, { x: 50, y: 60 })

    await stack.undo()
    expect(handlers.update).toHaveBeenCalledWith(1, { x: 0, y: 0 })

    await stack.redo()
    expect(handlers.update).toHaveBeenCalledWith(1, { x: 50, y: 60 })
  })

  it('undo/redo of a deteriorations change applies before/after', async () => {
    stack.recordDeteriorations(1, ['normal'], ['cracked'])

    await stack.undo()
    expect(handlers.setDeteriorations).toHaveBeenCalledWith(1, ['normal'])

    await stack.redo()
    expect(handlers.setDeteriorations).toHaveBeenCalledWith(1, ['cracked'])
  })

  it('does nothing when the undo stack is empty', async () => {
    await stack.undo()
    expect(handlers.remove).not.toHaveBeenCalled()
    expect(handlers.create).not.toHaveBeenCalled()
  })

  it('clears the redo stack when a new action is recorded', async () => {
    stack.recordUpdate(1, { x: 0 }, { x: 10 })
    await stack.undo()
    expect(stack.canRedo).toBe(true)

    stack.recordUpdate(1, { x: 10 }, { x: 20 })
    expect(stack.canRedo).toBe(false)
  })

  it('rekeys a box after undoing a delete (recreate), so later commands target the new id', async () => {
    // The box was created earlier (id=1), then deleted, then a later command
    // (e.g. a type change) was recorded against the same box before it was
    // ever deleted — simulating: create -> update -> delete, then undo both.
    stack.recordCreate(1, PAYLOAD)
    stack.recordUpdate(1, { block_type: 'guiding' }, { block_type: 'warning' })
    stack.recordDelete(1, PAYLOAD)

    // Undo the delete: box is recreated with a NEW id (handlers.create returns 100, 101, ...).
    await stack.undo()
    expect(handlers.create).toHaveBeenCalledWith(PAYLOAD)

    // Undo the update: must target the NEW id, not the stale original id=1.
    await stack.undo()
    expect(handlers.update).toHaveBeenLastCalledWith(100, { block_type: 'guiding' })

    // Undo the create: must also target the NEW id.
    await stack.undo()
    expect(handlers.remove).toHaveBeenCalledWith(100)
  })

  it('groups a batch into a single undo/redo step', async () => {
    stack.startBatch()
    stack.recordDeteriorations(1, ['normal'], ['cracked'])
    stack.recordDeteriorations(2, ['normal'], ['dirty'])
    stack.endBatch()

    expect(stack.canUndo).toBe(true)

    const undoResult = await stack.undo()
    expect(handlers.setDeteriorations).toHaveBeenNthCalledWith(1, 2, ['normal'])
    expect(handlers.setDeteriorations).toHaveBeenNthCalledWith(2, 1, ['normal'])
    expect(undoResult).toEqual([
      { boxId: 2, deleted: false },
      { boxId: 1, deleted: false },
    ])

    const redoResult = await stack.redo()
    expect(handlers.setDeteriorations).toHaveBeenNthCalledWith(3, 1, ['cracked'])
    expect(handlers.setDeteriorations).toHaveBeenNthCalledWith(4, 2, ['dirty'])
    expect(redoResult).toEqual([
      { boxId: 1, deleted: false },
      { boxId: 2, deleted: false },
    ])
  })

  it('does not push an empty batch', async () => {
    stack.startBatch()
    stack.endBatch()

    expect(stack.canUndo).toBe(false)
  })

  it('rekeys correctly when a batch contains a delete (recreate on undo)', async () => {
    stack.recordCreate(1, PAYLOAD)

    stack.startBatch()
    stack.recordDelete(1, PAYLOAD)
    stack.endBatch()

    // Undo the batch: box 1 is recreated with a new id.
    const undoResult = await stack.undo()
    expect(undoResult).toEqual([{ boxId: 100, deleted: false }])

    // Undoing the earlier create must now target the rekeyed id.
    await stack.undo()
    expect(handlers.remove).toHaveBeenCalledWith(100)
  })
})
