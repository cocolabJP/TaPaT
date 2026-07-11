import { Check } from 'lucide-react'

import { t } from '../../i18n'
import { DETERIORATION_META, DETERIORATION_ORDER } from '../../lib/labels'
import type { Deterioration } from '../../types/box'

type Props = {
  value: Deterioration[]
  onToggle: (label: Deterioration) => void
}

export function DeteriorationPanel({ value, onToggle }: Props) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{t.deteriorationPanel.legend}</legend>
      <div className="mt-2 flex flex-col gap-1.5">
        {DETERIORATION_ORDER.map((label) => {
          const meta = DETERIORATION_META[label]
          const selected = value.includes(label)
          return (
            <button
              key={label}
              type="button"
              aria-pressed={selected}
              onClick={() => onToggle(label)}
              className={`flex items-center gap-2 rounded-lg border-2 px-2 py-1.5 text-sm transition ${
                selected
                  ? 'font-medium'
                  : 'border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-300 dark:hover:border-gray-600'
              }`}
              style={
                selected
                  ? { borderColor: meta.color, backgroundColor: `${meta.color}14`, color: meta.color }
                  : undefined
              }
            >
              {/* キャンバスのドット列と同じ色・形の凡例を兼ねる */}
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white shadow-sm"
                style={{ backgroundColor: meta.color }}
              />
              <span className="flex-1 text-left">{meta.text}</span>
              {selected && <Check size={14} style={{ color: meta.color }} />}
              <kbd
                className={`rounded px-1.5 py-0.5 text-xs ${
                  selected ? 'text-white' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                }`}
                style={selected ? { backgroundColor: meta.color } : undefined}
              >
                {meta.key}
              </kbd>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
