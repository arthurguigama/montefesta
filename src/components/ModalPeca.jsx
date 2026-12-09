import { useEffect, useState } from 'react'
import { Aviso, Botao, Campo, Modal } from './ui'
import { CATEGORIAS, formatarMoeda, numero, precoPorFesta } from '../lib/format'

const VAZIA = { nome: '', categoria: 'Móveis', quantidade: '1', custo: '', festas_retorno: '4', margem_manutencao: '10', alugueis: '0' }

export default function ModalPeca({ aberto, peca, aoFechar, aoSalvar }) {
  const [f, setF] = useState(VAZIA)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!aberto) return
    setErro('')
    setF(peca ? {
      nome: peca.nome, categoria: peca.categoria, quantidade: String(peca.quantidade), custo: String(peca.custo),
      festas_retorno: String(peca.festas_retorno), margem_manutencao: String(peca.margem_manutencao), alugueis: String(peca.alugueis),
    } : VAZIA)
  }, [aberto, peca])

  const mudar = (campo) => (e) => setF((v) => ({ ...v, [campo]: e.target.value }))

  const dados = {
    nome: f.nome.trim(),
    categoria: f.categoria,
    quantidade: Math.max(0, Math.round(numero(f.quantidade, 1))),
    custo: Math.max(0, numero(f.custo)),
    festas_retorno: Math.max(1, Math.round(numero(f.festas_retorno, 1))),
    margem_manutencao: Math.max(0, numero(f.margem_manutencao)),
    alugueis: Math.max(0, Math.round(numero(f.alugueis))),
  }
  const preco = precoPorFesta(dados)
  const categorias = CATEGORIAS.includes(f.categoria) ? CATEGORIAS : [...CATEGORIAS, f.categoria]

  async function salvar(e) {
    e.preventDefault()
    if (!dados.nome) return setErro('Dê um nome para a peça.')
    setErro('')
    setSalvando(true)
    try {
      await aoSalvar(peca ? { ...dados, id: peca.id } : dados)
      aoFechar()
    } catch (err) {
      setErro(err.message)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={peca ? 'Editar peça' : 'Cadastrar peça'}>
      <form onSubmit={salvar} className="flex flex-col gap-4">
        <Campo label="Nome da peça" required maxLength={120} placeholder="Ex.: Trio de mesas cilindro (MDF)" value={f.nome} onChange={mudar('nome')} />
        <div className="grid grid-cols-2 gap-3">
          <Campo as="select" label="Categoria" value={f.categoria} onChange={mudar('categoria')}>
            {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
          </Campo>
          <Campo label="Quantidade" type="number" inputMode="numeric" min="0" step="1" value={f.quantidade} onChange={mudar('quantidade')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Quanto pagou (R$)" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0,00" dica="Valor de 1 unidade" value={f.custo} onChange={mudar('custo')} />
          <Campo label="Recuperar em quantas festas" type="number" inputMode="numeric" min="1" step="1" value={f.festas_retorno} onChange={mudar('festas_retorno')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Margem de desgaste (%)" type="number" inputMode="decimal" min="0" step="1" value={f.margem_manutencao} onChange={mudar('margem_manutencao')} />
          <Campo label="Já foi alugada (vezes)" type="number" inputMode="numeric" min="0" step="1" value={f.alugueis} onChange={mudar('alugueis')} />
        </div>
        <div className="bg-rosa-50 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-tinta-2">Cobrar por festa</span>
          <span className="font-display text-2xl font-bold text-rosa-600">{formatarMoeda(preco)}</span>
        </div>
        <Aviso>{erro}</Aviso>
        <div className="flex gap-3 justify-end">
          <Botao type="button" variante="fantasma" onClick={aoFechar}>Cancelar</Botao>
          <Botao type="submit" carregando={salvando}>{peca ? 'Salvar alterações' : 'Cadastrar peça'}</Botao>
        </div>
      </form>
    </Modal>
  )
}
