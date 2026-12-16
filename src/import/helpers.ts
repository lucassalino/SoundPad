import { PAD_COLORS } from '../model/format'

export const SUPPORTED_EXTENSIONS = ['mp3', 'wav', 'm4a', 'aac', 'ogg'] as const
export const ACCEPT_ATTR = 'audio/*,' + SUPPORTED_EXTENSIONS.map((e) => '.' + e).join(',')

export function extensionOf(name: string): string {
  const m = /\.([^.]+)$/.exec(name)
  return m ? m[1].toLowerCase() : ''
}

/** Aceita pelos formatos da especificação ou por qualquer tipo audio/*. */
export function isSupportedFile(file: { name: string; type: string }): boolean {
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(extensionOf(file.name)) || file.type.startsWith('audio/')
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

/** Ordem natural: "2 - x" antes de "10 - y". */
export function naturalSort<T extends { name: string }>(files: T[]): T[] {
  return [...files].sort((a, b) => collator.compare(a.name, b.name))
}

/**
 * Escolhe a cor menos usada no evento, evitando repetir a cor do pad anterior.
 * Em empate, segue a ordem da paleta a partir da última cor usada.
 */
export function pickColor(usedColors: string[], palette: readonly string[] = PAD_COLORS): string {
  const counts = new Map(palette.map((c) => [c, 0]))
  for (const c of usedColors) if (counts.has(c)) counts.set(c, counts.get(c)! + 1)
  const last = usedColors[usedColors.length - 1]
  const start = last ? (palette.indexOf(last) + 1) % palette.length : 0
  let best: string | null = null
  for (let i = 0; i < palette.length; i++) {
    const c = palette[(start + i) % palette.length]
    if (c === last && palette.length > 1) continue
    if (best === null || counts.get(c)! < counts.get(best)!) best = c
  }
  return best ?? palette[0]
}
