export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** "01 - Entrada_Final (v2).mp3" → "Entrada Final (v2)" */
export function cleanFileName(name: string): string {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/[_]+/g, ' ')
    .replace(/^\s*\d{1,3}\s*[-.)_]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim() || name
}

/** Paleta de alto contraste para os pads. */
export const PAD_COLORS = [
  '#e5484d', '#f76b15', '#ffc53d', '#46a758', '#12a594',
  '#0090ff', '#6e56cf', '#d6409f', '#8e8c99', '#a18072',
]
