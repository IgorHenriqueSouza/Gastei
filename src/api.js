const API = '/api'

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(API + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  })
  if (!res.ok) {
    const text = await res.text()
    let msg = text
    try {
      const j = JSON.parse(text)
      if (j && j.error) msg = j.error
    } catch {}
    const err = new Error(msg || res.statusText)
    err.status = res.status
    throw err
  }
  if (res.status === 204) return
  return res.json()
}

export const auth = {
  login: (email, senha) => request('/auth/login', { method: 'POST', body: { email, senha } }),
  register: (email, senha, nome) => request('/auth/register', { method: 'POST', body: { email, senha, nome } }),
  me: (token) => request('/auth/me', { token }),
  deleteAccount: (token) => request('/users/me', { method: 'DELETE', token })
}

export const gastos = {
  list: (mesAno, token) => request(`/gastos?mesAno=${encodeURIComponent(mesAno)}`, { token }),
  create: (body, token) => request('/gastos', { method: 'POST', body, token }),
  delete: (id, token) => request(`/gastos/${id}`, { method: 'DELETE', token })
}
