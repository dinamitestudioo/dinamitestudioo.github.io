import { html, nome } from './comum.js?v=be52fb64c0'

const TROCA = 6000  // tempo de cada filme na tela
const CANTO = 0.15  // parte de cada lado que troca de filme ao clicar
const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)')
const temMouse = matchMedia('(hover: hover)')
let relogio

export const carrossel = (filmes, ficha) => html`<section class="carrossel" aria-roledescription="carrossel" aria-label="Filmes em destaque">
  <div class="quadro">
    <div class="trilho">${filmes.map((f, i) => html`<article class="slide" role="group" aria-roledescription="slide" aria-label="${i + 1} de ${filmes.length}">
      <img src="${f.banner}" alt="" data-foco-imagem="${f.foco ?? 50}">
      <div class="slide-texto"><h2>${nome(f.titulo)}</h2>${ficha(f)}<a class="botao" href="/filme/${f.id}">Escolher dia e horário</a></div></article>`)}</div>
    ${filmes.length > 1 && html`<button class="canto esquerdo" aria-label="Filme anterior"></button><button class="canto direito" aria-label="Próximo filme"></button>`}
  </div>
  ${filmes.length > 1 && html`<div class="indicador" aria-hidden="true">${filmes.map(() => html`<i></i>`)}</div>`}
</section>`

export function ligarCarrossel(raiz) {
  clearInterval(relogio)
  if (!raiz) return
  const quadro = raiz.querySelector('.quadro')
  const trilho = raiz.querySelector('.trilho')
  const slides = [...trilho.children]
  const marcas = [...raiz.querySelectorAll('.indicador i')]
  for (const img of trilho.querySelectorAll('img')) img.style.objectPosition = `${img.dataset.focoImagem}% 50%`
  if (slides.length < 2) return
  let atual = -1 // filme marcado; muda no clique, antes de a animação chegar
  let indo = false

  const marcar = (i) => {
    if (i === atual) return
    atual = i
    slides.forEach((s, n) => { s.inert = n !== i })
    marcas.forEach((m, n) => m.classList.toggle('ativa', n === i))
    contar()
  }
  const mostrar = (i) => {
    const n = (i + slides.length) % slides.length
    indo = true
    marcar(n)
    trilho.scrollTo({ left: n * trilho.clientWidth, behavior: menosMovimento.matches ? 'auto' : 'smooth' })
  }
  const contar = () => {
    clearInterval(relogio)
    if (menosMovimento.matches) return
    relogio = setInterval(() => {
      if (!raiz.isConnected) return clearInterval(relogio)
      const lendo = (temMouse.matches && raiz.matches(':hover')) || raiz.querySelector(':focus-visible')
      if (!document.hidden && !lendo) mostrar(atual + 1)
    }, TROCA)
  }
  // -1 no canto esquerdo, 1 no direito, 0 no meio e em cima do botão do filme
  const lado = (e) => {
    const b = slides[atual].querySelector('.botao').getBoundingClientRect()
    if (e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) return 0
    const r = trilho.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    return x < CANTO ? -1 : x > 1 - CANTO ? 1 : 0
  }

  // Durante a animação de um clique o marcado já é o destino; no arrasto, segue o dedo
  const posicao = () => Math.round(trilho.scrollLeft / trilho.clientWidth)
  trilho.addEventListener('scroll', () => { if (!indo) marcar(posicao()) }, { passive: true })
  trilho.addEventListener('scrollend', () => { indo = false; marcar(posicao()) })
  trilho.addEventListener('pointerdown', () => { indo = false; contar() })

  // O clique é lido no trilho, e não nos botões dos cantos, para o dedo poder arrastar a partir da borda.
  // Os botões recebem só o teclado e o leitor de tela.
  trilho.addEventListener('click', (e) => {
    const l = e.detail ? lado(e) : 0
    if (!l) return
    e.preventDefault()
    e.stopPropagation()
    mostrar(atual + l)
  })
  raiz.querySelector('.esquerdo').addEventListener('click', () => mostrar(atual - 1))
  raiz.querySelector('.direito').addEventListener('click', () => mostrar(atual + 1))
  trilho.addEventListener('pointermove', (e) => { quadro.dataset.lado = e.pointerType === 'mouse' ? lado(e) : 0 })
  trilho.addEventListener('pointerleave', () => { quadro.dataset.lado = 0 })
  marcar(0)
}
