import { memo } from 'react'
import { engine } from '../audio/instance'
import { textColorFor } from '../model/color'
import { formatTime } from '../model/format'
import type { Pad } from '../model/types'
import { useStore } from '../state/store'
import { IconGrip, IconLoop, IconPause } from './icons'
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

export const PadButton = memo(function PadButton({ pad, selected, editMode, dragging, onHandleDown }: {
  pad: Pad; selected: boolean; editMode: boolean; dragging: boolean
  onHandleDown: (id: string, e: React.PointerEvent) => void
}) {
  useStore((s) => s.engineVersion) // re-render quando muda play/pausa
  const tapPad = useStore((s) => s.tapPad)
  const openPadEditor = useStore((s) => s.openPadEditor)
  const status = engine.getStatus(pad.id)
  const playing = status === 'playing'
  const live = playing || (status === 'paused' && (selected || engine.getPosition(pad.id) > 0))
  const fg = textColorFor(pad.color)

  return (
    <button
      data-pad-id={pad.id}
      className={`pad ${status} ${selected ? 'selected' : ''} ${editMode ? 'editing' : ''} ${dragging ? 'dragging' : ''}`}
      style={{ '--pad': pad.color, '--fg': fg } as React.CSSProperties}
      onPointerDown={(e) => { if (!editMode && e.button === 0) tapPad(pad.id) }}
      onClick={() => { if (editMode) openPadEditor(pad.id) }}
      onKeyDown={(e) => {
        if (editMode || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault(); tapPad(pad.id)
      }}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={editMode ? `Editar ${pad.name}` : `${pad.name}, ${playing ? 'a tocar' : status === 'paused' ? 'em pausa' : 'parado'}`}
      aria-pressed={playing}
    >
      {editMode && (
        <span className="pad-grip" aria-label="Arrastar para reordenar"
          onPointerDown={(e) => { e.stopPropagation(); onHandleDown(pad.id, e) }}
          onClick={(e) => e.stopPropagation()}>
          <IconGrip width={18} height={18} />
        </span>
      )}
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
