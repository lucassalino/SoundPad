import { useRegisterSW } from 'virtual:pwa-register/react'
import { useStore } from '../state/store'

export function Notices() {
  const importing = useStore((s) => s.importing)
  const failures = useStore((s) => s.failures)
  const dismiss = useStore((s) => s.dismissFailures)
  // Atualizações: nunca recarrega sozinha (poderia cortar o som a meio de um evento)
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW()
  return (
    <>
      {needRefresh && (
        <div className="notice" role="status">
          <div className="notice-row">
            <span>Há uma nova versão do SoundPad.</span>
            <span className="row">
              <button className="btn small ghost" onClick={() => setNeedRefresh(false)}>Depois</button>
              <button className="btn small primary" onClick={() => void updateServiceWorker(true)}>Atualizar</button>
            </span>
          </div>
        </div>
      )}
      {importing && (
        <div className="notice" role="status">
          <div className="progress"><span style={{ transform: `scaleX(${importing.done / Math.max(1, importing.total)})` }} /></div>
          <div className="notice-row">
            <span className="muted ellipsis">A importar {Math.min(importing.done + 1, importing.total)} de {importing.total} · {importing.current}</span>
            <button className="btn small" onClick={() => importing.abort.abort()}>Cancelar</button>
          </div>
        </div>
      )}
      {failures.length > 0 && (
        <div className="notice error" role="alert">
          <div className="notice-row">
            <strong>{failures.length === 1 ? '1 ficheiro não importado' : `${failures.length} ficheiros não importados`}</strong>
            <button className="btn small" onClick={dismiss}>OK</button>
          </div>
          <ul>{failures.map((f, i) => <li key={i}>{f.name} <span className="muted">— {f.reason}</span></li>)}</ul>
        </div>
      )}
    </>
  )
}
