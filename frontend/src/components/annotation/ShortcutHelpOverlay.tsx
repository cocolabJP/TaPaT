import { X } from 'lucide-react'

type Props = {
  onClose: () => void
}

type ShortcutRow = { keys: string; description: string }

const SECTIONS: { title: string; rows: ShortcutRow[] }[] = [
  {
    title: '種別（type）',
    rows: [
      { keys: 'Q', description: '選択中BBoxを guiding に設定' },
      { keys: 'W', description: '選択中BBoxを warning に設定' },
    ],
  },
  {
    title: '劣化（deterioration）',
    rows: [
      { keys: '1', description: 'cracked をトグル' },
      { keys: '2', description: 'dirty をトグル' },
      { keys: '3', description: 'faded をトグル' },
      { keys: '4', description: 'melting をトグル' },
      { keys: '5', description: 'worn-out をトグル' },
      { keys: '0', description: 'normal に戻す（他の劣化を全解除）' },
    ],
  },
  {
    title: 'ナビゲーション・編集',
    rows: [
      { keys: 'Tab / Shift+Tab', description: '次 / 前のBBoxを選択' },
      { keys: 'Del / Backspace', description: '選択中BBoxを削除' },
      { keys: 'Cmd+C / Cmd+V', description: 'BBox（大きさ・ラベル）をコピー / ペースト（複数選択可）' },
      { keys: 'Cmd+Shift+C / Cmd+Shift+V', description: 'ラベル情報のみをコピー / ペースト' },
      { keys: 'Cmd+Z / Cmd+Shift+Z', description: 'Undo / Redo' },
      { keys: 'V', description: '全BBoxの表示 / 非表示を切り替え' },
      { keys: '← / →', description: '前 / 次の画像へ' },
      { keys: 'Enter', description: '画像を完了にして次の未完了画像へ' },
    ],
  },
  {
    title: 'キャンバス操作',
    rows: [
      { keys: 'ドラッグ', description: 'BBoxを描画' },
      { keys: 'Space+ドラッグ', description: 'パン' },
      { keys: 'ホイール', description: 'ズーム' },
      { keys: 'Cmd+ドラッグ / Cmd+クリック', description: '複数選択' },
      { keys: '?', description: 'この一覧を表示 / 閉じる' },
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
        aria-label="ショートカット一覧"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6 shadow-xl dark:bg-gray-800"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">ショートカット一覧</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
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
