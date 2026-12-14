import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { createClient } from '@supabase/supabase-js'
import dump from './db.tgz?url' // made by scripts/demo-db.ts
import { demoFetch } from './fetch.ts'
import { DEMO_KEY, refreshDemo } from './seed.ts'

const NAME = 'colle-demo-3'

/** The database lives in this visitor's browser (IndexedDB): nothing is sent anywhere. */
async function open() {
  // The ready-made database is only for the first visit; later ones keep what the visitor changed.
  const first = !(await indexedDB.databases()).some((d) => d.name === `/pglite/${NAME}`)
  const loadDataDir = first
    ? new File([await (await fetch(dump)).arrayBuffer()], 'db.tgz', { type: 'application/gzip' })
    : undefined
  const db = await PGlite.create(`idb://${NAME}`, { extensions: { pg_trgm }, loadDataDir })
  await refreshDemo(db)
  return db
}

export function demoClient() {
  if (!localStorage.getItem('accessKey')) localStorage.setItem('accessKey', DEMO_KEY)
  // The address is never reached: demoFetch answers everything.
  return createClient('http://demo.invalid', 'demo', { global: { fetch: demoFetch(open()) } })
}
