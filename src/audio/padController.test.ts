import { describe, expect, it } from 'vitest'
import { PadController, type EngineLike } from './padController'
import type { PadStatus } from './engine'
import { DEFAULT_SETTINGS, type EventSettings } from '../model/types'

class FakeEngine implements EngineLike {
  status = new Map<string, PadStatus>()
  pos = new Map<string, number>()
  log: string[] = []
  getStatus(k: string) { return this.status.get(k) ?? 'idle' }
  play(k: string) { this.status.set(k, 'playing'); this.log.push(`play ${k}`) }
  pause(k: string, f = 0) { if (this.getStatus(k) === 'playing') this.status.set(k, 'paused'); this.log.push(`pause ${k} ${f}`) }
  stop(k: string) { if (this.getStatus(k) !== 'idle') this.status.set(k, 'paused'); this.pos.set(k, 0); this.log.push(`stop ${k}`) }
  pauseOthers(except: string, f: number, reset: boolean) {
    for (const [k, s] of this.status) if (k !== except && s === 'playing') { this.status.set(k, 'paused'); if (reset) this.pos.set(k, 0); this.log.push(`pauseOther ${k} ${f}`) }
  }
  unlock() {}
}

function setup(settings: Partial<EventSettings> = {}) {
  const engine = new FakeEngine()
  let t = 0
  const s = { ...DEFAULT_SETTINGS, ...settings }
  const ctl = new PadController(engine, () => s, () => t)
  return { engine, ctl, advance: (ms: number) => { t += ms } }
}

describe('PadController', () => {
  it('1º toque num pad inativo toca imediatamente', () => {
    const { engine, ctl } = setup()
    expect(ctl.tap('A')).toBe('play')
    expect(engine.getStatus('A')).toBe('playing')
    expect(ctl.selected).toBe('A')
  })

  it('toque num pad a tocar pausa com o fade configurado', () => {
    const { engine, ctl, advance } = setup({ fadeOut: 2 })
    ctl.tap('A'); advance(1000)
    expect(ctl.tap('A')).toBe('pause')
    expect(engine.log).toContain('pause A 2')
    expect(ctl.selected).toBe('A')
  })

  it('toque duplo (< 300 ms) para e volta a 00:00, fica selecionado', () => {
    const { engine, ctl, advance } = setup()
    ctl.tap('A'); advance(1000)
    ctl.tap('A'); advance(150)
    expect(ctl.tap('A')).toBe('reset')
    expect(engine.getStatus('A')).toBe('paused')
    expect(engine.pos.get('A')).toBe(0)
    expect(ctl.selected).toBe('A')
  })

  it('dois toques lentos (> 300 ms) alternam play/pause', () => {
    const { ctl, advance } = setup()
    expect(ctl.tap('A')).toBe('play'); advance(400)
    expect(ctl.tap('A')).toBe('pause'); advance(400)
    expect(ctl.tap('A')).toBe('play')
  })

  it('terceiro toque após toque duplo não conta como novo duplo', () => {
    const { ctl, advance } = setup()
    ctl.tap('A'); advance(100)
    expect(ctl.tap('A')).toBe('reset'); advance(100)
    expect(ctl.tap('A')).toBe('play')
  })

  it('modo exclusivo: tocar B para A (volta a 00:00)', () => {
    const { engine, ctl, advance } = setup({ transitionMode: 'exclusive', fadeOut: 1 })
    ctl.tap('A'); advance(500)
    ctl.tap('B')
    expect(engine.getStatus('A')).toBe('paused')
    expect(engine.pos.get('A')).toBe(0)
    expect(engine.getStatus('B')).toBe('playing')
    expect(engine.log).toContain('pauseOther A 1')
  })

  it('modo polifónico: A e B tocam em simultâneo', () => {
    const { engine, ctl, advance } = setup({ transitionMode: 'poly' })
    ctl.tap('A'); advance(500)
    ctl.tap('B')
    expect(engine.getStatus('A')).toBe('playing')
    expect(engine.getStatus('B')).toBe('playing')
    expect(ctl.selected).toBe('B')
  })

  it('toques rápidos em pads diferentes não contam como duplo', () => {
    const { engine, ctl, advance } = setup({ transitionMode: 'poly' })
    ctl.tap('A'); advance(100)
    ctl.tap('B')
    expect(engine.getStatus('A')).toBe('playing')
    expect(engine.getStatus('B')).toBe('playing')
  })

  it('tocar a seguir: avança para o próximo pad quando o selecionado acaba', () => {
    const { engine, ctl } = setup()
    ctl.tap('A')
    engine.status.set('A', 'paused') // fim natural
    expect(ctl.advance('A', 'B')).toBe(true)
    expect(ctl.selected).toBe('B')
    expect(engine.getStatus('B')).toBe('playing')
  })

  it('tocar a seguir: não avança no último pad nem se o operador escolheu outro', () => {
    const { ctl, advance } = setup({ transitionMode: 'poly' })
    ctl.tap('A')
    expect(ctl.advance('A', null)).toBe(false)
    advance(500); ctl.tap('C')
    expect(ctl.advance('A', 'B')).toBe(false)
    expect(ctl.selected).toBe('C')
  })

  it('Play/Pause e Stop do rodapé atuam no pad selecionado', () => {
    const { engine, ctl, advance } = setup()
    expect(ctl.togglePlay()).toBeNull()
    ctl.tap('A'); advance(1000)
    expect(ctl.togglePlay()).toBe('pause')
    expect(ctl.togglePlay()).toBe('play')
    ctl.stopSelected()
    expect(engine.getStatus('A')).toBe('paused')
    expect(engine.pos.get('A')).toBe(0)
  })
})
