import { useEffect } from 'react'
import { brl, brlAbrev } from '../util'

export default function Bolsa({ aberta, fechar, bolsa, aoArrematar, enviando }) {
  useEffect(() => {
    if (!aberta) return
    const tecla = (e) => e.key === 'Escape' && fechar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aberta, fechar])

  return (
    <>
      <div className={'cortina' + (aberta ? ' visivel' : '')} onClick={fechar} />
      <aside className={'gaveta' + (aberta ? ' aberta' : '')} aria-hidden={!aberta} aria-label="Bolsa">
        <header className="gaveta-topo">
          <h2>Sua bolsa</h2>
          <button type="button" className="fechar" onClick={fechar} aria-label="Fechar a bolsa">Fechar</button>
        </header>

        <div className="gaveta-corpo">
          {bolsa.itens.length === 0 ? (
            <div className="bolsa-vazia">
              <span className="k" aria-hidden="true">袋</span>
              <p>A bolsa está vazia.</p>
              <small>Escolha uma peça no acervo.</small>
            </div>
          ) : (
            bolsa.itens.map((i) => (
              <div key={i.produtoId} className="item-bolsa">
                <img src={i.imagemUrl} alt="" />
                <div>
                  <strong>{i.nome}</strong>
                  <small>{i.quantidade} {i.quantidade === 1 ? 'peça' : 'peças'}, {brlAbrev(i.preco)} cada</small>
                </div>
                <span className="subtotal" title={brl(i.subtotal)}>{brlAbrev(i.subtotal)}</span>
              </div>
            ))
          )}
        </div>

        {bolsa.itens.length > 0 && (
          <footer className="gaveta-rodape">
            <div className="total"><span>Total</span><strong title={brl(bolsa.total)}>{brlAbrev(bolsa.total)}</strong></div>
            <button type="button" className="botao" onClick={aoArrematar} disabled={enviando}>
              {enviando ? 'Enviando a arrematação...' : 'Arrematar'}
            </button>
          </footer>
        )}
      </aside>
    </>
  )
}
