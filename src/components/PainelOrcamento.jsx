import { formatarData, formatarMoeda, numero, precoPorFesta } from '../lib/format'
import { livres } from '../lib/useDisponibilidade'
import { Botao, Campo, useToast } from './ui'

export const ORCAMENTO_VAZIO = { cliente: '', data: '', itens: [], frete: '', montagem: '', ajuste: '' }

export function calcularTotais(orc, pecas) {
  const linhas = orc.itens
    .map((i) => ({ ...i, peca: pecas.find((p) => p.id === i.pecaId) }))
    .filter((l) => l.peca)
    .map((l) => ({ ...l, unitario: precoPorFesta(l.peca), subtotal: precoPorFesta(l.peca) * l.qtd }))
  const pecasTotal = linhas.reduce((s, l) => s + l.subtotal, 0)
  const frete = numero(orc.frete)
  const montagem = numero(orc.montagem)
  const ajustePct = numero(orc.ajuste)
  const base = pecasTotal + frete + montagem
  const ajuste = base * (ajustePct / 100)
  return { linhas, pecasTotal, frete, montagem, ajustePct, ajuste, total: Math.max(0, base + ajuste), unidades: linhas.reduce((s, l) => s + l.qtd, 0) }
}

function textoWhatsApp(orc, t, empresa) {
  let s = `🎈 *ORÇAMENTO — ${empresa.nome.toUpperCase()}* 🎂\n`
  if (orc.cliente.trim()) s += `✨ *Cliente/Tema:* ${orc.cliente.trim()}\n`
  if (orc.data) s += `📅 *Data da festa:* ${formatarData(orc.data)}\n`
  s += `\n*Itens inclusos na locação:*\n`
  t.linhas.forEach((l) => { s += `• ${l.qtd}x ${l.peca.nome} — ${formatarMoeda(l.subtotal)}\n` })
  if (t.frete > 0) s += `\n🚚 *Frete / entrega:* ${formatarMoeda(t.frete)}`
  if (t.montagem > 0) s += `\n🛠️ *Montagem / desmontagem:* ${formatarMoeda(t.montagem)}`
  if (t.ajustePct < 0) s += `\n🎁 *Desconto (${Math.abs(t.ajustePct)}%):* -${formatarMoeda(Math.abs(t.ajuste))}`
  if (t.ajustePct > 0) s += `\n📌 *Acréscimo (${t.ajustePct}%):* +${formatarMoeda(t.ajuste)}`
  s += `\n\n💰 *VALOR TOTAL: ${formatarMoeda(t.total)}*`
  s += `\n\n_Orçamento sujeito à disponibilidade da data. Vamos reservar a sua festa? 💖_`
  return s
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = texto
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  }
}

