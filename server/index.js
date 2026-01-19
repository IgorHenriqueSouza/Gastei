import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import initSqlJs from 'sql.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 3001
const JWT_SECRET = process.env.JWT_SECRET || 'gastos-mensais-secret-altere-em-producao'
const dbPath = path.join(__dirname, 'gastos.db')

const SQL = await initSqlJs()
let db = fs.existsSync(dbPath)
  ? new SQL.Database(new Uint8Array(fs.readFileSync(dbPath)))
  : new SQL.Database()

function saveDb() {
  fs.writeFileSync(dbPath, Buffer.from(db.export()))
}

db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    senha_hash TEXT NOT NULL,
    nome TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )
`)
try {
  db.run('ALTER TABLE users ADD COLUMN nome TEXT')
  saveDb()
} catch (e) {
  if (!String(e.message || '').includes('duplicate')) throw e
}
db.run(`
  CREATE TABLE IF NOT EXISTS gastos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    descricao TEXT NOT NULL,
    valor REAL NOT NULL,
    categoria TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  )
`)
saveDb()

const app = express()
app.use(cors({ origin: true }))
app.use(express.json())

function auth(req, res, next) {
  const raw = req.headers.authorization
  const token = raw && raw.startsWith('Bearer ') ? raw.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Token não informado' })
  try {
    req.user = jwt.verify(token, JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'Token inválido' })
  }
}

// ----- Auth -----
app.post('/api/auth/register', (req, res) => {
  const { email, senha, nome } = req.body || {}
  if (!email || !senha) return res.status(400).json({ error: 'E-mail e senha são obrigatórios' })
  if (!nome || !String(nome).trim()) return res.status(400).json({ error: 'Nome completo é obrigatório' })
  if (String(senha).length < 6) return res.status(400).json({ error: 'Senha deve ter no mínimo 6 caracteres' })
  const senha_hash = bcrypt.hashSync(String(senha), 10)
  const em = String(email).trim().toLowerCase()
  const nomeTrim = String(nome).trim()
  try {
    db.run('INSERT INTO users (email, senha_hash, nome) VALUES (?, ?, ?)', [em, senha_hash, nomeTrim])
    const r = db.exec('SELECT last_insert_rowid() as id')
    const id = r[0] && r[0].values[0][0]
    saveDb()
    const user = { id, email: em, nome: nomeTrim }
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '30d' })
    res.status(201).json({ token, user })
  } catch (e) {
    if (e.message && e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Este e-mail já está em uso' })
    throw e
  }
})

app.post('/api/auth/login', (req, res) => {
  const { email, senha } = req.body || {}
  if (!email || !senha) return res.status(400).json({ error: 'E-mail e senha são obrigatórios' })
  const stmt = db.prepare('SELECT id, email, nome, senha_hash FROM users WHERE email = ?')
  stmt.bind([String(email).trim().toLowerCase()])
  const row = stmt.step() ? stmt.getAsObject() : null
  stmt.free()
  if (!row || !bcrypt.compareSync(String(senha), row.senha_hash)) return res.status(401).json({ error: 'E-mail ou senha incorretos' })
  const user = { id: row.id, email: row.email, nome: row.nome || null }
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '30d' })
  res.json({ token, user })
})

app.get('/api/auth/me', auth, (req, res) => {
  const stmt = db.prepare('SELECT id, email, nome FROM users WHERE id = ?')
  stmt.bind([req.user.id])
  const row = stmt.step() ? stmt.getAsObject() : null
  stmt.free()
  if (!row) return res.status(401).json({ error: 'Usuário não encontrado' })
  res.json({ id: row.id, email: row.email, nome: row.nome || null })
})

app.delete('/api/users/me', auth, (req, res) => {
  const userId = req.user.id
  db.run('DELETE FROM gastos WHERE user_id = ?', [userId])
  db.run('DELETE FROM users WHERE id = ?', [userId])
  saveDb()
  res.status(204).send()
})

// ----- Gastos -----
app.get('/api/gastos', auth, (req, res) => {
  const mesAno = String(req.query.mesAno || '').slice(0, 7)
  if (!mesAno || !/^\d{4}-\d{2}$/.test(mesAno)) return res.status(400).json({ error: 'mesAno inválido (use AAAA-MM)' })
  const stmt = db.prepare(`
    SELECT id, descricao, valor, categoria, data FROM gastos
    WHERE user_id = ? AND data LIKE ?
    ORDER BY data DESC
  `)
  stmt.bind([req.user.id, mesAno + '%'])
  const rows = []
  while (stmt.step()) rows.push(stmt.getAsObject())
  stmt.free()
  res.json(rows)
})

app.post('/api/gastos', auth, (req, res) => {
  const { descricao, valor, categoria, data } = req.body || {}
  const v = parseFloat(String(valor).replace(',', '.'))
  if (!descricao || !categoria || !data || isNaN(v) || v <= 0) return res.status(400).json({ error: 'Dados inválidos' })
  db.run(
    'INSERT INTO gastos (user_id, descricao, valor, categoria, data) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, String(descricao).trim(), v, String(categoria).trim(), String(data).slice(0, 10)]
  )
  const r = db.exec('SELECT last_insert_rowid() as id')
  const id = r[0] && r[0].values[0][0]
  saveDb()
  const rowStmt = db.prepare('SELECT id, descricao, valor, categoria, data FROM gastos WHERE id = ?')
  rowStmt.bind([id])
  const row = rowStmt.step() ? rowStmt.getAsObject() : null
  rowStmt.free()
  res.status(201).json(row)
})

app.delete('/api/gastos/:id', auth, (req, res) => {
  const id = parseInt(req.params.id, 10)
  if (isNaN(id)) return res.status(400).json({ error: 'ID inválido' })
  db.run('DELETE FROM gastos WHERE id = ? AND user_id = ?', [id, req.user.id])
  const r = db.exec('SELECT changes() as c')
  const changes = (r[0] && r[0].values[0][0]) || 0
  saveDb()
  if (changes === 0) return res.status(404).json({ error: 'Gasto não encontrado' })
  res.status(204).send()
})

app.listen(PORT, () => console.log(`Servidor em http://localhost:${PORT}`))
