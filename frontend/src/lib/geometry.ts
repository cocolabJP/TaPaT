export type Rect = { x: number; y: number; w: number; h: number }

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

const PASTE_OFFSET = 20

export function applyPasteOffset(rect: Rect, offset = PASTE_OFFSET): Rect {
  return { ...rect, x: rect.x + offset, y: rect.y + offset }
}
