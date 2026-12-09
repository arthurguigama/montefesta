import { Logo } from './ui'

export default function TelaAuth({ titulo, subtitulo, children, rodape }) {
  return (
    <main className="min-h-screen flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-md flex flex-col gap-6">
        <div className="flex justify-center"><Logo tamanho={40} /></div>
        <div className="bg-white border-2 border-rosa-200 rounded-3xl p-6 sm:p-8 flex flex-col gap-5 shadow-[0_20px_50px_rgba(176,18,79,0.08)]">
          <div className="flex flex-col gap-1 text-center">
            <h1 className="font-display text-[28px] font-bold leading-tight">{titulo}</h1>
            {subtitulo && <p className="text-tinta-2 text-[15px]">{subtitulo}</p>}
          </div>
          {children}
        </div>
        {rodape && <div className="text-center text-sm text-tinta-2">{rodape}</div>}
      </div>
    </main>
  )
}
