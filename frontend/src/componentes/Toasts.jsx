export default function Toasts({ itens, fechar }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {itens.map((t) => (
        <button key={t.id} type="button" className={'toast ' + t.tipo} onClick={() => fechar(t.id)}>
          {t.texto}
        </button>
      ))}
    </div>
  )
}
