import { api, audio, avisar, diaLongo, ESPECIAL, hora, html, reais, TIPO, ligarSala, nome, nomeGrande } from './comum.js?v=2b87134692'
import { privacidade } from './privacidade.js?v=2b87134692'
import { cartaz } from './cartazes.js?v=2b87134692'
import { pintarTons } from './tons.js?v=2b87134692'
import { carrossel, ligarCarrossel } from './carrossel.js?v=2b87134692'
import { desmontarCartao, lerCartao, montarCartao } from './cartao.js?v=2b87134692'
import { abrirTrailer, botaoTrailer, fecharTrailer } from './trailer.js?v=2b87134692'

const tela = document.getElementById('tela')
const guardado = (onde, chave, padrao) => { try { return JSON.parse(onde.getItem(chave)) ?? padrao } catch { return padrao } }
const guardar = (onde, chave, v) => { try { onde.setItem(chave, JSON.stringify(v)) } catch {} }

let base = null            // cinema, filmes, sessões e cardápio
let conta                  // cliente que entrou; null se ninguém entrou
let google = false         // acesso pelo Google configurado no servidor
let dia = null             // dia aberto na página do filme
let modoConta = 'criar'    // criar ou entrar
let mapa = null            // sessão aberta no mapa de lugares
let escolhidos = []        // lugares marcados no mapa
let montando = null        // snack com opções sendo escolhidas
let enviando = false
let pixTeste = false       // PIX de exemplo aberto no pagamento simulado
let compra = guardado(sessionStorage, 'compra', null) // reserva em andamento

// Lugares escolhidos por quem ainda precisa se cadastrar
const pendente = () => guardado(sessionStorage, 'pendente', null)
const salvarCompra = () => guardar(sessionStorage, 'compra', compra)
const itensDoCardapio = () => base.cardapio.flatMap((c) => c.itens)
const snack = (id) => itensDoCardapio().find((i) => i.id === id)
const subtotalIngressos = () => compra.lugares.reduce((s, l) => s + base.cinema.precos[compra.tipos[l]], 0)
const subtotalSnacks = () => compra.snacks.reduce((s, i) => s + snack(i.id).preco * i.qtd, 0)
const taxas = () => base.cinema.taxa * compra.lugares.length
const total = () => subtotalIngressos() + subtotalSnacks() + taxas()
const avisoTaxa = () => base.cinema.taxa > 0 && html` Taxa do site: ${reais(base.cinema.taxa)} por ingresso.`

// Relê filmes e preços, e tira do pedido o snack que o dono mudou ou tirou do cardápio
async function lerBase() {
  base = await api('/inicio')
  if (!compra) return
  const vale = (i) => { const s = snack(i.id); return s && s.opcoes.length === i.escolhas.length && s.opcoes.every((o, n) => o.itens.includes(i.escolhas[n])) }
  if (!compra.snacks.every(vale)) { compra.snacks = compra.snacks.filter(vale); salvarCompra() }
}

// ---------- navegação ----------
const ir = (caminho, trocar) => { history[trocar ? 'replaceState' : 'pushState'](null, '', caminho); abrir() }
addEventListener('popstate', () => abrir())
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="/"]')
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return
  e.preventDefault()
  ir(a.getAttribute('href'))
})

// O carrossel vai até o fim da tela: desconta a altura real da faixa de aviso, que some no site definitivo
const faixa = document.getElementById('faixa-teste')
new ResizeObserver(() => document.documentElement.style.setProperty('--faixa', `${faixa.getBoundingClientRect().height}px`)).observe(faixa)

