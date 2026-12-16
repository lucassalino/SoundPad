/**
 * Cache LRU de AudioBuffers descodificados, limitada por memória.
 * Um buffer ocupa length * canais * 4 bytes (float32): ~85 MB por 4 min estéreo.
 * Buffers "presos" (a tocar) nunca são descartados.
 */
export interface Sized {
  length: number
  numberOfChannels: number
}

export const bufferBytes = (b: Sized) => b.length * b.numberOfChannels * 4

export class BufferCache<B extends Sized = AudioBuffer> {
  private map = new Map<string, B>() // ordem de inserção = ordem LRU
  private bytes = 0
  private budget: number
  private isPinned: (key: string) => boolean

  constructor(budgetBytes: number, isPinned: (key: string) => boolean = () => false) {
    this.budget = budgetBytes
    this.isPinned = isPinned
  }

  get(key: string): B | undefined {
    const b = this.map.get(key)
    if (b) {
      this.map.delete(key)
      this.map.set(key, b)
    }
    return b
  }

  has(key: string) {
    return this.map.has(key)
  }

  set(key: string, buffer: B) {
    const old = this.map.get(key)
    if (old) {
      this.bytes -= bufferBytes(old)
      this.map.delete(key)
    }
    this.map.set(key, buffer)
    this.bytes += bufferBytes(buffer)
    this.evict(key)
  }

  delete(key: string) {
    const b = this.map.get(key)
    if (!b) return
    this.bytes -= bufferBytes(b)
    this.map.delete(key)
  }

  /** True se ainda há espaço para mais `extra` bytes sem descartar nada. */
  hasRoomFor(extra: number) {
    return this.bytes + extra <= this.budget
  }

  get usedBytes() {
    return this.bytes
  }

  private evict(keep: string) {
    for (const key of this.map.keys()) {
      if (this.bytes <= this.budget) return
      if (key === keep || this.isPinned(key)) continue
      this.delete(key)
    }
  }
}

/** Orçamento de memória para áudio, conforme o dispositivo. */
export function defaultMemoryBudget(): number {
  const MB = 1024 * 1024
  const ua = navigator.userAgent
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document)
  const deviceGB = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  if (isIOS) return 350 * MB
  if (deviceGB !== undefined) return Math.min(1200, Math.max(250, deviceGB * 120)) * MB
  return 800 * MB
}
