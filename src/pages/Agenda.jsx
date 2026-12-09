import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { formatarData } from '../lib/format'
import { diaDaSemana, hojeISO, hora, somarDias } from '../lib/pedidos'
import { Aviso, Botao, Carregando } from '../components/ui'
import { usePedidosLista } from './Pedidos'

const DIAS_NA_TELA = 14

function Evento({ e }) {
  const p = e.pedido
  const estilo = e.tipo === 'retirada' ? 'bg-rosa-500' : 'bg-roxo-700'
  const itens = (p.pedido_itens || []).map((i) => `${i.quantidade}x ${i.nome}`).join(', ')
  return (
    <Link to={`/pedidos/${p.id}`} className="flex gap-3 items-start bg-white border-2 border-rosa-200 rounded-2xl p-3 hover:border-rosa-500">
      <span className={`${estilo} text-white text-xs font-bold px-2.5 py-1.5 rounded-xl shrink-0 min-w-[84px] text-center`}>
        {e.tipo === 'retirada' ? 'Retirada' : 'Devolução'}{e.hora ? <><br />{e.hora}</> : ''}
      </span>
      <div className="min-w-0">
        <p className="font-bold text-[15px]"><span className="text-mudo font-semibold">#{p.numero}</span> {p.cliente_nome}{p.tema ? ` · ${p.tema}` : ''}</p>
        <p className="text-sm text-mudo line-clamp-2">{itens}</p>
        {e.aviso && <p className="text-xs font-bold text-erro mt-0.5">{e.aviso}</p>}
      </div>
    </Link>
  )
}

export default function Agenda() {
  const { empresa } = useAuth()
  const { pedidos, carregando, erro } = usePedidosLista(empresa.id)
  const hoje = hojeISO()
  const [inicio, setInicio] = useState(hoje)
  const fim = somarDias(inicio, DIAS_NA_TELA - 1)

  const { dias, atrasados } = useMemo(() => {
    const ativos = pedidos.filter((p) => p.status === 'reservado' || p.status === 'retirado')
    const eventos = []
    ativos.forEach((p) => {
      if (p.status === 'reservado') eventos.push({ tipo: 'retirada', data: p.retirada_data, hora: hora(p.retirada_hora), pedido: p })
      eventos.push({ tipo: 'devolucao', data: p.devolucao_data, hora: hora(p.devolucao_hora), pedido: p })
    })
    const atr = []
    ativos.forEach((p) => {
      if (p.status === 'reservado' && p.retirada_data < hoje) atr.push({ tipo: 'retirada', data: p.retirada_data, hora: hora(p.retirada_hora), pedido: p, aviso: `Retirada era ${formatarData(p.retirada_data)}. Já foi retirado? Atualize o pedido.` })
      else if (p.devolucao_data < hoje) atr.push({ tipo: 'devolucao', data: p.devolucao_data, hora: hora(p.devolucao_hora), pedido: p, aviso: `Devolução atrasada desde ${formatarData(p.devolucao_data)}` })
    })
    const porDia = []
    for (let i = 0; i < DIAS_NA_TELA; i++) {
      const d = somarDias(inicio, i)
      const doDia = eventos.filter((e) => e.data === d).sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'))
      porDia.push({ data: d, eventos: doDia })
    }
    return { dias: porDia, atrasados: atr }
  }, [pedidos, inicio, hoje])

  if (carregando) return <Carregando texto="Carregando agenda…" />
  const comEventos = dias.filter((d) => d.eventos.length > 0)

  return (
    <div className="flex flex-col gap-5 max-w-3xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Agenda</h1>
          <p className="text-sm text-mudo">Retiradas e devoluções de {formatarData(inicio)} a {formatarData(fim)}</p>
        </div>
        <div className="flex gap-2">
          <Botao variante="secundario" aria-label="Duas semanas antes" onClick={() => setInicio(somarDias(inicio, -DIAS_NA_TELA))}>←</Botao>
          <Botao variante="secundario" onClick={() => setInicio(hoje)} disabled={inicio === hoje}>Hoje</Botao>
          <Botao variante="secundario" aria-label="Duas semanas depois" onClick={() => setInicio(somarDias(inicio, DIAS_NA_TELA))}>→</Botao>
        </div>
      </header>
      <Aviso>{erro}</Aviso>

      {atrasados.length > 0 && inicio === hoje && (
        <section aria-label="Pendências" className="bg-red-50 border-2 border-red-200 rounded-3xl p-4 flex flex-col gap-3">
          <h2 className="font-bold text-erro">Precisa de atenção ({atrasados.length})</h2>
          {atrasados.map((e) => <Evento key={`a-${e.pedido.id}`} e={e} />)}
        </section>
      )}

      {comEventos.length === 0 ? (
        <p className="text-center text-mudo py-12">Nenhuma retirada ou devolução nesse período.</p>
      ) : comEventos.map((d) => (
        <section key={d.data} aria-label={formatarData(d.data)} className="flex flex-col gap-2">
          <h2 className={`font-bold capitalize ${d.data === hoje ? 'text-rosa-600' : 'text-tinta'}`}>
            {d.data === hoje ? 'Hoje' : d.data === somarDias(hoje, 1) ? 'Amanhã' : diaDaSemana(d.data)}, {formatarData(d.data)}
          </h2>
          {d.eventos.map((e) => <Evento key={`${e.tipo}-${e.pedido.id}`} e={e} />)}
        </section>
      ))}
    </div>
  )
}
