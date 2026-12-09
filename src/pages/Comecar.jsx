import { useState } from 'react'
import TelaAuth from '../components/TelaAuth'
import { Aviso, Botao, Campo } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { mensagemErro, supabase } from '../lib/supabase'

export default function Comecar() {
  const { user, recarregar, sair } = useAuth()
  const guardado = (() => { try { return localStorage.getItem('mf_convite') || '' } catch { return '' } })()
  const [modo, setModo] = useState(guardado ? 'convite' : 'criar')
  const [nome, setNome] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [cidade, setCidade] = useState('')
  const [codigo, setCodigo] = useState(guardado)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function criar(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { error } = await supabase.rpc('criar_empresa', { p_nome: nome, p_whatsapp: whatsapp, p_cidade: cidade })
    if (error) { setEnviando(false); return setErro(mensagemErro(error)) }
    await recarregar()
  }

  async function entrarComCodigo(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { error } = await supabase.rpc('aceitar_convite', { p_codigo: codigo })
    if (error) { setEnviando(false); return setErro(mensagemErro(error)) }
    try { localStorage.removeItem('mf_convite') } catch { /* ok */ }
    await recarregar()
  }

  const aba = (ativo) => `flex-1 min-h-11 rounded-xl text-sm font-bold ${ativo ? 'bg-roxo-700 text-white' : 'text-tinta-2'}`

  return (
    <TelaAuth
      titulo="Vamos começar"
      subtitulo={modo === 'criar' ? 'Conte um pouco sobre a sua loja' : 'Digite o código que o dono da loja te enviou'}
      rodape={<>Entrou como {user?.email}. <button type="button" onClick={sair} className="font-bold text-rosa-600 underline">Sair</button></>}
    >
      <div role="group" aria-label="Como você quer começar" className="flex gap-1.5 bg-rosa-50 p-1.5 rounded-2xl">
        <button type="button" aria-pressed={modo === 'criar'} className={aba(modo === 'criar')} onClick={() => { setModo('criar'); setErro('') }}>Criar minha loja</button>
        <button type="button" aria-pressed={modo === 'convite'} className={aba(modo === 'convite')} onClick={() => { setModo('convite'); setErro('') }}>Tenho um convite</button>
      </div>

      {modo === 'criar' ? (
        <form onSubmit={criar} className="flex flex-col gap-4">
          <Campo label="Nome da loja" required maxLength={80} placeholder="Ex.: Ana Festas Pegue e Monte" value={nome} onChange={(e) => setNome(e.target.value)} />
          <Campo label="WhatsApp da loja" type="tel" inputMode="tel" placeholder="(11) 99999-9999" dica="Usado no catálogo online e nos orçamentos" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
          <Campo label="Cidade" placeholder="Ex.: Itapevi - SP" value={cidade} onChange={(e) => setCidade(e.target.value)} />
          <Aviso>{erro}</Aviso>
          <Botao type="submit" carregando={enviando}>Criar loja e começar o teste</Botao>
        </form>
      ) : (
        <form onSubmit={entrarComCodigo} className="flex flex-col gap-4">
          <Campo label="Código do convite" required maxLength={8} autoCapitalize="characters" className="[&_input]:uppercase [&_input]:tracking-[0.3em] [&_input]:text-center [&_input]:font-bold" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
          <Aviso>{erro}</Aviso>
          <Botao type="submit" carregando={enviando}>Entrar na loja</Botao>
        </form>
      )}
    </TelaAuth>
  )
}
