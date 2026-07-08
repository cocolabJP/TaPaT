import type { ImageItem } from '../types/project'

// 現在の画像の次から末尾→先頭へ折り返して探索し、最初の未完了（done以外）画像を返す。
// 未完了が残っていなければ null（呼び出し側は遷移しない）。
export function findNextPendingImageId(images: ImageItem[], currentImageId: number): number | null {
  const index = images.findIndex((image) => image.id === currentImageId)
  if (index === -1) return null

  for (let step = 1; step < images.length; step++) {
    const candidate = images[(index + step) % images.length]
    if (candidate.status !== 'done') return candidate.id
  }
  return null
}
