import { useEffect } from 'react'
import { useStore } from './state/store'
import { Header } from './ui/Header'
import { Notices } from './ui/Notices'
import { PadGrid } from './ui/PadGrid'
import { Transport } from './ui/Transport'

export default function App() {
  useEffect(() => {
    void useStore.getState().init()
    // Teclado (computador): espaço = play/pausa do pad selecionado
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.code !== 'Space' || /INPUT|TEXTAREA|BUTTON/.test(t.tagName) || t.getAttribute('role') === 'slider') return
      e.preventDefault()
      useStore.getState().togglePlay()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="app">
      <Header />
      <Notices />
      <PadGrid />
      <Transport />
    </div>
  )
}
