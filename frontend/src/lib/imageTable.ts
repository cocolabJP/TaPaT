import type { ImageItem } from '../types/project'

export type ImageSortKey = 'directory' | 'filename'

// ディレクトリ順: (ストレージパス, ファイル名) の複合キー昇順。
// ファイル名順: ディレクトリ横断でファイル名のみ昇順。
export function sortImages(
  images: ImageItem[],
  pathById: Map<number, string>,
  sortKey: ImageSortKey,
): ImageItem[] {
  const sorted = [...images]
  if (sortKey === 'directory') {
    sorted.sort((a, b) => {
      const pathDiff = (pathById.get(a.storage_path_id) ?? '').localeCompare(
        pathById.get(b.storage_path_id) ?? '',
      )
      return pathDiff !== 0 ? pathDiff : a.filename.localeCompare(b.filename)
    })
  } else {
    sorted.sort((a, b) => a.filename.localeCompare(b.filename))
  }
  return sorted
}

export type DirectoryGroup = {
  storagePathId: number
  images: ImageItem[]
}

// ソート済みの画像列を storage_path_id が連続する区間ごとのグループに分割する。
export function groupByDirectory(sortedImages: ImageItem[]): DirectoryGroup[] {
  const groups: DirectoryGroup[] = []
  for (const image of sortedImages) {
    const last = groups[groups.length - 1]
    if (last && last.storagePathId === image.storage_path_id) {
      last.images.push(image)
    } else {
      groups.push({ storagePathId: image.storage_path_id, images: [image] })
    }
  }
  return groups
}
