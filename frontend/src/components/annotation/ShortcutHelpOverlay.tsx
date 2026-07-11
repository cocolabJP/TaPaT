import { X } from 'lucide-react'

import { t } from '../../i18n'

type Props = {
  onClose: () => void
}

type ShortcutRow = { keys: string; description: string }

const SECTIONS: { title: string; rows: ShortcutRow[] }[] = [
  {
    title: t.shortcutHelpOverlay.sections.type.title,
    rows: [
      { keys: 'Q', description: t.shortcutHelpOverlay.sections.type.setGuiding },
      { keys: 'W', description: t.shortcutHelpOverlay.sections.type.setWarning },
    ],
  },
  {
    title: t.shortcutHelpOverlay.sections.deterioration.title,
    rows: [
      { keys: '1', description: t.shortcutHelpOverlay.sections.deterioration.toggleCracked },
      { keys: '2', description: t.shortcutHelpOverlay.sections.deterioration.toggleDirty },
      { keys: '3', description: t.shortcutHelpOverlay.sections.deterioration.toggleFaded },
      { keys: '4', description: t.shortcutHelpOverlay.sections.deterioration.toggleMelting },
      { keys: '5', description: t.shortcutHelpOverlay.sections.deterioration.toggleWornOut },
      { keys: '0', description: t.shortcutHelpOverlay.sections.deterioration.resetToNormal },
    ],
  },
  {
    title: t.shortcutHelpOverlay.sections.navigation.title,
    rows: [
      { keys: 'Tab / Shift+Tab', description: t.shortcutHelpOverlay.sections.navigation.selectNextPrev },
      { keys: 'Del / Backspace', description: t.shortcutHelpOverlay.sections.navigation.deleteSelected },
      { keys: 'Cmd+C / Cmd+V', description: t.shortcutHelpOverlay.sections.navigation.copyPasteBox },
      {
        keys: 'Cmd+Shift+C / Cmd+Shift+V',
        description: t.shortcutHelpOverlay.sections.navigation.copyPasteLabelsOnly,
      },
      { keys: 'Cmd+Z / Cmd+Shift+Z', description: t.shortcutHelpOverlay.sections.navigation.undoRedo },
      { keys: 'V', description: t.shortcutHelpOverlay.sections.navigation.toggleBoxesVisible },
      { keys: '← / →', description: t.shortcutHelpOverlay.sections.navigation.prevNextImage },
      { keys: 'Enter', description: t.shortcutHelpOverlay.sections.navigation.completeAndAdvance },
    ],
  },
  {
    title: t.shortcutHelpOverlay.sections.canvas.title,
    rows: [
      { keys: t.shortcutHelpOverlay.sections.canvas.dragKeys, description: t.shortcutHelpOverlay.sections.canvas.drag },
      {
        keys: t.shortcutHelpOverlay.sections.canvas.spaceDragKeys,
        description: t.shortcutHelpOverlay.sections.canvas.pan,
      },
      { keys: t.shortcutHelpOverlay.sections.canvas.wheelKeys, description: t.shortcutHelpOverlay.sections.canvas.zoom },
      {
        keys: t.shortcutHelpOverlay.sections.canvas.cmdDragKeys,
        description: t.shortcutHelpOverlay.sections.canvas.multiSelect,
      },
      { keys: '?', description: t.shortcutHelpOverlay.sections.canvas.toggleThisList },
    ],
  },
]

export function ShortcutHelpOverlay({ onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={t.shortcutHelpOverlay.ariaLabel}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6 shadow-xl dark:bg-gray-800"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">{t.shortcutHelpOverlay.title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.shortcutHelpOverlay.closeAriaLabel}
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{section.title}</h3>
              <dl className="mt-2 space-y-1.5">
                {section.rows.map((row) => (
                  <div key={row.keys} className="flex items-baseline justify-between gap-3 text-sm">
                    <dt className="shrink-0">
                      <kbd className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 dark:bg-gray-700 dark:text-gray-200">
                        {row.keys}
                      </kbd>
                    </dt>
                    <dd className="text-right text-gray-600 dark:text-gray-300">{row.description}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
