import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { mensagemErro, supabase } from '../lib/supabase'
import { usePecas } from '../lib/usePecas'
import { formatarData, formatarMoeda, numero } from '../lib/format'
import { FORMAS, STATUS, diaDaSemana, hojeISO, hora, linkWhatsApp, mensagemCobranca, mensagemConfirmacao, mensagemDevolucao, pago, saldo } from '../lib/pedidos'
import { Aviso, Botao, Campo, Cartao, Carregando, Modal, useToast } from '../components/ui'
import ModalPedido from '../components/ModalPedido'

function Linha({ rotulo, valor, forte, cor = '' }) {
  return (
    <div className={`flex justify-between gap-3 ${forte ? 'font-bold text-[15px]' : 'text-sm'}`}>
      <span className={forte ? '' : 'text-tinta-2'}>{rotulo}</span><span className={cor}>{valor}</span>
    </div>
  )
}

function ModalDevolucao({ aberto, aoFechar, pedido, aoConcluir }) {
  const [itens, setItens] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  useEffect(() => { if (aberto) { setItens({}); setErro('') } }, [aberto])
  const mudar = (id, campo, v) => setItens((o) => ({ ...o, [id]: { ...o[id], [campo]: v } }))

  async function concluir() {
    setEnviando(true)
    const lista = pedido.pedido_itens.map((i) => ({
      id: i.id,
      quantidade_problema: Math.min(i.quantidade, Math.max(0, Math.round(numero(itens[i.id]?.qtd)))),
      problema: itens[i.id]?.texto || '',
    }))
    const { error } = await supabase.rpc('registrar_devolucao', { p_id: pedido.id, p_itens: lista })
    setEnviando(false)
    if (error) return setErro(mensagemErro(error))
    aoConcluir()
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Conferir devolução" largura="max-w-xl">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-tinta-2">Confira as peças. Se alguma voltou com problema, informe quantas e o que aconteceu: elas ficam <strong>em reparo</strong> e não aparecem como livres até você marcar como consertadas.</p>
        {pedido.pedido_itens.map((i) => (
          <div key={i.id} className="bg-rosa-50 rounded-2xl p-3 flex flex-col gap-2">
            <p className="font-bold text-sm">{i.quantidade}x {i.nome}</p>
            <div className="grid grid-cols-[110px_1fr] gap-2">
              <Campo label="Com problema" type="number" inputMode="numeric" min="0" max={i.quantidade} placeholder="0" value={itens[i.id]?.qtd ?? ''} onChange={(e) => mudar(i.id, 'qtd', e.target.value)} />
              <Campo label="O que aconteceu" placeholder="Ex.: perna quebrada" value={itens[i.id]?.texto ?? ''} onChange={(e) => mudar(i.id, 'texto', e.target.value)} />
            </div>
          </div>
        ))}
        <Aviso>{erro}</Aviso>
        <div className="flex gap-3 justify-end">
          <Botao variante="fantasma" onClick={aoFechar}>Cancelar</Botao>
          <Botao carregando={enviando} onClick={concluir}>Concluir devolução</Botao>
        </div>
      </div>
    </Modal>
  )
}

