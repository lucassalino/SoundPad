import { memo } from 'react'
import { engine } from '../audio/instance'
import { textColorFor } from '../model/color'
import { formatTime } from '../model/format'
import type { Pad } from '../model/types'
import { useStore } from '../state/store'
import { IconLoop, IconPause } from './icons'
import { useTicker } from './useTicker'

/** Tempo e barra de progresso: único pedaço do pad que se atualiza a cada frame. */
function PadProgress({ pad, live }: { pad: Pad; live: boolean }) {
  useTicker()
  const pos = engine.getPosition(pad.id)
  const dur = engine.getDuration(pad.id) ?? pad.duration
  if (!live) return <span className="pad-time">{formatTime(dur)}</span>
  return (
    <>
      <span className="pad-time">-{formatTime(dur - pos)}</span>
      <span className="pad-bar" style={{ transform: `scaleX(${dur ? pos / dur : 0})` }} />
    </>
  )
}

export const PadButton = memo(function PadButton({ pad, selected }: { pad: Pad; selected: boolean }) {
  useStore((s) => s.engineVersion) // re-render quando muda play/pausa
  const tapPad = useStore((s) => s.tapPad)
  const status = engine.getStatus(pad.id)
  const playing = status === 'playing'
  const live = playing || (status === 'paused' && (selected || engine.getPosition(pad.id) > 0))
  const fg = textColorFor(pad.color)

  return (
    <button
      className={`pad ${status} ${selected ? 'selected' : ''}`}
      style={{ '--pad': pad.color, '--fg': fg } as React.CSSProperties}
      onPointerDown={(e) => { if (e.button === 0) tapPad(pad.id) }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapPad(pad.id) } }}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={`${pad.name}, ${playing ? 'a tocar' : status === 'paused' ? 'em pausa' : 'parado'}`}
      aria-pressed={playing}
    >
      <span className="pad-name">{pad.name}</span>
      <span className="pad-meta">
        <span className="pad-icons">
          {playing && <span className="eq" aria-hidden><i /><i /><i /></span>}
          {status === 'paused' && selected && <IconPause width={16} height={16} />}
          {pad.loop && <IconLoop width={15} height={15} />}
        </span>
        <PadProgress pad={pad} live={live} />
      </span>
    </button>
  )
})
