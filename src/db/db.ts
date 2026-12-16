import Dexie, { type Table } from 'dexie'
import type { Pad, SoundEvent, StoredFile } from '../model/types'

class SoundPadDB extends Dexie {
  events!: Table<SoundEvent, string>
  pads!: Table<Pad, string>
  files!: Table<StoredFile, string>

  constructor() {
    super('soundpad')
    this.version(1).stores({
      events: 'id, updatedAt',
      pads: 'id, eventId, [eventId+position]',
      files: 'id',
    })
  }
}

export const db = new SoundPadDB()

/**
 * Pede ao navegador para não apagar os dados locais (importante no iOS/Safari).
 * Chamado ao abrir a app. Devolve true se o armazenamento ficou persistente.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted()) return true
  return navigator.storage.persist()
}
