// Builds the demo database once, before vite: the browser only downloads and opens it,
// instead of spending some 20 seconds running every migration on the first visit.
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildDemo } from '../src/demo/seed.ts'

const migrations = join(import.meta.dirname, '..', '..', 'supabase', 'migrations')
const db = await PGlite.create({ extensions: { pg_trgm } })
await buildDemo(db, readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(join(migrations, f), 'utf8')))
const dump = await db.dumpDataDir('gzip')
writeFileSync(join(import.meta.dirname, '..', 'src', 'demo', 'db.tgz'), Buffer.from(await dump.arrayBuffer()))
await db.close()
