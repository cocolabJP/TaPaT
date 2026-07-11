import { useState } from 'react'

import { t } from '../i18n'
import { DETERIORATION_META, TYPE_META } from '../lib/labels'
import type { LabelImportResult, LabelKind } from '../types/project'

type Props = {
  isImporting: boolean
  result: LabelImportResult | null
  errorMessage: string | null
  onImport: (labelKind: LabelKind) => void
  onClose: () => void
}

const KIND_OPTIONS: { kind: LabelKind; title: string; description: string; colors: string[] }[] = [
  {
    kind: 'block_type',
    title: t.importLabelsDialog.blockTypeTitle,
    description: t.importLabelsDialog.blockTypeDescription,
    colors: Object.values(TYPE_META).map((meta) => meta.color),
  },
  {
    kind: 'deterioration',
    title: t.importLabelsDialog.deteriorationTitle,
    description: t.importLabelsDialog.deteriorationDescription,
    colors: Object.values(DETERIORATION_META).map((meta) => meta.color),
  },
]

export function ImportLabelsDialog({ isImporting, result, errorMessage, onImport, onClose }: Props) {
  const [kind, setKind] = useState<LabelKind>('block_type')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg dark:bg-gray-800">
        <h2 className="text-lg font-medium">{t.importLabelsDialog.title}</h2>

        {result === null ? (
          <>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{t.importLabelsDialog.description}</p>

            <div className="mt-4 flex flex-col gap-2">
              {KIND_OPTIONS.map((option) => {
                const selected = kind === option.kind
                return (
                  <button
                    key={option.kind}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setKind(option.kind)}
                    className={`rounded-lg border-2 px-3 py-2 text-left text-sm transition ${
                      selected
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
                        : 'border-gray-200 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      {option.title}
                      <span className="flex gap-1">
                        {option.colors.map((color) => (
                          <span
                            key={color}
                            className="h-2.5 w-2.5 rounded-full border border-white shadow-sm"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                      {option.description}
                    </span>
                  </button>
                )
              })}
            </div>

            {errorMessage && <p className="mt-3 text-sm text-red-600">{errorMessage}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-gray-300 px-4 py-2 text-sm dark:border-gray-600"
              >
                {t.importLabelsDialog.cancel}
              </button>
              <button
                type="button"
                onClick={() => onImport(kind)}
                disabled={isImporting}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {isImporting ? t.importLabelsDialog.importing : t.importLabelsDialog.import}
              </button>
            </div>
          </>
        ) : (
          <>
            <dl className="mt-4 space-y-1.5 text-sm">
              {[
                [t.importLabelsDialog.resultImagesImported, result.imported_images],
                [t.importLabelsDialog.resultBoxesCreated, result.created_boxes],
                [t.importLabelsDialog.resultSkippedExisting, result.skipped_existing],
                [t.importLabelsDialog.resultMissingLabels, result.missing_labels],
                [t.importLabelsDialog.resultInvalidLines, result.invalid_lines],
              ].map(([label, count]) => (
                <div key={label} className="flex justify-between">
                  <dt className="text-gray-600 dark:text-gray-300">{label}</dt>
                  <dd className="tabular-nums font-medium">{t.common.countUnit(count as number)}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white"
              >
                {t.importLabelsDialog.close}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
