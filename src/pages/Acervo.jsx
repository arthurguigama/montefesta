import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePecas } from '../lib/usePecas'
import { CATEGORIAS, formatarData, formatarMoeda, precoPorFesta, progressoRetorno } from '../lib/format'
import { livres, useDisponibilidade } from '../lib/useDisponibilidade'
import ModalPedido from '../components/ModalPedido'
import { Aviso, Botao, Carregando, Modal, useToast } from '../components/ui'
import ModalPeca from '../components/ModalPeca'
import ModalImportar, { converterPedidos } from '../components/ModalImportar'
import { mensagemErro, supabase } from '../lib/supabase'
import PainelOrcamento, { ORCAMENTO_VAZIO } from '../components/PainelOrcamento'

// Orçamento em montagem fica salvo neste aparelho (vira pedido na fase 2)
function useOrcamento(empresaId) {
  const chave = `mf_orcamento_${empresaId}`
  const [orc, setOrc] = useState(() => {
    try { return { ...ORCAMENTO_VAZIO, ...JSON.parse(localStorage.getItem(chave)) } } catch { return ORCAMENTO_VAZIO }
  })
  useEffect(() => {
    try { localStorage.setItem(chave, JSON.stringify(orc)) } catch { /* armazenamento indisponível */ }
  }, [chave, orc])
  return [orc, setOrc]
}

