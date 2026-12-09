import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { mensagemErro, supabase } from '../lib/supabase'
import { formatarData, formatarMoeda } from '../lib/format'
import { STATUS, diaDaSemana, saldo } from '../lib/pedidos'
import { Aviso, Carregando } from '../components/ui'

const ABAS = [
  { id: 'proximos', rotulo: 'Em andamento' },
  { id: 'receber', rotulo: 'A receber' },
  { id: 'concluidos', rotulo: 'Concluídos' },
  { id: 'cancelados', rotulo: 'Cancelados' },
]

export function usePedidosLista(empresaId) {
  const [pedidos, setPedidos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('pedidos')
      .select('id, numero, cliente_nome, cliente_telefone, tema, data_festa, retirada_data, retirada_hora, devolucao_data, devolucao_hora, status, total, pagamentos(valor, pago_em, forma), pedido_itens(nome, quantidade)')
      .eq('empresa_id', empresaId).order('data_festa', { ascending: true }).limit(2000)
    if (error) setErro(mensagemErro(error)); else setPedidos(data)
    setCarregando(false)
  }, [empresaId])
  useEffect(() => { carregar() }, [carregar])
  useEffect(() => {
    const aoVoltar = () => document.visibilityState === 'visible' && carregar()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
  }, [carregar])
  return { pedidos, carregando, erro, recarregar: carregar }
}

export function CartaoPedido({ p, detalhe }) {
  const falta = saldo(p)
  return (
    <Link to={`/pedidos/${p.id}`} className="block bg-white border-2 border-rosa-200 rounded-2xl p-4 hover:border-rosa-500 transition">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-[16px]"><span className="text-mudo font-semibold">#{p.numero}</span> {p.cliente_nome}</p>
          <p className="text-sm text-mudo">{detalhe ?? <>Festa {diaDaSemana(p.data_festa)}, {formatarData(p.data_festa)}{p.tema ? ` · ${p.tema}` : ''}</>}</p>
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${STATUS[p.status].cor}`}>{STATUS[p.status].rotulo}</span>
      </div>
      <div className="flex justify-between items-end mt-3 text-sm">
        <span className="text-mudo">Total <strong className="text-tinta">{formatarMoeda(p.total)}</strong></span>
        {falta > 0 ? <span className="font-bold text-ambar-700">Falta {formatarMoeda(falta)}</span>
          : p.status !== 'cancelado' && <span className="font-bold text-verde-700">Pago</span>}
      </div>
    </Link>
  )
}

export default function Pedidos() {
  const { empresa } = useAuth()
  const { pedidos, carregando, erro } = usePedidosLista(empresa.id)
  const [aba, setAba] = useState('proximos')
  const [busca, setBusca] = useState('')

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    let l = pedidos.filter((p) => !termo || p.cliente_nome.toLowerCase().includes(termo) || (p.tema || '').toLowerCase().includes(termo) || String(p.numero) === termo.replace('#', ''))
    if (aba === 'proximos') l = l.filter((p) => p.status === 'reservado' || p.status === 'retirado').sort((a, b) => a.retirada_data.localeCompare(b.retirada_data))
    if (aba === 'receber') l = l.filter((p) => saldo(p) > 0)
    if (aba === 'concluidos') l = l.filter((p) => p.status === 'devolvido').reverse()
    if (aba === 'cancelados') l = l.filter((p) => p.status === 'cancelado').reverse()
    return l
  }, [pedidos, aba, busca])

  if (carregando) return <Carregando texto="Carregando pedidos…" />

  return (
    <div className="flex flex-col gap-5 max-w-4xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Pedidos</h1>
          <p className="text-sm text-mudo">Para criar um pedido, monte o orçamento no Acervo e toque em <strong>Reservar festa</strong>.</p>
        </div>
        <Link to="/" className="inline-flex items-center min-h-11 px-4 rounded-2xl font-bold text-sm bg-rosa-500 hover:bg-rosa-600 text-white">+ Novo pedido</Link>
      </header>
      <Aviso>{erro}</Aviso>

      <div className="flex flex-col sm:flex-row gap-3">
        <div role="group" aria-label="Filtrar pedidos" className="flex gap-1 bg-rosa-100 p-1.5 rounded-2xl overflow-x-auto">
          {ABAS.map((a) => (
            <button key={a.id} type="button" aria-pressed={aba === a.id} onClick={() => setAba(a.id)}
              className={`min-h-11 px-3.5 rounded-xl text-sm font-bold whitespace-nowrap ${aba === a.id ? 'bg-white text-rosa-700 shadow-sm' : 'text-tinta-2'}`}>{a.rotulo}</button>
          ))}
        </div>
        <label className="flex-1">
          <span className="sr-only">Buscar pedido</span>
          <input type="search" placeholder="Buscar cliente, tema ou nº" value={busca} onChange={(e) => setBusca(e.target.value)}
            className="w-full min-h-[58px] sm:min-h-full px-4 bg-white border-2 border-rosa-200 rounded-2xl text-[15px] focus:outline-none focus:border-rosa-500" />
        </label>
      </div>

      {lista.length === 0 ? (
        <p className="text-center text-mudo py-12">{pedidos.length === 0 ? 'Nenhum pedido ainda.' : 'Nenhum pedido aqui.'}</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {lista.map((p) => <CartaoPedido key={p.id} p={p} />)}
        </div>
      )}
    </div>
  )
}
