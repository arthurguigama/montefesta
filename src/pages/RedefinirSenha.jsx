import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import TelaAuth from '../components/TelaAuth'
import { Aviso, Botao, Campo, Carregando, useToast } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { mensagemErro, supabase } from '../lib/supabase'

export default function RedefinirSenha() {
  const { session, carregando, fimRecuperacao } = useAuth()
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const navegar = useNavigate()
  const toast = useToast()

  if (carregando) return <Carregando />
  if (!session) {
    return (
      <TelaAuth titulo="Link inválido" subtitulo="Esse link expirou ou já foi usado. Peça um novo."
        rodape={<Link to="/esqueci-senha" className="font-bold text-rosa-600">Pedir novo link</Link>} />
    )
  }

  async function salvar(e) {
    e.preventDefault()
    setErro('')
    if (senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.')
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setEnviando(false)
    if (error) return setErro(mensagemErro(error))
    fimRecuperacao()
    toast('Senha alterada!')
    navegar('/', { replace: true })
  }

  return (
    <TelaAuth titulo="Nova senha" subtitulo="Escolha uma senha nova para sua conta">
      <form onSubmit={salvar} className="flex flex-col gap-4">
        <Campo label="Nova senha" type="password" autoComplete="new-password" required dica="Mínimo de 6 caracteres" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <Aviso>{erro}</Aviso>
        <Botao type="submit" carregando={enviando}>Salvar senha</Botao>
      </form>
    </TelaAuth>
  )
}
