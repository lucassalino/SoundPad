import { describe, expect, it } from 'vitest'
import { cleanFileName, formatTime } from './format'

describe('format', () => {
  it('formatTime', () => {
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(225.7)).toBe('03:45')
  })
  it('cleanFileName', () => {
    expect(cleanFileName('01 - Entrada_Final (v2).mp3')).toBe('Entrada Final (v2)')
    expect(cleanFileName('Aplausos.wav')).toBe('Aplausos')
    expect(cleanFileName('2024 Hino.m4a')).toBe('2024 Hino')
  })
})
