import { describe, expect, it } from 'vitest'

import { clampGroupDelta, clampRectToBounds, clampStagePosition, clampZoom, nextZoomForWheel } from './AnnotationCanvas'

describe('clampZoom', () => {
  it('clamps below the minimum (100%)', () => {
    expect(clampZoom(0.5)).toBe(1)
  })

  it('clamps above the maximum', () => {
    expect(clampZoom(100)).toBe(8)
  })

  it('passes through values within range', () => {
    expect(clampZoom(2)).toBe(2)
  })
})

describe('nextZoomForWheel', () => {
  it('increases zoom when scrolling up (negative deltaY)', () => {
    expect(nextZoomForWheel(1, -100)).toBeCloseTo(1.05)
  })

  it('decreases zoom when scrolling down (positive deltaY)', () => {
    expect(nextZoomForWheel(2, 100)).toBeCloseTo(2 / 1.05)
  })

  it('never exceeds the maximum zoom', () => {
    expect(nextZoomForWheel(8, -100)).toBe(8)
  })

  it('never goes below 100%', () => {
    expect(nextZoomForWheel(1, 100)).toBe(1)
  })
})

describe('clampStagePosition', () => {
  const stageSize = { width: 400, height: 300 }

  it('leaves the position untouched when the image exactly fits (100% zoom)', () => {
    expect(clampStagePosition({ x: 0, y: 0 }, stageSize, stageSize)).toEqual({ x: 0, y: 0 })
  })

  it('clamps to the top-left corner when dragged past the origin', () => {
    const scaledSize = { width: 800, height: 600 }
    expect(clampStagePosition({ x: 50, y: 30 }, stageSize, scaledSize)).toEqual({ x: 0, y: 0 })
  })

  it('clamps to the bottom-right edge when dragged past the far side', () => {
    const scaledSize = { width: 800, height: 600 }
    expect(clampStagePosition({ x: -1000, y: -1000 }, stageSize, scaledSize)).toEqual({
      x: stageSize.width - scaledSize.width,
      y: stageSize.height - scaledSize.height,
    })
  })

  it('passes through in-range positions unchanged', () => {
    const scaledSize = { width: 800, height: 600 }
    expect(clampStagePosition({ x: -100, y: -50 }, stageSize, scaledSize)).toEqual({ x: -100, y: -50 })
  })
})

describe('clampRectToBounds', () => {
  const bounds = { width: 640, height: 480 }

  it('passes through a rect fully within bounds', () => {
    expect(clampRectToBounds({ x: 10, y: 10, w: 100, h: 50 }, bounds)).toEqual({ x: 10, y: 10, w: 100, h: 50 })
  })

  it('keeps the anchor corner fixed and shrinks only the overflowing edge (bottom-right overshoot)', () => {
    // 例: 左上が有効な位置のまま、右下ハンドルを画像外までドラッグしたケース。
    expect(clampRectToBounds({ x: 600, y: 460, w: 100, h: 50 }, bounds)).toEqual({
      x: 600,
      y: 460,
      w: bounds.width - 600,
      h: bounds.height - 460,
    })
  })

  it('keeps the anchor corner fixed and shrinks only the overflowing edge (top-left overshoot)', () => {
    // 例: 右下が有効な位置のまま、左上ハンドルを画像外までドラッグしたケース。
    expect(clampRectToBounds({ x: -50, y: -30, w: 100, h: 80 }, bounds)).toEqual({ x: 0, y: 0, w: 50, h: 50 })
  })

  it('never moves an edge that is already within bounds when the opposite edge overshoots', () => {
    // ドラッグでボックス全体（左上・右下とも）が画像より大きくなった場合、
    // 交差（intersection）として画像全体に収まる。
    expect(clampRectToBounds({ x: 0, y: 0, w: 1000, h: 1000 }, bounds)).toEqual({
      x: 0,
      y: 0,
      w: bounds.width,
      h: bounds.height,
    })
  })

  it('handles a zero-size rect at the exact corner', () => {
    expect(clampRectToBounds({ x: 640, y: 480, w: 0, h: 0 }, bounds)).toEqual({ x: 640, y: 480, w: 0, h: 0 })
  })

  it('produces an empty rect when entirely outside bounds', () => {
    expect(clampRectToBounds({ x: -100, y: -100, w: 20, h: 20 }, bounds)).toEqual({ x: 0, y: 0, w: 0, h: 0 })
  })
})

describe('clampGroupDelta', () => {
  const bounds = { width: 640, height: 480 }

  it('passes through a delta that keeps every box in bounds', () => {
    const boxes = [{ x: 10, y: 10, w: 50, h: 50 }]
    expect(clampGroupDelta(boxes, { dx: 20, dy: 20 }, bounds)).toEqual({ dx: 20, dy: 20 })
  })

  it('clamps a single box so it cannot cross the right/bottom edge', () => {
    const boxes = [{ x: 500, y: 400, w: 100, h: 50 }]
    // 右端は640、下端は480なので、この位置からはdx<=40, dy<=30までしか動けない。
    expect(clampGroupDelta(boxes, { dx: 100, dy: 100 }, bounds)).toEqual({ dx: 40, dy: 30 })
  })

  it('clamps so a box cannot cross the left/top edge', () => {
    const boxes = [{ x: 10, y: 5, w: 50, h: 50 }]
    expect(clampGroupDelta(boxes, { dx: -100, dy: -100 }, bounds)).toEqual({ dx: -10, dy: -5 })
  })

  it('uses the most restrictive box among a multi-selection', () => {
    const boxes = [
      { x: 10, y: 10, w: 50, h: 50 }, // dx上限: 580, dy上限: 420
      { x: 600, y: 10, w: 30, h: 50 }, // dx上限: 10 (最も厳しい)
    ]
    expect(clampGroupDelta(boxes, { dx: 100, dy: 0 }, bounds)).toEqual({ dx: 10, dy: 0 })
  })

  it('does not move when a box is already larger than the bounds', () => {
    const boxes = [{ x: 0, y: 0, w: 700, h: 500 }]
    expect(clampGroupDelta(boxes, { dx: 50, dy: -50 }, bounds)).toEqual({ dx: 0, dy: 0 })
  })
})
