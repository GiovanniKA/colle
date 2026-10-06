import { describe, expect, it, vi } from 'vitest'
import { AccessError, collectionApi, type RpcClient } from './api'

function fakeClient(result: { data?: unknown; error?: { message: string } }) {
  const rpc = vi.fn().mockResolvedValue({ data: result.data ?? null, error: result.error ?? null })
  return { client: { rpc } as unknown as RpcClient, rpc }
}

describe('collectionApi', () => {
  it('sends the key and the new item with the SQL argument names', async () => {
    const { client, rpc } = fakeClient({ data: { id: '1' } })
    await collectionApi(client).add('k', { cardId: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 2 })
    expect(rpc).toHaveBeenCalledWith('collection_add', {
      p_key: 'k',
      p_card_id: 'sv03.5-199',
      p_variant: 'holo',
      p_condition: 'NM',
      p_quantity: 2,
    })
  })

  it('turns a refused key into an AccessError', async () => {
    const { client } = fakeClient({ error: { message: 'Chave inválida' } })
    await expect(collectionApi(client).list('x')).rejects.toBeInstanceOf(AccessError)
  })

  it('passes other errors on as normal errors', async () => {
    const { client } = fakeClient({ error: { message: 'Essa versão não existe para esta carta' } })
    const error = await collectionApi(client).list('x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(Error)
    expect(error).not.toBeInstanceOf(AccessError)
  })
})