export default function Acervo() {
  const { empresa, podeEditar } = useAuth()
  const { pecas, carregando, erro, salvar, excluir, importar, recarregar } = usePecas(empresa.id)
  const [orc, setOrc] = useOrcamento(empresa.id)
  const toast = useToast()

  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState('Todas')
  const [aba, setAba] = useState('acervo') // celular: acervo | orcamento
  const [editando, setEditando] = useState(null) // null fechado | {} nova | peca
  const [excluindo, setExcluindo] = useState(null)
  const [importando, setImportando] = useState(false)
  const [apagando, setApagando] = useState(false)
  const [reserva, setReserva] = useState(null) // dados iniciais do pedido
  const navegar = useNavigate()
  const { mapa } = useDisponibilidade(orc.data, orc.data)

  const categorias = useMemo(() => [...new Set([...CATEGORIAS, ...pecas.map((p) => p.categoria)])], [pecas])
  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return pecas.filter((p) =>
      (categoria === 'Todas' || p.categoria === categoria) &&
      (!termo || p.nome.toLowerCase().includes(termo) || p.categoria.toLowerCase().includes(termo)))
  }, [pecas, busca, categoria])

  const investido = pecas.reduce((s, p) => s + Number(p.custo) * p.quantidade, 0)
  const unidades = pecas.reduce((s, p) => s + p.quantidade, 0)
  const noOrcamento = orc.itens.reduce((s, i) => s + i.qtd, 0)

  function incluir(peca) {
    const atual = orc.itens.find((i) => i.pecaId === peca.id)?.qtd ?? 0
    if (atual >= peca.quantidade) return toast(`Você só tem ${peca.quantidade} de "${peca.nome}".`, 'erro')
    const disp = orc.data ? livres(peca, mapa) : peca.quantidade - (peca.em_reparo || 0)
    if (atual >= disp) toast(`Atenção: "${peca.nome}" tem só ${disp} livre${disp === 1 ? '' : 's'}${orc.data ? ` em ${formatarData(orc.data)}` : ''}.`, 'erro')
    setOrc((o) => ({
      ...o,
      itens: atual ? o.itens.map((i) => (i.pecaId === peca.id ? { ...i, qtd: i.qtd + 1 } : i)) : [...o.itens, { pecaId: peca.id, qtd: 1 }],
    }))
    toast(`"${peca.nome}" incluída no orçamento.`)
  }

  function abrirReserva(totais) {
    setReserva({
      cliente_nome: orc.cliente, data_festa: orc.data,
      frete: totais.frete || '', montagem: totais.montagem || '', ajuste: totais.ajuste ? Number(totais.ajuste.toFixed(2)) : '',
      itens: totais.linhas.map((l) => ({ peca_id: l.pecaId, nome: l.peca.nome, quantidade: l.qtd, preco_unitario: Number(l.unitario.toFixed(2)) })),
    })
  }

  async function consertada(peca) {
    try {
      await salvar({ id: peca.id, em_reparo: Math.max(0, (peca.em_reparo || 0) - 1) })
      toast(`1 "${peca.nome}" voltou para o acervo.`)
    } catch (err) { toast(err.message, 'erro') }
  }

  async function confirmarExclusao() {
    setApagando(true)
    try {
      await excluir(excluindo.id)
      setOrc((o) => ({ ...o, itens: o.itens.filter((i) => i.pecaId !== excluindo.id) }))
      toast('Peça excluída.')
      setExcluindo(null)
    } catch (err) {
      toast(err.message, 'erro')
    } finally {
      setApagando(false)
    }
  }

  if (carregando) return <Carregando texto="Carregando acervo…" />

  const abaClasse = (ativa) => `flex-1 min-h-11 rounded-xl text-sm font-bold ${ativa ? 'bg-white text-rosa-700 shadow-sm' : 'text-tinta-2'}`

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Acervo e orçamento</h1>
          <p className="text-sm text-mudo">{unidades} {unidades === 1 ? 'unidade' : 'unidades'} · {formatarMoeda(investido)} investidos</p>
        </div>
        {podeEditar && (
          <div className="flex flex-wrap gap-2">
            <Botao variante="secundario" onClick={() => setImportando(true)}>Importar do app antigo</Botao>
            <Botao onClick={() => setEditando({})}>+ Cadastrar peça</Botao>
          </div>
        )}
      </header>

      <Aviso>{erro}</Aviso>

      <div role="group" aria-label="Mostrar" className="flex lg:hidden gap-1.5 bg-rosa-100 p-1.5 rounded-2xl">
        <button type="button" aria-pressed={aba === 'acervo'} className={abaClasse(aba === 'acervo')} onClick={() => setAba('acervo')}>Acervo</button>
        <button type="button" aria-pressed={aba === 'orcamento'} className={abaClasse(aba === 'orcamento')} onClick={() => setAba('orcamento')}>Orçamento{noOrcamento > 0 ? ` (${noOrcamento})` : ''}</button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <section aria-label="Acervo" className={`flex-1 min-w-0 w-full flex-col gap-4 ${aba === 'acervo' ? 'flex' : 'hidden lg:flex'}`}>
          <div className="bg-white border-2 border-rosa-200 rounded-3xl p-3 flex flex-col sm:flex-row gap-3">
            <label className="flex-1">
              <span className="sr-only">Buscar peça</span>
              <input type="search" placeholder="Buscar peça (ex.: mesa, painel, vaso…)" value={busca} onChange={(e) => setBusca(e.target.value)}
                className="w-full min-h-11 px-4 bg-fundo border-2 border-rosa-200 rounded-xl text-[15px] focus:outline-none focus:border-rosa-500" />
            </label>
            <label>
              <span className="sr-only">Categoria</span>
              <select value={categoria} onChange={(e) => setCategoria(e.target.value)}
                className="w-full sm:w-52 min-h-11 px-3 bg-fundo border-2 border-rosa-200 rounded-xl text-[15px] font-semibold focus:outline-none focus:border-rosa-500">
                <option value="Todas">Todas as categorias</option>
                {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </div>

          {pecas.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-rosa-200 rounded-3xl p-10 text-center flex flex-col items-center gap-3">
              <h2 className="font-display text-2xl font-bold">Seu acervo está vazio</h2>
              <p className="text-tinta-2 max-w-sm">{podeEditar ? 'Cadastre a primeira peça ou importe o backup do app antigo.' : 'Quando o dono cadastrar as peças, elas aparecem aqui.'}</p>
              {podeEditar && <Botao onClick={() => setEditando({})}>+ Cadastrar primeira peça</Botao>}
            </div>
          ) : filtradas.length === 0 ? (
            <p className="text-center text-mudo py-10">Nenhuma peça encontrada.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4">
              {filtradas.map((p) => {
                const progresso = progressoRetorno(p)
                return (
                  <article key={p.id} className="bg-white border-2 border-rosa-200 rounded-3xl p-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="bg-roxo-100 text-roxo-700 text-xs font-bold px-2.5 py-1 rounded-full">{p.categoria}</span>
                      {podeEditar && (
                        <div className="flex -mr-2 -mt-2">
                          <button type="button" onClick={() => setEditando(p)} className="min-h-11 px-2.5 text-sm font-bold text-roxo-700 rounded-xl hover:bg-roxo-50">Editar</button>
                          <button type="button" onClick={() => setExcluindo(p)} className="min-h-11 px-2.5 text-sm font-bold text-erro rounded-xl hover:bg-red-50">Excluir</button>
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-[17px] leading-snug">{p.nome}</h3>
                      <p className="text-sm text-mudo">Compra: <strong className="text-tinta-2">{formatarMoeda(p.custo)}</strong> · Estoque: <strong className="text-tinta-2">{p.quantidade} un.</strong></p>
                    </div>
                    {p.em_reparo > 0 && (
                      <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
                        <span className="text-xs font-bold text-erro">{p.em_reparo} em reparo</span>
                        {podeEditar && <button type="button" onClick={() => consertada(p)} className="min-h-11 text-xs font-bold text-roxo-700 px-1">Marcar 1 como consertada</button>}
                      </div>
                    )}
                    {orc.data && (() => {
                      const d = livres(p, mapa)
                      return (
                        <p className={`text-xs font-bold ${d > 0 ? 'text-verde-700' : 'text-erro'}`}>
                          {d > 0 ? `${d} livre${d === 1 ? '' : 's'} em ${formatarData(orc.data)}` : `Indisponível em ${formatarData(orc.data)}`}
                          {mapa[p.id] && <span className="block font-semibold text-mudo">Reservada: {mapa[p.id].pedidos}</span>}
                        </p>
                      )
                    })()}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-xs text-mudo">
                        <span>Retorno ({p.alugueis}/{p.festas_retorno} aluguéis)</span>
                        <span className={`font-bold ${progresso >= 100 ? 'text-verde-700' : 'text-tinta-2'}`}>{progresso >= 100 ? 'Já se pagou' : `${progresso}%`}</span>
                      </div>
                      <div className="h-2 bg-rosa-100 rounded-full overflow-hidden" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100} aria-label="Retorno do investimento">
                        <div className={`h-full rounded-full ${progresso >= 100 ? 'bg-verde-700' : 'bg-rosa-500'}`} style={{ width: `${progresso}%` }} />
                      </div>
                    </div>
                    <div className="flex items-end justify-between gap-3 border-t-2 border-rosa-200 pt-3 mt-auto">
                      <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wide text-mudo">Cobrar por festa</span>
                        <span className="font-display text-2xl font-bold text-rosa-600">{formatarMoeda(precoPorFesta(p))}</span>
                      </div>
                      <Botao variante="secundario" onClick={() => incluir(p)} disabled={p.quantidade === 0}>+ Incluir</Botao>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <div className={`w-full lg:w-[400px] lg:shrink-0 lg:sticky lg:top-6 ${aba === 'orcamento' ? 'block' : 'hidden lg:block'}`}>
          <PainelOrcamento orc={orc} setOrc={setOrc} pecas={pecas} empresa={empresa} mapaDisp={mapa} podeEditar={podeEditar} aoReservar={abrirReserva} />
        </div>
      </div>

      <ModalPeca aberto={editando !== null} peca={editando?.id ? editando : null} aoFechar={() => setEditando(null)}
        aoSalvar={async (dados) => { await salvar(dados); toast(dados.id ? 'Peça atualizada.' : 'Peça cadastrada!') }} />

      <ModalPedido aberto={!!reserva} inicial={reserva} pecas={pecas} aoFechar={() => setReserva(null)}
        aoSalvar={(id) => { setReserva(null); setOrc(ORCAMENTO_VAZIO); toast('Festa reservada!'); navegar(`/pedidos/${id}`) }} />

      <ModalImportar aberto={importando} acervoVazio={pecas.length === 0} aoFechar={() => setImportando(false)}
        aoImportar={async ({ pecas: lista, json }) => {
          if (lista.length) await importar(lista)
          let n = 0
          if (json) {
            const { data: atuais, error } = await supabase.from('pecas').select('id, nome').eq('empresa_id', empresa.id)
            if (error) throw new Error(mensagemErro(error))
            const pedidos = converterPedidos(json, atuais)
            if (pedidos.length) {
              const r = await supabase.rpc('importar_pedidos', { p: pedidos })
              if (r.error) throw new Error(mensagemErro(r.error))
              n = r.data
            }
            await recarregar()
          }
          toast([lista.length && `${lista.length} peças`, n && `${n} pedidos`].filter(Boolean).join(' e ') + ' importados!')
        }} />

      <Modal aberto={!!excluindo} aoFechar={() => setExcluindo(null)} titulo="Excluir peça?">
        <div className="flex flex-col gap-5">
          <p className="text-tinta-2">"{excluindo?.nome}" será removida do acervo para toda a equipe. Isso não pode ser desfeito.</p>
          <div className="flex gap-3 justify-end">
            <Botao variante="fantasma" onClick={() => setExcluindo(null)}>Cancelar</Botao>
            <Botao variante="perigo" carregando={apagando} onClick={confirmarExclusao}>Excluir</Botao>
          </div>
        </div>
      </Modal>
    </div>
  )
}
