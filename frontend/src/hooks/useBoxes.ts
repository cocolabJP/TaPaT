import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { createBox, deleteBox, fetchBoxes, updateBox, updateDeteriorations, updateImageStatus } from '../api/images'
import type { BoxCreateInput, BoxUpdateInput, Deterioration } from '../types/box'
import type { ImageStatus } from '../types/project'

function boxesQueryKey(imageId: number) {
  return ['boxes', imageId]
}

export function useBoxes(imageId: number) {
  return useQuery({
    queryKey: boxesQueryKey(imageId),
    queryFn: () => fetchBoxes(imageId),
  })
}

export function useCreateBox(imageId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BoxCreateInput) => createBox(imageId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: boxesQueryKey(imageId) })
      // Any box edit can flip the image status (unannotated/done -> in_progress),
      // which is embedded in the project detail response, so refetch that too.
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

export function useUpdateBox(imageId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ boxId, input }: { boxId: number; input: BoxUpdateInput }) => updateBox(boxId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: boxesQueryKey(imageId) })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

export function useDeleteBox(imageId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (boxId: number) => deleteBox(boxId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: boxesQueryKey(imageId) })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

export function useUpdateDeteriorations(imageId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ boxId, deteriorations }: { boxId: number; deteriorations: Deterioration[] }) =>
      updateDeteriorations(boxId, deteriorations),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: boxesQueryKey(imageId) })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

export function useUpdateImageStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ imageId, status }: { imageId: number; status: ImageStatus }) =>
      updateImageStatus(imageId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}
