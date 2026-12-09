import { useState } from 'react'
import { Link } from 'react-router-dom'
import TelaAuth from '../components/TelaAuth'
import { Aviso, Botao, Campo } from '../components/ui'
import { mensagemErro, supabase } from '../lib/supabase'
import { urlDoApp } from '../lib/url'

export default function EsqueciSenha() {
  const [email, setEmail] = useState('')
  const [erro, setErro] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: urlDoApp('redefinir-senha'),
    })
    setEnviando(false)
    if (error) return setErro(mensagemErro(error))
    setEnviado(true)
  }

  return (
    <TelaAuth titulo="Esqueci minha senha" subtitulo="Enviamos um link para você criar uma senha nova"
      rodape={<Link to="/entrar" className="font-bold text-rosa-600">Voltar para o login</Link>}>
      {enviado ? (
        <Aviso tipo="ok">Se existir uma conta com {email}, o link já está a caminho. Veja também a caixa de spam.</Aviso>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <Campo label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Aviso>{erro}</Aviso>
          <Botao type="submit" carregando={enviando}>Enviar link</Botao>
        </form>
      )}
    </TelaAuth>
  )
}
