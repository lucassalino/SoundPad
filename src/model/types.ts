export type TransitionMode = 'exclusive' | 'poly'

export const FADE_OPTIONS = [0, 0.5, 1, 2, 3] as const
export type FadeSeconds = (typeof FADE_OPTIONS)[number]

export interface EventSettings {
  transitionMode: TransitionMode
  fadeOut: FadeSeconds
  masterVolume: number // 0..1
  /** Quando uma faixa acaba sozinha, toca o pad seguinte da grelha. */
  autoAdvance?: boolean
}

export interface SoundEvent {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  settings: EventSettings
}

export interface Pad {
  id: string
  eventId: string
  name: string
  color: string
  fileId: string
  duration: number // segundos
  position: number // índice na grelha
  volume: number // 0..1
  loop: boolean
}

export interface StoredFile {
  id: string
  blob: Blob
  name: string
  type: string
  size: number
}

export const DEFAULT_SETTINGS: EventSettings = {
  transitionMode: 'exclusive',
  fadeOut: 1,
  masterVolume: 1,
  autoAdvance: false,
}
