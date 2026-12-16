import { useRef, useState } from 'react'

/**
 * Barra de tempo arrastável. Durante o arrasto só mostra a posição;
 * o salto no áudio acontece ao largar (evita reinícios constantes do som).
 */
export function Scrubber({ value, max, disabled, onSeek, onDrag }: {
  value: number; max: number; disabled?: boolean
  onSeek: (t: number) => void; onDrag?: (t: number | null) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const shown = drag ?? value
  const pct = max > 0 ? Math.min(1, shown / max) : 0

  const at = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect()
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * max
  }
  const update = (t: number | null) => { setDrag(t); onDrag?.(t) }

  return (
    <div
      ref={ref}
      className={`scrubber ${disabled ? 'disabled' : ''} ${drag !== null ? 'dragging' : ''}`}
      role="slider" aria-label="Posição" aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(shown)}
      tabIndex={disabled ? -1 : 0}
      onPointerDown={(e) => {
        if (disabled) return
        e.currentTarget.setPointerCapture(e.pointerId)
        update(at(e.clientX))
      }}
      onPointerMove={(e) => { if (drag !== null) update(at(e.clientX)) }}
      onPointerUp={(e) => { if (drag !== null) { onSeek(at(e.clientX)); update(null) } }}
      onPointerCancel={() => update(null)}
      onKeyDown={(e) => {
        if (disabled) return
        if (e.key === 'ArrowLeft') onSeek(value - 5)
        if (e.key === 'ArrowRight') onSeek(value + 5)
      }}
    >
      <div className="track"><div className="fill" style={{ transform: `scaleX(${pct})` }} /></div>
      <div className="thumb" style={{ left: `${pct * 100}%` }} />
    </div>
  )
}