export default function PainelOrcamento({ orc, setOrc, pecas, empresa, mapaDisp = {}, podeEditar = false, aoReservar }) {
  const toast = useToast()
  const t = calcularTotais(orc, pecas)
  const mudar = (campo) => (e) => setOrc((o) => ({ ...o, [campo]: e.target.value }))
  const alterarQtd = (pecaId, delta) => setOrc((o) => ({
    ...o,
    itens: o.itens
      .map((i) => (i.pecaId === pecaId ? { ...i, qtd: i.qtd + delta } : i))
      .filter((i) => i.qtd > 0),
  }))

  async function copiarTexto() {
    if (t.linhas.length === 0) return toast('Inclua pelo menos uma peça.', 'erro')
    const ok = await copiar(textoWhatsApp(orc, t, empresa))
    toast(ok ? 'Orçamento copiado! É só colar no WhatsApp.' : 'Não consegui copiar.', ok ? 'ok' : 'erro')
  }

  function abrirWhatsApp() {
    if (t.linhas.length === 0) return toast('Inclua pelo menos uma peça.', 'erro')
    window.open(`https://wa.me/?text=${encodeURIComponent(textoWhatsApp(orc, t, empresa))}`, '_blank', 'noopener')
  }

  return (
    <section aria-label="Orçamento" className="bg-white border-2 border-rosa-200 rounded-3xl overflow-hidden">
      <div className="bg-roxo-700 text-white px-5 py-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">Orçamento da festa</h2>
          <p className="text-xs text-roxo-100">{t.unidades} {t.unidades === 1 ? 'peça' : 'peças'} selecionadas</p>
        </div>
        <button type="button" onClick={() => setOrc(ORCAMENTO_VAZIO)} className="text-sm font-bold underline min-h-11 px-2">Limpar</button>
      </div>
      <div className="p-5 flex flex-col gap-4">
        <Campo label="Cliente ou tema da festa" placeholder="Ex.: Maria Clara — tema Jardim" value={orc.cliente} onChange={mudar('cliente')} />
        <Campo label="Data da festa" type="date" value={orc.data} onChange={mudar('data')} />

        <div className="flex flex-col gap-2 border-y-2 border-rosa-200 py-4">
          {t.linhas.length === 0 ? (
            <p className="text-sm text-mudo text-center py-4">Nenhuma peça ainda. Toque em <strong>Incluir</strong> no acervo.</p>
          ) : t.linhas.map((l) => {
            const disp = orc.data ? livres(l.peca, mapaDisp) : l.peca.quantidade - (l.peca.em_reparo || 0)
            const conflito = l.qtd > disp
            return (
            <div key={l.pecaId} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${conflito ? 'bg-red-50 border border-red-200' : 'bg-rosa-50'}`}>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold line-clamp-2">{l.peca.nome}</p>
                <p className="text-xs text-mudo">{formatarMoeda(l.unitario)} cada</p>
                {conflito && <p className="text-xs font-bold text-erro">Só {disp} livre{disp === 1 ? '' : 's'}{orc.data ? ` em ${formatarData(orc.data)}` : ''}</p>}
              </div>
              <div className="flex items-center gap-1">
                <button type="button" aria-label={`Menos ${l.peca.nome}`} onClick={() => alterarQtd(l.pecaId, -1)} className="w-11 h-11 rounded-xl bg-white border-2 border-rosa-200 font-bold">−</button>
                <span className="w-7 text-center font-bold text-sm">{l.qtd}</span>
                <button type="button" aria-label={`Mais ${l.peca.nome}`} disabled={l.qtd >= l.peca.quantidade} onClick={() => alterarQtd(l.pecaId, 1)} className="w-11 h-11 rounded-xl bg-white border-2 border-rosa-200 font-bold">+</button>
              </div>
              <span className="w-20 text-right text-sm font-bold">{formatarMoeda(l.subtotal)}</span>
            </div>
            )
          })}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo label="Frete (R$)" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={orc.frete} onChange={mudar('frete')} />
          <Campo label="Montagem (R$)" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={orc.montagem} onChange={mudar('montagem')} />
        </div>
        <Campo label="Desconto ou acréscimo (%)" type="number" inputMode="decimal" step="1" placeholder="0" dica="Use número negativo para desconto. Ex.: -10" value={orc.ajuste} onChange={mudar('ajuste')} />

        <div className="bg-rosa-50 rounded-2xl p-4 flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between"><span className="text-tinta-2">Peças</span><span>{formatarMoeda(t.pecasTotal)}</span></div>
          <div className="flex justify-between"><span className="text-tinta-2">Frete + montagem</span><span>{formatarMoeda(t.frete + t.montagem)}</span></div>
          {t.ajustePct !== 0 && <div className="flex justify-between"><span className="text-tinta-2">{t.ajustePct < 0 ? 'Desconto' : 'Acréscimo'} ({t.ajustePct}%)</span><span>{t.ajuste < 0 ? '-' : '+'}{formatarMoeda(Math.abs(t.ajuste))}</span></div>}
          <div className="flex justify-between items-baseline border-t-2 border-rosa-200 pt-2 mt-1">
            <span className="font-bold">Valor final</span>
            <span className="font-display text-3xl font-bold text-rosa-600">{formatarMoeda(t.total)}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {podeEditar && <Botao onClick={() => (t.linhas.length ? aoReservar(t) : toast('Inclua pelo menos uma peça.', 'erro'))}>Reservar festa</Botao>}
          <Botao variante="whatsapp" onClick={abrirWhatsApp}>Enviar orçamento pelo WhatsApp</Botao>
          <Botao variante="secundario" onClick={copiarTexto}>Copiar texto</Botao>
        </div>
      </div>
    </section>
  )
}
