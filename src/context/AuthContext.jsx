import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [membro, setMembro] = useState(null) // { papel, empresa: {...} } ou null
  const [carregando, setCarregando] = useState(true)
  const [recuperandoSenha, setRecuperandoSenha] = useState(false)
  const [buscandoMembro, setBuscandoMembro] = useState(false)

  const carregarMembro = useCallback(async (sess) => {
    if (!sess) { setMembro(null); setBuscandoMembro(false); return }
    setBuscandoMembro(true)
    const { data, error } = await supabase
      .from('membros')
      .select('papel, empresa:empresas(*)')
      .eq('user_id', sess.user.id)
      .maybeSingle()
    if (error) console.error(error)
    setMembro(data || null)
    setBuscandoMembro(false)
  }, [])

  useEffect(() => {
    let ativo = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!ativo) return
      setSession(data.session)
      await carregarMembro(data.session)
      setCarregando(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((evento, sess) => {
      if (evento === 'PASSWORD_RECOVERY') setRecuperandoSenha(true)
      setSession(sess)
      if (evento === 'SIGNED_IN' || evento === 'SIGNED_OUT' || evento === 'USER_UPDATED') {
        // fora do callback, para não travar o cliente do Supabase
        if (sess) setBuscandoMembro(true)
        setTimeout(() => carregarMembro(sess), 0)
      }
    })
    return () => { ativo = false; sub.subscription.unsubscribe() }
  }, [carregarMembro])

  const valor = {
    session,
    user: session?.user ?? null,
    membro,
    empresa: membro?.empresa ?? null,
    papel: membro?.papel ?? null,
    podeEditar: membro?.papel === 'dono' || membro?.papel === 'editor',
    eDono: membro?.papel === 'dono',
    // só mostra a tela de carregamento enquanto ainda não sabemos a empresa
    carregando: carregando || (buscandoMembro && !membro),
    recuperandoSenha,
    fimRecuperacao: () => setRecuperandoSenha(false),
    recarregar: () => carregarMembro(session),
    sair: () => supabase.auth.signOut(),
  }

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
