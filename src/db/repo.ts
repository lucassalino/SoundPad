import { db } from './db'
import { DEFAULT_SETTINGS, type EventSettings, type Pad, type SoundEvent } from '../model/types'

const uid = () => crypto.randomUUID()

export async function listEvents(): Promise<SoundEvent[]> {
  return db.events.orderBy('updatedAt').reverse().toArray()
}

export async function createEvent(name: string): Promise<SoundEvent> {
  const now = Date.now()
  const ev: SoundEvent = { id: uid(), name, createdAt: now, updatedAt: now, settings: { ...DEFAULT_SETTINGS } }
  await db.events.add(ev)
  return ev
}

export async function updateEventSettings(id: string, settings: Partial<EventSettings>) {
  const ev = await db.events.get(id)
  if (!ev) return
  await db.events.update(id, { settings: { ...ev.settings, ...settings }, updatedAt: Date.now() })
}

export async function renameEvent(id: string, name: string) {
  await db.events.update(id, { name, updatedAt: Date.now() })
}

export async function deleteEvent(id: string) {
  await db.transaction('rw', db.events, db.pads, db.files, async () => {
    const pads = await db.pads.where('eventId').equals(id).toArray()
    await db.files.bulkDelete(pads.map((p) => p.fileId))
    await db.pads.where('eventId').equals(id).delete()
    await db.events.delete(id)
  })
}

export async function listPads(eventId: string): Promise<Pad[]> {
  return db.pads.where('[eventId+position]').between([eventId, -Infinity], [eventId, Infinity]).toArray()
}

/** Guarda o ficheiro de áudio no armazenamento interno e cria o pad. */
export async function addPad(
  eventId: string,
  file: Blob & { name?: string },
  data: Omit<Pad, 'id' | 'eventId' | 'fileId' | 'position'>,
): Promise<Pad> {
  const fileId = uid()
  const position = await db.pads.where('eventId').equals(eventId).count()
  const pad: Pad = { ...data, id: uid(), eventId, fileId, position }
  await db.transaction('rw', db.files, db.pads, db.events, async () => {
    await db.files.add({ id: fileId, blob: file, name: file.name ?? '', type: file.type, size: file.size })
    await db.pads.add(pad)
    await db.events.update(eventId, { updatedAt: Date.now() })
  })
  return pad
}

export async function updatePad(id: string, changes: Partial<Omit<Pad, 'id' | 'eventId' | 'fileId'>>) {
  await db.pads.update(id, changes)
}

export async function deletePad(id: string) {
  await db.transaction('rw', db.pads, db.files, async () => {
    const pad = await db.pads.get(id)
    if (!pad) return
    await db.files.delete(pad.fileId)
    await db.pads.delete(id)
    const rest = await listPads(pad.eventId)
    await Promise.all(rest.map((p, i) => (p.position === i ? null : db.pads.update(p.id, { position: i }))))
  })
}

export async function getFileBlob(fileId: string): Promise<Blob | undefined> {
  return (await db.files.get(fileId))?.blob
}

/** Grava a nova ordem dos pads (índice = posição na grelha). */
export async function reorderPads(ids: string[]) {
  await db.transaction('rw', db.pads, async () => {
    await Promise.all(ids.map((id, position) => db.pads.update(id, { position })))
  })
}
