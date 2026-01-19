import { useState } from 'react'
import { auth as api } from '../api'
import './AuthPage.css'

export default function AuthPage({ onSuccess }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setErro('')
    if (mode === 'register') {
      if (senha.length < 6) {
        setErro('A senha deve ter no mínimo 6 caracteres.')
        return
      }
      if (senha !== confirmar) {
        setErro('As senhas não coincidem.')
        return
      }
    }
    setLoading(true)
    try {
      const fn = mode === 'login' ? api.login : api.register
      const { token, user } = mode === 'login' ? await fn(email, senha) : await fn(email, senha, nome)
      onSuccess({ token, user })
    } catch (err) {
      setErro(err.message || 'Erro ao processar. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Gastos Mensais</h1>
          <p>Controle suas finanças em um só lugar</p>
        </div>
        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => { setMode('login'); setErro(''); setNome('') }}
          >
            Entrar
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => { setMode('register'); setErro('') }}
          >
            Cadastrar
          </button>
        </div>
        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'register' && (
            <input
              type="text"
              placeholder="Nome completo"
              value={nome}
              onChange={e => setNome(e.target.value)}
              required
              autoComplete="name"
            />
          )}
          <input
            type="email"
            placeholder="E-mail"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          <input
            type="password"
            placeholder="Senha"
            value={senha}
            onChange={e => setSenha(e.target.value)}
            required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
          {mode === 'register' && (
            <input
              type="password"
              placeholder="Confirmar senha"
              value={confirmar}
              onChange={e => setConfirmar(e.target.value)}
              required
              autoComplete="new-password"
            />
          )}
          {erro && <p className="auth-erro">{erro}</p>}
          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>
      </div>
    </div>
  )
}
