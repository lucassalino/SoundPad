import { create } from 'zustand'
import { engine } from '../audio/instance'
import { PadController } from '../audio/padController'
import * as repo from '../db/repo'
import { importFiles, type ImportFailure, type ImportProgress } from '../import/importer'
import { moveItem } from './reorder'
import { DEFAULT_SETTINGS, type EventSettings, type Pad, type SoundEvent } from '../model/types'

const LOCK_KEY = 'soundpad.stageLock'
const LAST_EVENT_KEY = 'soundpad.lastEvent'

interface State {
  ready: boolean
  events: SoundEvent[]
  currentId: string | null
  pads: Pad[]
  selectedId: string | null
  stageLock: boolean
  /** Modo Edição: toque abre o editor do pad e é possível reordenar. */
  editMode: boolean
  editingPadId: string | null
  importing: (ImportProgress & { abort: AbortController }) | null
  failures: ImportFailure[]
  /** Incrementa sempre que o motor muda de estado (play/pausa/fim). */
  engineVersion: number
}

interface Actions {
  init(): Promise<void>
  selectEvent(id: string): Promise<void>
  createEvent(name: string): Promise<void>
  renameEvent(id: string, name: string): Promise<void>
  deleteEvent(id: string): Promise<void>
  updateSettings(s: Partial<EventSettings>): Promise<void>
  runImport(files: FileList | File[]): Promise<void>
  dismissFailures(): void
  tapPad(id: string): void
  togglePlay(): void
  stop(): void
  skip(delta: number): void
  seek(t: number): void
  setPadLoop(id: string, loop: boolean): Promise<void>
  toggleStageLock(): void
  /** Reabre a saída de áudio (após ligar/desligar cabo ou Bluetooth). */
  resetAudioOutput(): boolean
  setEditMode(on: boolean): void
  openPadEditor(id: string | null): void
  updatePad(id: string, changes: Partial<Pick<Pad, 'name' | 'color' | 'volume' | 'loop'>>): Promise<void>
  deletePad(id: string): Promise<void>
  movePad(fromId: string, toId: string): void
  commitOrder(): Promise<void>
}

