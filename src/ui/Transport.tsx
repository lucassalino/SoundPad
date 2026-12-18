import { useState } from 'react'
import { engine } from '../audio/instance'
import { formatTime } from '../model/format'
import { FADE_OPTIONS } from '../model/types'
import { useCurrentEvent, useStore } from '../state/store'
import { IconBack10, IconFwd10, IconLoop, IconPause, IconPlay, IconSliders, IconStop } from './icons'
import { Scrubber } from './Scrubber'
import { useTicker } from './useTicker'
import type { WakeLockStatus } from './useWakeLock'

function Timeline() {
  useTicker()
  useStore((s) => s.engineVersion)
  const pad = useStore((s) => s.pads.find((p) => p.id === s.selectedId) ?? null)
  const seek = useStore((s) => s.seek)
  const [dragT, setDragT] = useState<number | null>(null)
  const autoAdvance = useCurrentEvent()?.settings.autoAdvance ?? false
  const next = useStore((s) => {
    const i = s.pads.findIndex((p) => p.id === s.selectedId)
    return i >= 0 ? s.pads[i + 1] ?? null : null
  })
  const pos = pad ? engine.getPosition(pad.id) : 0
  const dur = pad ? engine.getDuration(pad.id) ?? pad.duration : 0
  const shown = dragT ?? pos
  return (
    <div className="timeline">
      <div className="timeline-head">
        <div className="timeline-name">{pad?.name ?? 'Nenhum pad selecionado'}</div>
        {autoAdvance && pad && !pad.loop && (
          <div className="timeline-next">{next ? <>A seguir: <strong>{next.name}</strong></> : 'Última faixa'}</div>
        )}
      </div>
      <div className="timeline-row">
        <span className="t">{formatTime(shown)}</span>
        <Scrubber value={pos} max={dur} disabled={!pad} onSeek={seek} onDrag={setDragT} />
        <span className="t">-{formatTime(dur - shown)}</span>
      </div>
    </div>
  )
}

function Segmented<T extends string | number>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} role="radio" aria-checked={o.value === value}
          className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

function AudioOutputSetting() {
  const reset = useStore((s) => s.resetAudioOutput)
  const [msg, setMsg] = useState('Usa depois de ligar ou desligar um cabo ou Bluetooth.')
  return (
    <div className="setting">
      <span className="label">Saída de áudio</span>
      <button className="btn toggle" onClick={() => setMsg(reset()
        ? 'Saída reiniciada. Toca um pad para confirmar.'
        : 'Vai reiniciar assim que o som parar.')}>Reiniciar saída</button>
      <span className="small muted">{msg}</span>
    </div>
  )
}

function PlaySettings({ wakeLock }: { wakeLock: WakeLockStatus }) {
  const ev = useCurrentEvent()
  const updateSettings = useStore((s) => s.updateSettings)
  const pad = useStore((s) => s.pads.find((p) => p.id === s.selectedId) ?? null)
  const setPadLoop = useStore((s) => s.setPadLoop)
  if (!ev) return null
  const st = ev.settings
  return (
    <div className="play-settings">
      <div className="setting">
        <span className="label">Transição</span>
        <Segmented label="Modo de transição" value={st.transitionMode}
          options={[{ value: 'exclusive', label: 'Exclusivo' }, { value: 'poly', label: 'Polifónico' }]}
          onChange={(v) => void updateSettings({ transitionMode: v })} />
      </div>
      <div className="setting">
        <span className="label">Fade-out</span>
        <Segmented label="Fade-out" value={st.fadeOut}
          options={FADE_OPTIONS.map((f) => ({ value: f, label: f === 0 ? 'Não' : `${String(f).replace('.', ',')}s` }))}
          onChange={(v) => void updateSettings({ fadeOut: v })} />
      </div>
      <div className="setting">
        <span className="label">Tocar a seguir</span>
        <Segmented label="Tocar a seguir" value={st.autoAdvance ? 'on' : 'off'}
          options={[{ value: 'off', label: 'Desligado' }, { value: 'on', label: 'Ligado' }]}
          onChange={(v) => void updateSettings({ autoAdvance: v === 'on' })} />
      </div>
      <div className="setting">
        <span className="label">Loop do pad</span>
        <button className={`btn toggle ${pad?.loop ? 'on' : ''}`} disabled={!pad} aria-pressed={!!pad?.loop}
          onClick={() => pad && void setPadLoop(pad.id, !pad.loop)}>
          <IconLoop width={18} height={18} /> {pad ? (pad.loop ? 'Ligado' : 'Desligado') : 'Seleciona um pad'}
        </button>
      </div>
      <div className="setting">
        <span className="label">Volume geral</span>
        <input className="volume" type="range" min={0} max={1} step={0.01} value={st.masterVolume}
          aria-label="Volume geral"
          onChange={(e) => void updateSettings({ masterVolume: Number(e.target.value) })} />
        <span className="t small">{Math.round(st.masterVolume * 100)}%</span>
      </div>
      <AudioOutputSetting />
      <div className="setting">
        <span className="label">Ecrã ligado</span>
        <span className="small">
          {wakeLock === 'active' ? 'Ativo — o ecrã não se desliga'
            : wakeLock === 'unsupported' ? 'Não suportado neste navegador — desativa o bloqueio automático nas definições do dispositivo'
            : 'A aguardar — toca no ecrã para ativar'}
        </span>
      </div>
    </div>
  )
}

export function Transport({ wakeLock }: { wakeLock: WakeLockStatus }) {
  const ev = useCurrentEvent()
  useStore((s) => s.engineVersion)
  const selectedId = useStore((s) => s.selectedId)
  const { togglePlay, stop, skip } = useStore()
  const [open, setOpen] = useState(false)
  if (!ev) return null
  const playing = selectedId ? engine.getStatus(selectedId) === 'playing' : false
  const none = !selectedId

  return (
    <footer className={`transport ${open ? 'open' : ''}`}>
      <Timeline />
      <div className="controls">
        <button className="ctl" disabled={none} onClick={() => skip(-10)} aria-label="Recuar 10 segundos"><IconBack10 width={26} height={26} /></button>
        <button className="ctl main" disabled={none} onClick={togglePlay} aria-label={playing ? 'Pausa' : 'Tocar'}>
          {playing ? <IconPause width={30} height={30} /> : <IconPlay width={30} height={30} />}
        </button>
        <button className="ctl" disabled={none} onClick={() => skip(10)} aria-label="Avançar 10 segundos"><IconFwd10 width={26} height={26} /></button>
        <button className="ctl" disabled={none} onClick={stop} aria-label="Parar e voltar ao início"><IconStop width={22} height={22} /></button>
        <button className={`ctl ${open ? 'on' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Definições de reprodução">
          <IconSliders width={22} height={22} />
        </button>
      </div>
      {open && <PlaySettings wakeLock={wakeLock} />}
    </footer>
  )
}
