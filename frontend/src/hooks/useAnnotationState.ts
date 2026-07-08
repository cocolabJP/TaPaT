import { useCallback, useEffect, useRef, useState } from 'react'

import { applyPasteOffset } from '../lib/geometry'
import { UndoRedoStack } from '../lib/undoRedoStack'
import type { BlockType, Box, BoxCreateInput, BoxUpdateInput, Deterioration } from '../types/box'
import { useCreateBox, useDeleteBox, useUpdateBox, useUpdateDeteriorations } from './useBoxes'

const TYPE_KEYS: Record<string, BlockType> = {
  q: 'guiding',
  w: 'warning',
}

const DETERIORATION_KEYS: Record<string, Deterioration> = {
  '1': 'cracked',
  '2': 'dirty',
  '3': 'faded',
  '4': 'melting',
  '5': 'worn-out',
  '0': 'normal',
}

export function toggleDeteriorationSet(current: Deterioration[], label: Deterioration): Deterioration[] {
  if (label === 'normal') return ['normal']
  const withoutNormal = current.filter((d) => d !== 'normal')
  const next = withoutNormal.includes(label)
    ? withoutNormal.filter((d) => d !== label)
    : [...withoutNormal, label]
  return next.length === 0 ? ['normal'] : next
}

type Rectangle = { x: number; y: number; w: number; h: number }

function boxToSnapshot(box: Box): BoxCreateInput {
  return {
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    block_type: box.block_type ?? 'guiding',
    deteriorations: box.deteriorations,
  }
}

type Options = {
  // ショートカット一覧などのモーダル表示中はアノテーション用キー操作を無効化する。
  keyboardDisabled?: boolean
}

