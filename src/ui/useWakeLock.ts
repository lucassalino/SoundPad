import { useEffect, useState } from 'react'

export type WakeLockStatus = 'active' | 'unsupported' | 'inactive'

/**
 * Mantém o ecrã ligado enquanto `enabled` for verdadeiro e a app estiver visível.
 * O sistema liberta o bloqueio quando a app vai para segundo plano; é pedido de novo ao voltar.
 */
export function useWakeLock(enabled: boolean): WakeLockStatus {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const [status, setStatus] = useState<WakeLockStatus>(supported ? 'inactive' : 'unsupported')

  useEffect(() => {
    if (!supported || !enabled) return
    let sentinel: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      if (document.visibilityState !== 'visible' || sentinel) return
      try {
        sentinel = await navigator.wakeLock.request('screen')
        if (cancelled) { void sentinel.release(); return }
        setStatus('active')
        sentinel.addEventListener('release', () => { sentinel = null; if (!cancelled) setStatus('inactive') })
      } catch {
        setStatus('inactive') // ex.: modo de poupança de bateria
      }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void acquire() }
    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    // alguns browsers só autorizam após um gesto do utilizador
    window.addEventListener('pointerdown', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pointerdown', onVisible)
      void sentinel?.release()
    }
  }, [enabled, supported])

  return status
}
