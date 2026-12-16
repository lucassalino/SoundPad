import { useState } from 'react'
import { useCurrentEvent, useStore } from '../state/store'
import { PadButton } from './PadButton'

export function PadGrid() {
  const ev = useCurrentEvent()
  const pads = useStore((s) => s.pads)
  const selectedId = useStore((s) => s.selectedId)
  const stageLock = useStore((s) => s.stageLock)
  const runImport = useStore((s) => s.runImport)
  const ready = useStore((s) => s.ready)
  const [drag, setDrag] = useState(false)

  if (!ready) return <main className="grid" />
  if (!ev) {
    return (
      <main className="grid">
        <div className="empty">
          <p>Ainda não há eventos.</p>
          <p className="muted">Toca no nome do evento, em cima, para criar o primeiro.</p>
        </div>
      </main>
    )
  }

  return (
    <main
      className={`grid ${drag ? 'drag' : ''}`}
      onDragOver={(e) => { if (!stageLock) { e.preventDefault(); setDrag(true) } }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); void runImport(e.dataTransfer.files) }}
    >
      {pads.length === 0 && (
        <div className="empty">
          <p>Sem áudios neste evento.</p>
          <p className="muted">Toca em “+ Áudios” para escolher vários ficheiros de uma vez{' '}
            <span className="desktop-only">ou arrasta-os para aqui</span>.</p>
        </div>
      )}
      {pads.map((p) => <PadButton key={p.id} pad={p} selected={p.id === selectedId} />)}
    </main>
  )
}
