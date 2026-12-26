import { api, audio, avisar, diaLongo, ESPECIAL, hora, html, reais, TIPO } from './comum.js?v=eabe23f72c'

const tela = document.getElementById('tela')
let camera = null
let pedido = null
let duvida = null // ação enviada sem resposta: a internet caiu, mas o servidor pode ter registrado

// Cada aparelho mostra só a parte de quem o usa. Pergunta de novo a cada PIN, porque o aparelho pode trocar de mão.
const POSTOS = { portaria: ['Portaria', 'Libera a entrada'], balcao: ['Balcão', 'Entrega os snacks'], ambos: ['Os dois', 'Uma pessoa cuida de tudo'] }
let posto = null, fixo = false // fixo: o dono escolheu o posto desta pessoa
try { posto = localStorage.getItem('posto') } catch {}
function escolherPosto(p) { posto = p; try { p ? localStorage.setItem('posto', p) : localStorage.removeItem('posto') } catch {} }

const mostrar = (c) => { tela.innerHTML = c }
function desligar() { camera?.getTracks().forEach((t) => t.stop()); camera = null }

const cabecalho = (nome, dentro) => { document.getElementById('quem').textContent = nome || 'Equipe'; document.getElementById('sair').hidden = !dentro }
async function abrirTurno() { const t = await api('/equipe/turno'); cabecalho(t.nome, true); fixo = t.posto !== 'ambos'; if (fixo) escolherPosto(t.posto); POSTOS[posto] ? telaLeitura() : telaPosto() }

function telaPin(erro = '') {
  desligar()
  cabecalho('', false)
  mostrar(html`<h1>Entrada da equipe</h1><form id="pin"><label for="campo-pin">Seu PIN</label><input id="campo-pin" name="pin" type="password" inputmode="numeric" autocomplete="off" required>
    <p class="erro" role="alert">${erro}</p><button class="botao">Entrar</button></form>`)
  document.getElementById('campo-pin').focus()
}

function telaPosto() {
  desligar()
  mostrar(html`<h1>Onde você está?</h1><div class="postos">${Object.entries(POSTOS).map(([p, [nome, faz]]) => html`<button data-acao="posto" data-valor="${p}"><b>${nome}</b><span>${faz}</span></button>`)}</div>`)
}

function telaLeitura() {
  desligar()
  pedido = null
  mostrar(html`<h1>Ler ingresso</h1>
    <p class="posto">Posto: <b>${POSTOS[posto][0]}</b>${!fixo && html`<button data-acao="trocar">Trocar</button>`}</p>
    <div id="leitor"><button class="botao" data-acao="camera">Abrir câmera</button></div>
    <form id="codigo"><label for="campo-codigo">Ou digite o código</label><div class="linha"><input id="campo-codigo" name="codigo" autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX" required><button class="botao">Buscar</button></div></form>`)
}

async function abrirCamera(botao) {
  botao.disabled = true // dois toques abririam duas câmeras, e uma ficaria ligada
  const leitor = document.getElementById('leitor')
  let imagem
  try {
    imagem = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
  } catch {
    botao.disabled = false
    return avisar('A câmera não abriu. Libere o acesso no navegador ou digite o código.')
  }
  if (!leitor.isConnected) return imagem.getTracks().forEach((t) => t.stop()) // saiu da tela antes de liberar a câmera
  camera = imagem
  leitor.innerHTML = html`<video playsinline muted aria-label="Imagem da câmera"></video>`
  const video = leitor.querySelector('video')
  video.srcObject = camera
  await video.play().catch(() => {}) // interrompido por quem saiu da tela
  const quadro = document.createElement('canvas')
  const ctx = quadro.getContext('2d', { willReadFrequently: true })
  const procurar = () => {
    if (!camera || !video.isConnected) return
    if (video.videoWidth) {
      const escala = Math.min(1, 640 / video.videoWidth)
      quadro.width = video.videoWidth * escala
      quadro.height = video.videoHeight * escala
      ctx.drawImage(video, 0, 0, quadro.width, quadro.height)
      const achado = window.jsQR(ctx.getImageData(0, 0, quadro.width, quadro.height).data, quadro.width, quadro.height)
      if (achado?.data) return buscar(achado.data)
    }
    setTimeout(procurar, 150)
  }
  procurar()
}

async function buscar(codigo) {
  desligar()
  const limpo = codigo.toUpperCase().replace(/[^0-9A-Z]/g, '')
  if (limpo.length !== 12) return recusar('Este QR Code não é do Cinemec.')
  try { pedido = await api(`/equipe/pedidos/${limpo}`); telaPedido() } catch (e) { falhou(e) }
}
const falhou = (e) => (e.status === 401 ? telaPin(e.message) : recusar(e.message))
const recusar = (texto) => mostrar(html`<div class="situacao ruim" role="alert"><h1>Não liberar</h1><p>${texto}</p></div><button class="botao" data-acao="outro">Ler outro</button>`)

