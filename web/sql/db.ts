import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'

const MIGRATIONS = join(import.meta.dirname, '..', '..', 'supabase', 'migrations')

/**
 * A throwaway Postgres (PGlite, runs inside Node) with Supabase's roles and every
 * migration applied, so the SQL can be tested without touching the real database.
 */
export async function migratedDb(): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { pg_trgm } })
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    -- Supabase grants everything to these roles by default; mimic that.
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `)
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), 'utf8'))
  }
  return db
}

/** Runs one query as the app's public key (anon), like the browser does. */
export async function asAnon<T>(db: PGlite, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec('set role anon')
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role')
  }
}

export async function seedCatalog(db: PGlite) {
  await db.exec(`
    insert into sets (id, name, release_date, card_count_official) values
      ('sv03.5', '151', '2023-09-22', 165),
      ('sm115', 'Hidden Fates', '2019-08-23', 68),
      ('sma', 'Hidden Fates Shiny Vault', '2019-08-23', 94);
    insert into cards (id, set_id, local_id, number_key, name, name_search, has_normal, has_holo, has_reverse)
    values
      ('sv03.5-199', 'sv03.5', '199', '199', 'Charizard ex', 'charizard ex', false, true, false),
      ('sv03.5-001', 'sv03.5', '001', '1', 'Bulbasaur', 'bulbasaur', true, false, true),
      ('sm115-1', 'sm115', '1', '1', 'Caterpie', 'caterpie', true, false, true),
      ('sma-SV49', 'sma', 'SV49', 'SV49', 'Charizard GX', 'charizard gx', false, true, false);
  `)
}
