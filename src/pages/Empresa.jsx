import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { mensagemErro, supabase } from '../lib/supabase'
import { urlDoApp } from '../lib/url'
import { Aviso, Botao, Campo, Cartao, useToast } from '../components/ui'

const STATUS = { teste: 'Teste grátis', ativa: 'Ativa', atrasada: 'Pagamento atrasado', cancelada: 'Cancelada' }
const PLANO = { teste: '—', mensal: 'Mensal', anual: 'Anual' }

export default function Empresa() {
  const { empresa, eDono, recarregar } = useAuth()
  const toast = useToast()
  const [f, setF] = useState({ nome: empresa.nome, whatsapp: empresa.whatsapp || '', cidade: empresa.cidade || '' })
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const mudar = (c) => (e) => setF((v) => ({ ...v, [c]: e.target.value }))

  async function salvar(e) {
    e.preventDefault()
    if (f.nome.trim().length < 2) return setErro('Informe o nome da loja.')
    setErro('')
    setSalvando(true)
    const { error } = await supabase.from('empresas')
      .update({ nome: f.nome.trim(), whatsapp: f.whatsapp.trim() || null, cidade: f.cidade.trim() || null })
      .eq('id', empresa.id)
    setSalvando(false)
    if (error) return setErro(mensagemErro(error))
    await recarregar()
    toast('Dados da loja salvos.')
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="font-display text-3xl font-bold">Minha loja</h1>

      <Cartao className="p-5 sm:p-6">
        <form onSubmit={salvar} className="flex flex-col gap-4">
          <fieldset disabled={!eDono} className="flex flex-col gap-4">
            <Campo label="Nome da loja" required maxLength={80} value={f.nome} onChange={mudar('nome')} />
            <Campo label="WhatsApp da loja" type="tel" inputMode="tel" value={f.whatsapp} onChange={mudar('whatsapp')} />
            <Campo label="Cidade" value={f.cidade} onChange={mudar('cidade')} />
          </fieldset>
          <Aviso>{erro}</Aviso>
          {eDono ? <Botao type="submit" carregando={salvando} className="self-start">Salvar</Botao>
            : <p className="text-sm text-mudo">Só o dono da loja pode alterar esses dados.</p>}
        </form>
      </Cartao>

      <Cartao className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div><span className="block text-xs font-bold uppercase tracking-wide text-mudo">Assinatura</span><span className="font-bold">{STATUS[empresa.assinatura_status]}</span></div>
        <div><span className="block text-xs font-bold uppercase tracking-wide text-mudo">Plano</span><span className="font-bold">{PLANO[empresa.plano]}</span></div>
        {empresa.assinatura_status === 'teste' && (
          <div><span className="block text-xs font-bold uppercase tracking-wide text-mudo">Teste termina em</span><span className="font-bold">{new Date(empresa.teste_ate).toLocaleDateString('pt-BR')}</span></div>
        )}
        <div><span className="block text-xs font-bold uppercase tracking-wide text-mudo">Endereço do catálogo (fase 3)</span><span className="font-bold break-all">{urlDoApp(`c/${empresa.slug}`).replace(/^https?:\/\//, '')}</span></div>
      </Cartao>
    </div>
  )
}
