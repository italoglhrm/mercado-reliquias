import { NOME_LOJA } from '../util'

const TELAS = [
  { id: 'acervo', kanji: '図鑑', rotulo: 'Acervo' },
  { id: 'arrematacoes', kanji: '任務', rotulo: 'Arrematações' },
]

function Itens({ tela, irPara, qtdBolsa, abrirBolsa, andamento }) {
  return (
    <>
      {TELAS.map((t) => (
        <button
          key={t.id} className="nav-i" onClick={() => irPara(t.id)}
          aria-current={tela === t.id ? 'page' : undefined}
        >
          <span className="k" aria-hidden="true">{t.kanji}</span>
          <span className="t">{t.rotulo}</span>
          {t.id === 'arrematacoes' && andamento > 0 && <span className="n">{andamento}</span>}
        </button>
      ))}
      <button className="nav-i" onClick={abrirBolsa} aria-label={`Abrir a bolsa (${qtdBolsa} peças)`}>
        <span className="k" aria-hidden="true">袋</span>
        <span className="t">Bolsa</span>
        {qtdBolsa > 0 && <span className="n">{qtdBolsa}</span>}
      </button>
    </>
  )
}

// Coluna lateral (telas largas)
export function Lombada(props) {
  return (
    <aside className="lombada" aria-label="Navegação">
      <span className="marca-v">{NOME_LOJA}</span>
      <nav><Itens {...props} /></nav>
    </aside>
  )
}

// Versão para telas estreitas (a lombada some e entra esta faixa discreta)
export function TopoMovel(props) {
  return (
    <header className="topo-movel">
      <span className="marca">{NOME_LOJA}</span>
      <nav><Itens {...props} /></nav>
    </header>
  )
}
