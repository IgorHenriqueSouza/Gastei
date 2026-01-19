import { useState, useEffect, useMemo, useRef } from 'react'
import { auth as authApi, gastos as gastosApi } from './api'
import AuthPage from './pages/AuthPage'
import './App.css'

const AUTH_KEY = 'gastos-auth'
const CATEGORIAS = [
  'Alimentação', 'Transporte', 'Moradia', 'Saúde', 'Educação',
  'Lazer', 'Compras', 'Contas', 'Outros'
]

function formatarMoeda(v) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v ?? 0)
}

function formatarData(s) {
  if (!s) return '–'
  const [a, m, d] = s.split('-')
  return `${d}/${m}/${a}`
}

function loadAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function saveAuth(a) {
  if (a) localStorage.setItem(AUTH_KEY, JSON.stringify(a))
  else localStorage.removeItem(AUTH_KEY)
}

function GastosApp({ auth, onLogout }) {
  const today = new Date()
  const mesAnoInicial = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  const dataInicial = today.toISOString().slice(0, 10)

  const [mesAno, setMesAno] = useState(mesAnoInicial)
  const [gastos, setGastos] = useState([])
  const [loading, setLoading] = useState(true)

  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [categoria, setCategoria] = useState('')
  const [data, setData] = useState(dataInicial)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [modalMeusDados, setModalMeusDados] = useState(false)
  const userMenuRef = useRef(null)

  const { token, user } = auth

  useEffect(() => {
    if (!dropdownOpen) return
    function onDocClick(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setDropdownOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [dropdownOpen])

  async function fetchGastos() {
    setLoading(true)
    try {
      const list = await gastosApi.list(mesAno, token)
      setGastos(list || [])
    } catch (err) {
      if (err.status === 401) onLogout()
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchGastos() }, [mesAno, token])

  const total = useMemo(
    () => gastos.reduce((s, g) => s + (Number(g.valor) || 0), 0),
    [gastos]
  )

  const porCategoria = useMemo(() => {
    const map = {}
    gastos.forEach(g => {
      const c = g.categoria || 'Outros'
      map[c] = (map[c] || 0) + (Number(g.valor) || 0)
    })
    return Object.entries(map).sort((a, b) => b[1] - a[1])
  }, [gastos])

  async function add(e) {
    e.preventDefault()
    const v = parseFloat(String(valor).replace(',', '.'))
    if (!descricao.trim() || isNaN(v) || v <= 0 || !categoria || !data) return
    try {
      await gastosApi.create({ descricao: descricao.trim(), valor: v, categoria, data }, token)
      setDescricao('')
      setValor('')
      setCategoria('')
      setData(data)
      fetchGastos()
    } catch (err) {
      if (err.status === 401) onLogout()
    }
  }

  async function remove(id) {
    try {
      await gastosApi.delete(id, token)
      setGastos(prev => prev.filter(g => g.id !== id))
    } catch (err) {
      if (err.status === 401) onLogout()
    }
  }

  async function excluirConta() {
    if (!window.confirm('Tem certeza que deseja excluir sua conta? Todos os seus gastos serão apagados. Esta ação não pode ser desfeita.')) return
    try {
      await authApi.deleteAccount(token)
      onLogout()
    } catch (err) {
      alert(err.message || 'Erro ao excluir conta.')
    }
  }

  const sorted = [...gastos].sort((a, b) => new Date(b.data) - new Date(a.data))

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">Gastos Mensais</div>
        <nav className="sidebar-nav">
          <span className="sidebar-item active">Cadastrar gastos</span>
        </nav>
      </aside>
      <div className="layout-main">
        <header className="layout-header">
          <div className="header-user-wrap" ref={userMenuRef}>
            <button type="button" className="user-dropdown-trigger" onClick={() => setDropdownOpen(v => !v)} aria-expanded={dropdownOpen} aria-haspopup="true">
              <span className="header-avatar">{(user?.nome || user?.email || '?')[0]?.toUpperCase() || '?'}</span>
              <span className="header-email">{user?.nome || user?.email}</span>
              <span className="header-chevron" aria-hidden>▼</span>
            </button>
            {dropdownOpen && (
              <div className="user-dropdown">
                <button type="button" className="user-dropdown-item" onClick={() => { setModalMeusDados(true); setDropdownOpen(false) }}>Meus dados</button>
                <div className="user-dropdown-divider" />
                <div className="user-dropdown-label">Configurações</div>
                <button type="button" className="user-dropdown-item user-dropdown-item--danger" onClick={() => { setDropdownOpen(false); excluirConta() }}>Excluir conta</button>
                <div className="user-dropdown-divider" />
                <button type="button" className="user-dropdown-item" onClick={() => { setDropdownOpen(false); onLogout() }}>Deslogar</button>
              </div>
            )}
          </div>
        </header>
        {modalMeusDados && (
          <div className="modal-backdrop" onClick={() => setModalMeusDados(false)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <h3>Meus dados</h3>
              <p><strong>Nome:</strong> {user?.nome || '–'}</p>
              <p><strong>E-mail:</strong> {user?.email || '–'}</p>
              <button type="button" className="modal-btn" onClick={() => setModalMeusDados(false)}>Fechar</button>
            </div>
          </div>
        )}
        <main className="layout-content">
        <section className="mes">
          <label htmlFor="mes">Mês</label>
          <input
            type="month"
            id="mes"
            value={mesAno}
            onChange={e => setMesAno(e.target.value)}
          />
        </section>

        <section className="resumo">
          <div className="card total">
            <span className="label">Total do mês</span>
            <span className="valor">{formatarMoeda(total)}</span>
          </div>
          {porCategoria.length > 0 && (
            <div className="card categorias">
              <span className="label">Por categoria</span>
              <div className="bars">
                {porCategoria.map(([cat, val]) => (
                  <div key={cat} className="bar-row">
                    <span className="bar-cat">{cat}</span>
                    <div className="bar-wrap">
                      <div className="bar-fill" style={{ width: `${total ? (val / total) * 100 : 0}%` }} />
                    </div>
                    <span className="bar-val">{formatarMoeda(val)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="form-sec">
          <h2>Novo gasto</h2>
          <form onSubmit={add} className="form">
            <input type="text" placeholder="Descrição" value={descricao} onChange={e => setDescricao(e.target.value)} required />
            <input type="text" inputMode="decimal" placeholder="Valor (R$)" value={valor} onChange={e => setValor(e.target.value)} required />
            <select value={categoria} onChange={e => setCategoria(e.target.value)} required>
              <option value="">Categoria</option>
              {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input type="date" value={data} onChange={e => setData(e.target.value)} required />
            <button type="submit" className="btn-add">Adicionar</button>
          </form>
        </section>

        <section className="lista-sec">
          <h2>Gastos do mês</h2>
          {loading ? (
            <p className="vazio">Carregando...</p>
          ) : sorted.length === 0 ? (
            <p className="vazio">Nenhum gasto neste mês. Adicione o primeiro.</p>
          ) : (
            <ul className="lista">
              {sorted.map(g => (
                <li key={g.id} className="item">
                  <div className="item-main">
                    <span className="item-desc">{g.descricao}</span>
                    <span className="item-cat">{g.categoria}</span>
                  </div>
                  <div className="item-side">
                    <span className="item-data">{formatarData(g.data)}</span>
                    <span className="item-valor">{formatarMoeda(g.valor)}</span>
                    <button type="button" className="btn-del" onClick={() => remove(g.id)} aria-label="Excluir">Excluir</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        </main>
        <footer className="footer">Seus dados estão salvos no banco de dados</footer>
      </div>
    </div>
  )
}

export default function App() {
  const [auth, setAuth] = useState(null)

  useEffect(() => {
    const saved = loadAuth()
    if (!saved?.token) { setAuth(null); return }
    authApi.me(saved.token)
      .then((user) => setAuth({ token: saved.token, user }))
      .catch(() => { saveAuth(null); setAuth(null) })
  }, [])

  function handleLogin(a) {
    saveAuth(a)
    setAuth(a)
  }

  function handleLogout() {
    saveAuth(null)
    setAuth(null)
  }

  if (!auth) return <AuthPage onSuccess={handleLogin} />
  return <GastosApp auth={auth} onLogout={handleLogout} />
}
