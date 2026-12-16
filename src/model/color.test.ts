import { describe, expect, it } from 'vitest'
import { textColorFor } from './color'

describe('textColorFor', () => {
  it('texto escuro em cores claras, branco em escuras', () => {
    expect(textColorFor('#ffc53d')).toBe('#141414')
    expect(textColorFor('#6e56cf')).toBe('#ffffff')
    expect(textColorFor('#e5484d')).toBe('#ffffff')
  })
})
