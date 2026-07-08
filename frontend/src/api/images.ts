import type { Box, BoxCreateInput, BoxUpdateInput, Deterioration } from '../types/box'
import type { ImageItem, ImageStatus } from '../types/project'

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json()
    return body.detail ?? response.statusText
  } catch {
    return response.statusText
  }
}

export function imageFileUrl(imageId: number): string {
  return `/api/images/${imageId}/file`
}

export async function updateImageStatus(imageId: number, status: ImageStatus): Promise<ImageItem> {
  const response = await fetch(`/api/images/${imageId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function fetchBoxes(imageId: number): Promise<Box[]> {
  const response = await fetch(`/api/images/${imageId}/boxes`)
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function createBox(imageId: number, input: BoxCreateInput): Promise<Box> {
  const response = await fetch(`/api/images/${imageId}/boxes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function updateBox(boxId: number, input: BoxUpdateInput): Promise<Box> {
  const response = await fetch(`/api/boxes/${boxId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function deleteBox(boxId: number): Promise<void> {
  const response = await fetch(`/api/boxes/${boxId}`, { method: 'DELETE' })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
}

export async function updateDeteriorations(boxId: number, deteriorations: Deterioration[]): Promise<Box> {
  const response = await fetch(`/api/boxes/${boxId}/deteriorations`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deteriorations }),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}
