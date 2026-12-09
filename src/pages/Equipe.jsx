import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { mensagemErro, supabase } from '../lib/supabase'
import { urlDoApp } from '../lib/url'
import { Aviso, Botao, Cartao, Carregando, Modal, useToast } from '../components/ui'

const LIMITE = 3
const PAPEIS = { dono: 'Dono', editor: 'Editor — pode alterar tudo', consulta: 'Só consulta — vê, mas não altera' }

export default function Equipe() {
  const { empresa, user, eDono, recarregar } = useAuth()
  const toast = useToast()
  const [membros, setMembros] = useState([])
  const [convites, setConvites] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [papelConvite, setPapelConvite] = useState('editor')
  const [gerando, setGerando] = useState(false)
  const [removendo, setRemovendo] = useState(null)
  const [saindo, setSaindo] = useState(false)

  const carregar = useCallback(async () => {
    const m = await supabase.from('membros').select('user_id, papel, email, created_at').eq('empresa_id', empresa.id).order('created_at')
    if (m.error) setErro(mensagemErro(m.error)); else setMembros(m.data)
    if (eDono) {
      const c = await supabase.from('convites').select('id, codigo, papel, expira_em').eq('empresa_id', empresa.id)
        .is('usado_por', null).gt('expira_em', new Date().toISOString()).order('created_at', { ascending: false })
      if (!c.error) setConvites(c.data)
    }
    setCarregando(false)
  }, [empresa.id, eDono])

  useEffect(() => { carregar() }, [carregar])

  async function gerarConvite() {
    setGerando(true)
    const { data, error } = await supabase.rpc('criar_convite', { p_papel: papelConvite })
    setGerando(false)
    if (error) return toast(mensagemErro(error), 'erro')
    toast(`Convite criado: ${data}`)
    carregar()
  }

  async function copiarConvite(c) {
    const texto = `Oi! Você foi convidado(a) para a equipe da ${empresa.nome} no MontaFesta.\n1. Abra este link e crie sua conta: ${urlDoApp(`cadastro?convite=${c.codigo}`)}\n2. Na tela seguinte, toque em "Entrar na loja".\nCódigo do convite: ${c.codigo}\n(O código vale até ${new Date(c.expira_em).toLocaleDateString('pt-BR')}.)`
    try { await navigator.clipboard.writeText(texto); toast('Convite copiado! Envie pelo WhatsApp.') } catch { toast(`Código: ${c.codigo}`) }
  }

  async function apagarConvite(id) {
    const { error } = await supabase.from('convites').delete().eq('id', id)
    if (error) return toast(mensagemErro(error), 'erro')
    setConvites((l) => l.filter((c) => c.id !== id))
  }

  async function mudarPapel(userId, papel) {
    const { error } = await supabase.from('membros').update({ papel }).eq('user_id', userId).eq('empresa_id', empresa.id)
    if (error) return toast(mensagemErro(error), 'erro')
    setMembros((l) => l.map((m) => (m.user_id === userId ? { ...m, papel } : m)))
    toast('Acesso alterado.')
  }

  async function remover() {
    const alvo = removendo
    const { error } = await supabase.from('membros').delete().eq('user_id', alvo.user_id).eq('empresa_id', empresa.id)
    if (error) return toast(mensagemErro(error), 'erro')
    setRemovendo(null)
    if (alvo.user_id === user.id) { await recarregar(); return }
    setMembros((l) => l.filter((m) => m.user_id !== alvo.user_id))
    toast('Pessoa removida da equipe.')
  }

  if (carregando) return <Carregando />

  const vagas = LIMITE - membros.length

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <header>
        <h1 className="font-display text-3xl font-bold">Equipe</h1>
        <p className="text-sm text-mudo">{membros.length} de {LIMITE} pessoas</p>
      </header>
      <Aviso>{erro}</Aviso>

      <Cartao className="divide-y-2 divide-rosa-200">
        {membros.map((m) => {
          const eu = m.user_id === user.id
          return (
            <div key={m.user_id} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold truncate">{m.email || 'Sem e-mail'} {eu && <span className="text-xs font-semibold text-mudo">(você)</span>}</p>
                {!(eDono && !eu && m.papel !== 'dono') && <p className="text-sm text-mudo">{PAPEIS[m.papel]}</p>}
              </div>
              <div className="flex items-center gap-2">
                {eDono && !eu && m.papel !== 'dono' && (
                  <label>
                    <span className="sr-only">Acesso de {m.email}</span>
                    <select value={m.papel} onChange={(e) => mudarPapel(m.user_id, e.target.value)} className="min-h-11 px-3 bg-fundo border-2 border-rosa-200 rounded-xl text-sm font-semibold">
                      <option value="editor">Editor</option>
                      <option value="consulta">Só consulta</option>
                    </select>
                  </label>
                )}
                {((eDono && !eu) || (eu && m.papel !== 'dono')) && (
                  <Botao variante="perigo" onClick={() => setRemovendo(m)}>{eu ? 'Sair da loja' : 'Remover'}</Botao>
                )}
              </div>
            </div>
          )
        })}
      </Cartao>

      {eDono && (
        <Cartao className="p-5 flex flex-col gap-4">
          <div>
            <h2 className="font-bold text-lg">Convidar pessoa</h2>
            <p className="text-sm text-tinta-2">Gere um código e envie para a pessoa. Ela cria a conta e digita o código. Cada código vale por 7 dias e serve para uma pessoa.</p>
          </div>
          {vagas <= 0 ? (
            <Aviso tipo="info">Sua equipe já está completa ({LIMITE} pessoas).</Aviso>
          ) : (
            <div className="flex flex-wrap gap-3 items-end">
              <label className="flex flex-col gap-1.5 flex-1 min-w-52">
                <span className="text-[13px] font-bold text-tinta-2">Tipo de acesso</span>
                <select value={papelConvite} onChange={(e) => setPapelConvite(e.target.value)} className="min-h-11 px-3 bg-fundo border-2 border-rosa-200 rounded-xl text-[15px] font-semibold">
                  <option value="editor">{PAPEIS.editor}</option>
                  <option value="consulta">{PAPEIS.consulta}</option>
                </select>
              </label>
              <Botao carregando={gerando} onClick={gerarConvite}>Gerar código</Botao>
            </div>
          )}

          {convites.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-bold text-tinta-2">Convites ainda não usados</h3>
              {convites.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 bg-rosa-50 rounded-2xl px-4 py-3">
                  <div>
                    <span className="font-mono font-bold text-lg tracking-[0.2em]">{c.codigo}</span>
                    <span className="block text-xs text-mudo">{c.papel === 'editor' ? 'Editor' : 'Só consulta'} · vale até {new Date(c.expira_em).toLocaleDateString('pt-BR')}</span>
                  </div>
                  <div className="flex gap-1">
                    <Botao variante="secundario" onClick={() => copiarConvite(c)}>Copiar convite</Botao>
                    <Botao variante="fantasma" onClick={() => apagarConvite(c.id)}>Cancelar</Botao>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Cartao>
      )}

      <Modal aberto={!!removendo} aoFechar={() => setRemovendo(null)} titulo={removendo?.user_id === user.id ? 'Sair da loja?' : 'Remover pessoa?'}>
        <div className="flex flex-col gap-5">
          <p className="text-tinta-2">
            {removendo?.user_id === user.id
              ? 'Você vai perder o acesso a esta loja. Para voltar, precisará de um novo convite.'
              : `${removendo?.email} vai perder o acesso à loja imediatamente.`}
          </p>
          <div className="flex gap-3 justify-end">
            <Botao variante="fantasma" onClick={() => setRemovendo(null)}>Cancelar</Botao>
            <Botao variante="perigo" carregando={saindo} onClick={async () => { setSaindo(true); await remover(); setSaindo(false) }}>{removendo?.user_id === user.id ? 'Sair' : 'Remover'}</Botao>
          </div>
        </div>
      </Modal>
    </div>
  )
}
