import { supabase } from '../lib/supabase'
import type { Variant } from '../search/versionChips'
import type { CollectionItem, Condition, NewItem } from './types'

export type RpcClient = Pick<typeof supabase, 'rpc'>

/** The key was refused by the database (wrong, or changed on another device). */
export class AccessError extends Error {}

export type CollectionApi = {
  checkAccess: (key: string) => Promise<boolean>
  /** The profile this key opens ("Pessoal", "Compras e Vendas"…). */
  profile: (key: string) => Promise<{ id: number; name: string }>
  list: (key: string) => Promise<CollectionItem[]>
  add: (key: string, item: NewItem) => Promise<CollectionItem>
  setQuantity: (key: string, id: string, quantity: number) => Promise<CollectionItem | null>
  /** Moves copies to another version/condition (cost goes along); returns the whole collection. */
  move: (key: string, id: string, quantity: number, variant: Variant, condition: Condition) => Promise<CollectionItem[]>
}

export function collectionApi(client: RpcClient = supabase): CollectionApi {
  async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.rpc(fn, args)
    if (error) {
      if (error.message.includes('Chave inválida')) throw new AccessError(error.message)
      throw new Error(error.message)
    }
    return data as T
  }

  return {
    checkAccess: (key) => call<boolean>('check_access', { p_key: key }),
    profile: (key) => call<{ id: number; name: string }>('profile_get', { p_key: key }),
    list: (key) => call<CollectionItem[]>('collection_list', { p_key: key }),
    add: (key, item) =>
      call<CollectionItem>('collection_add', {
        p_key: key,
        p_card_id: item.cardId,
        p_variant: item.variant,
        p_condition: item.condition,
        p_quantity: item.quantity,
      }),
    setQuantity: (key, id, quantity) =>
      call<CollectionItem | null>('collection_set_quantity', { p_key: key, p_id: id, p_quantity: quantity }),
    move: (key, id, quantity, variant, condition) =>
      call<CollectionItem[]>('collection_move', { p_key: key, p_id: id, p_quantity: quantity, p_variant: variant, p_condition: condition }),
  }
}
