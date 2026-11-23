import { brl, brlAbrev, disponibilidade, selo } from '../util'

// Enquadramento opcional vindo do catálogo: ajuste (cover/contain), foco (object-position) e fundo.
const estiloImg = (p) => {
  const e = { objectFit: p.ajuste || 'cover', objectPosition: p.foco || '50% 50%' }
  if (p.brilho) {
    // Brilho em volta da silhueta (PNG transparente). O recuo evita que ele vaze para fora da caixa.
    e.filter = `drop-shadow(0 0 3px ${p.brilho}) drop-shadow(0 0 14px ${p.brilho}b0)`
    e.padding = '9%'
  }
  return e
}
const estiloArte = (p) => (p.fundo ? { background: p.fundo } : undefined)

function Slot({ produto, selecionado, aoSelecionar }) {
  const s = selo(produto.preco)
  const esgotado = produto.estoque < 1
  return (
    <button
      type="button" className={'slot' + (esgotado ? ' esgotado' : '')} aria-pressed={selecionado}
      onClick={() => aoSelecionar(produto.id)}
    >
      <span className="arte" style={estiloArte(produto)}>
        <img src={produto.imagemUrl} alt="" loading="lazy" style={estiloImg(produto)} />
        <span className={'selo ' + s.classe}>{s.nome}</span>
      </span>
      <span className="nome">{produto.nome}</span>
      <span className="linha">
        <span className="preco" title={brl(produto.preco)}>{brlAbrev(produto.preco)}</span>
        <span className="disp">{disponibilidade(produto.estoque)}</span>
      </span>
    </button>
  )
}

function Ficha({ produto, naBolsa, aoAdicionar }) {
  if (!produto) return <aside className="pag-dir ficha"><p className="mudo">Nenhuma peça no acervo.</p></aside>
  const s = selo(produto.preco)
  const esgotado = produto.estoque < 1
  const limite = naBolsa >= produto.estoque
  return (
    <aside id="ficha" className="pag-dir ficha" aria-live="polite">
      <div className="arte" style={estiloArte(produto)}><img src={produto.imagemUrl} alt={produto.nome} style={estiloImg(produto)} /></div>
      <div>
        <p className="obra">{produto.obra}, {s.nome.toLowerCase()}</p>
        <h2>{produto.nome}</h2>
      </div>
      <p className="desc">{produto.descricao}</p>
      <div className="valor">
        <span className="preco">{brlAbrev(produto.preco)}</span>
        <span className={'disp' + (produto.estoque === 1 ? ' unica' : '')}>{disponibilidade(produto.estoque)}</span>
      </div>
      <p className="completo">{brl(produto.preco)}</p>
      <button type="button" className="botao" disabled={esgotado || limite} onClick={() => aoAdicionar(produto)}>
        {esgotado ? 'Peça esgotada' : limite ? 'Já está na bolsa' : 'Pôr na bolsa'}
      </button>
    </aside>
  )
}

export default function Acervo({ produtos, carregando, bolsa, selecionadoId, aoSelecionar: selecionar, aoAdicionar }) {
  // Em telas estreitas a ficha fica abaixo da grade: leva o usuário até ela ao escolher um slot.
  const aoSelecionar = (id) => {
    selecionar(id)
    if (window.innerWidth <= 900) {
      setTimeout(() => document.getElementById('ficha')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
    }
  }
  const lista = [...produtos].sort((a, b) => b.preco - a.preco)
  const selecionado = lista.find((p) => p.id === selecionadoId) || lista[0]
  const naBolsa = (id) => bolsa.itens.find((i) => i.produtoId === id)?.quantidade || 0

  return (
    <div className="tela">
      <div className="titulo">
        <span className="v-kanji" aria-hidden="true">図鑑</span>
        <h1>Acervo</h1>
      </div>
      <div className="livro">
        <div className="pag-esq">
          <div className="slots">
            {carregando && Array.from({ length: 6 }, (_, i) => <div key={i} className="slot-esqueleto" aria-hidden="true" />)}
            {!carregando && lista.length === 0 && <p className="mudo">O acervo está vazio no momento.</p>}
            {lista.map((p) => (
              <Slot key={p.id} produto={p} selecionado={selecionado?.id === p.id} aoSelecionar={aoSelecionar} />
            ))}
          </div>
        </div>
        <Ficha produto={selecionado} naBolsa={selecionado ? naBolsa(selecionado.id) : 0} aoAdicionar={aoAdicionar} />
      </div>
    </div>
  )
}
