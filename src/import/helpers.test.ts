import { describe, expect, it } from 'vitest'
import { isSupportedFile, naturalSort, pickColor } from './helpers'

describe('import helpers', () => {
  it('isSupportedFile aceita os formatos da especificação', () => {
    for (const n of ['a.mp3', 'b.WAV', 'c.m4a', 'd.aac', 'e.ogg']) expect(isSupportedFile({ name: n, type: '' })).toBe(true)
    expect(isSupportedFile({ name: 'x.flac', type: 'audio/flac' })).toBe(true)
    expect(isSupportedFile({ name: 'foto.jpg', type: 'image/jpeg' })).toBe(false)
    expect(isSupportedFile({ name: 'doc.pdf', type: '' })).toBe(false)
  })

  it('naturalSort ordena números como pessoas', () => {
    const r = naturalSort([{ name: '10 - C.mp3' }, { name: '2 - B.mp3' }, { name: '1 - A.mp3' }])
    expect(r.map((f) => f.name)).toEqual(['1 - A.mp3', '2 - B.mp3', '10 - C.mp3'])
  })

  it('pickColor percorre a paleta sem repetir enquanto há cores livres', () => {
    const palette = ['r', 'g', 'b']
    const used: string[] = []
    for (let i = 0; i < 6; i++) used.push(pickColor(used, palette))
    expect(used).toEqual(['r', 'g', 'b', 'r', 'g', 'b'])
  })

  it('pickColor nunca repete a cor do pad anterior e prefere a menos usada', () => {
    const palette = ['r', 'g', 'b']
    expect(pickColor(['r', 'r', 'g', 'g', 'b'], palette)).toBe('r') // b é a anterior; r e g empatam → r (a seguir a b)
    expect(pickColor(['g', 'b', 'g', 'r', 'r'], palette)).toBe('b') // b menos usada
    expect(pickColor(['b'], ['b'])).toBe('b')
  })
})
