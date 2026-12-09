import { useEffect, useMemo, useState } from 'react'
import { Aviso, Botao, Campo, Modal } from './ui'
import { formatarData, formatarMoeda, numero, precoPorFesta } from '../lib/format'
import { FORMAS, hojeISO, somarDias } from '../lib/pedidos'
import { livres, useDisponibilidade } from '../lib/useDisponibilidade'
import { mensagemErro, supabase } from '../lib/supabase'

// Formulário de reserva: usado para criar (a partir do orçamento) e para editar um pedido
// inicial = { cliente_nome, cliente_telefone, tema, data_festa, retirada_data, retirada_hora, devolucao_data,
//             devolucao_hora, frete, montagem, ajuste, observacoes, itens: [{peca_id, nome, quantidade, preco_unitario}] }
export default function ModalPedido({ aberto, aoFechar, aoSalvar, inicial, pecas, pedidoId = null }) {
  const [f, setF] = useState(null)
  const [itens, setItens] = useState([])
  const [sinal, setSinal] = useState({ valor: '', forma: 'pix' })
  const [mesmoAssim, setMesmoAssim] = useState(false)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [adicionar, setAdicionar] = useState('')

  useEffect(() => {
    if (!aberto || !inicial) return
    const festa = inicial.data_festa || ''
    setF({
      cliente_nome: inicial.cliente_nome || '', cliente_telefone: inicial.cliente_telefone || '', tema: inicial.tema || '',
      data_festa: festa,
      retirada_data: inicial.retirada_data || festa, retirada_hora: inicial.retirada_hora?.slice(0, 5) || '',
      devolucao_data: inicial.devolucao_data || (festa ? somarDias(festa, 1) : ''), devolucao_hora: inicial.devolucao_hora?.slice(0, 5) || '',
      frete: String(inicial.frete ?? ''), montagem: String(inicial.montagem ?? ''), ajuste: String(inicial.ajuste ?? ''),
      observacoes: inicial.observacoes || '',
    })
    setItens(inicial.itens || [])
    setSinal({ valor: '', forma: 'pix' })
    setMesmoAssim(false)
    setErro('')
  }, [aberto, inicial])

  const { mapa } = useDisponibilidade(f?.retirada_data, f?.devolucao_data, pedidoId)

  const conflitos = useMemo(() => itens.flatMap((i) => {
    const peca = pecas.find((p) => p.id === i.peca_id)
    if (!peca) return []
    const disp = livres(peca, mapa)
    if (i.quantidade <= disp) return []
    const motivos = []
    if (mapa[peca.id]) motivos.push(`reservada em ${mapa[peca.id].pedidos}`)
    if (peca.em_reparo) motivos.push(`${peca.em_reparo} em reparo`)
    return [`${peca.nome}: pediu ${i.quantidade}, livres ${disp} (${motivos.join('; ')})`]
  }), [itens, pecas, mapa])

  if (!f) return null

  const mudar = (c) => (e) => {
    const v = e.target.value
    setF((o) => {
      const n = { ...o, [c]: v }
      // ao mudar a data da festa, sugere retirada no dia e devolução no dia seguinte
      if (c === 'data_festa' && v && !pedidoId) { n.retirada_data = v; n.devolucao_data = somarDias(v, 1) }
      return n
    })
  }
  const chave = (i) => i.peca_id || `sem-peca:${i.nome}`
  const alterarQtd = (k, delta) => { setErro(''); setItens((l) => l.map((i) => (chave(i) === k ? { ...i, quantidade: i.quantidade + delta } : i)).filter((i) => i.quantidade > 0)) }
  const sub = itens.reduce((s, i) => s + i.quantidade * Number(i.preco_unitario), 0)
  const total = Math.max(0, sub + numero(f.frete) + numero(f.montagem) + numero(f.ajuste))
  const disponiveisParaAdicionar = pecas.filter((p) => !itens.some((i) => i.peca_id === p.id))

  function incluirPeca(id) {
    const p = pecas.find((x) => x.id === id)
    setErro('')
    if (p) setItens((l) => [...l, { peca_id: p.id, nome: p.nome, quantidade: 1, preco_unitario: Number(precoPorFesta(p).toFixed(2)) }])
    setAdicionar('')
  }

  async function salvar(e) {
    e.preventDefault()
    setErro('')
    if (!f.cliente_nome.trim()) return setErro('Informe o nome do cliente.')
    if (!f.data_festa || !f.retirada_data || !f.devolucao_data) return setErro('Preencha as datas da festa, da retirada e da devolução.')
    if (f.devolucao_data < f.retirada_data) return setErro('A devolução não pode ser antes da retirada.')
    if (itens.length === 0) return setErro('Inclua pelo menos uma peça.')
    if (conflitos.length > 0 && !mesmoAssim) return setErro('Algumas peças não estão livres nessas datas. Confira abaixo ou marque "Reservar mesmo assim".')
    setSalvando(true)
    const p = {
      ...f,
      id: pedidoId,
      frete: numero(f.frete), montagem: numero(f.montagem), ajuste: numero(f.ajuste),
      itens: itens.map((i) => ({ peca_id: i.peca_id || null, nome: i.nome, quantidade: i.quantidade, preco_unitario: Number(i.preco_unitario) })),
      sinal: !pedidoId && numero(sinal.valor) > 0 ? { valor: numero(sinal.valor), forma: sinal.forma, pago_em: hojeISO() } : null,
    }
    const { data, error } = await supabase.rpc('salvar_pedido', { p })
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    aoSalvar(data)
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={pedidoId ? 'Editar pedido' : 'Reservar festa'} largura="max-w-2xl">
      <form onSubmit={salvar} className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-3">
          <legend className="font-bold mb-2">Cliente</legend>
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo label="Nome do cliente" required maxLength={120} value={f.cliente_nome} onChange={mudar('cliente_nome')} />
            <Campo label="WhatsApp do cliente" type="tel" inputMode="tel" placeholder="(11) 99999-9999" value={f.cliente_telefone} onChange={mudar('cliente_telefone')} />
          </div>
          <Campo label="Tema da festa" placeholder="Ex.: Jardim encantado" value={f.tema} onChange={mudar('tema')} />
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="font-bold mb-2">Datas</legend>
          <Campo label="Data da festa" type="date" required value={f.data_festa} onChange={mudar('data_festa')} />
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <Campo label="Retirada" type="date" required value={f.retirada_data} onChange={mudar('retirada_data')} />
            <Campo label="Horário" type="time" value={f.retirada_hora} onChange={mudar('retirada_hora')} />
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <Campo label="Devolução" type="date" required value={f.devolucao_data} onChange={mudar('devolucao_data')} />
            <Campo label="Horário" type="time" value={f.devolucao_hora} onChange={mudar('devolucao_hora')} />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="font-bold mb-2">Peças</legend>
          {itens.map((i) => (
            <div key={chave(i)} className="flex items-center gap-2 bg-rosa-50 rounded-xl px-3 py-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold line-clamp-2">{i.nome}</p>
                <p className="text-xs text-mudo">{formatarMoeda(i.preco_unitario)} cada{!i.peca_id && ' · fora do acervo'}</p>
              </div>
              <button type="button" aria-label={`Menos ${i.nome}`} onClick={() => alterarQtd(chave(i), -1)} className="w-11 h-11 rounded-xl bg-white border-2 border-rosa-200 font-bold">−</button>
              <span className="w-7 text-center font-bold text-sm">{i.quantidade}</span>
              <button type="button" aria-label={`Mais ${i.nome}`} onClick={() => alterarQtd(chave(i), 1)} className="w-11 h-11 rounded-xl bg-white border-2 border-rosa-200 font-bold">+</button>
              <span className="w-20 text-right text-sm font-bold">{formatarMoeda(i.quantidade * i.preco_unitario)}</span>
            </div>
          ))}
          {disponiveisParaAdicionar.length > 0 && (
            <label className="flex flex-col gap-1.5">
              <span className="sr-only">Adicionar peça</span>
              <select value={adicionar} onChange={(e) => incluirPeca(e.target.value)} className="min-h-11 px-3 bg-fundo border-2 border-dashed border-rosa-200 rounded-xl text-sm font-semibold text-roxo-700">
                <option value="">+ Adicionar outra peça…</option>
                {disponiveisParaAdicionar.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </label>
          )}
          {conflitos.length > 0 && (
            <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-3 flex flex-col gap-2">
              <p className="text-sm font-bold text-erro">Peças que não estão livres de {formatarData(f.retirada_data)} a {formatarData(f.devolucao_data)}:</p>
              <ul className="text-sm text-erro list-disc pl-5">{conflitos.map((c) => <li key={c}>{c}</li>)}</ul>
              <label className="flex items-center gap-2 text-sm font-semibold text-tinta-2 min-h-11">
                <input type="checkbox" className="w-5 h-5" checked={mesmoAssim} onChange={(e) => setMesmoAssim(e.target.checked)} /> Reservar mesmo assim
              </label>
            </div>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="font-bold mb-2">Valores</legend>
          <div className="grid grid-cols-3 gap-3">
            <Campo label="Frete (R$)" type="number" inputMode="decimal" min="0" step="0.01" value={f.frete} onChange={mudar('frete')} />
            <Campo label="Montagem (R$)" type="number" inputMode="decimal" min="0" step="0.01" value={f.montagem} onChange={mudar('montagem')} />
            <Campo label="Desconto/acréscimo (R$)" type="number" inputMode="decimal" step="0.01" value={f.ajuste} onChange={mudar('ajuste')} />
          </div>
          {!pedidoId && (
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Sinal recebido (R$)" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={sinal.valor} onChange={(e) => setSinal((s) => ({ ...s, valor: e.target.value }))} />
              <Campo as="select" label="Forma do sinal" value={sinal.forma} onChange={(e) => setSinal((s) => ({ ...s, forma: e.target.value }))}>
                {Object.entries(FORMAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </Campo>
            </div>
          )}
          <Campo as="textarea" rows={2} label="Observações" placeholder="Ex.: entregar no salão, cliente busca de carro" value={f.observacoes} onChange={mudar('observacoes')} />
          <div className="bg-rosa-50 rounded-2xl px-4 py-3 flex items-baseline justify-between">
            <span className="font-bold">Total</span>
            <span className="font-display text-3xl font-bold text-rosa-600">{formatarMoeda(total)}</span>
          </div>
        </fieldset>

        <Aviso>{erro}</Aviso>
        <div className="flex gap-3 justify-end">
          <Botao type="button" variante="fantasma" onClick={aoFechar}>Cancelar</Botao>
          <Botao type="submit" carregando={salvando}>{pedidoId ? 'Salvar alterações' : 'Confirmar reserva'}</Botao>
        </div>
      </form>
    </Modal>
  )
}
