import { useCallback, useEffect, useRef, useState } from 'react'
import { useCurrentEvent, useStore } from '../state/store'
import { PadButton } from './PadButton'
import { PadSheet } from './PadSheet'

export function PadGrid() {
  const ev = useCurrentEvent()
  const pads = useStore((s) => s.pads)
  const selectedId = useStore((s) => s.selectedId)
  const stageLock = useStore((s) => s.stageLock)
  const editMode = useStore((s) => s.editMode)
  const editingPadId = useStore((s) => s.editingPadId)
  const runImport = useStore((s) => s.runImport)
  const ready = useStore((s) => s.ready)
  const [drag, setDrag] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const gridRef = useRef<HTMLElement>(null)
  const cleanup = useRef<(() => void) | null>(null)
  useEffect(() => () => cleanup.current?.(), [])

  /** Arrastar pela pega: reordena em tempo real e grava ao largar. */
  const onHandleDown = useCallback((id: string, e: React.PointerEvent) => {
    e.preventDefault()
    setDraggingId(id)
    const { movePad, commitOrder } = useStore.getState()
    const move = (ev: PointerEvent) => {
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-pad-id]')
      const overId = over?.dataset.padId
      if (overId && overId !== id) movePad(id, overId)
      const grid = gridRef.current
      if (grid) { // rolagem automática junto às margens
        const r = grid.getBoundingClientRect()
        if (ev.clientY < r.top + 60) grid.scrollBy(0, -12)
        else if (ev.clientY > r.bottom - 60) grid.scrollBy(0, 12)
      }
    }
    const up = () => {
      cleanup.current?.()
      setDraggingId(null)
      void commitOrder()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    cleanup.current = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      cleanup.current = null
    }
  }, [])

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
    <>
      {editMode && (
        <div className="edit-hint">
          <span>Toca num pad para editar · arrasta <span className="grip-inline">⠿</span> para reordenar</span>
          <button className="btn small primary" onClick={() => useStore.getState().setEditMode(false)}>Concluído</button>
        </div>
      )}
      <main
        ref={gridRef}
        className={`grid ${drag ? 'drag' : ''} ${draggingId ? 'reordering' : ''}`}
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
        {pads.map((p) => (
          <PadButton key={p.id} pad={p} selected={!editMode && p.id === selectedId} editMode={editMode}
            dragging={p.id === draggingId} onHandleDown={onHandleDown} />
        ))}
      </main>
      {editingPadId && <PadSheet padId={editingPadId} />}
    </>
  )
}
