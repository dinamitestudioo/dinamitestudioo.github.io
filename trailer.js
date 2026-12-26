import { html } from './comum.js?v=1731962e65'

export const botaoTrailer = (f) => f.trailer && html`<button class="ver-trailer" data-acao="trailer" data-valor="${f.id}" data-foco="trailer" aria-label="Ver o trailer de ${f.titulo}"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8Z"/></svg>Trailer</span></button>`

export function fecharTrailer() { document.getElementById('trailer')?.close() }

export function abrirTrailer(f) {
  fecharTrailer()
  const janela = document.createElement('dialog')
  janela.id = 'trailer'
  janela.setAttribute('aria-label', `Trailer de ${f.titulo}`)
  // O YouTube recusa o vídeo quando não recebe a origem da página, por isso o referrerpolicy
  janela.innerHTML = html`<div class="trailer-topo"><h2>${f.titulo}</h2><button class="fechar" aria-label="Fechar o trailer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
    <iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(f.trailer)}?autoplay=1&rel=0&playsinline=1&hl=pt-BR" title="Trailer de ${f.titulo}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
  janela.addEventListener('click', (e) => { if (e.target === janela || e.target.closest('.fechar')) janela.close() })
  janela.addEventListener('close', () => janela.remove())
  document.body.append(janela)
  janela.showModal()
}
