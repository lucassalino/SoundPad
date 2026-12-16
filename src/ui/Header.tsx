import { useRef, useState } from 'react'
import { useCurrentEvent, useStore } from '../state/store'
import { ACCEPT_ATTR } from '../import/helpers'
import { IconChevronDown, IconEdit, IconLock, IconPlus, IconUnlock } from './icons'
import { EventSheet } from './EventSheet'

export function Header() {
  const ev = useCurrentEvent()
  const stageLock = useStore((s) => s.stageLock)
  const toggleStageLock = useStore((s) => s.toggleStageLock)
  const runImport = useStore((s) => s.runImport)
  const importing = useStore((s) => !!s.importing)
  const editMode = useStore((s) => s.editMode)
  const setEditMode = useStore((s) => s.setEditMode)
  const hasPads = useStore((s) => s.pads.length > 0)
  const fileRef = useRef<HTMLInputElement>(null)
  const [sheet, setSheet] = useState(false)

  return (
    <header className="header">
      <button className="event-switch" onClick={() => setSheet(true)} aria-label="Trocar de evento">
        <span className="event-name">{ev?.name ?? 'Sem evento'}</span>
        <IconChevronDown width={18} height={18} />
      </button>
      <div className="header-actions">
        {ev && !stageLock && (
          <>
            <button className="btn" disabled={importing} onClick={() => fileRef.current?.click()}>
              <IconPlus width={18} height={18} /> Áudios
            </button>
            <input ref={fileRef} type="file" multiple hidden accept={ACCEPT_ATTR}
              onChange={(e) => { if (e.target.files) void runImport(e.target.files); e.target.value = '' }} />
          </>
        )}
        {ev && !stageLock && hasPads && (
          <button className={`btn icon ${editMode ? 'on' : ''}`} onClick={() => setEditMode(!editMode)}
            aria-pressed={editMode} aria-label={editMode ? 'Terminar edição' : 'Editar pads'} title="Editar e reordenar pads">
            <IconEdit />
          </button>
        )}
        <button className={`btn icon ${stageLock ? 'on' : ''}`} onClick={toggleStageLock}
          aria-pressed={stageLock} aria-label={stageLock ? 'Desativar Modo Palco' : 'Ativar Modo Palco'}
          title={stageLock ? 'Modo Palco ativo — edição bloqueada' : 'Modo Palco (bloquear edição)'}>
          {stageLock ? <IconLock /> : <IconUnlock />}
        </button>
      </div>
      {sheet && <EventSheet onClose={() => setSheet(false)} />}
    </header>
  )
}
