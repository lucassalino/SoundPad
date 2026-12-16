import type { AudioEngine } from '../audio/engine'
import * as repo from '../db/repo'
import { cleanFileName } from '../model/format'
import type { Pad } from '../model/types'
import { isSupportedFile, naturalSort, pickColor } from './helpers'

export interface ImportFailure {
  name: string
  reason: string
}

export interface ImportProgress {
  done: number
  total: number
  current: string
}

export interface ImportResult {
  added: Pad[]
  failed: ImportFailure[]
  cancelled: boolean
}

export interface ImportOptions {
  /** Cores já usadas no evento, pela ordem dos pads. */
  existingColors: string[]
  onPad?: (pad: Pad) => void
  onProgress?: (p: ImportProgress) => void
  signal?: AbortSignal
}

/** Espaço livre estimado no armazenamento local (bytes), ou null se desconhecido. */
export async function freeStorage(): Promise<number | null> {
  if (!navigator.storage?.estimate) return null
  const { quota, usage } = await navigator.storage.estimate()
  if (quota === undefined || usage === undefined) return null
  return quota - usage
}

/**
 * Importa vários ficheiros para um evento, um de cada vez (para não esgotar memória):
 * lê a duração exata, limpa o nome, atribui uma cor distinta e copia o ficheiro
 * para o armazenamento interno. Cada pad é entregue via `onPad` assim que fica pronto.
 */
export async function importFiles(
  engine: AudioEngine,
  eventId: string,
  input: File[],
  opts: ImportOptions,
): Promise<ImportResult> {
  const failed: ImportFailure[] = []
  const added: Pad[] = []
  const colors = [...opts.existingColors]

  const files = naturalSort(
    input.filter((f) => {
      if (isSupportedFile(f)) return true
      failed.push({ name: f.name, reason: 'Formato não suportado' })
      return false
    }),
  )

  const free = await freeStorage()
  const needed = files.reduce((s, f) => s + f.size, 0)
  if (free !== null && needed > free) {
    return {
      added,
      failed: [...failed, { name: `${files.length} ficheiro(s)`, reason: 'Sem espaço de armazenamento suficiente no dispositivo' }],
      cancelled: false,
    }
  }

  for (let i = 0; i < files.length; i++) {
    if (opts.signal?.aborted) return { added, failed, cancelled: true }
    const file = files[i]
    opts.onProgress?.({ done: i, total: files.length, current: file.name })
    let buf: AudioBuffer
    try {
      buf = await engine.decode(file)
    } catch {
      failed.push({ name: file.name, reason: 'Não foi possível ler o áudio (ficheiro danificado ou formato não suportado neste dispositivo)' })
      continue
    }
    try {
      const color = pickColor(colors)
      const pad = await repo.addPad(eventId, file, {
        name: cleanFileName(file.name),
        color,
        duration: buf.duration,
        volume: 1,
        loop: false,
      })
      colors.push(color)
      engine.putBuffer(pad.id, buf)
      added.push(pad)
      opts.onPad?.(pad)
    } catch (e) {
      const quota = e instanceof Error && /quota/i.test(e.name + e.message)
      failed.push({ name: file.name, reason: quota ? 'Sem espaço de armazenamento' : 'Erro ao guardar o ficheiro' })
      if (quota) break
    }
  }
  opts.onProgress?.({ done: files.length, total: files.length, current: '' })
  return { added, failed, cancelled: false }
}
