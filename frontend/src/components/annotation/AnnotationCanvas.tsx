import Konva from 'konva'
import { useEffect, useRef, useState } from 'react'
import { Circle, Group, Image as KonvaImage, Layer, Line, Rect, Stage, Transformer } from 'react-konva'

import { useHtmlImage } from '../../hooks/useHtmlImage'
import { rectsIntersect } from '../../lib/geometry'
import { deteriorationColors, TYPE_COLOR } from '../../lib/labels'
import type { Box } from '../../types/box'
import { Loupe } from './Loupe'

type Rectangle = { x: number; y: number; w: number; h: number }

type Props = {
  imageUrl: string
  imageWidth: number
  imageHeight: number
  boxes: Box[]
  boxesVisible: boolean
  selectedBoxIds: number[]
  zoomScale: number
  onZoomScaleChange: (zoomScale: number) => void
  loupeEnabled: boolean
  resetToken: number
  onSelectSingle: (boxId: number | null) => void
  onToggleSelect: (boxId: number) => void
  onSelectAdd: (boxIds: number[]) => void
  onCreateBox: (rect: Rectangle) => void
  onUpdateBox: (boxId: number, before: Rectangle, after: Rectangle) => void
  onMoveMultiple: (updates: { boxId: number; before: Rectangle; after: Rectangle }[]) => void
}

// 細部確認が目的のため縮小（100%未満）は許可しない。
const MIN_ZOOM = 1
const MAX_ZOOM = 8
const ZOOM_STEP = 1.05

export function clampZoom(value: number): number {
  return Math.min(Math.max(value, MIN_ZOOM), MAX_ZOOM)
}

export function nextZoomForWheel(currentZoom: number, deltaY: number): number {
  // deltaY < 0 means scrolling up/away from the user, which zooms in.
  const direction = deltaY > 0 ? -1 : 1
  return clampZoom(direction > 0 ? currentZoom * ZOOM_STEP : currentZoom / ZOOM_STEP)
}

// パン（Stageのドラッグ位置・ズーム後の再配置）が、拡大後の画像がビューポートを
// 覆う範囲を超えないようにクランプする。scaledSize は常に stageSize 以上である前提
// （MIN_ZOOM=1 のため）だが、Math.min(0, ...) で念のため両方向に対応する。
export function clampStagePosition(
  pos: { x: number; y: number },
  stageSize: { width: number; height: number },
  scaledSize: { width: number; height: number },
): { x: number; y: number } {
  const minX = Math.min(0, stageSize.width - scaledSize.width)
  const minY = Math.min(0, stageSize.height - scaledSize.height)
  return {
    x: Math.max(minX, Math.min(0, pos.x)),
    y: Math.max(minY, Math.min(0, pos.y)),
  }
}

// BBoxの描画・リサイズ結果を画像の範囲 [0, bounds.width] x [0, bounds.height] との
// 交差（intersection）にクランプする。これにより、片方の頂点（アンカー）が既に範囲内
// にある場合はそのまま保たれ、範囲外へ出た辺のみが画像端で止まる
// （例: 右下ハンドルを画像外までドラッグしても、左上の頂点は動かず右下だけが画像端に収まる）。
export function clampRectToBounds(rect: Rectangle, bounds: { width: number; height: number }): Rectangle {
  const left = Math.min(Math.max(rect.x, 0), bounds.width)
  const top = Math.min(Math.max(rect.y, 0), bounds.height)
  const right = Math.min(Math.max(rect.x + rect.w, 0), bounds.width)
  const bottom = Math.min(Math.max(rect.y + rect.h, 0), bounds.height)
  return { x: left, y: top, w: right - left, h: bottom - top }
}

