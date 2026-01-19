/**
 * Exclui um usuário do banco (e todos os gastos dele).
 * Uso: node excluir-usuario.js <id ou email>
 * Ex: node excluir-usuario.js 1
 *     node excluir-usuario.js usuario@email.com
 */
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import initSqlJs from 'sql.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbPath = path.join(__dirname, 'gastos.db')
const arg = process.argv[2]

if (!arg) {
  console.log('Uso: node excluir-usuario.js <id ou email>')
  process.exit(1)
}

if (!fs.existsSync(dbPath)) {
  console.log('Arquivo gastos.db não existe.')
  process.exit(1)
}

const SQL = await initSqlJs()
const buf = fs.readFileSync(dbPath)
const db = new SQL.Database(new Uint8Array(buf))

const isId = /^\d+$/.test(arg)
const stmt = db.prepare(isId ? 'SELECT id, email, nome FROM users WHERE id = ?' : 'SELECT id, email, nome FROM users WHERE email = ?')
stmt.bind([isId ? parseInt(arg, 10) : String(arg).trim().toLowerCase()])
const row = stmt.step() ? stmt.getAsObject() : null
stmt.free()

if (!row) {
  console.log('Usuário não encontrado.')
  db.close()
  process.exit(1)
}

db.run('DELETE FROM gastos WHERE user_id = ?', [row.id])
const delGastos = db.exec('SELECT changes() as c')[0]?.values[0][0] || 0
db.run('DELETE FROM users WHERE id = ?', [row.id])
db.exec('SELECT changes() as c')
fs.writeFileSync(dbPath, Buffer.from(db.export()))
db.close()

console.log(`Usuário excluído: id=${row.id} | ${row.nome || '-'} | ${row.email}`)
console.log(`Gastos removidos: ${delGastos}`)
