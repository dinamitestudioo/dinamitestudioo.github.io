import { html } from './comum.js?v=ab7f28fd91'
// Arte neutra para filme sem imagem em dados/programacao.json
const NEUTRO = html`<svg viewBox="0 0 200 267" aria-hidden="true"><rect width="200" height="267" fill="#8d0d13"/><path d="M80 98l56 34-56 34Z" fill="#fff"/></svg>`
export const cartaz = (filme) => html`<div class="cartaz">${filme.cartaz ? html`<img src="${filme.cartaz}" alt="">` : NEUTRO}</div>`
export const fundo = (filme) => (filme.cartaz ? html`<div class="fundo" aria-hidden="true"><img src="${filme.cartaz}" alt=""></div>` : '')
