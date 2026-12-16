import { describe, expect, it } from 'vitest'
import { BufferCache } from './bufferCache'

const buf = (bytes: number) => ({ length: bytes / 4, numberOfChannels: 1 })

describe('BufferCache', () => {
  it('descarta o menos usado recentemente quando excede o orçamento', () => {
    const c = new BufferCache<ReturnType<typeof buf>>(300)
    c.set('a', buf(100)); c.set('b', buf(100)); c.set('c', buf(100))
    c.get('a') // 'a' passa a ser o mais recente
    c.set('d', buf(100))
    expect(c.has('a')).toBe(true)
    expect(c.has('b')).toBe(false)
    expect(c.usedBytes).toBe(300)
  })

  it('nunca descarta buffers presos (a tocar)', () => {
    const c = new BufferCache<ReturnType<typeof buf>>(200, (k) => k === 'a')
    c.set('a', buf(100)); c.set('b', buf(100)); c.set('c', buf(100))
    expect(c.has('a')).toBe(true)
    expect(c.has('b')).toBe(false)
    expect(c.has('c')).toBe(true)
  })

  it('hasRoomFor indica se cabe sem descartar', () => {
    const c = new BufferCache<ReturnType<typeof buf>>(200)
    c.set('a', buf(150))
    expect(c.hasRoomFor(50)).toBe(true)
    expect(c.hasRoomFor(51)).toBe(false)
  })
})