export function useAnnotationState(imageId: number, boxes: Box[], options: Options = {}) {
  const keyboardDisabled = options.keyboardDisabled ?? false
  const [selectedBoxIds, setSelectedBoxIds] = useState<number[]>([])
  const [currentType, setCurrentType] = useState<BlockType>('guiding')
  const [currentDeteriorations, setCurrentDeteriorations] = useState<Deterioration[]>(['normal'])
  const [boxesVisible, setBoxesVisible] = useState(true)
  const toggleBoxesVisible = useCallback(() => setBoxesVisible((v) => !v), [])
  const [, setHistoryVersion] = useState(0)
  const bumpHistory = useCallback(() => setHistoryVersion((v) => v + 1), [])

  const createBoxMutation = useCreateBox(imageId)
  const updateBoxMutation = useUpdateBox(imageId)
  const deleteBoxMutation = useDeleteBox(imageId)
  const updateDeteriorationsMutation = useUpdateDeteriorations(imageId)

  // Always points at the latest mutation instances so the UndoRedoStack's
  // handlers (constructed once per image, see below) never call stale mutateAsync.
  const mutationsRef = useRef({
    createBoxMutation,
    updateBoxMutation,
    deleteBoxMutation,
    updateDeteriorationsMutation,
  })
  mutationsRef.current = { createBoxMutation, updateBoxMutation, deleteBoxMutation, updateDeteriorationsMutation }

  const makeStack = useCallback(
    () =>
      new UndoRedoStack({
        create: (payload) => mutationsRef.current.createBoxMutation.mutateAsync(payload),
        update: (boxId, input) => mutationsRef.current.updateBoxMutation.mutateAsync({ boxId, input }),
        setDeteriorations: (boxId, deteriorations) =>
          mutationsRef.current.updateDeteriorationsMutation.mutateAsync({ boxId, deteriorations }),
        remove: (boxId) => mutationsRef.current.deleteBoxMutation.mutateAsync(boxId),
      }),
    [],
  )

  const stackRef = useRef<UndoRedoStack | null>(null)
  if (!stackRef.current) {
    stackRef.current = makeStack()
  }

  // History is per-image: switching images starts a fresh undo/redo stack.
  useEffect(() => {
    stackRef.current = makeStack()
    bumpHistory()
  }, [imageId, makeStack, bumpHistory])

  const selectedBoxes = boxes.filter((box) => selectedBoxIds.includes(box.id))
  const selectedBox = selectedBoxIds.length === 1 ? (selectedBoxes[0] ?? null) : null

  useEffect(() => {
    if (selectedBox) {
      setCurrentType(selectedBox.block_type ?? 'guiding')
      setCurrentDeteriorations(selectedBox.deteriorations)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBox?.id])

  const selectSingle = useCallback((boxId: number | null) => {
    setSelectedBoxIds(boxId === null ? [] : [boxId])
  }, [])

  const toggleSelect = useCallback((boxId: number) => {
    setSelectedBoxIds((current) =>
      current.includes(boxId) ? current.filter((id) => id !== boxId) : [...current, boxId],
    )
  }, [])

  const selectAdd = useCallback((boxIds: number[]) => {
    if (boxIds.length === 0) return
    setSelectedBoxIds((current) => Array.from(new Set([...current, ...boxIds])))
  }, [])

  const createBox = useCallback(
    async (rect: Rectangle) => {
      const payload: BoxCreateInput = { ...rect, block_type: currentType, deteriorations: currentDeteriorations }
      const created = await mutationsRef.current.createBoxMutation.mutateAsync(payload)
      stackRef.current?.recordCreate(created.id, payload)
      bumpHistory()
      setSelectedBoxIds([created.id])
    },
    [currentType, currentDeteriorations, bumpHistory],
  )

  const moveOrResizeBox = useCallback(
    (boxId: number, before: Rectangle, after: Rectangle) => {
      const beforeInput: BoxUpdateInput = before
      const afterInput: BoxUpdateInput = after
      mutationsRef.current.updateBoxMutation.mutate({ boxId, input: afterInput })
      stackRef.current?.recordUpdate(boxId, beforeInput, afterInput)
      bumpHistory()
    },
    [bumpHistory],
  )

  // 複数選択のグループ移動: 全BBoxの更新を1回のUndo操作にまとめる。
  const moveSelectedBoxes = useCallback(
    (updates: { boxId: number; before: Rectangle; after: Rectangle }[]) => {
      const stack = stackRef.current
      if (!stack || updates.length === 0) return

      if (updates.length > 1) stack.startBatch()
      for (const { boxId, before, after } of updates) {
        mutationsRef.current.updateBoxMutation.mutate({ boxId, input: after })
        stack.recordUpdate(boxId, before, after)
      }
      if (updates.length > 1) stack.endBatch()
      bumpHistory()
    },
    [bumpHistory],
  )

  const setType = useCallback(
    (type: BlockType) => {
      setCurrentType(type)
      const stack = stackRef.current
      if (!stack) return

      if (selectedBoxes.length > 1) {
        stack.startBatch()
        for (const box of selectedBoxes) {
          const before: BoxUpdateInput = { block_type: box.block_type ?? undefined }
          const after: BoxUpdateInput = { block_type: type }
          mutationsRef.current.updateBoxMutation.mutate({ boxId: box.id, input: after })
          stack.recordUpdate(box.id, before, after)
        }
        stack.endBatch()
        bumpHistory()
      } else if (selectedBox) {
        const before: BoxUpdateInput = { block_type: selectedBox.block_type ?? undefined }
        const after: BoxUpdateInput = { block_type: type }
        mutationsRef.current.updateBoxMutation.mutate({ boxId: selectedBox.id, input: after })
        stack.recordUpdate(selectedBox.id, before, after)
        bumpHistory()
      }
    },
    [selectedBox, selectedBoxes, bumpHistory],
  )

  const toggleDeterioration = useCallback(
    (label: Deterioration) => {
      const stack = stackRef.current
      if (!stack) return

      if (selectedBoxes.length > 1) {
        stack.startBatch()
        for (const box of selectedBoxes) {
          const next = toggleDeteriorationSet(box.deteriorations, label)
          mutationsRef.current.updateDeteriorationsMutation.mutate({ boxId: box.id, deteriorations: next })
          stack.recordDeteriorations(box.id, box.deteriorations, next)
        }
        stack.endBatch()
        bumpHistory()
        return
      }

      const base = selectedBox ? selectedBox.deteriorations : currentDeteriorations
      const next = toggleDeteriorationSet(base, label)
      setCurrentDeteriorations(next)
      if (selectedBox) {
        mutationsRef.current.updateDeteriorationsMutation.mutate({ boxId: selectedBox.id, deteriorations: next })
        stack.recordDeteriorations(selectedBox.id, selectedBox.deteriorations, next)
        bumpHistory()
      }
    },
    [selectedBox, selectedBoxes, currentDeteriorations, bumpHistory],
  )

  const selectNext = useCallback(
    (direction: 1 | -1) => {
      if (boxes.length === 0) return
      const currentIndex = boxes.findIndex((box) => box.id === selectedBoxIds[0])
      const nextIndex = currentIndex === -1 ? 0 : (currentIndex + direction + boxes.length) % boxes.length
      setSelectedBoxIds([boxes[nextIndex].id])
    },
    [boxes, selectedBoxIds],
  )

  const deleteSelected = useCallback(() => {
    const stack = stackRef.current
    if (!stack || selectedBoxes.length === 0) return

    if (selectedBoxes.length > 1) {
      stack.startBatch()
      for (const box of selectedBoxes) {
        mutationsRef.current.deleteBoxMutation.mutate(box.id)
        stack.recordDelete(box.id, boxToSnapshot(box))
      }
      stack.endBatch()
    } else {
      const box = selectedBoxes[0]
      mutationsRef.current.deleteBoxMutation.mutate(box.id)
      stack.recordDelete(box.id, boxToSnapshot(box))
    }
    bumpHistory()
    setSelectedBoxIds([])
  }, [selectedBoxes, bumpHistory])

  const boxClipboardRef = useRef<BoxCreateInput[] | null>(null)
  const labelClipboardRef = useRef<{ block_type: BlockType; deteriorations: Deterioration[] } | null>(null)

  const copyBox = useCallback(() => {
    if (selectedBoxes.length > 0) {
      boxClipboardRef.current = selectedBoxes.map(boxToSnapshot)
    }
  }, [selectedBoxes])

  const pasteBox = useCallback(async () => {
    const clipboard = boxClipboardRef.current
    const stack = stackRef.current
    if (!clipboard || clipboard.length === 0 || !stack) return

    if (clipboard.length > 1) stack.startBatch()

    const createdIds: number[] = []
    const nextClipboard: BoxCreateInput[] = []
    for (const item of clipboard) {
      const { x, y, w, h } = applyPasteOffset(item)
      const payload: BoxCreateInput = { ...item, x, y, w, h }
      const created = await mutationsRef.current.createBoxMutation.mutateAsync(payload)
      stack.recordCreate(created.id, payload)
      createdIds.push(created.id)
      nextClipboard.push(payload)
    }

    if (clipboard.length > 1) stack.endBatch()
    bumpHistory()
    setSelectedBoxIds(createdIds)
    // Subsequent pastes offset from these new positions rather than stacking on the originals.
    boxClipboardRef.current = nextClipboard
  }, [bumpHistory])

  const copyLabels = useCallback(() => {
    if (selectedBox) {
      labelClipboardRef.current = {
        block_type: selectedBox.block_type ?? 'guiding',
        deteriorations: selectedBox.deteriorations,
      }
    }
  }, [selectedBox])

  const pasteLabels = useCallback(() => {
    const stack = stackRef.current
    const clipboard = labelClipboardRef.current
    if (!stack || !clipboard || selectedBoxes.length === 0) return

    stack.startBatch()
    for (const box of selectedBoxes) {
      const before: BoxUpdateInput = { block_type: box.block_type ?? undefined }
      const after: BoxUpdateInput = { block_type: clipboard.block_type }
      mutationsRef.current.updateBoxMutation.mutate({ boxId: box.id, input: after })
      stack.recordUpdate(box.id, before, after)

      mutationsRef.current.updateDeteriorationsMutation.mutate({
        boxId: box.id,
        deteriorations: clipboard.deteriorations,
      })
      stack.recordDeteriorations(box.id, box.deteriorations, clipboard.deteriorations)
    }
    stack.endBatch()
    bumpHistory()
  }, [selectedBoxes, bumpHistory])

  const undo = useCallback(async () => {
    const affected = (await stackRef.current?.undo()) ?? []
    if (affected.length > 0) {
      setSelectedBoxIds(affected.filter((a) => !a.deleted).map((a) => a.boxId))
    }
    bumpHistory()
  }, [bumpHistory])

  const redo = useCallback(async () => {
    const affected = (await stackRef.current?.redo()) ?? []
    if (affected.length > 0) {
      setSelectedBoxIds(affected.filter((a) => !a.deleted).map((a) => a.boxId))
    }
    bumpHistory()
  }, [bumpHistory])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (keyboardDisabled) return
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return

      const key = e.key.toLowerCase()

      if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) {
          redo()
        } else {
          undo()
        }
        return
      }
      if ((e.metaKey || e.ctrlKey) && key === 'c') {
        e.preventDefault()
        if (e.shiftKey) {
          copyLabels()
        } else {
          copyBox()
        }
        return
      }
      if ((e.metaKey || e.ctrlKey) && key === 'v') {
        e.preventDefault()
        if (e.shiftKey) {
          pasteLabels()
        } else {
          pasteBox()
        }
        return
      }
      if ((e.metaKey || e.ctrlKey) && key === 'a') {
        e.preventDefault()
        setSelectedBoxIds(boxes.map((box) => box.id))
        return
      }
      if (key in TYPE_KEYS) {
        setType(TYPE_KEYS[key])
        return
      }
      if (key in DETERIORATION_KEYS) {
        toggleDeterioration(DETERIORATION_KEYS[key])
        return
      }
      if (key === 'v') {
        e.preventDefault()
        toggleBoxesVisible()
        return
      }
      if (key === 'tab') {
        e.preventDefault()
        selectNext(e.shiftKey ? -1 : 1)
        return
      }
      if (key === 'delete' || key === 'backspace') {
        e.preventDefault()
        deleteSelected()
        return
      }
      if (key === 'escape') {
        if (selectedBoxIds.length > 0) {
          e.preventDefault()
          setSelectedBoxIds([])
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    setType,
    toggleDeterioration,
    selectNext,
    deleteSelected,
    undo,
    redo,
    copyBox,
    pasteBox,
    copyLabels,
    pasteLabels,
    toggleBoxesVisible,
    keyboardDisabled,
    selectedBoxIds,
    boxes,
  ])

  return {
    selectedBoxIds,
    selectedBoxes,
    selectedBox,
    currentType,
    currentDeteriorations,
    boxesVisible,
    toggleBoxesVisible,
    selectSingle,
    toggleSelect,
    selectAdd,
    setType,
    toggleDeterioration,
    selectNext,
    deleteSelected,
    createBox,
    moveOrResizeBox,
    moveSelectedBoxes,
    copyBox,
    pasteBox,
    copyLabels,
    pasteLabels,
    undo,
    redo,
    canUndo: stackRef.current?.canUndo ?? false,
    canRedo: stackRef.current?.canRedo ?? false,
  }
}
