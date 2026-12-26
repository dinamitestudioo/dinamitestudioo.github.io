// Peças usadas pelo site do cliente e pela tela da equipe
import './acentos.js?v=1731962e65'

const escapar = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
class Html { constructor(s) { this.s = s } toString() { return this.s } }
const valor = (v) => (v instanceof Html ? v.s : Array.isArray(v) ? v.map(valor).join('') : v === false || v == null ? '' : escapar(v))
// Tudo que entra por ${} é escapado, menos outro pedaço de html``
export const html = (partes, ...vs) => new Html(partes.reduce((s, p, i) => s + p + (i < vs.length ? valor(vs[i]) : ''), ''))

export const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fuso = { timeZone: 'America/Sao_Paulo' }
export const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { ...fuso, hour: '2-digit', minute: '2-digit' })
export const diaLongo = (t) => {
  const s = new Date(t).toLocaleDateString('pt-BR', { ...fuso, weekday: 'long', day: '2-digit', month: '2-digit' })
  return s[0].toUpperCase() + s.slice(1)
}
export const audio = (a) => ({ DUB: 'Dublado', LEG: 'Legendado', NAC: 'Nacional' })[a] ?? a
export const TIPO = { inteira: 'Inteira', meia: 'Meia' }
export const ESPECIAL = { C: 'Espaço para cadeirante', M: 'Mobilidade reduzida', A: 'Acompanhante', O: 'Poltrona para obeso' }

// Nome com hífen não quebra no meio da palavra ("Bem-Vindos")
export const nome = (t) => t.split(/(\S+-\S+)/).map((p, i) => (i % 2 ? html`<span class="junto">${p}</span>` : p))

// Título grande: o que vem depois dos dois-pontos vira uma segunda linha, menor
export const nomeGrande = (t) => { const [a, ...b] = t.split(': '); return b.length ? html`${nome(a)}<span class="oculto">: </span><small>${nome(b.join(': '))}</small>` : nome(t) }

// Mapa da sala: começa no meio e mostra, nas bordas, que há mais lugares para o lado
export function ligarSala(raiz) {
  const area = raiz.querySelector('.sala-rolagem'), mapa = area.parentElement
  const pintar = () => {
    const sobra = area.scrollWidth - area.clientWidth
    mapa.classList.toggle('rola', sobra > 1)
    mapa.classList.toggle('mais-antes', area.scrollLeft > 4)
    mapa.classList.toggle('mais-depois', area.scrollLeft < sobra - 4)
  }
  area.scrollLeft = (area.scrollWidth - area.clientWidth) * 0.5
  area.addEventListener('scroll', pintar, { passive: true })
  new ResizeObserver(pintar).observe(area)
}

export async function api(caminho, dados) {
  let r
  try {
    const imagem = dados instanceof Blob
    r = await fetch(`/api${caminho}`, dados && { method: 'POST', headers: { 'Content-Type': imagem ? dados.type : 'application/json' }, body: imagem ? dados : JSON.stringify(dados) })
  } catch { throw Object.assign(new Error('Sem conexão. Confira a internet e tente de novo.'), { status: 0 }) }
  const corpo = await r.json().catch(() => ({ erro: 'Algo deu errado aqui. Tente de novo.' }))
  if (!r.ok) throw Object.assign(new Error(corpo.erro), { ...corpo, status: r.status })
  return corpo
}

let relogio
export function avisar(texto) {
  const el = document.getElementById('aviso')
  el.textContent = texto
  el.classList.add('visivel')
  clearTimeout(relogio)
  relogio = setTimeout(() => el.classList.remove('visivel'), 5000)
}
