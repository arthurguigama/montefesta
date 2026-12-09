import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Quantas unidades de cada peça já estão reservadas entre duas datas
// Retorna { [peca_id]: { reservado, pedidos } }
export function useDisponibilidade(inicio, fim, ignorarPedidoId = null) {
  const [mapa, setMapa] = useState({})
  const [carregando, setCarregando] = useState(false)

  useEffect(() => {
    if (!inicio) { setMapa({}); return }
    let ativo = true
    setCarregando(true)
    supabase.rpc('disponibilidade', { p_inicio: inicio, p_fim: fim || inicio, p_ignorar: ignorarPedidoId })
      .then(({ data, error }) => {
        if (!ativo) return
        if (error) console.error(error)
        const m = {}
        ;(data || []).forEach((l) => { m[l.peca_id] = { reservado: l.reservado, pedidos: l.pedidos } })
        setMapa(m)
        setCarregando(false)
      })
    return () => { ativo = false }
  }, [inicio, fim, ignorarPedidoId])

  return { mapa, carregando }
}

// Quantas unidades estão livres (descontando reservas e peças em reparo)
export function livres(peca, mapa) {
  const reservado = mapa?.[peca.id]?.reservado ?? 0
  return Math.max(0, peca.quantidade - (peca.em_reparo || 0) - reservado)
}