export const useStore = create<State & Actions>()((set, get) => {
  const current = () => get().events.find((e) => e.id === get().currentId) ?? null
  const ctl = new PadController(engine, () => current()?.settings ?? DEFAULT_SETTINGS)
  const syncSelected = () => set({ selectedId: ctl.selected })

  engine.subscribe(() => set((s) => ({ engineVersion: s.engineVersion + 1 })))

  // Saída de áudio: segue o cabo/Bluetooth quando o dispositivo muda ou a app volta ao ecrã
  navigator.mediaDevices?.addEventListener?.('devicechange', () => engine.resetOutput())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') engine.resetOutput()
  })

  // "Tocar a seguir": quando uma faixa acaba sozinha, começa o pad seguinte da grelha
  engine.onEnded((key) => {
    if (!current()?.settings.autoAdvance) return
    const pads = get().pads
    const i = pads.findIndex((p) => p.id === key)
    if (i < 0) return
    if (ctl.advance(key, pads[i + 1]?.id ?? null)) syncSelected()
  })

  const loadPads = async (eventId: string) => {
    engine.releaseAll()
    ctl.selected = null
    const ev = get().events.find((e) => e.id === eventId)
    if (ev) engine.setMasterVolume(ev.settings.masterVolume)
    const pads = await repo.listPads(eventId)
    if (get().currentId !== eventId) return
    pads.forEach((p) => engine.configurePad(p.id, { volume: p.volume, loop: p.loop }))
    set({ pads, selectedId: null })
    void engine.preload(pads.map((p) => p.id), new Map(pads.map((p) => [p.id, p.duration])))
  }

  const patchEvent = (id: string, patch: Partial<SoundEvent>) =>
    set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...patch } : e)) }))

  return {
    ready: false,
    events: [],
    currentId: null,
    pads: [],
    selectedId: null,
    stageLock: localStorage.getItem(LOCK_KEY) === '1',
    editMode: false,
    editingPadId: null,
    importing: null,
    failures: [],
    engineVersion: 0,

    async init() {
      const events = await repo.listEvents()
      const last = localStorage.getItem(LAST_EVENT_KEY)
      const currentId = events.find((e) => e.id === last)?.id ?? events[0]?.id ?? null
      set({ events, currentId, ready: true })
      if (currentId) await loadPads(currentId)
    },

    async selectEvent(id) {
      if (id === get().currentId) return
      get().importing?.abort.abort()
      localStorage.setItem(LAST_EVENT_KEY, id)
      set({ currentId: id, pads: [], failures: [], editingPadId: null })
      await loadPads(id)
    },

    async createEvent(name) {
      const ev = await repo.createEvent(name)
      set((s) => ({ events: [ev, ...s.events] }))
      await get().selectEvent(ev.id)
    },

    async renameEvent(id, name) {
      await repo.renameEvent(id, name)
      patchEvent(id, { name })
    },

    async deleteEvent(id) {
      if (id === get().currentId) engine.releaseAll()
      await repo.deleteEvent(id)
      const events = get().events.filter((e) => e.id !== id)
      set({ events })
      if (id === get().currentId) {
        set({ currentId: null, pads: [], selectedId: null })
        if (events[0]) await get().selectEvent(events[0].id)
      }
    },

    async updateSettings(patch) {
      const ev = current()
      if (!ev) return
      const settings = { ...ev.settings, ...patch }
      patchEvent(ev.id, { settings })
      if (patch.masterVolume !== undefined) engine.setMasterVolume(patch.masterVolume)
      await repo.updateEventSettings(ev.id, patch)
    },

    async runImport(list) {
      const ev = current()
      if (!ev || !list.length || get().importing || get().stageLock) return
      engine.unlock()
      const abort = new AbortController()
      set({ importing: { abort, done: 0, total: list.length, current: '' }, failures: [] })
      const result = await importFiles(engine, ev.id, Array.from(list), {
        existingColors: get().pads.map((p) => p.color),
        signal: abort.signal,
        onProgress: (p) => set((s) => (s.importing ? { importing: { ...s.importing, ...p } } : {})),
        onPad: (pad) => {
          if (get().currentId !== ev.id) return
          engine.configurePad(pad.id, { volume: pad.volume, loop: pad.loop })
          set((s) => ({ pads: [...s.pads, pad] }))
        },
      })
      set({ importing: null, failures: result.failed })
    },

    dismissFailures: () => set({ failures: [] }),

    tapPad(id) {
      ctl.tap(id)
      syncSelected()
    },
    togglePlay() {
      ctl.togglePlay()
    },
    stop() {
      ctl.stopSelected()
    },
    skip(delta) {
      const id = get().selectedId
      if (id) engine.skip(id, delta)
    },
    seek(t) {
      const id = get().selectedId
      if (id) engine.seek(id, t)
    },

    async setPadLoop(id, loop) {
      engine.configurePad(id, { loop })
      set((s) => ({ pads: s.pads.map((p) => (p.id === id ? { ...p, loop } : p)) }))
      await repo.updatePad(id, { loop })
    },

    toggleStageLock() {
      const stageLock = !get().stageLock
      localStorage.setItem(LOCK_KEY, stageLock ? '1' : '0')
      set(stageLock ? { stageLock, editMode: false, editingPadId: null } : { stageLock })
    },

    resetAudioOutput() {
      return engine.resetOutput()
    },

    setEditMode(on) {
      if (get().stageLock) return
      set({ editMode: on, editingPadId: null })
    },

    openPadEditor(id) {
      if (id && get().stageLock) return
      set({ editingPadId: id })
    },

    async updatePad(id, changes) {
      if (changes.volume !== undefined || changes.loop !== undefined) engine.configurePad(id, changes)
      set((s) => ({ pads: s.pads.map((p) => (p.id === id ? { ...p, ...changes } : p)) }))
      await repo.updatePad(id, changes)
    },

    async deletePad(id) {
      engine.releasePad(id)
      if (ctl.selected === id) ctl.selected = null
      set((s) => ({
        pads: s.pads.filter((p) => p.id !== id),
        editingPadId: null,
        selectedId: s.selectedId === id ? null : s.selectedId,
      }))
      await repo.deletePad(id)
    },

    movePad(fromId, toId) {
      set((s) => ({ pads: moveItem(s.pads, fromId, toId) }))
    },

    async commitOrder() {
      const pads = get().pads.map((p, position) => ({ ...p, position }))
      set({ pads })
      await repo.reorderPads(pads.map((p) => p.id))
    },
  }
})

export const useCurrentEvent = () => useStore((s) => s.events.find((e) => e.id === s.currentId) ?? null)
