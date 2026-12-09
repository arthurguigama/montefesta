export const CATEGORIAS = ['Móveis', 'Painéis', 'Vasos/Bandejas', 'Tecidos', 'Iluminação', 'Balões', 'Outros']

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatarMoeda = (v) => moeda.format(Number(v) || 0)

export function formatarData(iso) {
  if (!iso) return ''
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

// Preço por festa = custo ÷ festas para recuperar, + margem de desgaste
export function precoPorFesta(peca) {
  const custo = Number(peca?.custo) || 0
  if (!custo) return 0
  const festas = Number(peca.festas_retorno) > 0 ? Number(peca.festas_retorno) : 1
  const margem = Number(peca.margem_manutencao) || 0
  return (custo / festas) * (1 + margem / 100)
}

export function progressoRetorno(peca) {
  const alvo = Number(peca.festas_retorno) || 1
  const feitos = Number(peca.alugueis) || 0
  return Math.min(100, Math.round((feitos / alvo) * 100))
}

export function numero(v, padrao = 0) {
  const n = parseFloat(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : padrao
}