// BBox（複数の場合はまとめて）を移動する際のオフセット (dx, dy) を、移動後の
// 全BBoxが画像範囲内に収まるようクランプする。各BBoxごとに許容されるdx/dy範囲を求め、
// それらの交差（最も厳しい制約）を最終的な範囲として使う。
export function clampGroupDelta(
  movingBoxes: Rectangle[],
  delta: { dx: number; dy: number },
  bounds: { width: number; height: number },
): { dx: number; dy: number } {
  let dxMin = -Infinity
  let dxMax = Infinity
  let dyMin = -Infinity
  let dyMax = Infinity

  for (const box of movingBoxes) {
    dxMin = Math.max(dxMin, -box.x)
    dxMax = Math.min(dxMax, bounds.width - box.x - box.w)
    dyMin = Math.max(dyMin, -box.y)
    dyMax = Math.min(dyMax, bounds.height - box.y - box.h)
  }

  // ボックス自体が既に範囲外・範囲より大きい場合、範囲が反転してしまうことがあるため
  // その場合は「動かさない（0）」を許容範囲として扱う。
  if (dxMin > dxMax) {
    dxMin = 0
    dxMax = 0
  }
  if (dyMin > dyMax) {
    dyMin = 0
    dyMax = 0
  }

  return {
    dx: Math.min(Math.max(delta.dx, dxMin), dxMax),
    dy: Math.min(Math.max(delta.dy, dyMin), dyMax),
  }
}

// Konva の Transformer はハンドルを反対側の辺を越えてドラッグすると、x/y（アンカー）は
// 動かさず scaleX/scaleY を負の値にして反転を表現する。そのまま width*scaleX 等を使うと
// 負の幅・高さになってしまうため、常に非負の w/h と、それに応じて補正した x/y を返す。
function normalizedNodeRect(node: Konva.Rect): Rectangle {
  const rawW = node.width() * node.scaleX()
  const rawH = node.height() * node.scaleY()
  return {
    x: rawW < 0 ? node.x() + rawW : node.x(),
    y: rawH < 0 ? node.y() + rawH : node.y(),
    w: Math.abs(rawW),
    h: Math.abs(rawH),
  }
}

