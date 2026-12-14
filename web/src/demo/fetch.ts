import type { PGlite } from '@electric-sql/pglite'

/**
 * Answers the app's Supabase calls from a Postgres in the browser. Only what the app uses:
 * rpc, and reading a table with select, eq, lte, ilike, order and limit.
 */
export function demoFetch(db: Promise<PGlite>): typeof fetch {
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    const path = url.pathname.replace('/rest/v1/', '')
    try {
      const pg = await db
      const body = path.startsWith('rpc/')
        ? await rpc(pg, path.slice(4), JSON.parse(String(init?.body ?? '{}')))
        : await read(pg, path, url.searchParams)
      return Response.json(body)
    } catch (error) {
      const { message, code } = error as Error & { code?: string }
      return Response.json({ message, code }, { status: 400 })
    }
  }
}

const OPERATORS: Record<string, string> = { eq: '=', lte: '<=', ilike: 'ilike' }

function ident(name: string): string {
  if (!/^\w+$/.test(name)) throw new Error(`Nome inválido: ${name}`)
  return `"${name}"`
}

/** As the public key does it: the anon role, so the same permissions as the real database apply. */
function asAnon<T>(pg: PGlite, sql: string, params: unknown[]): Promise<T[]> {
  return pg.transaction(async (tx) => {
    await tx.exec('set local role anon')
    return (await tx.query<T>(sql, params)).rows
  })
}

async function rpc(pg: PGlite, fn: string, args: Record<string, unknown>) {
  const [info] = (await pg.query<{ many: boolean; type: string }>(
    'select proretset as many, prorettype::regtype::text as type from pg_proc where proname = $1 and pronamespace = $2::regnamespace',
    [fn, 'public'],
  )).rows
  if (!info) throw new Error(`Função desconhecida: ${fn}`)
  const names = Object.keys(args)
  const call = `${ident(fn)}(${names.map((n, i) => `${ident(n)} => $${i + 1}`).join(', ')})`
  const params = names.map((n) => args[n])
  if (info.type === 'void') {
    await asAnon(pg, `select ${call}`, params)
    return null
  }
  const sql = info.many ? `select to_jsonb(t) as r from ${call} t` : `select to_jsonb(${call}) as r`
  const rows = await asAnon<{ r: unknown }>(pg, sql, params)
  return info.many ? rows.map((row) => row.r) : rows[0].r
}

async function read(pg: PGlite, table: string, query: URLSearchParams) {
  const where: string[] = []
  const params: unknown[] = []
  let columns = '*'
  let order = ''
  let limit = ''
  for (const [key, value] of query) {
    if (key === 'select') columns = value === '*' ? '*' : value.split(',').map(ident).join(', ')
    else if (key === 'limit') limit = ` limit ${Number(value)}`
    else if (key === 'order') {
      order = ` order by ${value.split(',').map((part) => {
        const [column, ...rest] = part.split('.')
        return `${ident(column)}${rest.includes('desc') ? ' desc' : ''}${rest.includes('nullslast') ? ' nulls last' : ''}`
      }).join(', ')}`
    } else {
      const dot = value.indexOf('.')
      const operator = OPERATORS[value.slice(0, dot)]
      if (!operator) throw new Error(`Filtro não suportado: ${value}`)
      params.push(value.slice(dot + 1))
      where.push(`${ident(key)} ${operator} $${params.length}`)
    }
  }
  const filter = where.length ? ` where ${where.join(' and ')}` : ''
  const rows = await asAnon<{ r: unknown }>(
    pg, `select to_jsonb(t) as r from (select ${columns} from ${ident(table)}${filter}${order}${limit}) t`, params)
  return rows.map((row) => row.r)
}
