export type BlockType = 'guiding' | 'warning'

export type Deterioration = 'cracked' | 'dirty' | 'faded' | 'melting' | 'normal' | 'worn-out'

export type Box = {
  id: number
  image_id: number
  x: number
  y: number
  w: number
  h: number
  block_type: BlockType | null
  deteriorations: Deterioration[]
  created_at: string
  updated_at: string
}

export type BoxCreateInput = {
  x: number
  y: number
  w: number
  h: number
  block_type: BlockType
  deteriorations: Deterioration[]
}

export type BoxUpdateInput = {
  x?: number
  y?: number
  w?: number
  h?: number
  block_type?: BlockType
}
