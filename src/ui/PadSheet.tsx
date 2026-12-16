import { useState } from 'react'
import { textColorFor } from '../model/color'
import { PAD_COLORS, formatTime } from '../model/format'
import { useStore } from '../state/store'
import { IconClose, IconLoop } from './icons'

/** Editor de um pad: nome, cor, volume, loop e apagar. As alterações gravam-se de imediato. */
export function PadSheet({ padId }: { padId: string }) {
  const pad = useStore((s) => s.pads.find((p) => p.id === padId))
  const { updatePad, deletePad, openPadEditor } = useStore()
  const [name, setName] = useState(pad?.name ?? '')
  const [confirm, setConfirm] = useState(false)
  if (!pad) return null
  const close = () => {
    const n = name.trim()
    if (n && n !== pad.name) void updatePad(pad.id, { name: n })
    openPadEditor(null)
  }

  return (
    <div className="sheet-backdrop" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="sheet" role="dialog" aria-label={`Editar ${pad.name}`}>
        <div className="sheet-head">
          <h2>Editar pad</h2>
          <button className="btn icon ghost" onClick={close} aria-label="Fechar"><IconClose /></button>
        </div>

        <div className="pad-preview" style={{ background: pad.color, color: textColorFor(pad.color) }}>
          <strong>{name || pad.name}</strong>
          <span>{formatTime(pad.duration)}</span>
        </div>

        <label className="field">
          <span className="label">Nome</span>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => { const n = name.trim(); if (n && n !== pad.name) void updatePad(pad.id, { name: n }) }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} maxLength={60} />
        </label>

        <div className="field">
          <span className="label">Cor</span>
          <div className="swatches" role="radiogroup" aria-label="Cor">
            {PAD_COLORS.map((c) => (
              <button key={c} role="radio" aria-checked={c === pad.color} aria-label={c}
                className={`swatch ${c === pad.color ? 'on' : ''}`} style={{ background: c }}
                onClick={() => void updatePad(pad.id, { color: c })} />
            ))}
          </div>
        </div>

        <label className="field">
          <span className="label">Volume <span className="muted">{Math.round(pad.volume * 100)}%</span></span>
          <input className="volume" type="range" min={0} max={1} step={0.01} value={pad.volume}
            onChange={(e) => void updatePad(pad.id, { volume: Number(e.target.value) })} />
        </label>

        <div className="field row-between">
          <span className="label">Loop contínuo</span>
          <button className={`btn toggle ${pad.loop ? 'on' : ''}`} aria-pressed={pad.loop}
            onClick={() => void updatePad(pad.id, { loop: !pad.loop })}>
            <IconLoop width={18} height={18} /> {pad.loop ? 'Ligado' : 'Desligado'}
          </button>
        </div>

        <button className={`btn wide ${confirm ? 'danger-solid' : 'danger'}`}
          onClick={() => (confirm ? void deletePad(pad.id) : setConfirm(true))}>
          {confirm ? 'Tocar de novo para apagar' : 'Apagar pad'}
        </button>
      </div>
    </div>
  )
}