export default function PedidoDetalhe() {
  const { id } = useParams()
  const { empresa, podeEditar } = useAuth()
  const { pecas } = usePecas(empresa.id)
  const toast = useToast()
  const [pedido, setPedido] = useState(null)
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState(null) // dados iniciais do formulário
  const [devolvendo, setDevolvendo] = useState(false)
  const [confirmar, setConfirmar] = useState(null) // { titulo, texto, status }
  const [ocupado, setOcupado] = useState(false)
  const [pg, setPg] = useState({ valor: '', forma: 'pix', pago_em: hojeISO() })

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('pedidos').select('*, pedido_itens(*), pagamentos(*)').eq('id', id).maybeSingle()
    if (error) setErro(mensagemErro(error))
    else if (!data) setErro('Pedido não encontrado.')
    else {
      data.pagamentos.sort((a, b) => a.pago_em.localeCompare(b.pago_em))
      setPedido(data)
    }
  }, [id])
  useEffect(() => { carregar() }, [carregar])

  if (erro) return <div className="max-w-xl flex flex-col gap-4"><Aviso>{erro}</Aviso><Link to="/pedidos" className="font-bold text-roxo-700">← Voltar para pedidos</Link></div>
  if (!pedido) return <Carregando texto="Carregando pedido…" />

  const falta = saldo(pedido)
  const st = pedido.status
  const ativo = st === 'reservado' || st === 'retirado'

  async function mudarStatus(status, msg) {
    setOcupado(true)
    const { error } = await supabase.rpc('mudar_status_pedido', { p_id: pedido.id, p_status: status })
    setOcupado(false)
    setConfirmar(null)
    if (error) return toast(mensagemErro(error), 'erro')
    toast(msg)
    carregar()
  }

  async function registrarPagamento(e) {
    e.preventDefault()
    const valor = numero(pg.valor)
    if (valor <= 0) return toast('Informe o valor recebido.', 'erro')
    setOcupado(true)
    const { error } = await supabase.from('pagamentos').insert({ pedido_id: pedido.id, empresa_id: empresa.id, valor, forma: pg.forma, pago_em: pg.pago_em || hojeISO() })
    setOcupado(false)
    if (error) return toast(mensagemErro(error), 'erro')
    setPg({ valor: '', forma: 'pix', pago_em: hojeISO() })
    toast('Pagamento registrado.')
    carregar()
  }

  async function apagarPagamento(pid) {
    const { error } = await supabase.from('pagamentos').delete().eq('id', pid)
    if (error) return toast(mensagemErro(error), 'erro')
    carregar()
  }

  const whats = (texto) => window.open(linkWhatsApp(pedido.cliente_telefone, texto), '_blank', 'noopener')
  const quando = (d, h) => `${diaDaSemana(d)}, ${formatarData(d)}${h ? ` às ${hora(h)}` : ''}`

  return (
    <div className="flex flex-col gap-5 max-w-5xl">
      <Link to="/pedidos" className="self-start font-bold text-sm text-roxo-700 min-h-11 inline-flex items-center">← Pedidos</Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-mudo">Pedido #{pedido.numero}</p>
          <h1 className="font-display text-3xl font-bold">{pedido.cliente_nome}</h1>
          <p className="text-sm text-mudo">{pedido.tema || 'Sem tema'}{pedido.cliente_telefone ? ` · ${pedido.cliente_telefone}` : ''}</p>
        </div>
        <span className={`text-sm font-bold px-3 py-1.5 rounded-full ${STATUS[st].cor}`}>{STATUS[st].rotulo}</span>
      </header>

      {podeEditar && st !== 'devolvido' && (
        <div className="flex flex-wrap gap-2">
          {st === 'reservado' && <Botao onClick={() => mudarStatus('retirado', 'Marcado como retirado.')} carregando={ocupado}>Cliente retirou</Botao>}
          {ativo && <Botao variante={st === 'retirado' ? 'primario' : 'secundario'} onClick={() => setDevolvendo(true)}>Registrar devolução</Botao>}
          {ativo && <Botao variante="secundario" onClick={() => setEditando({ ...pedido, itens: pedido.pedido_itens.map((i) => ({ peca_id: i.peca_id, nome: i.nome, quantidade: i.quantidade, preco_unitario: Number(i.preco_unitario) })) })}>Editar</Botao>}
          {st === 'retirado' && <Botao variante="fantasma" onClick={() => setConfirmar({ titulo: 'Voltar para reservado?', texto: 'Use se marcou a retirada por engano.', status: 'reservado', msg: 'Pedido voltou para reservado.' })}>Desfazer retirada</Botao>}
          {ativo && <Botao variante="perigo" onClick={() => setConfirmar({ titulo: 'Cancelar pedido?', texto: 'As peças ficam livres de novo nessas datas. Os pagamentos registrados continuam no histórico.', status: 'cancelado', msg: 'Pedido cancelado.' })}>Cancelar pedido</Botao>}
          {st === 'cancelado' && <Botao variante="secundario" onClick={() => mudarStatus('reservado', 'Pedido reaberto.')} carregando={ocupado}>Reabrir pedido</Botao>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Botao variante="whatsapp" onClick={() => whats(mensagemConfirmacao(pedido, empresa))}>Enviar confirmação</Botao>
        {falta > 0 && <Botao variante="whatsapp" onClick={() => whats(mensagemCobranca(pedido, empresa))}>Cobrar {formatarMoeda(falta)}</Botao>}
        {st === 'retirado' && <Botao variante="whatsapp" onClick={() => whats(mensagemDevolucao(pedido, empresa))}>Lembrar devolução</Botao>}
      </div>

      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <div className="flex flex-col gap-5">
          <Cartao className="p-5 flex flex-col gap-3">
            <h2 className="font-bold text-lg">Datas</h2>
            <Linha rotulo="Festa" valor={quando(pedido.data_festa)} />
            <Linha rotulo="Retirada" valor={quando(pedido.retirada_data, pedido.retirada_hora)} />
            <Linha rotulo="Devolução" valor={quando(pedido.devolucao_data, pedido.devolucao_hora)} />
            {pedido.observacoes && <p className="text-sm bg-rosa-50 rounded-xl px-3 py-2 whitespace-pre-line"><strong>Obs.:</strong> {pedido.observacoes}</p>}
          </Cartao>

          <Cartao className="p-5 flex flex-col gap-3">
            <h2 className="font-bold text-lg">Peças</h2>
            {pedido.pedido_itens.map((i) => (
              <div key={i.id} className="flex flex-col gap-1 border-b border-rosa-200 pb-2 last:border-0 last:pb-0">
                <div className="flex justify-between gap-3 text-sm">
                  <span><strong>{i.quantidade}x</strong> {i.nome}</span>
                  <span className="font-bold">{formatarMoeda(i.quantidade * i.preco_unitario)}</span>
                </div>
                {i.quantidade_problema > 0 && <span className="text-xs font-bold text-erro">{i.quantidade_problema} voltou com problema{i.problema ? `: ${i.problema}` : ''}</span>}
              </div>
            ))}
          </Cartao>
        </div>

        <div className="flex flex-col gap-5">
          <Cartao className="p-5 flex flex-col gap-2">
            <h2 className="font-bold text-lg mb-1">Valores</h2>
            <Linha rotulo="Peças" valor={formatarMoeda(pedido.subtotal_pecas)} />
            {Number(pedido.frete) > 0 && <Linha rotulo="Frete" valor={formatarMoeda(pedido.frete)} />}
            {Number(pedido.montagem) > 0 && <Linha rotulo="Montagem" valor={formatarMoeda(pedido.montagem)} />}
            {Number(pedido.ajuste) !== 0 && <Linha rotulo={Number(pedido.ajuste) < 0 ? 'Desconto' : 'Acréscimo'} valor={formatarMoeda(pedido.ajuste)} />}
            <div className="border-t-2 border-rosa-200 pt-2 mt-1 flex flex-col gap-1.5">
              <Linha rotulo="Total" valor={formatarMoeda(pedido.total)} forte />
              <Linha rotulo="Pago" valor={formatarMoeda(pago(pedido))} cor="text-verde-700 font-bold" />
              {st !== 'cancelado' && <Linha rotulo="Falta pagar" valor={formatarMoeda(falta)} forte cor={falta > 0 ? 'text-ambar-700' : 'text-verde-700'} />}
            </div>
          </Cartao>

          <Cartao className="p-5 flex flex-col gap-3">
            <h2 className="font-bold text-lg">Pagamentos</h2>
            {pedido.pagamentos.length === 0 && <p className="text-sm text-mudo">Nenhum pagamento registrado.</p>}
            {pedido.pagamentos.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
                <span><strong>{formatarMoeda(p.valor)}</strong> · {FORMAS[p.forma]} · {formatarData(p.pago_em)}{p.observacao ? ` · ${p.observacao}` : ''}</span>
                {podeEditar && <button type="button" onClick={() => apagarPagamento(p.id)} className="min-h-11 px-2 text-xs font-bold text-erro">Apagar</button>}
              </div>
            ))}
            {podeEditar && st !== 'cancelado' && (
              <form onSubmit={registrarPagamento} className="flex flex-col gap-3 border-t-2 border-rosa-200 pt-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <Campo label="Valor (R$)" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder={falta > 0 ? falta.toFixed(2) : '0,00'} value={pg.valor} onChange={(e) => setPg((o) => ({ ...o, valor: e.target.value }))} />
                  <Campo as="select" label="Forma" value={pg.forma} onChange={(e) => setPg((o) => ({ ...o, forma: e.target.value }))}>
                    {Object.entries(FORMAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                  </Campo>
                  <Campo label="Data" type="date" className="col-span-2 sm:col-span-1" value={pg.pago_em} onChange={(e) => setPg((o) => ({ ...o, pago_em: e.target.value }))} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Botao type="submit" carregando={ocupado}>Registrar pagamento</Botao>
                  {falta > 0 && <Botao type="button" variante="fantasma" onClick={() => setPg((o) => ({ ...o, valor: falta.toFixed(2) }))}>Preencher {formatarMoeda(falta)}</Botao>}
                </div>
              </form>
            )}
          </Cartao>
        </div>
      </div>

      <ModalPedido aberto={!!editando} pedidoId={pedido.id} pecas={pecas} aoFechar={() => setEditando(null)} inicial={editando}
        aoSalvar={() => { setEditando(null); toast('Pedido atualizado.'); carregar() }} />

      <ModalDevolucao aberto={devolvendo} pedido={pedido} aoFechar={() => setDevolvendo(false)}
        aoConcluir={() => { setDevolvendo(false); toast('Devolução registrada!'); carregar() }} />

      <Modal aberto={!!confirmar} aoFechar={() => setConfirmar(null)} titulo={confirmar?.titulo}>
        <div className="flex flex-col gap-5">
          <p className="text-tinta-2">{confirmar?.texto}</p>
          <div className="flex gap-3 justify-end">
            <Botao variante="fantasma" onClick={() => setConfirmar(null)}>Voltar</Botao>
            <Botao variante={confirmar?.status === 'cancelado' ? 'perigo' : 'primario'} carregando={ocupado} onClick={() => mudarStatus(confirmar.status, confirmar.msg)}>Confirmar</Botao>
          </div>
        </div>
      </Modal>
    </div>
  )
}
