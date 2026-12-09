import { useState } from 'react'
import { Aviso, Botao, Modal } from './ui'
import { CATEGORIAS, numero } from '../lib/format'

// Lê o arquivo de backup (.json) do app antigo e converte para o formato novo
function converter(json) {
  const lista = Array.isArray(json) ? json : json?.inventory
  if (!Array.isArray(lista)) throw new Error('Esse arquivo não parece um backup do app de acervo.')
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

export default function ModalImportar({ aberto, aoFechar, aoImportar }) {
  const [pecas, setPecas] = useState(null)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  function fechar() { setPecas(null); setErro(''); aoFechar() }

  function ler(e) {
    const arquivo = e.target.files?.[0]
    setErro(''); setPecas(null)
    if (!arquivo) return
    const leitor = new FileReader()
    leitor.onload = () => {
      try {
        const lista = converter(JSON.parse(leitor.result))
        if (lista.length === 0) throw new Error('Nenhuma peça encontrada no arquivo.')
        setPecas(lista)
      } catch (err) {
        setErro(err instanceof SyntaxError ? 'Não consegui ler o arquivo. Ele precisa ser .json.' : err.message)
      }
    }
    leitor.readAsText(arquivo)
  }

  async function importar() {
    setEnviando(true)
    try {
      await aoImportar(pecas)
      fechar()
    } catch (err) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
  }

  const novas = pecas?.filter((p) => !CATEGORIAS.includes(p.categoria)).length ?? 0

  return (
    <Modal aberto={aberto} aoFechar={fechar} titulo="Importar peças de um backup">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-tinta-2">Use o arquivo <strong>.json</strong> gerado pelo botão "Backup" do app antigo. As peças serão <strong>adicionadas</strong> ao acervo (nada é apagado). Pedidos antigos não entram nesta etapa.</p>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-tinta-2">Arquivo de backup</span>
          <input type="file" accept=".json,application/json" onChange={ler} className="text-sm file:mr-3 file:min-h-11 file:px-4 file:rounded-xl file:border-0 file:bg-roxo-100 file:text-roxo-700 file:font-bold" />
        </label>
        {pecas && (
          <Aviso tipo="info">
            {pecas.length} {pecas.length === 1 ? 'peça encontrada' : 'peças encontradas'}
            {novas > 0 && ` (${novas} com categoria personalizada)`}.
          </Aviso>
        )}
        <Aviso>{erro}</Aviso>
        <div className="flex gap-3 justify-end">
          <Botao type="button" variante="fantasma" onClick={fechar}>Cancelar</Botao>
          <Botao type="button" disabled={!pecas} carregando={enviando} onClick={importar}>Importar peças</Botao>
        </div>
      </div>
    </Modal>
  )
}
