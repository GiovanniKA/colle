import { formatBRL } from '../prices/valuation'

/**
 * The database speaks in cents and card ids; the owner reads reais and names. Known messages are
 * rewritten, anything else passes through.
 */
export function friendlyError(message: string): string {
  const reais = (cents: string) => formatBRL(Number(cents))
  let m = /^Você não tem tantas cópias de .+ para vender$/.exec(message)
  if (m) return 'Você está vendendo mais cópias do que tem dessa carta, nessa versão e condição.'
  m = /^O frete \((-?\d+)\) não pode ser maior que o recebido \((-?\d+)\)$/.exec(message)
  if (m) return `O frete (${reais(m[1])}) é maior que o valor recebido (${reais(m[2])}).`
  m = /^O rateio manual não fecha: soma (-?\d+) difere do total (-?\d+)$/.exec(message)
  if (m) return `Os custos das cartas somam ${reais(m[1])}, mas o total da compra é ${reais(m[2])}.`
  m = /^Você tem (\d+) unidade\(s\) para vender$/.exec(message)
  if (m) return `Você só tem ${m[1]} para vender.`
  return message
}
