import { useIsMutating, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CircleHelp,
  Eye,
  EyeOff,
  Loader2,
  Redo2,
  RotateCcw,
  Search,
  Undo2,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { t } from '../../i18n'

type Props = {
  imageIndex: number
  imageTotal: number
  doneCount: number
  zoomScale: number
  loupeEnabled: boolean
  isDone: boolean
  canUndo: boolean
  canRedo: boolean
  boxesVisible: boolean
  onResetView: () => void
  onToggleLoupe: () => void
  onToggleBoxesVisible: () => void
  onUndo: () => void
  onRedo: () => void
  onToggleDone: () => void
  onShowHelp: () => void
}

const BUTTON_CLASS =
  'flex items-center gap-1 rounded border border-gray-300 px-2 py-1 text-sm disabled:opacity-40 dark:border-gray-600'

// React Query のミューテーション状態から保存インジケータを導出する。
// 個々のフックに配線せず MutationCache を購読することで，BBox操作・ステータス
// 更新などすべての保存を一括で監視できる。
function useSaveStatus(): 'saving' | 'saved' | 'error' {
  const isMutating = useIsMutating()
  const queryClient = useQueryClient()
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    return queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.mutation.state.status === 'error') {
        setHasError(true)
      }
      if (event.type === 'added') {
        setHasError(false)
      }
    })
  }, [queryClient])

  if (isMutating > 0) return 'saving'
  return hasError ? 'error' : 'saved'
}

function SaveIndicator() {
  const status = useSaveStatus()

  if (status === 'saving') {
    return (
      <span className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
        <Loader2 size={14} className="animate-spin" />
        {t.statusHud.saving}
      </span>
    )
  }
  if (status === 'error') {
    return (
      <span className="flex items-center gap-1 text-sm text-red-600">
        <AlertCircle size={14} />
        {t.statusHud.saveFailed}
      </span>
    )
  }
  return (
    <span className="flex items-center gap-1 text-sm text-gray-400 dark:text-gray-500">
      <Check size={14} />
      {t.statusHud.saved}
    </span>
  )
}

export function StatusHud({
  imageIndex,
  imageTotal,
  doneCount,
  zoomScale,
  loupeEnabled,
  isDone,
  canUndo,
  canRedo,
  boxesVisible,
  onResetView,
  onToggleLoupe,
  onToggleBoxesVisible,
  onUndo,
  onRedo,
  onToggleDone,
  onShowHelp,
}: Props) {
  const donePercentage = imageTotal === 0 ? 0 : Math.round((doneCount / imageTotal) * 100)

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-200 px-4 py-2 dark:border-gray-700">
      <div className="flex items-center gap-3">
        <span className="text-sm tabular-nums text-gray-600 dark:text-gray-300">
          {imageIndex} / {imageTotal}
        </span>
        <div className="flex items-center gap-2">
          <div className="h-2 w-28 rounded-full bg-gray-200 dark:bg-gray-700">
            <div className="h-2 rounded-full bg-green-600" style={{ width: `${donePercentage}%` }} />
          </div>
          <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">
            {t.statusHud.doneCount(doneCount)}
          </span>
        </div>
      </div>

      <div className="flex-1 text-center">
        <SaveIndicator />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="w-12 text-right text-sm tabular-nums text-gray-500 dark:text-gray-400">
          {Math.round(zoomScale * 100)}%
        </span>
        <button type="button" onClick={onResetView} className={BUTTON_CLASS}>
          <RotateCcw size={14} />
          {t.statusHud.reset}
        </button>
        <button
          type="button"
          onClick={onToggleLoupe}
          className={`flex items-center gap-1 rounded border px-2 py-1 text-sm ${
            loupeEnabled ? 'border-blue-500 text-blue-600' : 'border-gray-300 dark:border-gray-600'
          }`}
        >
          <Search size={14} />
          {t.statusHud.loupe}
        </button>
        <button
          type="button"
          onClick={onToggleBoxesVisible}
          aria-label={boxesVisible ? t.statusHud.hideBoxes : t.statusHud.showBoxes}
          className={`flex items-center gap-1 rounded border px-2 py-1 text-sm ${
            boxesVisible ? 'border-gray-300 dark:border-gray-600' : 'border-blue-500 text-blue-600'
          }`}
        >
          {boxesVisible ? <Eye size={14} /> : <EyeOff size={14} />}
          BBox
          <kbd className="rounded bg-gray-100 px-1 text-[10px] font-normal text-gray-500 dark:bg-gray-700 dark:text-gray-400">
            V
          </kbd>
        </button>

        <span className="h-5 w-px bg-gray-200 dark:bg-gray-700" />

        <button type="button" onClick={onUndo} disabled={!canUndo} className={BUTTON_CLASS}>
          <Undo2 size={14} />
          {t.statusHud.undo}
        </button>
        <button type="button" onClick={onRedo} disabled={!canRedo} className={BUTTON_CLASS}>
          <Redo2 size={14} />
          {t.statusHud.redo}
        </button>

        <span className="h-5 w-px bg-gray-200 dark:bg-gray-700" />

        <button
          type="button"
          onClick={onToggleDone}
          className={`flex items-center gap-1 rounded px-3 py-1 text-sm font-medium ${
            isDone
              ? 'border border-green-600 text-green-700 dark:text-green-400'
              : 'bg-green-600 text-white hover:bg-green-700'
          }`}
        >
          <CheckCircle2 size={14} />
          {isDone ? t.statusHud.completed : t.statusHud.complete}
          {!isDone && (
            <kbd className="rounded bg-green-700 px-1 text-[10px] font-normal text-green-100">Enter</kbd>
          )}
        </button>

        <button
          type="button"
          onClick={onShowHelp}
          aria-label={t.statusHud.shortcutsAriaLabel}
          className={BUTTON_CLASS}
        >
          <CircleHelp size={14} />
        </button>
      </div>
    </div>
  )
}
