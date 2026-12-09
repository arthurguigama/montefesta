import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { supabaseConfigurado } from './lib/supabase'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './components/ui'

function FaltaConfig() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md bg-white border-2 border-rosa-200 rounded-3xl p-6 flex flex-col gap-3">
        <h1 className="font-display text-2xl font-bold text-rosa-600">Falta configurar o Supabase</h1>
        <p className="text-tinta-2">Crie o arquivo <code className="bg-rosa-50 px-1 rounded">.env.local</code> com
          <code className="bg-rosa-50 px-1 rounded">VITE_SUPABASE_URL</code> e
          <code className="bg-rosa-50 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> (veja o <code>.env.example</code>) e reinicie com <code>npm run dev</code>.</p>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {supabaseConfigurado ? (
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    ) : <FaltaConfig />}
  </StrictMode>
)
