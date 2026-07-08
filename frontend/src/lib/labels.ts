import type { BlockType, Deterioration } from '../types/box'

// ラベルの表示名・色・ショートカットキーの唯一の情報源。
// パネル・キャンバスのドット・枠線色はすべてここを参照する。
export const TYPE_META: Record<BlockType, { text: string; color: string; key: string }> = {
  guiding: { text: '線状ブロック', color: '#3b82f6', key: 'Q' },
  warning: { text: '点状ブロック', color: '#f59e0b', key: 'W' },
}

export const TYPE_COLOR: Record<BlockType, string> = {
  guiding: TYPE_META.guiding.color,
  warning: TYPE_META.warning.color,
}

// 劣化色は種別色（青・琥珀）や完了バッジの緑と区別できる色相を割り当てる。
export const DETERIORATION_META: Record<Deterioration, { text: string; color: string; key: string }> = {
  cracked: { text: '割れ・破損', color: '#ef4444', key: '1' },
  dirty: { text: '汚れ', color: '#a16207', key: '2' },
  faded: { text: '褪色', color: '#06b6d4', key: '3' },
  melting: { text: '溶け', color: '#d946ef', key: '4' },
  'worn-out': { text: '摩耗', color: '#8b5cf6', key: '5' },
  normal: { text: '正常', color: '#10b981', key: '0' },
}

// パネルとキャンバスのドット列で共通の表示順（normal は末尾）。
export const DETERIORATION_ORDER: Deterioration[] = [
  'cracked',
  'dirty',
  'faded',
  'melting',
  'worn-out',
  'normal',
]

export function deteriorationColors(deteriorations: Deterioration[]): string[] {
  return DETERIORATION_ORDER.filter((d) => deteriorations.includes(d)).map(
    (d) => DETERIORATION_META[d].color,
  )
}
