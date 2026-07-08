import { useEffect, useRef } from 'react'

const SIZE = 160
const MAGNIFICATION = 3

type Props = {
  image: HTMLImageElement | null
  cursorImagePos: { x: number; y: number } | null
  visible: boolean
}

export function clampCropOrigin(center: number, cropSize: number, imageDimension: number): number {
  return Math.min(Math.max(center - cropSize / 2, 0), Math.max(imageDimension - cropSize, 0))
}

export function Loupe({ image, cursorImagePos, visible }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !visible || !image || !cursorImagePos) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const cropSize = SIZE / MAGNIFICATION
    const srcX = clampCropOrigin(cursorImagePos.x, cropSize, image.width)
    const srcY = clampCropOrigin(cursorImagePos.y, cropSize, image.height)

    ctx.clearRect(0, 0, SIZE, SIZE)
    ctx.drawImage(image, srcX, srcY, cropSize, cropSize, 0, 0, SIZE, SIZE)
  }, [image, cursorImagePos, visible])

  if (!visible) return null

  return (
    <canvas
      ref={canvasRef}
      width={SIZE}
      height={SIZE}
      className="pointer-events-none absolute right-2 top-2 rounded border border-gray-300 bg-white shadow-md dark:border-gray-600"
    />
  )
}
