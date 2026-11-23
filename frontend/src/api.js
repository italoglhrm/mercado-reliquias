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
  carrinho: (visitanteId) => chamar(`/carrinho/${visitanteId}`),
  adicionar: (visitanteId, produtoId, quantidade = 1) =>
    chamar('/carrinho', { method: 'POST', body: JSON.stringify({ visitanteId, produtoId, quantidade }) }),
  finalizar: (visitanteId) =>
    chamar('/pedidos', { method: 'POST', body: JSON.stringify({ visitanteId }) }),
  pedidos: (visitanteId) => chamar(`/pedidos?visitanteId=${visitanteId}`),
  notificacoes: (visitanteId) => chamar(`/notificacoes/${visitanteId}`),
}
