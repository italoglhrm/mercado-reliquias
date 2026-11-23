// A URL da API é gravada em frontend/.env.local pelo script infra/provisionar.py
const BASE = import.meta.env.VITE_API_URL

async function chamar(caminho, opcoes = {}) {
  const resp = await fetch(BASE + caminho, {
    headers: { 'Content-Type': 'application/json' },
    ...opcoes,
  })
  const dados = await resp.json().catch(() => ({}))
  if (!resp.ok) throw new Error(dados.erro || `Erro ${resp.status}`)
  return dados
}

export const api = {
  produtos: () => chamar('/produtos'),
  carrinho: (usuarioId) => chamar(`/carrinho/${usuarioId}`),
  adicionar: (usuarioId, produtoId, quantidade = 1) =>
    chamar('/carrinho', { method: 'POST', body: JSON.stringify({ usuarioId, produtoId, quantidade }) }),
  finalizar: (usuarioId) =>
    chamar('/pedidos', { method: 'POST', body: JSON.stringify({ usuarioId }) }),
  pedidos: (usuarioId) => chamar(`/pedidos?usuarioId=${usuarioId}`),
  notificacoes: (usuarioId) => chamar(`/notificacoes/${usuarioId}`),
}
