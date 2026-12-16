import { describe, expect, it } from 'vitest'
import { moveItem } from './reorder'

const ids = (l: { id: string }[]) => l.map((x) => x.id).join('')
const L = ['a', 'b', 'c', 'd'].map((id) => ({ id }))

describe('moveItem', () => {
  it('move para a frente e para trás', () => {
    expect(ids(moveItem(L, 'a', 'c'))).toBe('bcad')
    expect(ids(moveItem(L, 'd', 'b'))).toBe('adbc')
  })
  it('ignora ids inválidos ou iguais', () => {
    expect(moveItem(L, 'a', 'a')).toBe(L)
    expect(moveItem(L, 'x', 'a')).toBe(L)
  })
})
