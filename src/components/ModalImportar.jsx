import { useEffect, useState } from 'react'
import { Aviso, Botao, Modal } from './ui'
import { numero } from '../lib/format'
import { hojeISO } from '../lib/pedidos'

// Converte as peças do backup do app antigo para o formato novo
function converterPecas(json) {
  const lista = Array.isArray(json) ? json : json?.inventory
  if (!Array.isArray(lista)) return []
  return lista
    .filter((i) => i && (i.name || i.nome))
    .map((i) => ({
      nome: String(i.name ?? i.nome).slice(0, 120),
      categoria: String(i.category ?? i.categoria ?? 'Outros') || 'Outros',
      quantidade: Math.max(0, Math.round(numero(i.qty ?? i.quantidade, 1))),
      custo: Math.max(0, numero(i.cost ?? i.custo)),
      festas_retorno: Math.max(1, Math.round(numero(i.paybackTarget ?? i.festas_retorno, 4))),
      margem_manutencao: Math.max(0, numero(i.maintenanceMargin ?? i.margem_manutencao, 10)),
      alugueis: Math.max(0, Math.round(numero(i.rentedCount ?? i.alugueis))),
    }))
}

const STATUS_ANTIGO = {
  'Orçamento': 'reservado',
  'Reservado': 'reservado',
  'Retirado/Entregue': 'retirado',
  'Devolvido e Conferido': 'devolvido',
  'Com Pendência/Reparo': 'devolvido',
}

// Converte os pedidos do backup; os itens são ligados às peças pelo nome
export function converterPedidos(json, pecasAtuais) {
  const lista = json?.ordersHistory
  if (!Array.isArray(lista)) return []
  const porNome = new Map(pecasAtuais.map((p) => [p.nome.trim().toLowerCase(), p.id]))
  return lista.filter((o) => o && Array.isArray(o.items) && o.items.length).map((o) => {
    const total = Math.max(0, numero(o.totalCharged))
    const pago = o.status === 'Pago' ? total : o.status === 'Sinal 50%' ? Math.round(total * 50) / 100 : 0
    const data = /^\d{4}-\d{2}-\d{2}$/.test(o.date || '') ? o.date : hojeISO()
    return {
      cliente_nome: String(o.clientName || 'Cliente').slice(0, 120),
      data_festa: data,
      status: STATUS_ANTIGO[o.logisticsStatus] || 'reservado',
      frete: Math.max(0, numero(o.operationalCost)),
      ajuste: numero(o.adjustmentAmount),
      total,
      pago,
      itens: o.items.map((it) => ({
        peca_id: porNome.get(String(it.name || '').trim().toLowerCase()) || null,
        nome: String(it.name || 'Peça'),
        quantidade: Math.max(1, Math.round(numero(it.qty, 1))),
        preco_unitario: Math.max(0, numero(it.unitPrice)),
        problema: it.issueNote || '',
      })),
    }
  })
}

export default function ModalImportar({ aberto, aoFechar, aoImportar, acervoVazio }) {
  const [json, setJson] = useState(null)
  const [nPecas, setNPecas] = useState(0)
  const [nPedidos, setNPedidos] = useState(0)
  const [comPecas, setComPecas] = useState(true)
  const [comPedidos, setComPedidos] = useState(true)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => { if (aberto) { setJson(null); setErro(''); setComPecas(acervoVazio) } }, [aberto, acervoVazio])

  function ler(e) {
    const arquivo = e.target.files?.[0]
    setErro(''); setJson(null)
    if (!arquivo) return
    const leitor = new FileReader()
    leitor.onload = () => {
      try {
        const dados = JSON.parse(leitor.result)
        const p = converterPecas(dados).length
        const o = Array.isArray(dados?.ordersHistory) ? dados.ordersHistory.filter((x) => x?.items?.length).length : 0
        if (!p && !o) throw new Error('Esse arquivo não parece um backup do app de acervo.')
        setNPecas(p); setNPedidos(o); setComPedidos(o > 0); setJson(dados)
        if (!p) setComPecas(false)
      } catch (err) {
        setErro(err instanceof SyntaxError ? 'Não consegui ler o arquivo. Ele precisa ser .json.' : err.message)
      }
    }
    leitor.readAsText(arquivo)
  }

  async function importar() {
    setEnviando(true)
    setErro('')
    try {
      await aoImportar({ pecas: comPecas ? converterPecas(json) : [], json: comPedidos ? json : null })
      aoFechar()
    } catch (err) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
  }

  const caixa = 'w-5 h-5 shrink-0'
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Importar do app antigo">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-tinta-2">Use o arquivo <strong>.json</strong> gerado pelo botão "Backup" do app antigo. Tudo é <strong>adicionado</strong>: nada do que já existe é apagado.</p>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-tinta-2">Arquivo de backup</span>
          <input type="file" accept=".json,application/json" onChange={ler} className="text-sm file:mr-3 file:min-h-11 file:px-4 file:rounded-xl file:border-0 file:bg-roxo-100 file:text-roxo-700 file:font-bold" />
        </label>
        {json && (
          <div className="flex flex-col gap-2 bg-rosa-50 rounded-2xl p-3">
            <label className="flex items-start gap-2.5 min-h-11 text-sm">
              <input type="checkbox" className={caixa} disabled={!nPecas} checked={comPecas} onChange={(e) => setComPecas(e.target.checked)} />
              <span><strong>{nPecas} peças</strong>{!acervoVazio && <span className="block text-xs text-ambar-700 font-semibold">Seu acervo já tem peças: marque só se elas ainda não foram importadas, para não duplicar.</span>}</span>
            </label>
            <label className="flex items-start gap-2.5 min-h-11 text-sm">
              <input type="checkbox" className={caixa} disabled={!nPedidos} checked={comPedidos} onChange={(e) => setComPedidos(e.target.checked)} />
              <span><strong>{nPedidos} pedidos</strong> do histórico<span className="block text-xs text-mudo">As peças dos pedidos são ligadas ao acervo pelo nome. Pagamentos entram como "Pago" ou "Sinal 50%", conforme o app antigo.</span></span>
            </label>
          </div>
        )}
        <Aviso>{erro}</Aviso>
        <div className="flex gap-3 justify-end">
          <Botao type="button" variante="fantasma" onClick={aoFechar}>Cancelar</Botao>
          <Botao type="button" disabled={!json || (!comPecas && !comPedidos)} carregando={enviando} onClick={importar}>Importar</Botao>
        </div>
      </div>
    </Modal>
  )
}
