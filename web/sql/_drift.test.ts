import { writeFileSync } from 'node:fs'
import { it } from 'vitest'
import { migratedDb } from './db.ts'
import { DRIFT_SQL } from './_drift_sql.ts'

// Ferramenta, não teste: "impressões digitais" do banco que as migrações montam (funções, colunas,
// permissões). Rodar com DRIFT_OUT=arquivo.json e comparar com o mesmo SQL no banco no ar
// (ver CLAUDE.md, "Conferir banco contra o repositório").
it.skipIf(!process.env.DRIFT_OUT)('dumps schema fingerprints', async () => {
  const db = await migratedDb()
  const { rows } = await db.query(DRIFT_SQL)
  writeFileSync(process.env.DRIFT_OUT!, JSON.stringify(rows))
}, 120_000)
