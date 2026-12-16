import type { EventSettings } from '../model/types'
import type { PadStatus } from './engine'

export const DOUBLE_TAP_MS = 300

/** Parte do motor de que o controlador precisa (facilita testes). */
export interface EngineLike {
  getStatus(key: string): PadStatus
  play(key: string): unknown
  pause(key: string, fade?: number): void
  stop(key: string, fade?: number): void
  pauseOthers(except: string, fade: number, resetToStart: boolean): void
  unlock(): void
}

export type TapAction = 'play' | 'pause' | 'reset'

/**
 * Máquina de estados dos toques nos pads (secção 5 da especificação):
 * - 1º toque em pad inativo/pausado → toca de imediato
 * - 1º toque em pad a tocar → pausa (com o fade configurado)
 * - toque duplo (< 300 ms) → para, volta a 00:00, fica pausado e selecionado
 * - toque noutro pad → depende do modo (exclusivo ou polifónico)
 * O 1º toque nunca espera pelo 2º, para não haver latência.
 */
export class PadController {
  selected: string | null = null
  private lastTap: { key: string; t: number } | null = null
  private engine: EngineLike
  private getSettings: () => EventSettings
  private now: () => number

  constructor(engine: EngineLike, getSettings: () => EventSettings, now: () => number = () => performance.now()) {
    this.engine = engine
    this.getSettings = getSettings
    this.now = now
  }

  tap(key: string): TapAction {
    this.engine.unlock()
    const t = this.now()
    const { fadeOut, transitionMode } = this.getSettings()
    const isDouble = this.lastTap?.key === key && t - this.lastTap.t < DOUBLE_TAP_MS
    this.selected = key

    if (isDouble) {
      this.lastTap = null
      this.engine.stop(key)
      return 'reset'
    }
    this.lastTap = { key, t }

    if (this.engine.getStatus(key) === 'playing') {
      this.engine.pause(key, fadeOut)
      return 'pause'
    }
    if (transitionMode === 'exclusive') this.engine.pauseOthers(key, fadeOut, true)
    void this.engine.play(key)
    return 'play'
  }

  /** Play/Pause do rodapé: atua sobre o pad selecionado. */
  togglePlay(): TapAction | null {
    if (!this.selected) return null
    const key = this.selected
    this.lastTap = null
    this.engine.unlock()
    const { fadeOut, transitionMode } = this.getSettings()
    if (this.engine.getStatus(key) === 'playing') {
      this.engine.pause(key, fadeOut)
      return 'pause'
    }
    if (transitionMode === 'exclusive') this.engine.pauseOthers(key, fadeOut, true)
    void this.engine.play(key)
    return 'play'
  }

  /**
   * "Tocar a seguir": quando `endedKey` acaba sozinho, seleciona e toca `nextKey`.
   * Só avança se o pad que acabou ainda é o selecionado (o operador não escolheu outro entretanto).
   */
  advance(endedKey: string, nextKey: string | null): boolean {
    if (!nextKey || this.selected !== endedKey) return false
    this.selected = nextKey
    this.lastTap = null
    const { fadeOut, transitionMode } = this.getSettings()
    if (transitionMode === 'exclusive') this.engine.pauseOthers(nextKey, fadeOut, true)
    void this.engine.play(nextKey)
    return true
  }

  /** Stop do rodapé: volta a 00:00 e pausa. */
  stopSelected() {
    if (this.selected) this.engine.stop(this.selected)
  }
}