export function AnnotationCanvas({
  imageUrl,
  imageWidth,
  imageHeight,
  boxes,
  boxesVisible,
  selectedBoxIds,
  zoomScale,
  onZoomScaleChange,
  loupeEnabled,
  resetToken,
  onSelectSingle,
  onToggleSelect,
  onSelectAdd,
  onCreateBox,
  onUpdateBox,
  onMoveMultiple,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(800)
  const image = useHtmlImage(imageUrl)
  const stageRef = useRef<Konva.Stage>(null)
  const transformerRef = useRef<Konva.Transformer>(null)
  const boxNodeRefs = useRef<Map<number, Konva.Rect>>(new Map())
  const dotGroupRefs = useRef<Map<number, Konva.Group>>(new Map())
  const drawStartRef = useRef<{ x: number; y: number } | null>(null)
  const [drawingRect, setDrawingRect] = useState<Rectangle | null>(null)
  const selectionStartRef = useRef<{ x: number; y: number } | null>(null)
  const [selectionRect, setSelectionRect] = useState<Rectangle | null>(null)
  const groupDragStartRef = useRef<{ x: number; y: number } | null>(null)

  const [isPanning, setIsPanning] = useState(false)
  const [cursorImagePos, setCursorImagePos] = useState<{ x: number; y: number } | null>(null)
  const windowMoveHandlerRef = useRef<((e: MouseEvent) => void) | null>(null)
  const windowUpHandlerRef = useRef<(() => void) | null>(null)

  // 画像切り替え等でコンポーネントが破棄される際、描画中だったwindowリスナーが
  // 残り続けないようにする。
  useEffect(() => {
    return () => {
      if (windowMoveHandlerRef.current) window.removeEventListener('mousemove', windowMoveHandlerRef.current)
      if (windowUpHandlerRef.current) window.removeEventListener('mouseup', windowUpHandlerRef.current)
    }
  }, [])

  useEffect(() => {
    function updateWidth() {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth)
      }
    }
    updateWidth()
    window.addEventListener('resize', updateWidth)
    return () => window.removeEventListener('resize', updateWidth)
  }, [])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === ' ') {
        e.preventDefault()
        setIsPanning(true)
      }
    }
    function handleKeyUp(e: KeyboardEvent) {
      if (e.key === ' ') {
        setIsPanning(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  const baseScale = imageWidth > 0 ? Math.min(containerWidth / imageWidth, 1) : 1
  const stageWidth = imageWidth * baseScale
  const stageHeight = imageHeight * baseScale
  const effectiveScale = baseScale * zoomScale
  const singleSelectedId = selectedBoxIds.length === 1 ? selectedBoxIds[0] : null

  useEffect(() => {
    if (transformerRef.current) {
      const node = singleSelectedId !== null ? boxNodeRefs.current.get(singleSelectedId) ?? null : null
      transformerRef.current.nodes(node ? [node] : [])
      transformerRef.current.getLayer()?.batchDraw()
    }
    // boxesも依存に含める: 新規描画直後は選択IDが確定した時点でまだ該当BBoxが
    // boxesに反映されておらずノードが存在しないため、boxesの更新（再取得完了）で
    // 再実行してアタッチし直す必要がある。
  }, [singleSelectedId, boxes])

  // ビューリセットはHUD側のボタンが zoomScale を1に戻し，このトークンを更新して伝える。
  useEffect(() => {
    stageRef.current?.position({ x: 0, y: 0 })
    stageRef.current?.batchDraw()
  }, [resetToken])

  // Stage position is deliberately left uncontrolled (see stageRef usage below):
  // native dragging (for panning) fights with a React-controlled x/y prop,
  // since Konva moves the node directly while React's next render can snap it
  // back to a stale value. Reading/writing position via the ref keeps Konva as
  // the single source of truth for where the stage actually is.
  function handleWheel(e: Konva.KonvaEventObject<WheelEvent>) {
    e.evt.preventDefault()
    const stage = stageRef.current
    const pointer = stage?.getPointerPosition()
    if (!stage || !pointer) return

    const oldScale = baseScale * zoomScale
    const worldPoint = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    }

    const nextZoomScale = nextZoomForWheel(zoomScale, e.evt.deltaY)
    const newScale = baseScale * nextZoomScale

    onZoomScaleChange(nextZoomScale)
    const nextPos = clampStagePosition(
      {
        x: pointer.x - worldPoint.x * newScale,
        y: pointer.y - worldPoint.y * newScale,
      },
      { width: stageWidth, height: stageHeight },
      { width: imageWidth * newScale, height: imageHeight * newScale },
    )
    stage.position(nextPos)
    stage.batchDraw()
  }

  // Transformerのハンドルをドラッグしている間、候補となる矩形（絶対/ステージ座標系）を
  // 画像範囲内にライブでクランプする。離した瞬間に画像内へスナップするのではなく、
  // ドラッグ中から画像端で止まって見えるようにするため。
  function transformerBoundBoxFunc(
    _oldBox: { x: number; y: number; width: number; height: number; rotation: number },
    newBox: { x: number; y: number; width: number; height: number; rotation: number },
  ) {
    const stage = stageRef.current
    if (!stage) return newBox

    const rawX = (newBox.x - stage.x()) / effectiveScale
    const rawY = (newBox.y - stage.y()) / effectiveScale
    const rawW = newBox.width / effectiveScale
    const rawH = newBox.height / effectiveScale

    // newBox の width/height は、ハンドルが反対側のアンカーを越えた瞬間に負の値になることがある
    // （Konvaが反転を表現する際の一時的な状態）。clampRectToBounds は非負の矩形を前提とするため、
    // 絶対値化して正規化してから渡す（Konvaは次のドラッグ点で改めて自前に矩形を算出するため、
    // ここで常に非負の矩形を返しても反転の追跡自体は妨げない）。
    const local = {
      x: rawW < 0 ? rawX + rawW : rawX,
      y: rawH < 0 ? rawY + rawH : rawY,
      w: Math.abs(rawW),
      h: Math.abs(rawH),
    }
    const clamped = clampRectToBounds(local, { width: imageWidth, height: imageHeight })
    return {
      ...newBox,
      x: clamped.x * effectiveScale + stage.x(),
      y: clamped.y * effectiveScale + stage.y(),
      width: clamped.w * effectiveScale,
      height: clamped.h * effectiveScale,
    }
  }

  function stageDragBoundFunc(pos: { x: number; y: number }) {
    return clampStagePosition(
      pos,
      { width: stageWidth, height: stageHeight },
      { width: imageWidth * effectiveScale, height: imageHeight * effectiveScale },
    )
  }

  // getRelativePointerPosition() と同じ計算を手動で行う。カーソルがStageのコンテナ
  // 要素の外に出ると Konva 自身のポインタ追跡は止まってしまうため、描画・矩形選択の
  // ドラッグ中は window レベルのマウスイベントからこの関数で座標を求める。
  function clientToLocalPos(clientX: number, clientY: number): { x: number; y: number } | null {
    const stage = stageRef.current
    if (!stage) return null
    const containerRect = stage.container().getBoundingClientRect()
    return {
      x: (clientX - containerRect.left - stage.x()) / effectiveScale,
      y: (clientY - containerRect.top - stage.y()) / effectiveScale,
    }
  }

  function updateDrawingOrSelection(pos: { x: number; y: number }) {
    if (selectionStartRef.current) {
      const start = selectionStartRef.current
      setSelectionRect({
        x: Math.min(start.x, pos.x),
        y: Math.min(start.y, pos.y),
        w: Math.abs(pos.x - start.x),
        h: Math.abs(pos.y - start.y),
      })
      return
    }

    if (!drawStartRef.current) return
    const start = drawStartRef.current
    const rect = {
      x: Math.min(start.x, pos.x),
      y: Math.min(start.y, pos.y),
      w: Math.abs(pos.x - start.x),
      h: Math.abs(pos.y - start.y),
    }
    setDrawingRect(clampRectToBounds(rect, { width: imageWidth, height: imageHeight }))
  }

  function finishDrawingOrSelection() {
    if (selectionRect) {
      if (selectionRect.w > 3 && selectionRect.h > 3) {
        const intersecting = boxes.filter((box) => rectsIntersect(selectionRect, box)).map((box) => box.id)
        onSelectAdd(intersecting)
      }
      selectionStartRef.current = null
      setSelectionRect(null)
    } else if (drawingRect && drawingRect.w > 3 && drawingRect.h > 3) {
      onCreateBox(drawingRect)
    }
    drawStartRef.current = null
    setDrawingRect(null)
    stopWindowTracking()
  }

  // window リスナーは一度貼ったら（mousedown〜mouseup の間）張り直さないため、そのまま
  // だと mousedown 時点の drawingRect/selectionRect/boxes を閉じ込めた古い関数を参照し続けて
  // しまう（stale closure）。安定した関数（アイデンティティが変わらない）から常に最新の
  // ハンドラを呼び出すことで、それぞれの再レンダーで更新された最新の状態を使えるようにする。
  const latestHandlersRef = useRef({ move: updateDrawingOrSelection, finish: finishDrawingOrSelection })
  latestHandlersRef.current = { move: updateDrawingOrSelection, finish: finishDrawingOrSelection }

  function stopWindowTracking() {
    if (windowMoveHandlerRef.current) {
      window.removeEventListener('mousemove', windowMoveHandlerRef.current)
      windowMoveHandlerRef.current = null
    }
    if (windowUpHandlerRef.current) {
      window.removeEventListener('mouseup', windowUpHandlerRef.current)
      windowUpHandlerRef.current = null
    }
  }

  // 描画・矩形選択は Konva の draggable 機構を使わない自前実装のため、カーソルが
  // キャンバス外に出ても追従・確定できるように window レベルで追跡する。
  function startWindowTracking() {
    stopWindowTracking()
    const handleMove = (e: MouseEvent) => {
      const pos = clientToLocalPos(e.clientX, e.clientY)
      if (pos) latestHandlersRef.current.move(pos)
    }
    const handleUp = () => {
      latestHandlersRef.current.finish()
    }
    windowMoveHandlerRef.current = handleMove
    windowUpHandlerRef.current = handleUp
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
  }

  function handleStageMouseDown(e: Konva.KonvaEventObject<MouseEvent>) {
    if (isPanning) return
    // The background image covers the whole stage, so a "blank area" click
    // hits the Image shape rather than the Stage itself. Only bail out when
    // an existing box (Rect) was clicked — that click starts a drag/select instead.
    if (e.target.getClassName() === 'Rect') return
    const pos = e.target.getStage()?.getRelativePointerPosition()
    if (!pos) return

    if (e.evt.metaKey || e.evt.ctrlKey) {
      // Cmd/Ctrl+drag on empty canvas starts a rubber-band selection instead of
      // drawing — a plain drag (no modifier) is already used to draw a new box.
      selectionStartRef.current = pos
      setSelectionRect({ x: pos.x, y: pos.y, w: 0, h: 0 })
      startWindowTracking()
      return
    }

    onSelectSingle(null)
    drawStartRef.current = pos
    setDrawingRect(clampRectToBounds({ x: pos.x, y: pos.y, w: 0, h: 0 }, { width: imageWidth, height: imageHeight }))
    startWindowTracking()
  }

  // カーソル位置の表示（クロスヘア・ルーペ）専用。描画・矩形選択の更新は
  // window レベルの追跡（startWindowTracking）に一本化しており、ここでは行わない
  // （二重処理によるBBoxの二重作成を避けるため）。
  function handleStageMouseMove(e: Konva.KonvaEventObject<MouseEvent>) {
    if (isPanning) return
    const pos = e.target.getStage()?.getRelativePointerPosition()
    if (pos) setCursorImagePos(pos)
  }

  const showCrosshair = cursorImagePos !== null && !isPanning

  return (
    <div ref={containerRef} className="relative w-full">
      {image && (
        <Stage
          ref={stageRef}
          width={stageWidth}
          height={stageHeight}
          scaleX={effectiveScale}
          scaleY={effectiveScale}
          draggable={isPanning}
          dragBoundFunc={stageDragBoundFunc}
          onWheel={handleWheel}
          onMouseDown={handleStageMouseDown}
          onMouseMove={handleStageMouseMove}
          onMouseLeave={() => setCursorImagePos(null)}
        >
          <Layer>
            <KonvaImage image={image} width={imageWidth} height={imageHeight} />
            {showCrosshair && (
              <>
                <Line
                  points={[0, cursorImagePos.y, imageWidth, cursorImagePos.y]}
                  stroke="rgba(255, 0, 0, 0.8)"
                  strokeWidth={1 / effectiveScale}
                  dash={[4 / effectiveScale, 4 / effectiveScale]}
                  listening={false}
                />
                <Line
                  points={[cursorImagePos.x, 0, cursorImagePos.x, imageHeight]}
                  stroke="rgba(255, 0, 0, 0.8)"
                  strokeWidth={1 / effectiveScale}
                  dash={[4 / effectiveScale, 4 / effectiveScale]}
                  listening={false}
                />
              </>
            )}
            {boxes.map((box) => {
              const isSelected = selectedBoxIds.includes(box.id)
              const isGroupDrag = isSelected && selectedBoxIds.length > 1
              const typeColor = TYPE_COLOR[box.block_type ?? 'guiding']
              return (
                <Rect
                  key={box.id}
                  ref={(node) => {
                    if (node) {
                      boxNodeRefs.current.set(box.id, node)
                    } else {
                      boxNodeRefs.current.delete(box.id)
                    }
                  }}
                  x={box.x}
                  y={box.y}
                  width={box.w}
                  height={box.h}
                  opacity={boxesVisible ? 1 : 0}
                  stroke={typeColor}
                  strokeWidth={(isSelected ? 4 : 2) / effectiveScale}
                  // 選択中のみ塗りを付けて強調する。塗りがあるとヒット領域が内部まで
                  // 広がるため，選択済みBBoxは内部ドラッグでも移動できるようになる。
                  fill={isSelected ? `${typeColor}26` : undefined}
                  dash={isSelected && selectedBoxIds.length > 1 ? [6 / effectiveScale, 3 / effectiveScale] : undefined}
                  draggable={!isPanning}
                  onClick={(e) => {
                    if (e.evt.metaKey || e.evt.ctrlKey) {
                      onToggleSelect(box.id)
                    } else {
                      onSelectSingle(box.id)
                    }
                  }}
                  onTap={() => onSelectSingle(box.id)}
                  onDragStart={(e) => {
                    groupDragStartRef.current = { x: e.target.x(), y: e.target.y() }
                  }}
                  onDragMove={(e) => {
                    const start = groupDragStartRef.current
                    if (!start) return
                    const movingIds = isGroupDrag ? selectedBoxIds : [box.id]
                    const movingBoxes = movingIds
                      .map((id) => boxes.find((b) => b.id === id))
                      .filter((b): b is Box => b !== undefined)
                    const rawDelta = { dx: e.target.x() - start.x, dy: e.target.y() - start.y }
                    const { dx, dy } = clampGroupDelta(movingBoxes, rawDelta, {
                      width: imageWidth,
                      height: imageHeight,
                    })
                    // 画像端に達したら、ドラッグ中のリーダー自身の見た目も即座にそこで止める。
                    if (dx !== rawDelta.dx || dy !== rawDelta.dy) {
                      e.target.position({ x: box.x + dx, y: box.y + dy })
                    }
                    // ドラッグ中のリーダー自身のラベルドットも一緒に追従させる。
                    const leaderDots = dotGroupRefs.current.get(box.id)
                    leaderDots?.position({ x: box.x + dx, y: box.y + dy })
                    // 他の選択中BBox（枠・ラベルドットとも）は、Stageのパンと同様にKonvaノードを
                    // 直接動かしてReactの再レンダーを介さずに追従させる（ドラッグ中の見た目のみ）。
                    for (const otherId of movingIds) {
                      if (otherId === box.id) continue
                      const otherBox = boxes.find((b) => b.id === otherId)
                      const node = boxNodeRefs.current.get(otherId)
                      const dots = dotGroupRefs.current.get(otherId)
                      if (otherBox && node) {
                        node.x(otherBox.x + dx)
                        node.y(otherBox.y + dy)
                      }
                      if (otherBox && dots) {
                        dots.position({ x: otherBox.x + dx, y: otherBox.y + dy })
                      }
                    }
                    e.target.getLayer()?.batchDraw()
                  }}
                  onDragEnd={(e) => {
                    const start = groupDragStartRef.current
                    const movingIds = isGroupDrag ? selectedBoxIds : [box.id]
                    const movingBoxes = movingIds
                      .map((id) => boxes.find((b) => b.id === id))
                      .filter((b): b is Box => b !== undefined)
                    const rawDelta = {
                      dx: e.target.x() - (start?.x ?? box.x),
                      dy: e.target.y() - (start?.y ?? box.y),
                    }
                    const { dx, dy } = clampGroupDelta(movingBoxes, rawDelta, {
                      width: imageWidth,
                      height: imageHeight,
                    })
                    if (isGroupDrag) {
                      const updates = movingBoxes.map((target) => ({
                        boxId: target.id,
                        before: { x: target.x, y: target.y, w: target.w, h: target.h },
                        after: { x: target.x + dx, y: target.y + dy, w: target.w, h: target.h },
                      }))
                      onMoveMultiple(updates)
                    } else {
                      onUpdateBox(
                        box.id,
                        { x: box.x, y: box.y, w: box.w, h: box.h },
                        { x: box.x + dx, y: box.y + dy, w: box.w, h: box.h },
                      )
                    }
                    groupDragStartRef.current = null
                  }}
                  onTransform={(e) => {
                    // リサイズ中（特に反対側のハンドルを越える反転を伴う場合）、BBoxの左上頂点が
                    // ライブに動くため、ラベルドットもそれに合わせて追従させる。
                    const live = normalizedNodeRect(e.target as Konva.Rect)
                    dotGroupRefs.current.get(box.id)?.position({ x: live.x, y: live.y })
                  }}
                  onTransformEnd={(e) => {
                    const node = e.target as Konva.Rect
                    // 反転（負のscale）を正規化した、常に非負の幅・高さを持つ矩形にする。
                    const rawAfter = normalizedNodeRect(node)
                    node.scaleX(1)
                    node.scaleY(1)
                    const after = clampRectToBounds(rawAfter, { width: imageWidth, height: imageHeight })
                    // 画像端を越えて伸ばした場合、サーバー往復を待たずに即座に端へスナップさせる。
                    node.position({ x: after.x, y: after.y })
                    node.width(after.w)
                    node.height(after.h)
                    dotGroupRefs.current.get(box.id)?.position({ x: after.x, y: after.y })
                    onUpdateBox(box.id, { x: box.x, y: box.y, w: box.w, h: box.h }, after)
                  }}
                />
              )
            })}
            {boxes.map((box) => (
              // 劣化ラベルはBBox左上内側のドット列（パネルと同色）で表現する。
              // 固定サイズ（ズーム非依存）。種別は枠線色で表現済みなので文字は出さない。
              <Group
                key={`dots-${box.id}`}
                ref={(node) => {
                  if (node) {
                    dotGroupRefs.current.set(box.id, node)
                  } else {
                    dotGroupRefs.current.delete(box.id)
                  }
                }}
                x={box.x}
                y={box.y}
                scaleX={1 / effectiveScale}
                scaleY={1 / effectiveScale}
                opacity={boxesVisible ? 1 : 0}
                listening={false}
              >
                {deteriorationColors(box.deteriorations).map((color, i) => (
                  <Circle
                    key={color}
                    x={11 + i * 14}
                    y={11}
                    radius={5}
                    fill={color}
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                ))}
              </Group>
            ))}
            {drawingRect && (
              <Rect
                x={drawingRect.x}
                y={drawingRect.y}
                width={drawingRect.w}
                height={drawingRect.h}
                stroke="#3b82f6"
                strokeWidth={2 / effectiveScale}
                dash={[4 / effectiveScale, 4 / effectiveScale]}
              />
            )}
            {selectionRect && (
              <Rect
                x={selectionRect.x}
                y={selectionRect.y}
                width={selectionRect.w}
                height={selectionRect.h}
                stroke="#a855f7"
                fill="rgba(168, 85, 247, 0.1)"
                strokeWidth={1 / effectiveScale}
                dash={[4 / effectiveScale, 4 / effectiveScale]}
              />
            )}
            {/* keepRatio はKonvaの既定でtrueだが、BBoxは幅・高さを独立に調整する必要があるため無効化する。
                ignoreStroke を有効にし、選択時に太くなるstrokeWidthをバウンディングボックス計算から除外する
                （既定では含まれてしまい、反対側の頂点がリサイズ時にわずかにずれる原因になっていた）。 */}
            <Transformer
              ref={transformerRef}
              rotateEnabled={false}
              keepRatio={false}
              ignoreStroke
              boundBoxFunc={transformerBoundBoxFunc}
            />
          </Layer>
        </Stage>
      )}

      <Loupe image={image} cursorImagePos={cursorImagePos} visible={loupeEnabled} />
    </div>
  )
}