function telaPedido(feito) {
  const p = pedido
  const faltam = p.ingressos.filter((i) => !i.entrou)
  const snacks = p.snacks.filter((s) => !s.entregue)
  const entrada = posto !== 'balcao', balcao = posto !== 'portaria'
  const [classe, titulo, texto] = feito ? ['', ...feito]
    : !entrada && !p.snacks.length ? ['ruim', 'Sem snacks', 'Este pedido só tem ingressos.']
    : !entrada && !snacks.length ? ['ruim', 'Snacks já entregues', `Retirados às ${hora(p.snacks[0].entregue)}.`]
    : !entrada && p.foraDoHorario ? ['atencao', 'Outro horário', 'Confira o dia e a hora da sessão antes de entregar.']
    : !entrada ? ['', 'Snacks para entregar', 'Confira os itens abaixo.']
    : balcao && !faltam.length && snacks.length ? ['', 'Snacks para entregar', 'As entradas deste pedido já foram usadas.']
    : !faltam.length ? ['ruim', 'Ingresso já usado', 'Todos deste pedido já entraram.']
    : p.foraDoHorario ? ['atencao', 'Outro horário', 'Confira o dia e a hora da sessão antes de liberar.']
    : ['', 'Ingresso válido', `${faltam.length} ${faltam.length === 1 ? 'pessoa para entrar' : 'pessoas para entrar'}.`]
  mostrar(html`<div class="situacao ${classe}" role="status"><h1>${titulo}</h1><p>${texto}</p></div>
    <div class="conferencia">
      ${p.teste && html`<p class="erro">Compra de teste: nada foi pago.</p>`}
      <div><h2>${p.filme.titulo}</h2><p>${diaLongo(p.sessao.inicio)}, ${hora(p.sessao.inicio)}, ${audio(p.sessao.audio)}<br>${p.nome}, ${reais(p.total)}</p></div>
      ${entrada && html`<form id="entrada"><ul>${p.ingressos.map((i) => html`<li>${i.entrou
        ? html`<b>${i.lugar}</b> ${TIPO[i.tipo]}<em>Entrou ${hora(i.entrou)}</em>`
        : html`<label><input type="checkbox" name="lugar" value="${i.lugar}" checked><span><b>${i.lugar}</b> ${TIPO[i.tipo]}${i.tipo === 'meia' && html`<small>Conferir documento da meia</small>`}${ESPECIAL[i.especial] && html`<small>${ESPECIAL[i.especial]}</small>`}</span></label>`}</li>`)}</ul>
        ${faltam.length > 0 && html`<p></p><button class="botao">${p.foraDoHorario ? 'Liberar mesmo assim' : 'Liberar entrada'}</button>`}</form>`}
      ${!balcao && snacks.length > 0 && html`<p class="nota">Este pedido tem snacks para retirar no balcão, com o mesmo QR Code.</p>`}
      ${balcao && p.snacks.length > 0 && html`<h2>Snacks</h2><ul>${p.snacks.map((s) => html`<li><span><b>${s.qtd}x ${s.nome}</b><br>${s.escolhas.join(', ')}</span>${s.entregue && html`<em>Entregue ${hora(s.entregue)}</em>`}</li>`)}</ul>
        ${snacks.length > 0 && html`<button class="botao" data-acao="entregar">Entregar snacks</button>`}`}
      <button class="botao-fino" data-acao="outro">Ler outro</button>
    </div>`)
}

async function mudar(parte, dados, feito) {
  try { pedido = await api(`/equipe/pedidos/${pedido.codigo}/${parte}`, dados); telaPedido(feito); scrollTo(0, 0) } catch (e) {
    if (e.status && e.status < 500) return falhou(e)
    duvida = { parte, lugares: dados.lugares, feito }
    mostrar(html`<div class="situacao atencao" role="alert"><h1>Sem resposta</h1><p>A internet falhou e não dá para saber se ficou registrado. Confira antes de continuar.</p></div><button class="botao" data-acao="conferir">Conferir agora</button>`)
  }
}
async function conferirDuvida(botao) {
  botao.disabled = true
  const { parte, lugares, feito } = duvida
  try { pedido = await api(`/equipe/pedidos/${pedido.codigo}`) } catch (e) {
    if (e.status && e.status < 500) return falhou(e)
    botao.disabled = false
    return avisar(e.message)
  }
  const registrado = parte === 'entrada' ? pedido.ingressos.every((i) => i.entrou || !lugares.includes(i.lugar)) : pedido.snacks.every((s) => s.entregue)
  telaPedido(registrado && feito)
}

tela.addEventListener('click', (e) => {
  const acao = e.target.closest('[data-acao]')
  if (!acao) return
  if (acao.dataset.acao === 'camera') abrirCamera(acao)
  if (acao.dataset.acao === 'conferir') conferirDuvida(acao)
  if (acao.dataset.acao === 'outro') telaLeitura()
  if (acao.dataset.acao === 'trocar') telaPosto()
  if (acao.dataset.acao === 'posto') { escolherPosto(acao.dataset.valor); telaLeitura() }
  if (acao.dataset.acao === 'entregar') { acao.disabled = true; mudar('snacks', {}, ['Snacks entregues', 'Pedido marcado como retirado.']) }
})
tela.addEventListener('submit', async (e) => {
  e.preventDefault()
  const dados = new FormData(e.target)
  if (e.target.id === 'pin') {
    try { await api('/equipe/entrar', { pin: dados.get('pin') }); escolherPosto(null); await abrirTurno() } catch (erro) { telaPin(erro.message) }
  }
  if (e.target.id === 'codigo') buscar(dados.get('codigo'))
  if (e.target.id === 'entrada') {
    const lugares = dados.getAll('lugar')
    if (!lugares.length) return avisar('Marque quem vai entrar.')
    e.submitter.disabled = true
    mudar('entrada', { lugares, forcar: pedido.foraDoHorario }, ['Entrada liberada', `Lugares: ${lugares.join(', ')}.`])
  }
})

document.getElementById('sair').addEventListener('click', async () => { await api('/equipe/sair', {}).catch(() => {}); telaPin() })
abrirTurno().catch((e) => telaPin(e.status === 401 ? '' : e.message))
