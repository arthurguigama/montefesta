import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { formatarData, formatarMoeda } from '../lib/format'
import { FORMAS, hojeISO, linkWhatsApp, mensagemCobranca, saldo } from '../lib/pedidos'
import { Aviso, Cartao, Carregando } from '../components/ui'
import { usePedidosLista } from './Pedidos'

const NOME_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export default function Pagamentos() {
  const { empresa } = useAuth()
  const { pedidos, carregando, erro } = usePedidosLista(empresa.id)
  const [mes, setMes] = useState(hojeISO().slice(0, 7))

  const dados = useMemo(() => {
    const recebimentos = pedidos.flatMap((p) => (p.pagamentos || []).map((pg) => ({ ...pg, pedido: p })))
      .filter((r) => r.pago_em.startsWith(mes))
      .sort((a, b) => b.pago_em.localeCompare(a.pago_em))
    const aReceber = pedidos.filter((p) => saldo(p) > 0).sort((a, b) => a.data_festa.localeCompare(b.data_festa))
    const festasDoMes = pedidos.filter((p) => p.status !== 'cancelado' && p.data_festa.startsWith(mes))
    return {
      recebimentos,
      aReceber,
      recebido: recebimentos.reduce((s, r) => s + Number(r.valor), 0),
      totalAReceber: aReceber.reduce((s, p) => s + saldo(p), 0),
      vendido: festasDoMes.reduce((s, p) => s + Number(p.total), 0),
      festas: festasDoMes.length,
    }
  }, [pedidos, mes])

  if (carregando) return <Carregando texto="Carregando pagamentos…" />
  const [a, m] = mes.split('-').map(Number)
  const nomeMes = `${NOME_MES[m - 1]} de ${a}`
  const hoje = hojeISO()

  return (
    <div className="flex flex-col gap-5 max-w-4xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Pagamentos</h1>
          <p className="text-sm text-mudo">O que entrou e o que falta receber</p>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-tinta-2">Mês</span>
          <input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="min-h-11 px-3 bg-white border-2 border-rosa-200 rounded-xl text-[15px] font-semibold" />
        </label>
      </header>
      <Aviso>{erro}</Aviso>

      <div className="grid sm:grid-cols-3 gap-3">
        <Cartao className="p-4 flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-mudo">Recebido em {NOME_MES[m - 1]}</span>
          <span className="font-display text-3xl font-bold text-verde-700">{formatarMoeda(dados.recebido)}</span>
          <span className="text-xs text-mudo">{dados.recebimentos.length} pagamento{dados.recebimentos.length === 1 ? '' : 's'}</span>
        </Cartao>
        <Cartao className="p-4 flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-mudo">Festas de {NOME_MES[m - 1]}</span>
          <span className="font-display text-3xl font-bold">{formatarMoeda(dados.vendido)}</span>
          <span className="text-xs text-mudo">{dados.festas} festa{dados.festas === 1 ? '' : 's'}</span>
        </Cartao>
        <Cartao className="p-4 flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-mudo">Falta receber (todos)</span>
          <span className="font-display text-3xl font-bold text-ambar-700">{formatarMoeda(dados.totalAReceber)}</span>
          <span className="text-xs text-mudo">{dados.aReceber.length} pedido{dados.aReceber.length === 1 ? '' : 's'}</span>
        </Cartao>
      </div>

      <Cartao className="p-5 flex flex-col gap-3">
        <h2 className="font-bold text-lg">Falta receber</h2>
        {dados.aReceber.length === 0 ? <p className="text-sm text-mudo">Nada pendente.</p> : dados.aReceber.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-rosa-200 pb-3 last:border-0 last:pb-0">
            <Link to={`/pedidos/${p.id}`} className="min-w-0">
              <p className="font-bold"><span className="text-mudo font-semibold">#{p.numero}</span> {p.cliente_nome}</p>
              <p className={`text-sm ${p.data_festa < hoje ? 'text-erro font-semibold' : 'text-mudo'}`}>Festa {formatarData(p.data_festa)}{p.data_festa < hoje ? ' (já passou)' : ''}</p>
            </Link>
            <div className="flex items-center gap-3">
              <span className="font-bold text-ambar-700">{formatarMoeda(saldo(p))}</span>
              <a href={linkWhatsApp(p.cliente_telefone, mensagemCobranca(p, empresa))} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center min-h-11 px-3 rounded-xl bg-[#1F7A44] text-white text-sm font-bold">Cobrar</a>
            </div>
          </div>
        ))}
      </Cartao>

      <Cartao className="p-5 flex flex-col gap-3">
        <h2 className="font-bold text-lg">Recebimentos de {nomeMes}</h2>
        {dados.recebimentos.length === 0 ? <p className="text-sm text-mudo">Nenhum pagamento neste mês.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[460px]">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-mudo"><th className="py-2 pr-2">Data</th><th className="py-2 pr-2">Pedido</th><th className="py-2 pr-2">Forma</th><th className="py-2 text-right">Valor</th></tr></thead>
              <tbody>
                {dados.recebimentos.map((r) => (
                  <tr key={r.id} className="border-t border-rosa-200">
                    <td className="py-2.5 pr-2">{formatarData(r.pago_em)}</td>
                    <td className="py-2.5 pr-2"><Link to={`/pedidos/${r.pedido.id}`} className="font-semibold">#{r.pedido.numero} {r.pedido.cliente_nome}</Link></td>
                    <td className="py-2.5 pr-2">{FORMAS[r.forma]}</td>
                    <td className="py-2.5 text-right font-bold">{formatarMoeda(r.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>
    </div>
  )
}
