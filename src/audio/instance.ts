import { AudioEngine } from './engine'
import { db } from '../db/db'

/** Motor único da app. O áudio de cada pad é lido do armazenamento local. */
export const engine = new AudioEngine(async (padId) => {
  const pad = await db.pads.get(padId)
  if (!pad) return undefined
  return (await db.files.get(pad.fileId))?.blob
})
