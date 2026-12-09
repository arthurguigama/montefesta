import { useState } from 'react'
import { Link } from 'react-router-dom'
import TelaAuth from '../components/TelaAuth'
import { Aviso, Botao, Campo } from '../components/ui'
import { mensagemErro, supabase } from '../lib/supabase'

export default function Entrar() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setEnviando(false)
    if (error) setErro(mensagemErro(error))
  }

  return (
    <TelaAuth
      titulo="Entrar"
      subtitulo="Acesse o acervo e os orçamentos da sua loja"
      rodape={<>Ainda não tem conta? <Link to="/cadastro" className="font-bold text-rosa-600">Teste 7 dias grátis</Link></>}
    >
      <form onSubmit={entrar} className="flex flex-col gap-4">
        <Campo label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Campo label="Senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        <Aviso>{erro}</Aviso>
        <Botao type="submit" carregando={enviando}>Entrar</Botao>
        <Link to="/esqueci-senha" className="text-sm font-semibold text-center text-roxo-700">Esqueci minha senha</Link>
      </form>
    </TelaAuth>
  )
}
