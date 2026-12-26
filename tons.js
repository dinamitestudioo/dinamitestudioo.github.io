// A cor de cada filme. As telas marcam o lugar com data-tom="id do filme" e o estilo.css pinta com --cor.
// O dono escolhe a cor no painel. Sem escolha (tom nulo), ela sai do cartaz.
export const CORES = [
  [30, 'Vermelho'], [50, 'Laranja'], [75, 'Âmbar'], [98, 'Amarelo'], [125, 'Limão'], [165, 'Verde'], [200, 'Turquesa'],
  [225, 'Azul-claro'], [250, 'Azul'], [275, 'Violeta'], [305, 'Lilás'], [350, 'Rosa'], ['branco', 'Branco'],
]
const lidos = new Map()

// O vermelho precisa ser mais escuro que as outras cores, senão vira salmão. As medidas estão no estilo.css
export function pintar(el, tom) {
  el.dataset.tinta = tom === 'branco' ? 'branco' : tom >= 10 && tom <= 40 ? 'vermelho' : ''
  if (typeof tom === 'number') el.style.setProperty('--tom', tom)
  else el.style.removeProperty('--tom')
}

function matiz(r, g, b) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
  if (!d) return 0
  return 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4)
}
// Matiz comum (HSL) para o do oklch, que é o usado no estilo
const PONTOS = [[0, 27], [60, 108], [120, 142], [180, 195], [240, 264], [300, 328], [360, 387]]
const paraOklch = (h) => { const i = Math.min(5, Math.floor(h / 60)), [a, x] = PONTOS[i], [b, y] = PONTOS[i + 1]; return (x + ((h - a) / (b - a)) * (y - x)) % 360 }

async function lerCartaz(endereco) {
  const img = new Image()
  img.src = endereco
  await img.decode()
  const tela = document.createElement('canvas'); tela.width = 36; tela.height = 48
  const c = tela.getContext('2d', { willReadFrequently: true })
  c.drawImage(img, 0, 0, 36, 48)
  const { data } = c.getImageData(0, 0, 36, 48), peso = Array(24).fill(0)
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = data.subarray(i, i + 3), max = Math.max(r, g, b), viva = max - Math.min(r, g, b)
    if (viva > 40) peso[Math.floor(matiz(r, g, b) / 15) % 24] += viva * viva
  }
  const maior = Math.max(...peso)
  return maior ? paraOklch(peso.indexOf(maior) * 15 + 7) : null
}

export function tomDoCartaz(endereco) {
  if (!endereco) return Promise.resolve(null)
  if (!lidos.has(endereco)) lidos.set(endereco, lerCartaz(endereco).catch(() => null))
  return lidos.get(endereco)
}

export function pintarTons(raiz, filmes) {
  const alvos = [...raiz.querySelectorAll('[data-tom]')]
  if (raiz.hasAttribute('data-tom')) alvos.push(raiz)
  for (const el of alvos) {
    const f = filmes?.[el.dataset.tom]
    pintar(el, f?.tom)
    if (f && f.tom == null) tomDoCartaz(f.cartaz).then((t) => { if (el.dataset.tom === f.id) pintar(el, t) })
  }
}
