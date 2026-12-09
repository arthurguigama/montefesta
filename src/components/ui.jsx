import { createContext, useCallback, useContext, useEffect, useId, useState } from 'react'

export function Logo({ tamanho = 32, texto = true }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={tamanho} height={tamanho} viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="17" fill="#FDE3EE" />
        <ellipse cx="13" cy="14" rx="5" ry="6.5" fill="#D3135F" />
        <ellipse cx="23" cy="13" rx="5" ry="6.5" fill="#7B2FBE" />
        <path d="M13 20.5 Q15 25 18 27 M23 19.5 Q21 24 18 27" stroke="#2A1630" strokeWidth="1.5" fill="none" />
      </svg>
      {texto && <span className="font-display text-2xl font-bold text-rosa-600">MontaFesta</span>}
    </span>
  )
}

const estilosBotao = {
  primario: 'bg-rosa-500 hover:bg-rosa-600 text-white shadow-sm',
  secundario: 'bg-white border-2 border-roxo-200 text-roxo-700 hover:bg-roxo-50',
  fantasma: 'text-tinta-2 hover:bg-rosa-50',
  perigo: 'bg-white border-2 border-red-200 text-erro hover:bg-red-50',
  whatsapp: 'bg-[#1F7A44] hover:bg-[#186437] text-white',
}

export function Botao({ variante = 'primario', className = '', carregando, children, ...props }) {
  return (
    <button
      {...props}
      disabled={props.disabled || carregando}
      className={`inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-2xl font-bold text-sm transition ${estilosBotao[variante]} ${className}`}
    >
      {carregando ? 'Aguarde…' : children}
    </button>
  )
}

export function Campo({ label, dica, erro, className = '', as = 'input', children, ...props }) {
  const id = useId()
  const Tag = as
  const base = 'w-full px-3.5 py-2.5 bg-fundo border-2 border-rosa-200 rounded-xl text-[15px] focus:outline-none focus:border-rosa-500'
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-bold text-tinta-2">{label}</label>
      <Tag id={id} className={base} {...props}>{children}</Tag>
      {dica && !erro && <span className="text-xs text-mudo">{dica}</span>}
      {erro && <span className="text-xs font-semibold text-erro">{erro}</span>}
    </div>
  )
}

export function Aviso({ tipo = 'erro', children }) {
  if (!children) return null
  const cores = tipo === 'erro' ? 'bg-red-50 text-erro border-red-200' : tipo === 'ok' ? 'bg-verde-50 text-verde-700 border-green-200' : 'bg-roxo-50 text-roxo-700 border-roxo-200'
  return <p role={tipo === 'erro' ? 'alert' : 'status'} className={`text-sm font-semibold border rounded-xl px-3.5 py-2.5 ${cores}`}>{children}</p>
}

export function Cartao({ className = '', children }) {
  return <div className={`bg-white border-2 border-rosa-200 rounded-3xl ${className}`}>{children}</div>
}

export function Carregando({ texto = 'Carregando…' }) {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-mudo" role="status">
      <Logo tamanho={44} texto={false} />
      <span className="text-sm font-semibold">{texto}</span>
    </div>
  )
}

export function Modal({ aberto, aoFechar, titulo, children, largura = 'max-w-lg' }) {
  useEffect(() => {
    if (!aberto) return
    const tecla = (e) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aberto, aoFechar])
  if (!aberto) return null
  return (
    <div className="fixed inset-0 z-50 bg-tinta/40 flex items-end sm:items-center justify-center p-0 sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div role="dialog" aria-modal="true" aria-label={titulo} className={`bg-white w-full ${largura} rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto`}>
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b-2 border-rosa-200 sticky top-0 bg-white">
          <h2 className="font-display text-xl font-bold">{titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="w-11 h-11 rounded-xl hover:bg-rosa-50 text-mudo text-2xl leading-none">×</button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

// ----- Avisos rápidos (toast) -----
const ToastContext = createContext(() => {})
export function ToastProvider({ children }) {
  const [itens, setItens] = useState([])
  const mostrar = useCallback((texto, tipo = 'ok') => {
    const id = Math.random()
    setItens((l) => [...l, { id, texto, tipo }].slice(-2))
    setTimeout(() => setItens((l) => l.filter((t) => t.id !== id)), 3500)
  }, [])
  return (
    <ToastContext.Provider value={mostrar}>
      {children}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm" aria-live="polite">
        {itens.map((t) => (
          <div key={t.id} className={`${t.tipo === 'erro' ? 'bg-erro' : 'bg-tinta'} text-white text-sm font-semibold px-4 py-3 rounded-2xl shadow-lg`}>{t.texto}</div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
export const useToast = () => useContext(ToastContext)
