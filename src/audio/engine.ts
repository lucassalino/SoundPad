import { BufferCache, defaultMemoryBudget } from './bufferCache'

/** Micro-fade usado em cortes "secos" (Stop, toque duplo) para evitar cliques. */
export const MICRO_FADE = 0.03
const FADE_IN = 0.008

export type PadStatus = 'idle' | 'playing' | 'paused'

interface Voice {
  source: AudioBufferSourceNode
  gain: GainNode
  startedAt: number // ctx.currentTime em que começou
  offset: number // posição no ficheiro quando começou
}

interface PadState {
  status: PadStatus
  offset: number // posição guardada quando não está a tocar
  voice: Voice | null
  fading: Voice[] // vozes antigas a desvanecer
  volume: number
  loop: boolean
}

type Loader = (key: string) => Promise<Blob | undefined>
type Listener = () => void
type EndedListener = (key: string) => void

/**
 * Motor de áudio baseado em Web Audio API.
 * Cada pad é identificado por uma chave (padId) e o áudio é obtido por um loader.
 */
export class AudioEngine {
  private _ctx!: AudioContext
  private masterVolume = 1
  private pendingReset = false
  private master!: GainNode
  private pads = new Map<string, PadState>()
  private loading = new Map<string, Promise<AudioBuffer | undefined>>()
  private cache: BufferCache
  private loader: Loader
  private listeners = new Set<Listener>()
  private endedListeners = new Set<EndedListener>()

  constructor(loader: Loader, budgetBytes = defaultMemoryBudget()) {
    this.createContext()
    this.loader = loader
    this.cache = new BufferCache(budgetBytes, (k) => this.pads.get(k)?.status === 'playing')
  }

  get ctx(): AudioContext {
    return this._ctx
  }

