import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { obterVisitanteId } from './util'
import { Lombada, TopoMovel } from './componentes/Navegacao.jsx'
import Acervo from './componentes/Acervo.jsx'
import Arrematacoes from './componentes/Arrematacoes.jsx'
import Bolsa from './componentes/Bolsa.jsx'
import Toasts from './componentes/Toasts.jsx'
import './App.css'

export default function App() {
  // Sem login: cada aba é um visitante anônimo (id guardado só na aba).
  const [visitanteId] = useState(obterVisitanteId)

  const [tela, setTela] = useState(() => (location.hash === '#arrematacoes' ? 'arrematacoes' : 'acervo'))
  const [bolsaAberta, setBolsaAberta] = useState(false)
  const [produtos, setProdutos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [selecionadoId, setSelecionadoId] = useState(null)
  const [bolsa, setBolsa] = useState({ itens: [], total: 0 })
  const [pedidos, setPedidos] = useState([])
  const [notificacoes, setNotificacoes] = useState([])
  const [enviando, setEnviando] = useState(false)
  const [erroApi, setErroApi] = useState(null)
  const [toasts, setToasts] = useState([])
  const qtdNotif = useRef(null)

  const mostrar = useCallback((texto, tipo = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, texto, tipo }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000)
  }, [])
  const fecharToast = (id) => setToasts((t) => t.filter((x) => x.id !== id))

  const carregarProdutos = useCallback(
    () => api.produtos().then((p) => { setProdutos(p); setErroApi(null) }).catch((e) => setErroApi(e.message)).finally(() => setCarregando(false)),
    [],
  )
  const carregarBolsa = useCallback(() => api.carrinho(visitanteId).then(setBolsa).catch(() => {}), [visitanteId])

  useEffect(() => { carregarProdutos() }, [carregarProdutos])
  useEffect(() => {
    qtdNotif.current = null
    carregarBolsa()
  }, [carregarBolsa])

  // Atualização periódica: o processamento do pedido é assíncrono (SQS -> Lambda -> SNS)
  useEffect(() => {
    const atualizar = async () => {
      try {
        const [p, n] = await Promise.all([api.pedidos(visitanteId), api.notificacoes(visitanteId)])
        setPedidos(p)
        setNotificacoes(n)
        if (qtdNotif.current !== null && n.length > qtdNotif.current) {
          mostrar(n[0].mensagem, n[0].tipo === 'PEDIDO_ESGOTADO' ? 'erro' : 'ok')
        }
        qtdNotif.current = n.length
        carregarProdutos()
      } catch { /* API fora do ar: o erro já aparece na faixa de aviso */ }
    }
    atualizar()
    const t = setInterval(atualizar, 2000)
    return () => clearInterval(t)
  }, [visitanteId, carregarProdutos, mostrar])

  const adicionar = async (produto) => {
    try {
      await api.adicionar(visitanteId, produto.id)
      await carregarBolsa()
      mostrar(`${produto.nome} foi para a bolsa.`)
    } catch (e) { mostrar(e.message, 'erro') }
  }

  const arrematar = async () => {
    setEnviando(true)
    try {
      const r = await api.finalizar(visitanteId)
      await carregarBolsa()
      setBolsaAberta(false)
      setTela('arrematacoes')
      if (r.status === 'ESGOTADO') mostrar('Uma peça esgotou antes da reserva. A arrematação não foi confirmada.', 'erro')
      else mostrar(`Arrematação #${r.id} recebida. O processamento segue em segundo plano.`)
    } catch (e) { mostrar(e.message, 'erro') } finally { setEnviando(false) }
  }

  const qtdBolsa = bolsa.itens.reduce((s, i) => s + i.quantidade, 0)
  const andamento = pedidos.filter((p) => p.status === 'RECEBIDO' || p.status === 'PROCESSANDO').length
  const navegacao = { tela, irPara: setTela, qtdBolsa, andamento, abrirBolsa: () => setBolsaAberta(true) }

  return (
    <div className="app">
      <Lombada {...navegacao} />
      <div className="palco">
        <TopoMovel {...navegacao} />

        {erroApi && (
          <div className="faixa-erro">
            A API não respondeu ({erroApi}). Confira se o LocalStack está rodando e execute <code>python infra/provisionar.py</code>.
          </div>
        )}

        <main>
          {tela === 'acervo' && (
            <Acervo
              produtos={produtos} carregando={carregando} bolsa={bolsa}
              selecionadoId={selecionadoId} aoSelecionar={setSelecionadoId} aoAdicionar={adicionar}
            />
          )}
          {tela === 'arrematacoes' && (
            <Arrematacoes pedidos={pedidos} notificacoes={notificacoes} irParaAcervo={() => setTela('acervo')} />
          )}
        </main>

      </div>

      <Bolsa aberta={bolsaAberta} fechar={() => setBolsaAberta(false)} bolsa={bolsa} aoArrematar={arrematar} enviando={enviando} />
      <Toasts itens={toasts} fechar={fecharToast} />
    </div>
  )
}
