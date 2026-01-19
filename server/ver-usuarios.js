/**
 * Lista os usuários cadastrados no banco.
 * Rode: npm run db:usuarios  (na raiz)  ou  node ver-usuarios.js  (dentro de server/)
 */
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import initSqlJs from 'sql.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbPath = path.join(__dirname, 'gastos.db')

if (!fs.existsSync(dbPath)) {
  console.log('Arquivo gastos.db não existe. Nenhum usuário cadastrado ainda.')
  process.exit(0)
}

const SQL = await initSqlJs()
const buf = fs.readFileSync(dbPath)
const db = new SQL.Database(new Uint8Array(buf))
let res, hasNome = false
try {
  res = db.exec('SELECT id, nome, email, created_at FROM users ORDER BY id')
  hasNome = true
} catch {
  res = db.exec('SELECT id, email, created_at FROM users ORDER BY id')
}
db.close()

if (!res.length || !res[0].values.length) {
  console.log('Nenhum usuário cadastrado.')
  process.exit(0)
}

console.log('Usuários no banco:\n')
if (hasNome) {
  console.log('id | nome                     | email                    | criado em')
  console.log('---|--------------------------|--------------------------|---------------------')
  for (const [id, nome, email, created] of res[0].values) {
    console.log(`${String(id).padEnd(2)} | ${String(nome || '-').slice(0, 24).padEnd(24)} | ${String(email || '-').padEnd(24)} | ${created || '-'}`)
  }
} else {
  console.log('id | email                    | criado em')
  console.log('---|--------------------------|---------------------')
  for (const [id, email, created] of res[0].values) {
    console.log(`${String(id).padEnd(2)} | ${String(email).padEnd(24)} | ${created || '-'}`)
  }
}
console.log(`\nTotal: ${res[0].values.length} usuário(s)`)