  private createContext() {
    // iOS: tocar mesmo com o interruptor de silêncio ligado (Safari 16.4+)
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) nav.audioSession.type = 'playback'
    this._ctx = new AudioContext({ latencyHint: 'interactive' })
    this.master = this._ctx.createGain()
    this.master.gain.value = this.masterVolume
    this.master.connect(this._ctx.destination)
  }

  /**
   * Reabre a saída de áudio para seguir o dispositivo atual (cabo, Bluetooth, altifalante).
   * No iPhone o som continua no altifalante se o cabo for ligado depois de a app arrancar;
   * criar um novo AudioContext resolve. Os áudios já descodificados são reaproveitados.
   * Se algo estiver a tocar, fica pendente e é feito quando tudo parar (nunca corta o som).
   * Devolve true se reiniciou já.
   */
  resetOutput(): boolean {
    if (this.isAnyPlaying()) {
      this.pendingReset = true
      return false
    }
    this.pendingReset = false
    for (const s of this.pads.values()) {
      for (const v of s.fading) {
        try { v.source.stop() } catch { /* já parado */ }
      }
      s.fading = []
      s.voice = null
    }
    const old = this._ctx
    this.createContext()
    void old.close().catch(() => {})
    this.emit()
    return true
  }

  get hasPendingReset() {
    return this.pendingReset
  }

  // ---------- subscrição de mudanças de estado ----------
  subscribe(fn: Listener) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  /** Chamado só quando uma faixa chega ao fim sozinha (não em pausa/stop). */
  onEnded(fn: EndedListener) {
    this.endedListeners.add(fn)
    return () => {
      this.endedListeners.delete(fn)
    }
  }

  private emit() {
    if (this.pendingReset && !this.isAnyPlaying()) {
      // espera que um eventual fade-out termine antes de reabrir a saída
      setTimeout(() => { if (this.pendingReset && !this.isAnyPlaying()) this.resetOutput() }, 3200)
    }
    this.listeners.forEach((fn) => fn())
  }

  /** Tem de ser chamado dentro de um gesto do utilizador (iOS/Chrome). */
  unlock() {
    if (this.ctx.state !== 'running') void this.ctx.resume()
  }

  setMasterVolume(v: number) {
    this.masterVolume = v
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02)
  }

  // ---------- configuração por pad ----------
  private state(key: string): PadState {
    let s = this.pads.get(key)
    if (!s) {
      s = { status: 'idle', offset: 0, voice: null, fading: [], volume: 1, loop: false }
      this.pads.set(key, s)
    }
    return s
  }

  configurePad(key: string, opts: { volume?: number; loop?: boolean }) {
    const s = this.state(key)
    if (opts.volume !== undefined) {
      s.volume = opts.volume
      s.voice?.gain.gain.setTargetAtTime(opts.volume, this.ctx.currentTime, 0.02)
    }
    if (opts.loop !== undefined) {
      s.loop = opts.loop
      if (s.voice) s.voice.source.loop = opts.loop
    }
  }

  /** Remove o pad do motor (ex.: ao fechar evento ou apagar pad). */
  releasePad(key: string) {
    this.stop(key, 0)
    this.pads.delete(key)
    this.cache.delete(key)
  }

  releaseAll() {
    for (const key of [...this.pads.keys()]) this.releasePad(key)
  }

  // ---------- carregamento ----------
  isLoaded(key: string) {
    return this.cache.has(key)
  }

  load(key: string): Promise<AudioBuffer | undefined> {
    const cached = this.cache.get(key)
    if (cached) return Promise.resolve(cached)
    let p = this.loading.get(key)
    if (!p) {
      p = (async () => {
        try {
          const blob = await this.loader(key)
          if (!blob) return undefined
          const buf = await this.ctx.decodeAudioData(await blob.arrayBuffer())
          this.cache.set(key, buf)
          return buf
        } finally {
          this.loading.delete(key)
        }
      })()
      this.loading.set(key, p)
    }
    return p
  }

  /**
   * Pré-carrega pads em sequência (para não esgotar memória de uma vez),
   * parando quando o orçamento de memória fica cheio.
   */
  async preload(keys: string[], durations?: Map<string, number>) {
    for (const key of keys) {
      if (this.cache.has(key)) continue
      const dur = durations?.get(key)
      if (dur !== undefined && !this.cache.hasRoomFor(dur * this.ctx.sampleRate * 2 * 4)) break
      try {
        await this.load(key)
      } catch {
        /* ficheiro inválido: ignora no pré-carregamento */
      }
    }
  }

  /** Descodifica um ficheiro (ex.: na importação) sem o associar a um pad. */
  async decode(blob: Blob): Promise<AudioBuffer> {
    return this.ctx.decodeAudioData(await blob.arrayBuffer())
  }

  /** Coloca um buffer já descodificado na cache (evita descodificar duas vezes). */
  putBuffer(key: string, buf: AudioBuffer) {
    this.cache.set(key, buf)
  }

  // ---------- consulta ----------
  getStatus(key: string): PadStatus {
    return this.pads.get(key)?.status ?? 'idle'
  }

  isAnyPlaying(): boolean {
    for (const s of this.pads.values()) if (s.status === 'playing') return true
    return false
  }

  getDuration(key: string): number | undefined {
    return this.cache.get(key)?.duration
  }

  getPosition(key: string): number {
    const s = this.pads.get(key)
    if (!s) return 0
    if (s.status !== 'playing' || !s.voice) return s.offset
    const dur = s.voice.source.buffer?.duration ?? 0
    let pos = s.voice.offset + (this.ctx.currentTime - s.voice.startedAt)
    if (s.loop && dur > 0) pos %= dur
    return Math.min(pos, dur)
  }

  // ---------- controlo ----------
  /** Inicia a reprodução a partir da posição guardada. */
  async play(key: string) {
    this.unlock()
    const s = this.state(key)
    if (s.status === 'playing') return
    // marca já como "a tocar" para a UI reagir sem esperar a descodificação
    s.status = 'playing'
    this.emit()
    const buf = await this.load(key)
    if (!buf || s.status !== 'playing' || s.voice) {
      if (!buf) s.status = 'idle'
      this.emit()
      return
    }
    if (s.offset >= buf.duration) s.offset = 0
    this.startVoice(key, s, buf, s.offset)
    this.emit()
  }

  /** Pausa mantendo a posição, com fade-out opcional. */
  pause(key: string, fade = 0) {
    const s = this.pads.get(key)
    if (!s || s.status !== 'playing') return
    s.offset = this.getPosition(key)
    s.status = 'paused'
    this.fadeOutVoice(s, fade)
    this.emit()
  }

  /** Para e volta a 00:00 (corte rápido com micro-fade). */
  stop(key: string, fade = MICRO_FADE) {
    const s = this.pads.get(key)
    if (!s) return
    this.fadeOutVoice(s, fade)
    // corta também vozes que ainda estavam a desvanecer
    for (const v of s.fading) this.killVoice(v, fade)
    s.fading = []
    s.offset = 0
    s.status = s.status === 'idle' ? 'idle' : 'paused'
    this.emit()
  }

  seek(key: string, time: number) {
    const s = this.state(key)
    const dur = this.getDuration(key) ?? Infinity
    const t = Math.max(0, Math.min(time, dur - 0.01))
    if (s.status === 'playing' && s.voice) {
      const buf = s.voice.source.buffer!
      this.fadeOutVoice(s, MICRO_FADE)
      this.startVoice(key, s, buf, t)
    } else {
      s.offset = t
      if (s.status === 'idle') s.status = 'paused'
    }
    this.emit()
  }

  skip(key: string, delta: number) {
    this.seek(key, this.getPosition(key) + delta)
  }

  /** Pausa todos os pads a tocar exceto `except`. */
  pauseOthers(except: string, fade: number, resetToStart: boolean) {
    for (const [key, s] of this.pads) {
      if (key === except || s.status !== 'playing') continue
      this.pause(key, fade)
      if (resetToStart) s.offset = 0
    }
  }

  // ---------- internos ----------
  private startVoice(key: string, s: PadState, buf: AudioBuffer, offset: number) {
    const now = this.ctx.currentTime
    const source = this.ctx.createBufferSource()
    source.buffer = buf
    source.loop = s.loop
    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(s.volume, now + FADE_IN)
    source.connect(gain).connect(this.master)
    const voice: Voice = { source, gain, startedAt: now, offset }
    source.onended = () => {
      if (s.voice !== voice) return
      // fim natural da faixa: volta a 00:00, pausado e selecionado
      s.voice = null
      s.offset = 0
      s.status = 'paused'
      this.emit()
      this.endedListeners.forEach((fn) => fn(key))
    }
    source.start(now, offset)
    s.voice = voice
    s.offset = offset
  }

  private fadeOutVoice(s: PadState, fade: number) {
    const v = s.voice
    if (!v) return
    s.voice = null
    s.fading.push(v)
    this.killVoice(v, Math.max(fade, MICRO_FADE), () => {
      s.fading = s.fading.filter((x) => x !== v)
    })
  }

  private killVoice(v: Voice, fade: number, done?: () => void) {
    const now = this.ctx.currentTime
    const g = v.gain.gain
    g.cancelScheduledValues(now)
    g.setValueAtTime(g.value, now)
    g.linearRampToValueAtTime(0, now + fade)
    v.source.onended = () => {
      v.source.disconnect()
      v.gain.disconnect()
      done?.()
    }
    try {
      v.source.stop(now + fade + 0.01)
    } catch {
      /* já parado */
    }
  }
}
