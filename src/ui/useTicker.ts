import { useSyncExternalStore } from 'react'
import { engine } from '../audio/instance'

/**
 * Relógio partilhado: um único requestAnimationFrame, ativo só enquanto há áudio a tocar.
 * Só os componentes que mostram tempo/progresso o usam (não re-renderiza a app toda).
 */
let frame = 0
let rafId = 0
const subs = new Set<() => void>()

function loop() {
  frame++
  subs.forEach((fn) => fn())
  rafId = engine.isAnyPlaying() && subs.size > 0 ? requestAnimationFrame(loop) : 0
}

function ensureRunning() {
  if (!rafId && subs.size) rafId = requestAnimationFrame(loop)
}
engine.subscribe(ensureRunning)

function subscribe(fn: () => void) {
  subs.add(fn)
  ensureRunning()
  return () => {
    subs.delete(fn)
  }
}

export function useTicker(): number {
  return useSyncExternalStore(subscribe, () => frame)
}
