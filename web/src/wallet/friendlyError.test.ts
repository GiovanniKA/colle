import { describe, expect, it } from 'vitest'
import { friendlyError } from './friendlyError'

describe('friendlyError', () => {
  it('turns cents and ids into words', () => {
    expect(friendlyError('O frete (500) não pode ser maior que o recebido (300)').replace(/\s/g, ' ')).toBe('O frete (R$ 5,00) é maior que o valor recebido (R$ 3,00).')
    expect(friendlyError('Você não tem tantas cópias de svp-044 (holo · NM) para vender')).toMatch(/mais cópias do que tem/)
    expect(friendlyError('Você tem 1 unidade(s) para vender')).toBe('Você só tem 1 para vender.')
    expect(friendlyError('Outra coisa')).toBe('Outra coisa')
  })
})
