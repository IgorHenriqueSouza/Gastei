# Gastos Mensais

Sistema de controle de gastos mensais com login, cadastro e dados salvos em banco SQLite.

## Como rodar

### 1. Instalar dependências

```bash
# Raiz (frontend)
npm install

# Servidor (backend)
cd server
npm install
cd ..
```

### 2. Subir o servidor (terminal 1)

```bash
npm run dev:server
```

O backend fica em **http://localhost:3001**.

### 3. Subir o frontend (terminal 2)

```bash
npm run dev
```

Acesse **http://localhost:5173**. O Vite encaminha as chamadas `/api` para o servidor.

## Funcionalidades

- **Login** e **Cadastro** com e-mail e senha
- Gastos salvos na tabela do banco (SQLite em `server/gastos.db`)
- Filtro por mês, total, resumo por categoria e exclusão de gastos
