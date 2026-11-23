export const NOME_LOJA = 'Mercado de Relíquias'

// Sem login: cada aba do navegador é um visitante anônimo com bolsa e arrematações próprias.
// Duas abas abertas = dois clientes diferentes (útil para mostrar a disputa pela última peça).
export function obterVisitanteId() {
  try {
    let id = sessionStorage.getItem('visitanteId')
    if (!id) {
      const bytes = crypto.getRandomValues(new Uint8Array(4))
      id = 'v-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
      sessionStorage.setItem('visitanteId', id)
    }
    return id
  } catch {
    return 'v-' + Math.random().toString(16).slice(2, 10)
  }
}

export const brl = (v) =>
  Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// Valores a partir de 1 milhão saem abreviados (R$ 780 mi, R$ 4,2 bi, R$ 84 tri); abaixo disso, completos.
// O valor completo continua disponível com brl() (usado na ficha da peça).
export function brlAbrev(v) {
  const n = Number(v)
  const casas = (x) => x.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  if (n >= 1e12) return `R$ ${casas(n / 1e12)} tri`
  if (n >= 1e9) return `R$ ${casas(n / 1e9)} bi`
  if (n >= 1e6) return `R$ ${casas(n / 1e6)} mi`
  return brl(n)
}

export const hora = (iso) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

// Selo derivado do preço (só visual)
export function selo(preco) {
  if (preco >= 3e13) return { nome: 'Lendário', classe: 'l' }
  if (preco >= 5e12) return { nome: 'Épico', classe: 'e' }
  return { nome: 'Raro', classe: 'r' }
}

export const disponibilidade = (estoque) =>
  estoque < 1 ? 'Esgotada' : estoque === 1 ? 'Peça única' : `${estoque} peças`

// Etapas do pedido: por quais serviços AWS ele passa
export const ETAPAS = [
  { titulo: 'Registrada', servico: 'API Gateway, Lambda e DynamoDB' },
  { titulo: 'Em fila', servico: 'Amazon SQS' },
  { titulo: 'Processando', servico: 'Lambda consumidora' },
  { titulo: 'Notificada', servico: 'Amazon SNS' },
]

// Estado de cada etapa a partir do status do pedido
export function estadoDasEtapas(status) {
  if (status === 'ESGOTADO') return ETAPAS.map((_, i) => (i === 0 ? 'falha' : 'espera'))
  const atual = status === 'RECEBIDO' ? 1 : status === 'PROCESSANDO' ? 2 : ETAPAS.length
  return ETAPAS.map((_, i) => (i < atual ? 'feito' : i === atual ? 'atual' : 'espera'))
}

export const ESTADO_PEDIDO = {
  RECEBIDO: { texto: 'Em fila', classe: 'fila' },
  PROCESSANDO: { texto: 'Processando', classe: 'proc' },
  CONFIRMADO: { texto: 'Confirmada', classe: 'ok' },
  ESGOTADO: { texto: 'Lote esgotado', classe: 'erro' },
}
