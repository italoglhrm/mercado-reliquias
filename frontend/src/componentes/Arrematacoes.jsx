import { ESTADO_PEDIDO, ETAPAS, brl, brlAbrev, estadoDasEtapas, hora } from '../util'

function Barra({ status }) {
  const estados = estadoDasEtapas(status)
  return (
    <div className="segs">
      {ETAPAS.map((e, i) => (
        <div key={e.titulo} className={'seg-i ' + estados[i]}>
          <div className="seg-b" />
          <b>{estados[i] === 'falha' ? 'Sem estoque' : e.titulo}</b>
          <small>{e.servico}</small>
        </div>
      ))}
    </div>
  )
}

export default function Arrematacoes({ pedidos, notificacoes, irParaAcervo }) {
  return (
    <div className="tela">
      <div className="titulo">
        <span className="v-kanji" aria-hidden="true">任務</span>
        <h1>Arrematações</h1>
      </div>

      <div className="hud">
        <div className="hud-main">
          {pedidos.length === 0 && (
            <div className="vazio-hud">
              <p>Nenhuma arrematação ainda.</p>
              <button type="button" className="botao" onClick={irParaAcervo}>Ver o acervo</button>
            </div>
          )}
          {pedidos.map((p) => {
            const est = ESTADO_PEDIDO[p.status] || { texto: p.status, classe: 'zero' }
            return (
              <article key={p.id} className="arrematacao">
                <div className="hud-topo">
                  <p className="pid">Arrematação <span>#{p.id}</span></p>
                  <span className={'estado ' + est.classe}>{est.texto}</span>
                </div>
                <Barra status={p.status} />
                <div className="itens-ped">
                  {p.itens.map((i) => (
                    <div key={i.produtoId}><span>{i.nome}, {i.quantidade} {i.quantidade === 1 ? 'peça' : 'peças'}</span><span title={brl(i.preco * i.quantidade)}>{brlAbrev(i.preco * i.quantidade)}</span></div>
                  ))}
                  <div><span>Total, {hora(p.criadoEm)}</span><span className="total" title={brl(p.total)}>{brlAbrev(p.total)}</span></div>
                </div>
              </article>
            )
          })}
        </div>

        <aside className="hud-lado">
          <h2>Avisos</h2>
          <div className="feed">
            {notificacoes.length === 0 && <p className="vazio">Nenhum aviso ainda.</p>}
            {notificacoes.map((n) => (
              <div key={n.criadoEm} className={'msg' + (n.tipo === 'PEDIDO_ESGOTADO' ? ' erro' : '')}>
                <small>{hora(n.criadoEm)}, arrematação {n.pedidoId}</small>
                <p>{n.mensagem}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}
