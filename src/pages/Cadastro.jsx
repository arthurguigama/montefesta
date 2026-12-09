import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import TelaAuth from '../components/TelaAuth'
import { Aviso, Botao, Campo } from '../components/ui'
import { mensagemErro, supabase } from '../lib/supabase'
import { urlDoApp } from '../lib/url'

export default function Cadastro() {
  const [params] = useSearchParams()
  const [convite, setConvite] = useState((params.get('convite') || '').toUpperCase())
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)

  async function cadastrar(e) {
    e.preventDefault()
    setErro('')
    if (senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.')
    if (senha !== senha2) return setErro('As senhas não são iguais.')
    // o código fica guardado e aparece preenchido na próxima tela
    try {
      if (convite.trim()) localStorage.setItem('mf_convite', convite.trim().toUpperCase())
      else localStorage.removeItem('mf_convite')
    } catch { /* sem armazenamento */ }
    setEnviando(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: senha,
      options: { emailRedirectTo: urlDoApp('comecar') },
    })
    setEnviando(false)
    if (error) return setErro(mensagemErro(error))
    // Com confirmação de e-mail ligada, o Supabase não devolve sessão
    if (!data.session) setConfirmar(true)
  }

  if (confirmar) {
    return (
      <TelaAuth titulo="Confirme seu e-mail" subtitulo={`Enviamos um link para ${email}. Abra o e-mail e clique no link para continuar.`}
        rodape={<Link to="/entrar" className="font-bold text-rosa-600">Voltar para o login</Link>}>
        <Aviso tipo="info">Não chegou? Veja a caixa de spam ou promoções.</Aviso>
      </TelaAuth>
    )
  }

  return (
    <TelaAuth
      titulo="Crie sua conta"
      subtitulo={convite ? 'Crie sua conta para entrar na equipe' : '7 dias grátis, sem cartão'}
      rodape={<>Já tem conta? <Link to="/entrar" className="font-bold text-rosa-600">Entrar</Link></>}
    >
      <form onSubmit={cadastrar} className="flex flex-col gap-4">
        <Campo label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Campo label="Senha" type="password" autoComplete="new-password" required dica="Mínimo de 6 caracteres" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <Campo label="Repita a senha" type="password" autoComplete="new-password" required value={senha2} onChange={(e) => setSenha2(e.target.value)} />
        <Campo label="Código de convite (opcional)" maxLength={8} autoCapitalize="characters" dica="Só se alguém da loja te enviou um código"
          className="[&_input]:uppercase [&_input]:tracking-[0.2em]" value={convite} onChange={(e) => setConvite(e.target.value.toUpperCase())} />
        <Aviso>{erro}</Aviso>
        <Botao type="submit" carregando={enviando}>Criar conta</Botao>
        <p className="text-xs text-mudo text-center">Ao criar a conta você concorda com os Termos de uso e a Política de privacidade.</p>
      </form>
    </TelaAuth>
  )
}
