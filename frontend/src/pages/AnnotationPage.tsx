import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { imageFileUrl } from '../api/images'
import { AnnotationCanvas } from '../components/annotation/AnnotationCanvas'
import { DeteriorationPanel } from '../components/annotation/DeteriorationPanel'
import { Header } from '../components/Header'
import { ImageGallery } from '../components/annotation/ImageGallery'
import { ShortcutHelpOverlay } from '../components/annotation/ShortcutHelpOverlay'
import { StatusHud } from '../components/annotation/StatusHud'
import { TypePanel } from '../components/annotation/TypePanel'
import { t } from '../i18n'
import { useAnnotationState } from '../hooks/useAnnotationState'
import { useBoxes, useUpdateImageStatus } from '../hooks/useBoxes'
import { useProject } from '../hooks/useProjects'
import { findNextPendingImageId } from '../lib/imageNavigation'

export function AnnotationPage() {
  const { projectId, imageId } = useParams<{ projectId: string; imageId: string }>()
  const projectIdNum = Number(projectId)
  const imageIdNum = Number(imageId)
  const navigate = useNavigate()

  const { data: project, isLoading: isProjectLoading, isError: isProjectError, error: projectError } =
    useProject(projectIdNum)
  const { data: boxes, isLoading: isBoxesLoading, isError: isBoxesError, error: boxesError } =
    useBoxes(imageIdNum)
  const updateStatusMutation = useUpdateImageStatus()

  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [zoomScale, setZoomScale] = useState(1)
  const [loupeEnabled, setLoupeEnabled] = useState(false)
  const [resetToken, setResetToken] = useState(0)

  const annotation = useAnnotationState(imageIdNum, boxes ?? [], { keyboardDisabled: isHelpOpen })

  const currentImage = project?.images.find((image) => image.id === imageIdNum) ?? null

  // 画像を切り替えたらビューを初期状態に戻す。
  useEffect(() => {
    setZoomScale(1)
    setResetToken((token) => token + 1)
  }, [imageIdNum])

  const resetView = useCallback(() => {
    setZoomScale(1)
    setResetToken((token) => token + 1)
  }, [])

  // Enter: 現画像を done にして次の未完了画像へ。既に done なら遷移のみ行う。
  const completeAndAdvance = useCallback(() => {
    if (!project || !currentImage) return
    if (currentImage.status !== 'done') {
      updateStatusMutation.mutate({ imageId: imageIdNum, status: 'done' })
    }
    const nextImageId = findNextPendingImageId(project.images, imageIdNum)
    if (nextImageId !== null) {
      navigate(`/projects/${projectIdNum}/images/${nextImageId}`)
    }
  }, [project, currentImage, imageIdNum, projectIdNum, navigate, updateStatusMutation])

  // HUDの完了ボタンはトグル: done の画像は作業中に戻す（遷移はしない）。
  const toggleDone = useCallback(() => {
    if (!currentImage) return
    if (currentImage.status === 'done') {
      updateStatusMutation.mutate({ imageId: imageIdNum, status: 'in_progress' })
    } else {
      completeAndAdvance()
    }
  }, [currentImage, imageIdNum, updateStatusMutation, completeAndAdvance])

  useEffect(() => {
    function handlePageKeys(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return

      if (e.key === '?') {
        e.preventDefault()
        setIsHelpOpen((open) => !open)
        return
      }
      if (e.key === 'Escape' && isHelpOpen) {
        setIsHelpOpen(false)
        return
      }
      if (isHelpOpen) return

      if (e.key === 'Enter') {
        e.preventDefault()
        completeAndAdvance()
        return
      }

      if (!project) return
      const index = project.images.findIndex((image) => image.id === imageIdNum)
      if (index === -1) return

      if (e.key === 'ArrowLeft' && index > 0) {
        navigate(`/projects/${projectIdNum}/images/${project.images[index - 1].id}`)
      } else if (e.key === 'ArrowRight' && index < project.images.length - 1) {
        navigate(`/projects/${projectIdNum}/images/${project.images[index + 1].id}`)
      }
    }

    window.addEventListener('keydown', handlePageKeys)
    return () => window.removeEventListener('keydown', handlePageKeys)
  }, [project, imageIdNum, projectIdNum, navigate, isHelpOpen, completeAndAdvance])

  if (isProjectLoading || isBoxesLoading) {
    return <p className="p-6 text-gray-500">{t.common.loading}</p>
  }

  if (isProjectError) {
    return <p className="p-6 text-red-600">{projectError.message}</p>
  }

  if (isBoxesError) {
    return <p className="p-6 text-red-600">{boxesError.message}</p>
  }

  if (!project || !currentImage) {
    return <p className="p-6 text-red-600">{t.annotationPage.imageNotFound}</p>
  }

  const imageIndex = project.images.findIndex((image) => image.id === imageIdNum)
  const doneCount = project.images.filter((image) => image.status === 'done').length

  return (
    <div className="flex h-screen flex-col">
      <Header
        breadcrumbs={[
          { label: 'Projects', to: '/' },
          { label: project.name, to: `/projects/${projectIdNum}` },
          { label: currentImage.filename },
        ]}
      />

      <StatusHud
        imageIndex={imageIndex + 1}
        imageTotal={project.images.length}
        doneCount={doneCount}
        zoomScale={zoomScale}
        loupeEnabled={loupeEnabled}
        isDone={currentImage.status === 'done'}
        canUndo={annotation.canUndo}
        canRedo={annotation.canRedo}
        boxesVisible={annotation.boxesVisible}
        onResetView={resetView}
        onToggleLoupe={() => setLoupeEnabled((v) => !v)}
        onToggleBoxesVisible={annotation.toggleBoxesVisible}
        onUndo={() => annotation.undo()}
        onRedo={() => annotation.redo()}
        onToggleDone={toggleDone}
        onShowHelp={() => setIsHelpOpen(true)}
      />

      <div className="flex flex-1 flex-col gap-4 overflow-hidden p-4 sm:flex-row">
        <aside className="w-full flex-shrink-0 sm:w-48">
          <ImageGallery projectId={projectIdNum} images={project.images} currentImageId={imageIdNum} />
        </aside>

        <main className="flex-1 overflow-auto">
          <AnnotationCanvas
            imageUrl={imageFileUrl(imageIdNum)}
            imageWidth={currentImage.width ?? 0}
            imageHeight={currentImage.height ?? 0}
            boxes={boxes ?? []}
            boxesVisible={annotation.boxesVisible}
            selectedBoxIds={annotation.selectedBoxIds}
            zoomScale={zoomScale}
            onZoomScaleChange={setZoomScale}
            loupeEnabled={loupeEnabled}
            resetToken={resetToken}
            onSelectSingle={annotation.selectSingle}
            onToggleSelect={annotation.toggleSelect}
            onSelectAdd={annotation.selectAdd}
            onCreateBox={(rect) => annotation.createBox(rect)}
            onUpdateBox={(boxId, before, after) => annotation.moveOrResizeBox(boxId, before, after)}
            onMoveMultiple={(updates) => annotation.moveSelectedBoxes(updates)}
          />
        </main>

        <aside className="w-full flex-shrink-0 space-y-6 sm:w-56">
          <TypePanel value={annotation.currentType} onChange={annotation.setType} />
          <DeteriorationPanel
            value={annotation.currentDeteriorations}
            onToggle={annotation.toggleDeterioration}
          />
        </aside>
      </div>

      {isHelpOpen && <ShortcutHelpOverlay onClose={() => setIsHelpOpen(false)} />}
    </div>
  )
}
