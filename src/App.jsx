import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { Carregando } from './components/ui'
import AppLayout from './components/AppLayout'
import Entrar from './pages/Entrar'
import Cadastro from './pages/Cadastro'
import EsqueciSenha from './pages/EsqueciSenha'
import RedefinirSenha from './pages/RedefinirSenha'
import Comecar from './pages/Comecar'
import Acervo from './pages/Acervo'
import Equipe from './pages/Equipe'
import Empresa from './pages/Empresa'
import Pedidos from './pages/Pedidos'
import PedidoDetalhe from './pages/PedidoDetalhe'
import Agenda from './pages/Agenda'
import Pagamentos from './pages/Pagamentos'

// Só entra quem está logado E já faz parte de uma empresa
function Protegida({ children }) {
  const { session, membro, carregando } = useAuth()
  const local = useLocation()
  if (carregando) return <Carregando />
  if (!session) return <Navigate to="/entrar" replace state={{ de: local.pathname }} />
  if (!membro) return <Navigate to="/comecar" replace />
  return children
}

// Telas de login: quem já entrou vai direto para o app
function Publica({ children }) {
  const { session, carregando, recuperandoSenha } = useAuth()
  if (carregando) return <Carregando />
  if (recuperandoSenha) return <Navigate to="/redefinir-senha" replace />
  if (session) return <Navigate to="/" replace />
  return children
}

export default function App() {
  const { session, membro, carregando, recuperandoSenha } = useAuth()

  return (
    <Routes>
      <Route path="/entrar" element={<Publica><Entrar /></Publica>} />
      <Route path="/cadastro" element={<Publica><Cadastro /></Publica>} />
      <Route path="/esqueci-senha" element={<Publica><EsqueciSenha /></Publica>} />
      <Route path="/redefinir-senha" element={<RedefinirSenha />} />
      <Route
        path="/comecar"
        element={
          carregando ? <Carregando />
            : recuperandoSenha ? <Navigate to="/redefinir-senha" replace />
            : !session ? <Navigate to="/entrar" replace />
            : membro ? <Navigate to="/" replace />
            : <Comecar />
        }
      />
      <Route element={<Protegida><AppLayout /></Protegida>}>
        <Route index element={<Acervo />} />
        <Route path="pedidos" element={<Pedidos />} />
        <Route path="pedidos/:id" element={<PedidoDetalhe />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="pagamentos" element={<Pagamentos />} />
        <Route path="equipe" element={<Equipe />} />
        <Route path="empresa" element={<Empresa />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
