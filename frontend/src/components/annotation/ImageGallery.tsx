import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { imageFileUrl } from '../../api/images'
import { t } from '../../i18n'
import type { ImageItem, ImageStatus } from '../../types/project'
import { ImageStatusBadge, STATUS_LABEL } from '../ImageStatusBadge'

type Props = {
  projectId: number
  images: ImageItem[]
  currentImageId: number
}

type Filter = 'all' | ImageStatus

const FILTERS: Filter[] = ['all', 'unannotated', 'in_progress', 'done']

export function ImageGallery({ projectId, images, currentImageId }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const currentItemRef = useRef<HTMLAnchorElement>(null)

  const visibleImages = filter === 'all' ? images : images.filter((image) => image.status === filter)

  // ←/→やEnterでの画像切り替え（ページ再マウント）後も、現在作業中の画像が
  // ギャラリーの表示範囲に入るよう自動スクロールする。
  useEffect(() => {
    currentItemRef.current?.scrollIntoView({ block: 'nearest' })
  }, [currentImageId])

  function filterCount(target: Filter): number {
    return target === 'all' ? images.length : images.filter((image) => image.status === target).length
  }

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap gap-1">
        {FILTERS.map((target) => (
          <button
            key={target}
            type="button"
            onClick={() => setFilter(target)}
            className={`rounded px-1.5 py-0.5 text-xs ${
              filter === target
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            {target === 'all' ? t.imageGallery.allFilter : STATUS_LABEL[target]} {filterCount(target)}
          </button>
        ))}
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
        {visibleImages.length === 0 && (
          <p className="p-2 text-xs text-gray-400 dark:text-gray-500">{t.imageGallery.noMatchingImages}</p>
        )}
        {visibleImages.map((image) => (
          <Link
            key={image.id}
            ref={image.id === currentImageId ? currentItemRef : undefined}
            to={`/projects/${projectId}/images/${image.id}`}
            className={`flex items-center gap-2 rounded border p-1 ${
              image.id === currentImageId
                ? 'border-blue-500'
                : 'border-transparent hover:border-gray-300 dark:hover:border-gray-600'
            }`}
          >
            <img
              src={imageFileUrl(image.id)}
              alt={image.filename}
              className="h-12 w-12 shrink-0 rounded object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs">{image.filename}</p>
              <ImageStatusBadge status={image.status} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
