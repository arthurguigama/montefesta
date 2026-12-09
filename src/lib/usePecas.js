import { useCallback, useEffect, useState } from 'react'
import { mensagemErro, supabase } from './supabase'

const CAMPOS = 'id, nome, categoria, quantidade, custo, festas_retorno, margem_manutencao, alugueis, em_reparo, ativa, updated_at'

export function usePecas(empresaId) {
  const [pecas, setPecas] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    if (!empresaId) return
    setErro('')
    const { data, error } = await supabase.from('pecas').select(CAMPOS).eq('empresa_id', empresaId).order('nome')
    if (error) setErro(mensagemErro(error))
    else setPecas(data)
    setCarregando(false)
  }, [empresaId])

  useEffect(() => { carregar() }, [carregar])

  // Atualiza quando a pessoa volta para o app (outra pessoa pode ter mudado algo)
  useEffect(() => {
    const aoVoltar = () => document.visibilityState === 'visible' && carregar()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
  }, [carregar])

  async function salvar(peca) {
    const { id, ...dados } = peca
    const resp = id
      ? await supabase.from('pecas').update(dados).eq('id', id).select(CAMPOS).single()
      : await supabase.from('pecas').insert({ ...dados, empresa_id: empresaId }).select(CAMPOS).single()
    if (resp.error) throw new Error(mensagemErro(resp.error))
    setPecas((lista) => {
      const outras = lista.filter((p) => p.id !== resp.data.id)
      return [...outras, resp.data].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    })
    return resp.data
  }

  async function excluir(id) {
    const { error } = await supabase.from('pecas').delete().eq('id', id)
    if (error) throw new Error(mensagemErro(error))
    setPecas((lista) => lista.filter((p) => p.id !== id))
  }

  async function importar(lista) {
    const linhas = lista.map((p) => ({ ...p, empresa_id: empresaId }))
    const { error } = await supabase.from('pecas').insert(linhas)
    if (error) throw new Error(mensagemErro(error))
    await carregar()
  }

  return { pecas, carregando, erro, salvar, excluir, importar, recarregar: carregar }
}