// O filme da tela dá a cor da página, do cartaz até o ingresso
function mostrar(conteudo, titulo, filme) {
  const foco = document.activeElement?.dataset?.foco
  desmontarCartao()
  tela.innerHTML = conteudo
  document.body.dataset.tom = filme ?? ''
  pintarTons(document.body, base?.filmes)
  if (titulo) document.title = `${titulo} | Cinemec`
  const diaMarcado = tela.querySelector('.pagina-filme .dias [aria-pressed=true]')
  if (diaMarcado) diaMarcado.parentElement.scrollLeft = diaMarcado.offsetLeft - 60
  if (foco) tela.querySelector(`[data-foco="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true })
}

let rota = 0
async function abrir() {
  const minha = ++rota
  const [, pagina = '', id] = location.pathname.split('/')
  montando = null; pixTeste = false
  fecharTrailer()
  document.getElementById('aviso').classList.remove('visivel')
  scrollTo(0, 0)
  try {
    if (conta === undefined) { ({ cliente: conta, google } = await api('/conta')); pintarConta() }
    if (!base || pagina === '' || pagina === 'filme') {
      await lerBase()
      document.getElementById('faixa-teste').hidden = base.pagamento === 'real'
    }
    if (minha !== rota) return
    if (pagina === '') telaInicio()
    else if (pagina === 'filme') telaFilme(id)
    else if (pagina === 'entrar') await telaEntrar()
    else if (pagina === 'sessao') await telaLugares(decodeURIComponent(id ?? ''), minha)
    else if (pagina === 'compra') telaCompra(id)
    else if (pagina === 'ingresso') {
      const p = await api(`/pedidos/${encodeURIComponent(id ?? '')}`)
      if (minha === rota) telaIngresso(p)
    } else if (pagina === 'pagamento') await telaEspera(id ?? '', minha)
    else if (pagina === 'meus-ingressos') await telaMeus(minha)
    else if (pagina === 'minha-conta') await telaMinhaConta(minha)
    else if (pagina === 'privacidade') mostrar(privacidade(), 'Privacidade')
    else telaErro('Página não encontrada', 'Este endereço não existe.')
  } catch (e) {
    if (minha === rota && e.status === 401) return pedirConta()
    if (minha === rota) telaErro('Não deu para abrir', e.message, e.status === 0 || e.status >= 500)
  }
  if (minha !== rota) return
  const ancora = location.hash && document.getElementById(location.hash.slice(1))
  if (ancora) ancora.scrollIntoView()
  else tela.focus({ preventScroll: true })
}

function pintarConta() {
  document.getElementById('conta').innerHTML = conta ? html`<a href="/meus-ingressos">Meus ingressos</a>` : html`<a href="/entrar">Entrar</a>`
}
function pedirConta() { conta = null; pintarConta(); ir('/entrar', true) }

function telaErro(titulo, texto, repetir) {
  mostrar(html`<section class="recado"><h1>${titulo}</h1><p>${texto}</p>
    ${repetir ? html`<button class="botao" data-acao="recarregar">Tentar de novo</button>` : html`<a class="botao" href="/">Ver filmes</a>`}</section>`, titulo)
}

// ---------- filmes ----------
const ficha = (f) => html`<p class="ficha">${f.classificacao && html`<span class="idade idade-${f.classificacao}" aria-label="Classificação ${f.classificacao === 'L' ? 'livre' : `${f.classificacao} anos`}">${f.classificacao}</span>`}${[f.genero, f.duracao, f.formato].filter(Boolean).join(', ')}</p>`
const diaCurto = (d) => {
  const nome = new Date(`${d}T12:00:00-03:00`).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'America/Sao_Paulo' }).replace('.', '')
  return [nome[0].toUpperCase() + nome.slice(1), `${d.slice(8)}/${d.slice(5, 7)}`]
}

// Um bloco por sessão do dia, na cor do filme
const sessoesDoDia = (dias) => html`
  <div class="dias" role="group" aria-label="Dia">${dias.map((d) => html`<button data-acao="programa" data-valor="${d}" data-foco="dia-${d}" aria-pressed="${d === dia}"><span>${diaCurto(d)[0]}</span><b>${diaCurto(d)[1]}</b></button>`)}</div>
  <ul class="programa">${base.sessoes.filter((s) => s.data === dia).map((s) => {
    const f = base.filmes[s.filmeId]
    const dentro = html`<b class="hora">${s.hora}</b><h3>${nomeGrande(f.titulo)}</h3>
      <div class="pe"><div><p>${audio(s.audio)}</p>${ficha(f)}<span class="${s.livres ? 'botao' : 'esgotada'}">${s.livres ? 'Escolher lugares' : 'Esgotada'}</span></div>${cartaz(f)}</div>`
    return html`<li class="campo" data-tom="${f.id}">${s.livres ? html`<a href="/sessao/${s.id}">${dentro}</a>` : html`<div>${dentro}</div>`}</li>`
  })}</ul>`

function telaInicio() {
  const primeira = {}
  for (const s of base.sessoes) primeira[s.filmeId] ??= s
  const todos = Object.values(base.filmes)
  const emCartaz = todos.filter((f) => primeira[f.id])
  const emBreve = todos.filter((f) => !primeira[f.id])
  const destaques = emCartaz.filter((f) => f.banner)
  const dias = [...new Set(base.sessoes.map((s) => s.data))]
  if (!dias.includes(dia)) dia = dias[0]
  const grade = (filmes) => html`<ul class="grade">${filmes.map((f) => html`<li data-tom="${f.id}"><a href="/filme/${f.id}">${cartaz(f)}<h3>${nome(f.titulo)}</h3></a>${ficha(f)}</li>`)}</ul>`
  const lista = (filmes) => html`<ul class="lista">${filmes.map((f) => html`<li><a href="/filme/${f.id}"><h3>${nome(f.titulo)}</h3>${ficha(f)}${cartaz(f)}</a></li>`)}</ul>`
  mostrar(html`
    <h1 class="oculto">Filmes no Cinemec</h1>
    ${destaques.length > 0 && carrossel(destaques, ficha)}
    <section id="em-cartaz"><h2 class="titulo">Em cartaz</h2>
      ${emCartaz.length ? html`<div id="programa">${sessoesDoDia(dias)}</div>` : html`<p class="nota">Não há sessões abertas agora. Veja as novidades no Instagram do Cinemec.</p>`}
      ${base.cinema.avisos.programacao && html`<p class="nota">${base.cinema.avisos.programacao}</p>`}</section>
    ${emCartaz.length > 0 && html`<section id="filmes"><h2 class="titulo">Todos os filmes</h2>${grade(emCartaz)}</section>`}
    ${emBreve.length > 0 && html`<section id="em-breve"><h2 class="titulo">Em breve</h2>${lista(emBreve)}</section>`}`, 'Filmes')
  ligarCarrossel(tela.querySelector('.carrossel'))
}

function telaFilme(id) {
  const f = Object.hasOwn(base.filmes, id ?? '') && base.filmes[id]
  if (!f) return telaErro('Filme não encontrado', 'Ele pode ter saído de cartaz.')
  const sessoes = base.sessoes.filter((s) => s.filmeId === id)
  const dias = [...new Set(sessoes.map((s) => s.data))]
  if (!dias.includes(dia)) dia = dias[0]
  mostrar(html`<section class="pagina-filme campo">
    <a class="voltar" href="/">Todos os filmes</a>
    <div class="filme"><div class="capa">${cartaz(f)}${botaoTrailer(f)}</div>
      <div class="nome"><h1>${nomeGrande(f.titulo)}</h1>${ficha(f)}</div>
      ${f.sinopse && html`<p class="sinopse">${f.sinopse}</p>`}
      <div class="escolha">${dias.length ? html`
        <h2>Dia</h2>
        <div class="dias" role="group" aria-label="Dia">${dias.map((d) => html`<button data-acao="dia" data-valor="${d}" data-foco="dia-${d}" aria-pressed="${d === dia}"><span>${diaCurto(d)[0]}</span><b>${diaCurto(d)[1]}</b></button>`)}</div>
        <h2>Horário</h2>
        <div class="horarios">${sessoes.filter((s) => s.data === dia).map((s) => s.livres
          ? html`<a href="/sessao/${s.id}"><b>${s.hora}</b><span>${audio(s.audio)}</span></a>`
          : html`<span class="esgotada"><b>${s.hora}</b><span>Esgotada</span></span>`)}</div>
        <p class="nota">Inteira ${reais(base.cinema.precos.inteira)}, meia ${reais(base.cinema.precos.meia)}.${avisoTaxa()}</p>`
      : html`<p>Ainda sem sessões abertas no Cinemec.</p><a class="botao" href="/#em-cartaz">Ver filmes em cartaz</a>`}
    </div></div></section>`, f.titulo, f.id)
}

// ---------- conta ----------
const VOLTA_GOOGLE = {
  cancelado: 'Você saiu do Google antes de terminar. Tente de novo ou use seu e-mail.',
  senha: 'Este e-mail já tem cadastro com senha. Use "Já tenho conta".',
  falhou: 'Não deu para entrar pelo Google. Tente de novo ou use seu e-mail.',
}
const LOGO_GOOGLE = html`<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`

async function telaEntrar() {
  const volta = new URLSearchParams(location.search).get('google')
  if (volta) history.replaceState(null, '', '/entrar')
  if (conta) return continuar()
  telaConta()
  if (VOLTA_GOOGLE[volta]) document.getElementById('erro-google').textContent = VOLTA_GOOGLE[volta]
}

function telaConta(valores = {}) {
  const criar = modoConta === 'criar'
  const p = pendente()
  const campo = (nome, rotulo, attrs) => html`<label for="${nome}">${rotulo}</label><input id="${nome}" name="${nome}" value="${nome === 'senha' ? '' : valores[nome] ?? ''}" aria-describedby="erro-${nome}" ${attrs}><p class="erro" id="erro-${nome}"></p>`
  mostrar(html`<section class="conta">
    <h1>${criar ? 'Crie sua conta' : 'Entre na sua conta'}</h1>
    <p class="nota">${p ? `Falta só isso para reservar ${p.lugares.length === 1 ? 'o lugar' : 'os lugares'} ${p.lugares.join(', ')}.` : 'A conta guarda seus ingressos e é necessária para comprar.'}</p>
    <button class="google" data-acao="google">${LOGO_GOOGLE}Continuar com o Google</button>
    <p class="erro" id="erro-google" role="alert"></p>
    <p class="ou">ou use seu e-mail</p>
    <div class="alternar" role="group" aria-label="Tipo de acesso"><button data-acao="modo" data-valor="criar" data-foco="modo-criar" aria-pressed="${criar}">Sou novo aqui</button><button data-acao="modo" data-valor="entrar" data-foco="modo-entrar" aria-pressed="${!criar}">Já tenho conta</button></div>
    <form id="acesso" novalidate>
      ${criar && campo('nome', 'Nome', html`autocomplete="name" maxlength="80"`)}
      ${campo('email', 'E-mail', html`type="email" autocomplete="email" autocapitalize="none"`)}
      ${criar && campo('celular', 'Celular com DDD', html`type="tel" autocomplete="tel-national"`)}
      ${campo('senha', criar ? 'Senha, com 8 caracteres ou mais' : 'Senha', html`type="password" autocomplete="${criar ? 'new-password' : 'current-password'}"`)}
      <p class="erro" id="erro-geral" role="alert"></p>
      <button class="botao">${criar ? 'Criar conta' : 'Entrar'}</button>
    </form>
    ${criar && html`<p class="nota">Usamos seus dados só para identificar a compra e avisar se a sessão mudar. <a href="/privacidade">Ver a política de privacidade</a></p>`}
  </section>`, criar ? 'Criar conta' : 'Entrar')
}

function mostrarErro(erro) {
  const campo = erro.campo && document.getElementById(erro.campo)
  document.getElementById(campo ? `erro-${erro.campo}` : 'erro-geral').textContent = erro.message
  campo?.setAttribute('aria-invalid', 'true')
  campo?.focus()
}

async function reservarLugares({ sessao, filme, lugares }) {
  const antes = compra
  const r = await api('/reservas', { sessao: sessao.id, lugares })
  guardar(sessionStorage, 'pendente', null)
  compra = {
    ...r, sessao: sessao.id, inicio: sessao.inicio, audio: sessao.audio, filme, lugares,
    tipos: Object.fromEntries(lugares.map((l) => [l, antes?.tipos[l] ?? 'inteira'])), snacks: antes?.snacks ?? [], metodo: antes?.metodo,
  }
  salvarCompra()
}

// ---------- lugares ----------
async function telaLugares(id, minha) {
  mostrar(html`<p class="carregando">Abrindo o mapa da sala...</p>`)
  // Quem volta para trocar de lugar vê os próprios lugares como livres e marcados
  const meus = compra?.sessao === id && compra.expira > Date.now() ? compra.lugares : []
  const dados = await api(`/sessoes/${encodeURIComponent(id)}`)
  if (minha !== rota) return
  mapa = { ...dados, ocupados: new Set(dados.ocupados.filter((l) => !meus.includes(l))) }
  escolhidos = [...meus]
  const { sessao, filme, sala } = mapa
  mostrar(html`
    <div class="passo-topo">
      <a class="voltar" href="/filme/${filme.id}">Voltar</a>
      <h1>Escolha seus lugares</h1>
      <p>${filme.titulo}. ${diaLongo(sessao.inicio)}, ${sessao.hora}, ${audio(sessao.audio)}.</p>
    </div>
    <ul class="legenda">
      <li><i class="lugar"></i>Livre</li><li><i class="lugar marcado"></i>Seu lugar</li><li><i class="lugar ocupado"></i>Ocupado</li>
      <li><i class="lugar t-C">C</i>Cadeirante</li><li><i class="lugar t-M">M</i>Mobilidade reduzida</li><li><i class="lugar t-A">A</i>Acompanhante</li><li><i class="lugar t-O">O</i>Obeso</li>
    </ul>
    <div class="area-sala"><p class="arraste">Arraste para os lados para ver todos os lugares</p><div class="sala-rolagem" tabindex="-1">
      <div class="sala" role="group" aria-label="Mapa da sala, com a tela na frente da fila A. Use as setas para andar entre os lugares.">
        <div class="telao"><span>Tela</span></div>
        ${sala.toReversed().map(({ fila, lugares }) => html`<div class="fila" data-fila="${fila}"><span class="letra" aria-hidden="true">${fila}</span>
          ${lugares.map((l) => l ? html`<button class="lugar t-${l.tipo}" data-acao="lugar" data-valor="${l.id}" tabindex="-1"
            aria-label="Fila ${fila}, lugar ${l.numero}${ESPECIAL[l.tipo] ? `, ${ESPECIAL[l.tipo]}` : ''}"><span>${l.tipo === 'N' ? l.numero : l.tipo}</span></button>` : html`<i></i>`)}
          <span class="letra" aria-hidden="true">${fila}</span></div>`)}
      </div>
    </div></div>
    <div class="barra"><div id="barra-lugares" aria-live="polite"></div><button class="botao" data-acao="reservar">Continuar</button></div>`, 'Lugares', filme.id)
  pintarLugares()
  ligarSala(tela)
  const inicial = tela.querySelector('.lugar.marcado') ?? tela.querySelector('.lugar[data-valor="J7"]') ?? tela.querySelector('button.lugar')
  inicial.tabIndex = 0
}

function pintarLugares() {
  for (const b of tela.querySelectorAll('button.lugar')) {
    const id = b.dataset.valor
    const ocupado = mapa.ocupados.has(id)
    b.classList.toggle('ocupado', ocupado)
    b.classList.toggle('marcado', escolhidos.includes(id))
    b.setAttribute('aria-pressed', escolhidos.includes(id))
    if (ocupado) b.setAttribute('aria-disabled', 'true')
    else b.removeAttribute('aria-disabled')
  }
  const especiais = [...new Set(escolhidos.map((id) => mapa.sala.flatMap((f) => f.lugares).find((l) => l?.id === id).tipo))].filter((t) => ESPECIAL[t])
  document.getElementById('barra-lugares').innerHTML = escolhidos.length
    ? html`<b>${escolhidos.join(', ')}</b><span>${especiais.length ? `Lugar reservado por lei: ${especiais.map((t) => ESPECIAL[t].toLowerCase()).join(', ')}` : `A partir de ${reais((base.cinema.precos.meia + base.cinema.taxa) * escolhidos.length)}${base.cinema.taxa ? ', com a taxa' : ''}`}</span>`
    : html`<b>Nenhum lugar</b><span>Até ${base.cinema.maxLugares} por compra</span>`
  tela.querySelector('[data-acao="reservar"]').disabled = !escolhidos.length || enviando
}

tela.addEventListener('keydown', (e) => {
  const b = e.target.closest?.('button.lugar')
  const passo = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]
  if (!b || !passo) return
  e.preventDefault()
  const filas = [...tela.querySelectorAll('.fila')]
  let f = filas.indexOf(b.parentElement)
  let c = [...b.parentElement.children].indexOf(b)
  for (;;) {
    f += passo[0]; c += passo[1]
    const alvo = filas[f]?.children[c]
    if (!alvo) return
    if (alvo.matches('button.lugar')) { b.tabIndex = -1; alvo.tabIndex = 0; return alvo.focus() }
  }
})

// ---------- compra ----------
const ETAPAS = { ingressos: 'Ingressos', snacks: 'Snacks', pagamento: 'Pagamento' }

// No celular o resumo fica recolhido no topo; no computador, sempre aberto ao lado
const telaLarga = matchMedia('(min-width: 801px)')
let resumoAberto = false
telaLarga.addEventListener('change', () => { const d = tela.querySelector('.resumo details'); if (d) d.open = telaLarga.matches || resumoAberto })
tela.addEventListener('toggle', (e) => { if (!telaLarga.matches && e.target.matches('.resumo details')) resumoAberto = e.target.open }, true)

function telaCompra(etapa) {
  if (!compra) return ir('/', true)
  if (!conta) return ir('/entrar', true)
  if (compra.cobrando) return ir(`/pagamento/${compra.codigo}`, true)
  if (compra.expira <= Date.now()) return venceu()
  if (!ETAPAS[etapa]) return ir('/compra/ingressos', true)
  const corpo = { ingressos: etapaIngressos, snacks: etapaSnacks, pagamento: etapaPagamento }[etapa]()
  const seguinte = { ingressos: '/compra/snacks', snacks: '/compra/pagamento' }[etapa]
  const rotulo = etapa === 'snacks' && !compra.snacks.length ? 'Seguir sem snacks' : 'Continuar'
  const anterior = { ingressos: `/sessao/${compra.sessao}`, snacks: '/compra/ingressos', pagamento: '/compra/snacks' }[etapa]
  mostrar(html`
    <div class="passo-topo">
      <a class="voltar" href="${anterior}">Voltar</a>
      <p class="tempo">Lugares guardados por <b id="tempo"></b></p>
      <ol class="passos">${Object.entries(ETAPAS).map(([k, n], i) => html`<li ${k === etapa ? html`aria-current="step"` : ''}><b>${i + 1}</b>${n}</li>`)}</ol>
    </div>
    <div class="compra">
      <section>${corpo}</section>
      <aside class="resumo campo" aria-label="Resumo da compra"><details ${telaLarga.matches || resumoAberto ? 'open' : ''}><summary>Resumo da compra</summary>
        <h2>${nomeGrande(compra.filme)}</h2>
        <p>${diaLongo(compra.inicio)}, ${hora(compra.inicio)}<br>${audio(compra.audio)}</p>
        <dl>
          ${compra.lugares.map((l) => html`<div><dt>${l}, ${TIPO[compra.tipos[l]].toLowerCase()}</dt><dd>${reais(base.cinema.precos[compra.tipos[l]])}</dd></div>`)}
          ${compra.snacks.map((i) => html`<div><dt>${i.qtd}x ${snack(i.id).nome}</dt><dd>${reais(snack(i.id).preco * i.qtd)}</dd></div>`)}
          ${taxas() > 0 && html`<div><dt>Taxa do site, ${compra.lugares.length}x ${reais(base.cinema.taxa)}</dt><dd>${reais(taxas())}</dd></div>`}
          <div class="soma"><dt>Total</dt><dd>${reais(total())}</dd></div>
        </dl>
      </details></aside>
    </div>
    <div class="barra"><div><b>${reais(total())}</b><span>${compra.lugares.length} ${compra.lugares.length === 1 ? 'ingresso' : 'ingressos'}${compra.snacks.length ? ' e snacks' : ''}</span></div>
      ${seguinte ? html`<a class="botao" href="${seguinte}">${rotulo}</a>` : html`<button class="botao" type="submit" form="pagar" id="finalizar">${rotuloPagar()}</button>`}</div>`, ETAPAS[etapa], filmeDaSessao(compra.sessao))
  marcarTempo()
  if (etapa === 'pagamento') abrirCartao()
}
const filmeDaSessao = (id) => base.sessoes.find((s) => s.id === id)?.filmeId
const repintarCompra = () => telaCompra(location.pathname.split('/')[2])

const etapaIngressos = () => html`<h1>Tipo de ingresso</h1>
  <ul class="tipos">${compra.lugares.map((l) => html`<li><b>Lugar ${l}</b>
    <div class="alternar" role="group" aria-label="Ingresso do lugar ${l}">${Object.keys(base.cinema.precos).map((t) => html`<button data-acao="tipo" data-lugar="${l}" data-valor="${t}" data-foco="${l}-${t}" aria-pressed="${compra.tipos[l] === t}">${TIPO[t]} <span>${reais(base.cinema.precos[t])}</span></button>`)}</div></li>`)}</ul>
  <p class="nota">Quem paga meia apresenta o documento que dá o direito na entrada.${avisoTaxa()}</p>`

const etapaSnacks = () => html`<h1>Quer algo da bomboniere?</h1>
  <p class="nota">${base.cinema.avisos.snacks} Retire no balcão com o mesmo QR Code do ingresso.</p>
  ${compra.snacks.length > 0 && html`<h2 class="secao">No seu pedido</h2><ul class="cardapio">${compra.snacks.map((i, n) => html`<li><div><b>${snack(i.id).nome}</b><span>${i.escolhas.join(', ')}</span></div>
    <div class="qtd"><button data-acao="menos" data-valor="${n}" data-foco="menos-${n}" aria-label="Tirar um ${snack(i.id).nome}">−</button><output>${i.qtd}</output><button data-acao="mais" data-valor="${n}" data-foco="mais-${n}" aria-label="Pôr mais um ${snack(i.id).nome}">+</button></div></li>`)}</ul>`}
  ${base.cardapio.map((c) => html`<h2 class="secao">${c.categoria}</h2><ul class="cardapio">${c.itens.map((i) => html`<li class="${montando?.id === i.id ? 'aberto' : ''}">
    <div><b>${i.nome}</b>${i.descricao && html`<span>${i.descricao}</span>`}</div>
    <span class="preco">${reais(i.preco)}</span>
    <button class="botao-fino" data-acao="snack" data-valor="${i.id}" data-foco="snack-${i.id}" ${i.opcoes.length ? html`aria-expanded="${montando?.id === i.id}"` : ''} aria-label="${i.opcoes.length ? 'Escolher' : 'Adicionar'} ${i.nome}">${montando?.id === i.id ? 'Fechar' : i.opcoes.length ? 'Escolher' : 'Adicionar'}</button>
    ${montando?.id === i.id && html`<div class="opcoes">${i.opcoes.map((o, n) => html`<div class="${montando.cobrar && !montando.escolhas[n] ? 'falta' : ''}"><p>${o.nome}${montando.cobrar && !montando.escolhas[n] ? ': escolha uma opção' : ''}</p>
      <div class="fichas" role="group" aria-label="${o.nome}">${o.itens.map((v) => html`<button data-acao="opcao" data-grupo="${n}" data-valor="${v}" data-foco="op-${n}-${v}" aria-pressed="${montando.escolhas[n] === v}">${v}</button>`)}</div></div>`)}
      <button class="botao" data-acao="adicionar" data-foco="adicionar">Adicionar ${reais(i.preco)}</button></div>`}
  </li>`)}</ul>`)}`

const simulado = () => base.pagamento === 'simulado'
const rotuloPagar = () => enviando ? 'Aguarde...' : pixTeste ? 'Simular PIX pago' : compra.metodo === 'cartao' ? `Pagar ${reais(total())}` : 'Gerar PIX'

const painelPix = ({ qr, copia, prazo }) => html`<div class="pix">
  <img src="${qr}" width="240" height="240" alt="QR Code do PIX">
  <div><p>Abra o app do banco, escolha pagar com PIX e leia o QR Code.</p>
    <label for="copia">Ou use o PIX copia e cola</label>
    <div class="linha"><input id="copia" readonly value="${copia}"><button type="button" class="botao" data-acao="copiar">Copiar</button></div>
    <p class="nota">${prazo}</p></div></div>`

function etapaPagamento() {
  const cartao = compra.metodo === 'cartao'
  const exemplo = (v) => simulado() ? html`value="${v}" readonly` : ''
  const seguro = (id, rotulo, v) => simulado()
    ? html`<div><label for="${id}">${rotulo}</label><input id="${id}" ${exemplo(v)}></div>`
    : html`<div><span class="rotulo">${rotulo}</span><div class="seguro" id="${id}"></div></div>`
  if (pixTeste) return html`<h1>Pague com PIX</h1>
    ${painelPix({ qr: '/pix-exemplo.svg', copia: 'EXEMPLO-CINEMEC-NAO-PAGUE', prazo: 'Este PIX é um exemplo e não pode ser pago. Use o botão Simular PIX pago para ver o que acontece depois.' })}
    <form id="pagar"><input type="hidden" name="metodo" value="pix"><button type="button" class="botao-fino" data-acao="outraForma">Usar outra forma de pagamento</button><p class="erro" id="erro-geral" role="alert"></p></form>`
  return html`<h1>Pagamento</h1>
  <p class="nota">Compra em nome de ${conta?.nome}, ${conta?.email}.</p>
  <p>Total: <b>${reais(total())}</b>${taxas() > 0 && html`, já com ${reais(taxas())} de taxa do site`}.</p>
  <form id="pagar" novalidate autocomplete="on">
    <fieldset><legend>Forma de pagamento</legend>
      <label class="forma"><input type="radio" name="metodo" value="pix" ${cartao ? '' : 'checked'}><span>PIX</span></label>
      <label class="forma"><input type="radio" name="metodo" value="cartao" ${cartao ? 'checked' : ''}><span>Cartão de crédito</span></label>
    </fieldset>
    ${simulado() && html`<p class="nota">Pagamento simulado: os dados abaixo são de exemplo e nada é cobrado.</p>`}
    ${base.pagamento === 'teste' && html`<p class="nota">Modo de teste: use só os cartões de teste do Mercado Pago, nunca um cartão de verdade.</p>`}
    <div class="campos-pagar"><div id="dados-cartao" class="dados-cartao" ${cartao ? '' : 'hidden'}>
      ${seguro('cartao-numero', 'Número do cartão', '0000 0000 0000 0000')}
      ${seguro('cartao-validade', 'Validade', '12/30')}${seguro('cartao-codigo', 'Código (CVV)', '000')}
      <div><label for="titular">Nome como está no cartão</label><input id="titular" name="titular" autocomplete="cc-name" aria-describedby="erro-titular" ${exemplo('CLIENTE DE EXEMPLO')}><p class="erro" id="erro-titular"></p></div>
    </div>
    <div><label for="cpf">CPF de quem paga</label><input id="cpf" name="cpf" inputmode="numeric" placeholder="000.000.000-00" aria-describedby="erro-cpf" ${exemplo('000.000.000-00')}><p class="erro" id="erro-cpf"></p></div></div>
    ${!simulado() && html`<p class="nota">O Mercado Pago processa o pagamento. O Cinemec não vê nem guarda os dados do seu cartão.</p>`}
    <p class="erro" id="erro-geral" role="alert"></p>
  </form>`
}

function abrirCartao() {
  if (simulado() || compra?.metodo !== 'cartao') return
  montarCartao(base.chavePublica).catch((e) => { const el = document.getElementById('erro-geral'); if (el) el.textContent = e.message })
}

// O pedido voltou a ser reserva: retoma a compra de onde parou
function voltarParaCompra(p) {
  if (compra?.codigo !== p.codigo) return ir(`/sessao/${p.sessao.id}`, true)
  compra.cobrando = false; compra.expira = p.expira
  salvarCompra(); ir('/compra/pagamento', true)
}

function adicionarSnack(id, escolhas) {
  const igual = compra.snacks.find((i) => i.id === id && i.escolhas.join() === escolhas.join())
  if (igual) igual.qtd = Math.min(20, igual.qtd + 1)
  else compra.snacks.push({ id, escolhas, qtd: 1 })
  montando = null
  document.getElementById('aviso').classList.remove('visivel')
  salvarCompra(); repintarCompra()
  avisar(`${snack(id).nome} no pedido.`)
}

const restante = () => Math.max(0, Math.ceil((compra.expira - Date.now()) / 1000))
function marcarTempo() {
  const el = document.getElementById('tempo')
  if (!el || !compra) return
  const s = restante()
  el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  el.parentElement.classList.toggle('acabando', s <= 120)
}
setInterval(() => {
  if (!compra || compra.cobrando || !location.pathname.startsWith('/compra')) return
  if (!restante() && !enviando) return venceu()
  marcarTempo()
}, 1000)

function venceu() {
  const id = compra.sessao
  compra = null
  salvarCompra()
  mostrar(html`<section class="recado"><h1>O tempo acabou</h1><p>Seus lugares voltaram a ficar livres. Nada foi cobrado.</p><a class="botao" href="/sessao/${id}">Escolher lugares de novo</a></section>`, 'Tempo esgotado')
}

// ---------- espera do pagamento ----------
// Pergunta ao servidor até o pagamento ser confirmado; sair da página não cancela nada
async function telaEspera(codigo, minha) {
  const p = await api(`/pedidos/${encodeURIComponent(codigo)}/pagamento`)
  if (minha !== rota) return
  const minhaCompra = compra?.codigo === p.codigo
  if (minhaCompra && !['reservado', 'aguardando'].includes(p.status)) { compra = null; salvarCompra() }
  if (p.status === 'pago' || p.status === 'cancelado') return ir(`/ingresso/${p.codigo}`, true)
  const outros = html`<a class="botao" href="/sessao/${p.sessao.id}">Escolher lugares de novo</a>`
  const pintar = (titulo, conteudo, classe = 'recado') => { if (tela.querySelector('h1')?.textContent !== titulo) mostrar(html`<section class="${classe}" aria-live="polite"><h1>${titulo}</h1>${conteudo}</section>`, titulo) }
  const oQue = html`<p>${p.filme.titulo}, ${p.ingressos.length === 1 ? 'lugar' : 'lugares'} ${p.ingressos.map((i) => i.lugar).join(', ')}. Total: <b>${reais(p.total)}</b>.</p>`
  if (p.devolucao) {
    pintar(p.devolucao.status === 'feita' ? 'Dinheiro devolvido' : 'Vamos devolver seu dinheiro', html`<p>${p.devolucao.motivo}. ${p.devolucao.status === 'feita' ? `Devolvemos ${reais(p.devolucao.valor)} pelo Mercado Pago.` : `A devolução de ${reais(p.devolucao.valor)} já foi pedida.`}</p>${outros}`)
    if (p.devolucao.status === 'feita') return
  } else if (p.status === 'aguardando' && p.pix) {
    pintar('Pague com PIX', html`${oQue}
      ${painelPix({ qr: `/api/pedidos/${p.codigo}/pix.svg`, copia: p.pix, prazo: `Pague até as ${hora(p.expira)}. O ingresso aparece aqui sozinho e também fica em Meus ingressos.` })}
      <div class="acoes">${minhaCompra && html`<button class="botao-fino" data-acao="outraForma" data-valor="${p.codigo}">Usar outra forma de pagamento</button>`}<button class="botao-fino" data-acao="desistir" data-valor="${p.sessao.id}">Desistir</button></div>`, 'pagar-pix')
  } else if (p.status === 'aguardando') {
    pintar('Confirmando o pagamento', html`${oQue}<p>Estamos esperando a resposta do Mercado Pago. Não pague de novo: o ingresso aparece aqui sozinho.</p>`)
  } else if (p.status === 'expirado') {
    pintar('O prazo acabou', html`<p>Seus lugares voltaram a ficar livres. Se você já pagou, espere um pouco: o ingresso aparece aqui, ou o dinheiro é devolvido.</p>${outros}`)
  } else {
    if (minhaCompra) avisar('O pagamento não foi aprovado. Tente de novo ou use outra forma.')
    return voltarParaCompra(p)
  }
  const repetir = () => {
    if (minha !== rota) return
    telaEspera(codigo, minha).catch((e) => {
      if (minha !== rota) return
      if (e.status === 401) return pedirConta()
      if (e.status === 404) return telaErro('Pedido não encontrado', e.message)
      setTimeout(repetir, 8000) // sem conexão: continua tentando
    })
  }
  setTimeout(repetir, 4000)
}

// ---------- ingresso ----------
function telaIngresso(p) {
  if (p.status === 'cancelado') return telaErro('Compra cancelada', 'Este ingresso não vale mais. Em caso de dúvida, fale com o Cinemec.')
  if (p.status !== 'pago') return telaErro('Compra não terminada', 'Este pedido ainda não foi pago.')
  const retirar = p.snacks.length > 0
  mostrar(html`<section class="pronto">
    <h1>Mostre este código na entrada</h1>
    <p>${retirar ? 'O mesmo código vale para os ingressos e para retirar os snacks no balcão.' : 'Um código só para todos os ingressos do pedido.'}</p>
    <article class="ingresso campo">
      ${p.teste && html`<p class="selo">Teste, não vale para entrar</p>`}
      <img src="/api/pedidos/${p.codigo}/qr.svg" width="240" height="240" alt="QR Code do pedido ${p.codigo}">
      <p class="codigo">${p.codigo}</p>
      <div class="picote"></div>
      <h2>${nomeGrande(p.filme.titulo)}</h2>
      <p class="quando"><b>${hora(p.sessao.inicio)}</b> ${diaLongo(p.sessao.inicio)}<br>${audio(p.sessao.audio)}</p>
      <ul>${p.ingressos.map((i) => html`<li><b>${i.lugar}</b><span>${TIPO[i.tipo]}</span>${i.entrou && html`<em>Já entrou</em>`}</li>`)}</ul>
      ${retirar && html`<h3>Snacks</h3><ul>${p.snacks.map((s) => html`<li><b>${s.qtd}x</b><span>${s.nome}${s.escolhas.length ? ` (${s.escolhas.join(', ')})` : ''}</span>${s.entregue && html`<em>Entregue</em>`}</li>`)}</ul>`}
      <p class="pago"><span>${p.nome}${p.taxa > 0 && html`<br>Inclui ${reais(p.taxa)} de taxa do site`}</span><b>${reais(p.total)}</b></p>
    </article>
    <div class="acoes"><button class="botao" data-acao="imprimir">Salvar ou imprimir</button><a class="botao-fino" href="/meus-ingressos">Meus ingressos</a></div>
    <p class="nota">O ingresso fica salvo na sua conta. Entre nela em qualquer aparelho para abrir de novo.</p>
  </section>`, 'Seu ingresso', filmeDaSessao(p.sessao.id) ?? p.filme.id)
}

async function telaMeus(minha) {
  const pedidos = await api('/conta/pedidos')
  if (minha !== rota) return
  mostrar(html`<section class="meus"><h1>Meus ingressos</h1>
    ${pedidos.length ? html`<ul class="guardados">${pedidos.map((p) => {
      const dentro = html`${cartaz(p.filme)}<div><h2>${nomeGrande(p.filme.titulo)}</h2><p><b>${diaLongo(p.sessao.inicio)}, ${hora(p.sessao.inicio)}</b><br>${p.ingressos.length === 1 ? 'Lugar' : 'Lugares'} ${p.ingressos.map((i) => i.lugar).join(', ')}</p></div>`
      return p.status === 'cancelado' ? html`<li><div>${dentro}<em class="cancelado">Cancelado</em></div></li>` : html`<li class="campo" data-tom="${p.filme.id}"><a href="/ingresso/${p.codigo}">${dentro}<span class="botao">Abrir</span></a></li>`
    })}</ul>`
      : html`<p class="nota">Você ainda não comprou ingressos.</p><a class="botao" href="/">Ver filmes</a>`}
    <p class="sair">${conta.nome}, ${conta.email} <a class="botao-fino" href="/minha-conta">Minha conta</a> <button class="botao-fino" data-acao="sair">Sair</button></p>
  </section>`, 'Meus ingressos')
}

async function telaMinhaConta(minha) {
  const { cliente: c } = await api('/conta')
  if (minha !== rota) return
  if (!c) return pedirConta()
  mostrar(html`<section class="conta"><a class="voltar" href="/meus-ingressos">Voltar</a><h1>Minha conta</h1>
    <dl class="dados"><dt>Nome</dt><dd>${c.nome}</dd><dt>E-mail</dt><dd>${c.email}</dd><dt>Celular</dt><dd>${c.celular || 'Não informado'}</dd><dt>Acesso</dt><dd>${c.temSenha ? 'E-mail e senha' : 'Google'}</dd></dl>
    ${c.temSenha && html`<h2>Trocar senha</h2><p class="nota">Os outros aparelhos saem da sua conta.</p>
    <form id="trocar-senha" novalidate><label for="atual">Senha atual</label><input id="atual" name="atual" type="password" autocomplete="current-password" aria-describedby="erro-atual"><p class="erro" id="erro-atual"></p>
      <label for="nova">Senha nova, com 8 caracteres ou mais</label><input id="nova" name="nova" type="password" autocomplete="new-password" aria-describedby="erro-nova"><p class="erro" id="erro-nova" role="alert"></p><button class="botao">Trocar senha</button></form>`}
    <h2>Excluir conta</h2><p class="nota">Apagamos seu nome, e-mail e celular do site, e você perde o acesso aos ingressos antigos. A venda continua registrada, sem o seu nome. Não dá para desfazer. <a href="/privacidade">Ver a política de privacidade</a></p>
    <form id="excluir" novalidate>
      ${c.temSenha && html`<label for="senha">Sua senha</label><input id="senha" name="senha" type="password" autocomplete="current-password" aria-describedby="erro-senha"><p class="erro" id="erro-senha"></p>`}
      <label class="certeza"><input type="checkbox" name="certeza"> Quero excluir minha conta</label>
      <p class="erro" id="erro-geral" role="alert"></p><button class="botao">Excluir conta</button></form>
  </section>`, 'Minha conta')
}
async function trocarSenha(form) {
  for (const el of form.querySelectorAll('.erro')) el.textContent = ''
  for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid')
  const botao = form.querySelector('.botao')
  botao.disabled = true
  try {
    await api('/conta/senha', Object.fromEntries(new FormData(form)))
    form.reset()
    avisar('Senha trocada. Os outros aparelhos saíram da sua conta.')
  } catch (e) {
    if (e.status === 401) return pedirConta()
    e.campo ??= 'nova'
    mostrarErro(e)
  }
  botao.disabled = false
}
async function excluirConta(form) {
  for (const el of form.querySelectorAll('.erro')) el.textContent = ''
  if (!form.elements.certeza.checked) return mostrarErro(new Error('Marque que você quer excluir a conta.'))
  const botao = form.querySelector('.botao')
  botao.disabled = true
  try { await api('/conta/excluir', { senha: form.elements.senha?.value }) } catch (e) {
    if (e.status === 401) return pedirConta()
    botao.disabled = false
    return mostrarErro(e)
  }
  conta = null; compra = null
  salvarCompra(); pintarConta(); ir('/', true)
  avisar('Sua conta foi excluída.')
}

// ---------- ações ----------
const acoes = {
  recarregar: () => abrir(),
  imprimir: () => print(),
  trailer: (b) => abrirTrailer(base.filmes[b.dataset.valor]),
  programa(b) {
    dia = b.dataset.valor
    const lugar = document.getElementById('programa'), rolagem = lugar.querySelector('.dias').scrollLeft
    lugar.innerHTML = sessoesDoDia([...new Set(base.sessoes.map((s) => s.data))])
    lugar.querySelector('.dias').scrollLeft = rolagem
    pintarTons(lugar, base.filmes)
    lugar.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
  },
  dia: (b) => { dia = b.dataset.valor; telaFilme(location.pathname.split('/')[2]) },
  modo: (b) => { modoConta = b.dataset.valor; const f = document.getElementById('acesso'); telaConta(Object.fromEntries(new FormData(f))) },
  google() {
    if (google) location.href = '/api/conta/google'
    else document.getElementById('erro-google').textContent = 'O acesso pelo Google ainda não foi ligado neste site. Use seu e-mail.'
  },
  async desistir(b) {
    b.disabled = true
    try { await api('/reservas/soltar', {}); compra = null; salvarCompra(); ir(`/sessao/${b.dataset.valor}`) } catch (e) { b.disabled = false; avisar(e.message) }
  },
  async copiar() {
    const el = document.getElementById('copia')
    try { await navigator.clipboard.writeText(el.value); avisar('Código PIX copiado. Cole no app do seu banco.') } catch { el.focus(); el.select(); avisar('Selecionamos o código. Copie e cole no app do seu banco.') }
  },
  // O PIX continua valendo no Mercado Pago: se for pago mesmo assim, o servidor entrega ou devolve
  async outraForma(b) {
    if (!b.dataset.valor) { pixTeste = false; return repintarCompra() }
    b.disabled = true
    try {
      const p = await api(`/pedidos/${b.dataset.valor}/trocar`, {})
      if (p.status !== 'reservado') return abrir()
      voltarParaCompra(p)
    } catch (e) { b.disabled = false; avisar(e.message) }
  },
  async sair() {
    try { await api('/conta/sair', {}) } catch (e) { return avisar(e.message) }
    conta = null; compra = null
    salvarCompra(); pintarConta(); ir('/')
  },
  lugar(b) {
    const id = b.dataset.valor
    tela.querySelector('button.lugar[tabindex="0"]')?.setAttribute('tabindex', '-1')
    b.tabIndex = 0
    if (mapa.ocupados.has(id)) return avisar(`O lugar ${id} está ocupado.`)
    if (escolhidos.includes(id)) escolhidos = escolhidos.filter((l) => l !== id)
    else if (escolhidos.length >= base.cinema.maxLugares) return avisar(`O limite é de ${base.cinema.maxLugares} lugares por compra.`)
    else escolhidos.push(id)
    pintarLugares()
  },
  async reservar() {
    const escolha = { sessao: mapa.sessao, filme: mapa.filme.titulo, lugares: [...escolhidos] }
    if (!conta) { guardar(sessionStorage, 'pendente', escolha); return ir('/entrar') }
    enviando = true; pintarLugares()
    try {
      await reservarLugares(escolha)
      enviando = false
      ir('/compra/ingressos')
    } catch (e) {
      enviando = false
      if (e.status === 401) { guardar(sessionStorage, 'pendente', escolha); return pedirConta() }
      for (const l of e.perdidos ?? []) mapa.ocupados.add(l)
      escolhidos = escolhidos.filter((l) => !mapa.ocupados.has(l))
      pintarLugares(); avisar(e.message)
    }
  },
  tipo: (b) => { compra.tipos[b.dataset.lugar] = b.dataset.valor; salvarCompra(); repintarCompra() },
  snack(b) {
    const item = snack(b.dataset.valor)
    if (!item.opcoes.length) return adicionarSnack(item.id, [])
    montando = montando?.id === item.id ? null : { id: item.id, escolhas: [] }
    repintarCompra()
  },
  opcao: (b) => { montando.escolhas[b.dataset.grupo] = b.dataset.valor; repintarCompra() },
  adicionar() {
    const n = snack(montando.id).opcoes.length
    if (Array.from({ length: n }, (_, i) => montando.escolhas[i]).every(Boolean)) return adicionarSnack(montando.id, montando.escolhas)
    montando.cobrar = true; repintarCompra()
    tela.querySelector('.falta button')?.focus()
  },
  mais: (b) => { const i = compra.snacks[b.dataset.valor]; i.qtd = Math.min(20, i.qtd + 1); salvarCompra(); repintarCompra() },
  menos: (b) => { if (--compra.snacks[b.dataset.valor].qtd < 1) compra.snacks.splice(b.dataset.valor, 1); salvarCompra(); repintarCompra() },
}
addEventListener('scroll', () => document.body.classList.toggle('rolou', scrollY > 60), { passive: true })
tela.addEventListener('click', (e) => { const b = e.target.closest('[data-acao]'); if (b) acoes[b.dataset.acao](b) })
tela.addEventListener('input', (e) => {
  if (e.target.form?.id !== 'pagar') return
  if (e.target.name === 'cpf') {
    const n = e.target.value.replace(/\D/g, '').slice(0, 11)
    e.target.value = n.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2').replace(/(\.\d{3})(\d{1,2})$/, '$1-$2')
  }
  if (e.target.hasAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); document.getElementById('erro-' + e.target.id).textContent = '' }
  if (e.target.name !== 'metodo') return // CPF e nome do cartão não ficam guardados no navegador
  compra.metodo = e.target.value; salvarCompra()
  document.getElementById('dados-cartao').hidden = compra.metodo !== 'cartao'
  document.getElementById('erro-geral').textContent = ''
  document.getElementById('finalizar').textContent = rotuloPagar()
  abrirCartao()
})

async function acessar(form) {
  const dados = Object.fromEntries(new FormData(form))
  const botao = form.querySelector('.botao')
  for (const el of form.querySelectorAll('.erro')) el.textContent = ''
  for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid')
  botao.disabled = true
  try { conta = await api(`/conta/${modoConta}`, dados) } catch (e) { botao.disabled = false; return mostrarErro(e) }
  pintarConta()
  await continuar()
}

// Depois de entrar: reserva os lugares que ficaram esperando ou abre a conta
async function continuar() {
  const p = pendente()
  if (!p) return ir(compra ? '/compra/ingressos' : '/meus-ingressos', true)
  try { await reservarLugares(p); ir('/compra/ingressos', true) } catch (e) {
    guardar(sessionStorage, 'pendente', null)
    ir(`/sessao/${p.sessao.id}`, true)
    avisar(e.message)
  }
}

tela.addEventListener('submit', async (e) => {
  e.preventDefault()
  if (e.target.id === 'acesso') return acessar(e.target)
  if (e.target.id === 'trocar-senha') return trocarSenha(e.target)
  if (e.target.id === 'excluir') return excluirConta(e.target)
  if (enviando) return
  const { metodo, cpf = '', titular = '' } = Object.fromEntries(new FormData(e.target))
  if (simulado() && metodo === 'pix' && !pixTeste) { pixTeste = true; repintarCompra(); return scrollTo(0, 0) }
  for (const el of e.target.querySelectorAll('.erro')) el.textContent = ''
  for (const el of e.target.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid')
  // Sem redesenhar a tela: isso apagaria o cartão já digitado
  const travar = (v) => {
    enviando = v
    const b = document.getElementById('finalizar')
    if (b) { b.disabled = v; b.textContent = rotuloPagar() }
    for (const r of tela.querySelectorAll('#pagar [type=radio]')) r.disabled = v
  }
  const { codigo } = compra
  travar(true)
  try {
    if (!simulado()) {
      if (cpf.replace(/\D/g, '').length !== 11) throw Object.assign(new Error('Confira o CPF.'), { campo: 'cpf' })
      if (metodo === 'cartao' && !titular.trim()) throw Object.assign(new Error('Escreva o nome como está no cartão.'), { campo: 'titular' })
    }
    const cartao = !simulado() && metodo === 'cartao' ? await lerCartao({ titular, cpf }) : undefined
    const p = await api(`/pedidos/${codigo}/pagar`, { metodo, cpf, cartao, tipos: compra.tipos, snacks: compra.snacks, total: total() })
    enviando = false
    if (p.status === 'pago') compra = null
    else { compra.cobrando = true; compra.expira = p.expira }
    salvarCompra()
    ir(p.status === 'pago' ? `/ingresso/${p.codigo}` : `/pagamento/${p.codigo}`, true)
  } catch (erro) {
    travar(false)
    if (erro.status === 401) return pedirConta()
    if (erro.status === 404) return venceu()
    if (erro.mudou) { try { await lerBase() } catch {} pixTeste = false; repintarCompra() }
    if (erro.expira) { compra.expira = erro.expira; salvarCompra() }
    if (document.getElementById('erro-geral')) mostrarErro(erro)
    // Sem resposta do nosso servidor: a cobrança pode ter sido feita. A tela de espera descobre.
    if (erro.status === 0) { compra.cobrando = true; salvarCompra(); ir(`/pagamento/${codigo}`, true) }
  }
})

abrir()
