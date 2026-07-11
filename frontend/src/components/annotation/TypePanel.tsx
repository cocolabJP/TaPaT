import { t } from '../../i18n'
import { TYPE_META } from '../../lib/labels'
import type { BlockType } from '../../types/box'

const OPTIONS: BlockType[] = ['guiding', 'warning']

type Props = {
  value: BlockType
  onChange: (type: BlockType) => void
}

// 種別を想起させるミニピクトグラム: 線状=縦バー，点状=ドット格子。
function TypePictogram({ type, color }: { type: BlockType; color: string }) {
  if (type === 'guiding') {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-4 w-1 rounded-full" style={{ backgroundColor: color }} />
        ))}
      </span>
    )
  }
  return (
    <span className="grid h-6 w-6 shrink-0 grid-cols-2 place-items-center gap-1 px-1">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      ))}
    </span>
  )
}

export function TypePanel({ value, onChange }: Props) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{t.typePanel.legend}</legend>
      <div className="mt-2 flex flex-col gap-2">
        {OPTIONS.map((type) => {
          const meta = TYPE_META[type]
          const selected = value === type
          return (
            <button
              key={type}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(type)}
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
              <TypePictogram type={type} color={selected ? meta.color : '#9ca3af'} />
              <span className="flex-1 text-left">{meta.text}</span>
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
