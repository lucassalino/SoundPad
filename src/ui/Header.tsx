import { useRef, useState } from 'react'
import { useCurrentEvent, useStore } from '../state/store'
import { ACCEPT_ATTR } from '../import/helpers'
import { IconChevronDown, IconLock, IconPlus, IconUnlock } from './icons'
import { EventSheet } from './EventSheet'

export function Header() {
  const ev = useCurrentEvent()
  const stageLock = useStore((s) => s.stageLock)
  const toggleStageLock = useStore((s) => s.toggleStageLock)
  const runImport = useStore((s) => s.runImport)
  const importing = useStore((s) => !!s.importing)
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
