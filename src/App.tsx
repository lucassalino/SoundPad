/**
 * Interface de TESTE da Fase 1 — serve para validar o motor de áudio,
 * a máquina de estados dos toques e o armazenamento local.
 * A interface final (Fase 3) substitui este ficheiro.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { engine } from './audio/instance'
import { PadController } from './audio/padController'
import * as repo from './db/repo'
import { FADE_OPTIONS, type EventSettings, type Pad, type SoundEvent } from './model/types'
import { PAD_COLORS, cleanFileName, formatTime } from './model/format'

function useAnimationFrame(active: boolean) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    let id = 0
    const loop = () => { setTick((t) => t + 1); id = requestAnimationFrame(loop) }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [active])
}

export default function App() {
  const [events, setEvents] = useState<SoundEvent[]>([])
  const [current, setCurrent] = useState<SoundEvent | null>(null)
  const [pads, setPads] = useState<Pad[]>([])
  const [busy, setBusy] = useState('')
  const [, force] = useState(0)
  const settingsRef = useRef<EventSettings | null>(null)
  useEffect(() => { settingsRef.current = current?.settings ?? null }, [current])

  const ctl = useMemo(() => new PadController(engine, () => settingsRef.current!), [])

  // Carrega os eventos guardados localmente ao abrir a app
  useEffect(() => {
    void repo.listEvents().then((evs) => { setEvents(evs); if (evs[0]) setCurrent(evs[0]) })
    return engine.subscribe(() => force((n) => n + 1))
  }, [])

  // Ao trocar de evento: liberta o áudio anterior e pré-carrega o novo
  useEffect(() => {
    engine.releaseAll()
    ctl.selected = null
    if (!current) { setPads([]); return }
    engine.setMasterVolume(current.settings.masterVolume)
    void repo.listPads(current.id).then((list) => {
      setPads(list)
      list.forEach((p) => engine.configurePad(p.id, { volume: p.volume, loop: p.loop }))
      void engine.preload(list.map((p) => p.id), new Map(list.map((p) => [p.id, p.duration])))
    })
  }, [current?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const anyPlaying = pads.some((p) => engine.getStatus(p.id) === 'playing')
  useAnimationFrame(anyPlaying)

  const newEvent = async () => {
    const name = prompt('Nome do evento', 'Novo evento')
    if (!name) return
    const ev = await repo.createEvent(name)
    setEvents((e) => [ev, ...e])
    setCurrent(ev)
  }

  const changeSettings = async (s: Partial<EventSettings>) => {
    if (!current) return
    await repo.updateEventSettings(current.id, s)
    const updated = { ...current, settings: { ...current.settings, ...s } }
    setCurrent(updated)
    setEvents((evs) => evs.map((e) => (e.id === updated.id ? updated : e)))
    if (s.masterVolume !== undefined) engine.setMasterVolume(s.masterVolume)
  }

  const importFiles = async (files: FileList | null) => {
    if (!current || !files?.length) return
    engine.unlock()
    const added: Pad[] = []
    let i = 0
    for (const file of Array.from(files)) {
      setBusy(`A importar ${++i}/${files.length}…`)
      try {
        const buf = await engine.decode(file)
        const pad = await repo.addPad(current.id, file, {
          name: cleanFileName(file.name),
          color: PAD_COLORS[(pads.length + added.length) % PAD_COLORS.length],
          duration: buf.duration,
          volume: 1,
          loop: false,
        })
        engine.putBuffer(pad.id, buf)
        added.push(pad)
      } catch {
        alert(`Não foi possível ler: ${file.name}`)
      }
    }
    setBusy('')
    setPads((p) => [...p, ...added])
  }

  const toggleLoop = async (pad: Pad) => {
    const loop = !pad.loop
    await repo.updatePad(pad.id, { loop })
    engine.configurePad(pad.id, { loop })
    setPads((ps) => ps.map((p) => (p.id === pad.id ? { ...p, loop } : p)))
  }

  const onTap = useCallback((id: string) => { ctl.tap(id); force((n) => n + 1) }, [ctl])

  const sel = pads.find((p) => p.id === ctl.selected) ?? null
  const selPos = sel ? engine.getPosition(sel.id) : 0
  const selDur = sel ? engine.getDuration(sel.id) ?? sel.duration : 0
  const selPlaying = sel ? engine.getStatus(sel.id) === 'playing' : false

  return (
    <div className="app">
      <div className="header">
        <select value={current?.id ?? ''} onChange={(e) => setCurrent(events.find((ev) => ev.id === e.target.value) ?? null)}>
          {events.length === 0 && <option value="">Sem eventos</option>}
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
        </select>
        <button onClick={newEvent}>Novo evento</button>
        <span className="grow" />
        {busy && <span className="muted">{busy}</span>}
        {current && (
          <label>
            <button onClick={(e) => (e.currentTarget.nextElementSibling as HTMLInputElement).click()}>+ Áudios</button>
            <input type="file" multiple hidden accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
              onChange={(e) => { void importFiles(e.target.files); e.target.value = '' }} />
          </label>
        )}
      </div>

      <div className="grid">
        {!current && <div className="empty">Cria um evento para começar.</div>}
        {current && pads.length === 0 && <div className="empty">Toca em “+ Áudios” para adicionar músicas ou efeitos.</div>}
        {pads.map((p) => {
          const status = engine.getStatus(p.id)
          const pos = engine.getPosition(p.id)
          const dur = engine.getDuration(p.id) ?? p.duration
          const active = status !== 'idle' && (pos > 0 || status === 'playing')
          return (
            <button key={p.id}
              className={`pad ${status} ${ctl.selected === p.id ? 'selected' : ''}`}
              style={{ background: p.color }}
              onPointerDown={(e) => { if (e.button === 0) onTap(p.id) }}
              onContextMenu={(e) => { e.preventDefault(); void toggleLoop(p) }}
              title="Clique direito / toque longo: ativar loop">
              <span className="name">{p.name}{p.loop ? ' ⟳' : ''}</span>
              <span className="time">{active ? `-${formatTime(dur - pos)}` : formatTime(dur)}</span>
              {active && <span className="bar" style={{ width: `${(pos / dur) * 100}%` }} />}
            </button>
          )
        })}
      </div>

      {current && (
        <div className="footer">
          <div className="timeline">
            <span className="muted" style={{ maxWidth: '35%', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
              {sel?.name ?? '—'}
            </span>
            <span>{formatTime(selPos)}</span>
            <input type="range" min={0} max={selDur || 1} step={0.1} value={selPos} disabled={!sel}
              onChange={(e) => sel && engine.seek(sel.id, Number(e.target.value))} />
            <span>-{formatTime(selDur - selPos)}</span>
          </div>
          <div className="controls">
            <button disabled={!sel} onClick={() => sel && engine.skip(sel.id, -10)}>-10s</button>
            <button className="main" disabled={!sel} onClick={() => ctl.togglePlay()}>{selPlaying ? 'Pausa' : 'Play'}</button>
            <button disabled={!sel} onClick={() => sel && engine.skip(sel.id, 10)}>+10s</button>
            <button disabled={!sel} onClick={() => ctl.stopSelected()}>Stop</button>
          </div>
          <div className="settings">
            <select value={current.settings.transitionMode}
              onChange={(e) => void changeSettings({ transitionMode: e.target.value as EventSettings['transitionMode'] })}>
              <option value="exclusive">Exclusivo</option>
              <option value="poly">Polifónico</option>
            </select>
            <select value={current.settings.fadeOut}
              onChange={(e) => void changeSettings({ fadeOut: Number(e.target.value) as EventSettings['fadeOut'] })}>
              {FADE_OPTIONS.map((f) => <option key={f} value={f}>Fade {f}s</option>)}
            </select>
            <label className="muted">Volume&nbsp;
              <input type="range" min={0} max={1} step={0.01} value={current.settings.masterVolume}
                onChange={(e) => void changeSettings({ masterVolume: Number(e.target.value) })} />
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
