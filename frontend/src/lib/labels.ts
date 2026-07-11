import { t } from '../i18n'
import type { BlockType, Deterioration } from '../types/box'

// ラベルの表示名・色・ショートカットキーの唯一の情報源。
// パネル・キャンバスのドット・枠線色はすべてここを参照する。
export const TYPE_META: Record<BlockType, { text: string; color: string; key: string }> = {
  guiding: { text: t.labels.blockType.guiding, color: '#3b82f6', key: 'Q' },
  warning: { text: t.labels.blockType.warning, color: '#f59e0b', key: 'W' },
}

export const TYPE_COLOR: Record<BlockType, string> = {
  guiding: TYPE_META.guiding.color,
  warning: TYPE_META.warning.color,
}

// 劣化色は種別色（青・琥珀）や完了バッジの緑と区別できる色相を割り当てる。
export const DETERIORATION_META: Record<Deterioration, { text: string; color: string; key: string }> = {
  cracked: { text: t.labels.deterioration.cracked, color: '#ef4444', key: '1' },
  dirty: { text: t.labels.deterioration.dirty, color: '#a16207', key: '2' },
  faded: { text: t.labels.deterioration.faded, color: '#06b6d4', key: '3' },
  melting: { text: t.labels.deterioration.melting, color: '#d946ef', key: '4' },
  'worn-out': { text: t.labels.deterioration.wornOut, color: '#8b5cf6', key: '5' },
  normal: { text: t.labels.deterioration.normal, color: '#10b981', key: '0' },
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
