import { formatarData, formatarMoeda } from './format'

export const STATUS = {
  reservado: { rotulo: 'Reservado', cor: 'bg-roxo-100 text-roxo-700' },
  retirado: { rotulo: 'Com o cliente', cor: 'bg-ambar-50 text-ambar-700' },
  devolvido: { rotulo: 'Devolvido', cor: 'bg-verde-50 text-verde-700' },
  cancelado: { rotulo: 'Cancelado', cor: 'bg-rosa-100 text-mudo' },
}

export const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão', transferencia: 'Transferência', outro: 'Outro' }

// Datas no formato AAAA-MM-DD, no horário local
export function hojeISO(base = new Date()) {
  const d = new Date(base)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function somarDias(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number)
  return hojeISO(new Date(a, m - 1, d + dias))
}
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export function diaDaSemana(iso) {
  const [a, m, d] = iso.split('-').map(Number)
  return DIAS[new Date(a, m - 1, d).getDay()]
}
export const hora = (h) => (h ? h.slice(0, 5) : '')

export function pago(pedido) {
  return (pedido.pagamentos || []).reduce((s, p) => s + Number(p.valor), 0)
}
export function saldo(pedido) {
  if (pedido.status === 'cancelado') return 0
  return Math.max(0, Number(pedido.total) - pago(pedido))
}

// Link do WhatsApp para um número brasileiro (ou sem número: a pessoa escolhe o contato)
export function linkWhatsApp(telefone, texto) {
  let n = String(telefone || '').replace(/\D/g, '')
  if (n && n.length <= 11) n = `55${n}`
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`
}

function linhasItens(pedido) {
  return (pedido.pedido_itens || []).map((i) => `• ${i.quantidade}x ${i.nome}`).join('\n')
}

export function mensagemConfirmacao(pedido, empresa) {
  const quando = (d, h) => `${formatarData(d)}${h ? ` às ${hora(h)}` : ''}`
  let s = `🎉 *Reserva confirmada — ${empresa.nome}*\n\n`
  s += `Olá, ${pedido.cliente_nome}! Sua festa${pedido.tema ? ` (${pedido.tema})` : ''} está reservada.\n\n`
  s += `📅 *Festa:* ${formatarData(pedido.data_festa)}\n`
  s += `📦 *Retirada:* ${quando(pedido.retirada_data, pedido.retirada_hora)}\n`
  s += `↩️ *Devolução:* ${quando(pedido.devolucao_data, pedido.devolucao_hora)}\n\n`
  s += `*Itens:*\n${linhasItens(pedido)}\n\n`
  s += `💰 *Total:* ${formatarMoeda(pedido.total)}\n`
  const p = pago(pedido)
  if (p > 0) s += `✅ *Pago:* ${formatarMoeda(p)}\n`
  if (saldo(pedido) > 0) s += `⏳ *Falta pagar:* ${formatarMoeda(saldo(pedido))}\n`
  return s + `\nQualquer dúvida, é só chamar! 💖`
}

export function mensagemCobranca(pedido, empresa) {
  return `Olá, ${pedido.cliente_nome}! Tudo bem? 😊\n\nPassando para lembrar do saldo da sua festa de ${formatarData(pedido.data_festa)} com a ${empresa.nome}:\n\n` +
    `💰 Total: ${formatarMoeda(pedido.total)}\n✅ Pago: ${formatarMoeda(pago(pedido))}\n⏳ *Falta pagar: ${formatarMoeda(saldo(pedido))}*\n\nPode ser por Pix. Obrigada! 💖`
}

export function mensagemDevolucao(pedido, empresa) {
  return `Olá, ${pedido.cliente_nome}! Esperamos que a festa tenha sido incrível! 🎈\n\n` +
    `Lembrando que a devolução das peças da ${empresa.nome} é em *${formatarData(pedido.devolucao_data)}${pedido.devolucao_hora ? ` às ${hora(pedido.devolucao_hora)}` : ''}*.\n\n` +
    `*Itens:*\n${linhasItens(pedido)}\n\nObrigada! 💖`
}
