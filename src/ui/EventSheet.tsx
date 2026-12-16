import { useState } from 'react'
import { useStore } from '../state/store'
import { IconClose } from './icons'
import { useInstall } from './usePwa'

/** Folha para trocar, criar, renomear e apagar eventos. */
export function EventSheet({ onClose }: { onClose: () => void }) {
  const { events, currentId, stageLock, selectEvent, createEvent, renameEvent, deleteEvent } = useStore()
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const install = useInstall()

  const create = async () => {
    const name = newName.trim()
    if (!name) return
    await createEvent(name)
    onClose()
  }

  return (
    <div className="sheet-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-label="Eventos">
        <div className="sheet-head">
          <h2>Eventos</h2>
          <button className="btn icon ghost" onClick={onClose} aria-label="Fechar"><IconClose /></button>
        </div>

        <ul className="event-list">
          {events.length === 0 && <li className="muted">Ainda não há eventos.</li>}
          {events.map((ev) => (
            <li key={ev.id} className={ev.id === currentId ? 'current' : ''}>
              {editing === ev.id ? (
                <form className="row" onSubmit={(e) => { e.preventDefault(); if (editName.trim()) void renameEvent(ev.id, editName.trim()); setEditing(null) }}>
                  <input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} aria-label="Nome do evento" />
                  <button className="btn" type="submit">Guardar</button>
                </form>
              ) : (
                <div className="row">
                  <button className="event-pick" onClick={() => { void selectEvent(ev.id); onClose() }}>
                    {ev.name}
                    <span className="muted small">{new Date(ev.updatedAt).toLocaleDateString()}</span>
                  </button>
                  {!stageLock && (
                    <>
                      <button className="btn ghost small" onClick={() => { setEditing(ev.id); setEditName(ev.name); setConfirmDelete(null) }}>Renomear</button>
                      <button className={`btn ghost small ${confirmDelete === ev.id ? 'danger' : ''}`}
                        onClick={() => (confirmDelete === ev.id ? void deleteEvent(ev.id) : setConfirmDelete(ev.id))}>
                        {confirmDelete === ev.id ? 'Confirmar' : 'Apagar'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>

        {!stageLock && (
          <form className="row new-event" onSubmit={(e) => { e.preventDefault(); void create() }}>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nome do novo evento" aria-label="Nome do novo evento" />
            <button className="btn primary" type="submit" disabled={!newName.trim()}>Criar</button>
          </form>
        )}
        {stageLock && <p className="muted small">Modo Palco ativo: criar, renomear e apagar estão bloqueados.</p>}

        {!install.installed && (install.canPrompt || install.needsIOSInstructions) && (
          <div className="install">
            <strong>Instalar o SoundPad</strong>
            {install.canPrompt ? (
              <>
                <p className="muted small">Abre como uma app, em ecrã inteiro e sem internet.</p>
                <button className="btn primary" onClick={() => void install.prompt()}>Instalar</button>
              </>
            ) : (
              <p className="muted small">
                No Safari, toca em <strong>Partilhar</strong> e depois em <strong>Adicionar ao ecrã principal</strong>.
                No iPhone/iPad isto é importante: só assim os teus áudios ficam guardados de forma permanente.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
