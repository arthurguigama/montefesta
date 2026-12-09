import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Logo } from './ui'

const ROTULO_PAPEL = { dono: 'Dono', editor: 'Editor', consulta: 'Só consulta' }

function diasDeTeste(empresa) {
  if (!empresa?.teste_ate) return 0
  const ms = new Date(empresa.teste_ate).getTime() - Date.now()
  return Math.max(0, Math.ceil(ms / 86400000))
}

const itensMenu = [
  { para: '/', rotulo: 'Acervo e orçamento', fim: true },
  { para: '/pedidos', rotulo: 'Pedidos' },
  { para: '/agenda', rotulo: 'Agenda' },
  { para: '/pagamentos', rotulo: 'Pagamentos' },
  { para: '/equipe', rotulo: 'Equipe' },
  { para: '/empresa', rotulo: 'Minha loja' },
]
const emBreve = ['Catálogo online', 'Contratos', 'Relatórios']

export default function AppLayout() {
  const { empresa, papel, user, sair } = useAuth()
  const dias = diasDeTeste(empresa)
  const emTeste = empresa?.assinatura_status === 'teste'

  const classeLink = ({ isActive }) =>
    `flex items-center min-h-11 px-3 rounded-xl text-[15px] whitespace-nowrap ${isActive ? 'bg-rosa-100 text-rosa-700 font-bold' : 'text-tinta-2 font-semibold hover:bg-rosa-50'}`

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <aside className="lg:w-64 lg:min-h-screen bg-white border-b-2 lg:border-b-0 lg:border-r-2 border-rosa-200 flex flex-col gap-4 p-4 lg:p-5">
        <div className="flex items-center justify-between gap-3">
          <Logo tamanho={30} />
          <button type="button" onClick={sair} className="lg:hidden text-sm font-bold text-roxo-700 min-h-11 px-2">Sair</button>
        </div>

        <div className="hidden lg:flex flex-col gap-0.5 bg-rosa-50 rounded-2xl px-3 py-2.5">
          <span className="font-bold text-[15px] truncate" title={empresa?.nome}>{empresa?.nome}</span>
          <span className="text-xs text-mudo">{ROTULO_PAPEL[papel]}</span>
        </div>

        <nav aria-label="Menu principal" className="flex lg:flex-col gap-1 overflow-x-auto -mx-1 px-1">
          {itensMenu.map((i) => (
            <NavLink key={i.para} to={i.para} end={i.fim} className={classeLink}>{i.rotulo}</NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex flex-col gap-1">
          <span className="px-3 pt-2 text-[11px] font-bold uppercase tracking-wider text-mudo">Em breve</span>
          {emBreve.map((r) => (
            <span key={r} className="px-3 py-2 text-sm text-mudo">{r}</span>
          ))}
        </div>

        <div className="hidden lg:flex mt-auto flex-col gap-3">
          {emTeste && (
            <div className="bg-roxo-50 rounded-2xl p-3.5 flex flex-col gap-1">
              <span className="text-sm font-bold text-roxo-700">{dias > 0 ? `Teste grátis: ${dias} ${dias === 1 ? 'dia' : 'dias'}` : 'Teste grátis encerrado'}</span>
              <span className="text-xs text-tinta-2">Os planos chegam na próxima fase.</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-xs text-mudo">
            <span className="truncate" title={user?.email}>{user?.email}</span>
            <button type="button" onClick={sair} className="font-bold text-roxo-700 min-h-11 px-2 shrink-0">Sair</button>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        {papel === 'consulta' && (
          <p role="status" className="mb-4 bg-roxo-50 border border-roxo-200 text-roxo-700 text-sm font-semibold rounded-xl px-4 py-2.5">
            Você está no modo consulta: pode ver tudo, mas não pode alterar.
          </p>
        )}
        <Outlet />
      </main>
    </div>
  )
}
