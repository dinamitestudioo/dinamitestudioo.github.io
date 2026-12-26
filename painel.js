import { api, audio, avisar, diaLongo, ESPECIAL, hora, html, ligarSala, nome, reais, TIPO } from './comum.js?v=1731962e65'
import * as acessos from './acessos.js?v=1731962e65'
import * as editar from './editar.js?v=1731962e65'

const tela = document.getElementById('tela')
const menu = document.getElementById('menu')
const METODO = { pix: 'PIX', cartao: 'Cartão', saldo: 'Saldo Mercado Pago' }
const ESTADO = { livre: 'livre', vendido: 'vendido', entrou: 'vendido, já entrou', reservado: 'comprando agora', bloqueado: 'bloqueado' }
const HORA = 3600_000

const hojeMais = (dias) => new Date(Date.now() - 3 * HORA + dias * 24 * HORA).toISOString().slice(0, 10) // horário de Brasília
const diaCurto = (d) => d.split('-').reverse().slice(0, 2).join('/')
const quando = (t) => `${diaCurto(new Date(t - 3 * HORA).toISOString().slice(0, 10))} ${hora(t)}`
const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

let periodo = { de: hojeMais(0), ate: hojeMais(0) }
let mapa = null      // sessão aberta
let marcados = []    // lugares livres ou bloqueados escolhidos no mapa
let visita = 0       // descarta respostas de telas que já foram trocadas
let eu = null        // quem está usando o painel
let instalando = false // o dono ainda não criou o acesso com e-mail: vale a senha de instalação

const mostrar = (c, titulo) => { tela.innerHTML = c; document.title = `${titulo} | Painel Cinemec`; editar.pintarCores(tela.querySelector('.cores')?.form) }
// No celular cada linha vira um bloco: o título em cima e o resto com o nome da coluna (data-coluna)
const TIPO_COLUNA = { Filme: 'chave', Cliente: 'chave', Produto: 'chave', Detalhe: 'larga', ...Object.fromEntries(['Ingressos', 'Inteiras', 'Meias', 'Valor', 'Valor dos ingressos', 'Snacks', 'Total', 'Quantidade'].map((c) => [c, 'numero'])) }
const tabela = (nome, colunas, linhas) => html`<div class="rolar" tabindex="0" role="region" aria-label="${nome}"><table><thead><tr>${colunas.map((c) => html`<th scope="col" class="${TIPO_COLUNA[c]}">${c}</th>`)}</tr></thead><tbody>${linhas.map((l) => html`<tr>${l.map((c, i) => html`<td class="${TIPO_COLUNA[colunas[i]]}" data-coluna="${colunas[i]}">${c}</td>`)}</tr>`)}</tbody></table></div>`

function telaSenha(erro = '', email = '') {
  uso = Date.now()
  eu = null
  menu.hidden = true
  mostrar(html`<form id="senha" class="porta"><h1>Painel do cinema</h1>${instalando ? html`<p class="nota">Digite a senha de instalação para criar o acesso do dono.</p>` : html`<label for="campo-email">E-mail</label><input id="campo-email" name="email" type="email" value="${email}" autocomplete="username" required>`}<label for="campo-senha">Senha</label><input id="campo-senha" name="senha" type="password" autocomplete="current-password" required>
    <p class="erro" role="alert">${erro}</p><button class="botao">Entrar</button></form>`, 'Entrar')
  document.getElementById(instalando || email ? 'campo-senha' : 'campo-email').focus()
}
function telaCodigo(dados, erro = '') {
  mostrar(html`<form id="codigo" class="porta"><h1>Segundo código</h1><p class="nota">Abra o aplicativo autenticador no celular e digite o número do Cinemec. Sem o celular, use um código de reserva.</p><label for="campo-codigo">Código</label><input id="campo-codigo" name="codigo" autocomplete="one-time-code" autocapitalize="off" maxlength="12" required>
    <p class="erro" role="alert">${erro}</p><button class="botao">Entrar</button></form>`, 'Entrar')
  const form = document.getElementById('codigo')
  form.dados = dados // só na memória da página
  form.elements.codigo.focus()
}
async function entrar(dados, codigo) {
  try { (await api('/dono/entrar', { ...dados, codigo })).codigo ? telaCodigo(dados) : await abrir() } catch (e) {
    if (codigo && e.status !== 401) return telaCodigo(dados, e.message)
    await conferirPorta()
    telaSenha(e.message, dados.email)
  }
}
const conferirPorta = () => api('/dono/porta').then((p) => { instalando = p.primeiro }, () => {})

// ---------- vendas ----------
async function telaVendas(minha) {
  const [v, { codigo, erradas, precos }] = await Promise.all([api(`/dono/vendas?${new URLSearchParams(periodo)}`), api('/dono/acessos')])
  if (minha !== visita) return
  const atalhos = [['Hoje', 0], ['7 dias', -6], ['30 dias', -29]]
  mostrar(html`<h1>Vendas</h1>${erradas >= 5 && html`<p class="erro">Alguém errou a senha do painel ou o PIN da portaria ${erradas} vezes nas últimas 24 horas. <a href="#historico">Ver no histórico</a></p>`}${precos.length > 0 && html`<p class="exemplo"><b>${contar(precos.length, 'preço mudado', 'preços mudados')} nas últimas 24 horas.</b> ${quando(precos[0].quando)}: ${precos[0].detalhe}. <a href="#historico">Ver no histórico</a></p>`}${!codigo.ligado && html`<p class="nota">O seu acesso está protegido só pela senha. <a href="#acessos">Ligar o segundo código</a></p>`}
    <form id="periodo" class="filtro">
      <div class="alternar" role="group" aria-label="Período">${atalhos.map(([nome, d]) => html`<button type="button" data-acao="atalho" data-valor="${d}" aria-pressed="${v.de === hojeMais(d) && v.ate === hojeMais(0)}">${nome}</button>`)}</div>
      <label>De <input type="date" name="de" value="${v.de}" required></label><label>até <input type="date" name="ate" value="${v.ate}" required></label>
      <button class="botao-fino">Ver</button>
    </form>
    <details class="planilha"><summary>Baixar planilha deste período</summary><form id="planilha" class="editar" data-de="${v.de}" data-ate="${v.ate}"><p class="nota">Ela leva nome, e-mail e celular dos clientes. Guarde em lugar seguro.</p>
      <label>Sua senha do painel<input name="senha" type="password" autocomplete="current-password" required></label><p class="erro" role="alert"></p><button class="botao">Baixar</button></form></details>
    <p class="nota">Conta pelo dia em que a compra foi paga.</p>
    ${v.testes > 0 && html`<p class="erro">${v.testes === v.pedidos ? 'Todas as compras' : contar(v.testes, 'compra', 'compras')} deste período ${v.testes === 1 && v.pedidos > 1 ? 'é' : 'são'} de teste. Nenhum dinheiro entrou por elas.</p>`}
    <dl class="numeros">
      <div><dt>Total vendido</dt><dd>${reais(v.total)}</dd><dd>${contar(v.pedidos, 'compra', 'compras')}</dd></div>
      <div><dt>Ingressos</dt><dd>${reais(v.valorIngressos)}</dd><dd>${contar(v.ingressos - v.meias, 'inteira', 'inteiras')}, ${contar(v.meias, 'meia', 'meias')}</dd></div>
      <div><dt>Snacks</dt><dd>${reais(v.valorSnacks)}</dd><dd>${contar(v.snacks.reduce((s, i) => s + i.qtd, 0), 'item', 'itens')}</dd></div>
      <div><dt>Taxa do site</dt><dd>${reais(v.valorTaxa)}</dd><dd>paga pelos clientes</dd></div>
      <div><dt>Cancelado</dt><dd>${reais(v.cancelados.total)}</dd><dd>${contar(v.cancelados.n, 'compra', 'compras')}, fora do total</dd></div>
    </dl>
    ${!v.pedidos ? html`<p class="vazio">Nenhuma venda neste período.</p>` : html`
      <h2>Por sessão</h2>${tabela('Vendas por sessão', ['Sessão', 'Filme', 'Ingressos', 'Valor'], v.sessoes.map((s) => [html`<a href="#sessao/${s.id}">${quando(s.inicio)}</a>`, s.filme, s.ingressos, reais(s.valor)]))}
      <h2>Por filme</h2>${tabela('Vendas por filme', ['Filme', 'Inteiras', 'Meias', 'Valor'], v.filmes.map((f) => [f.filme, f.inteiras, f.meias, reais(f.valor)]))}
      ${v.dias.length > 1 && html`<h2>Por dia</h2>${tabela('Vendas por dia', ['Dia', 'Ingressos', 'Valor dos ingressos', 'Snacks', 'Taxa', 'Total'], v.dias.map((d) => [diaCurto(d.dia), d.ingressos, reais(d.valorIngressos), reais(d.valorSnacks), reais(d.valorTaxa), reais(d.valorIngressos + d.valorSnacks + d.valorTaxa)]))}`}
      ${v.snacks.length > 0 && html`<h2>Snacks</h2>${tabela('Snacks vendidos', ['Produto', 'Quantidade', 'Valor'], v.snacks.map((s) => [s.nome, s.qtd, reais(s.valor)]))}`}`}`, 'Vendas')
}

// ---------- sessões ----------
async function telaSessoes(minha, antigas) {
  const todas = await api('/dono/sessoes')
  if (minha !== visita) return
  const lista = todas.filter((s) => s.passou === !!antigas)
  if (antigas) lista.reverse()
  const dias = Map.groupBy(lista, (s) => s.data)
  mostrar(html`<div class="com-botao"><h1>Sessões</h1><a class="botao" href="#nova-sessao">Criar sessões</a></div>
    <div class="alternar filtro" role="group" aria-label="Quais sessões"><a href="#sessoes" ${!antigas && html`aria-current="true"`}>Próximas</a><a href="#sessoes/antigas" ${antigas && html`aria-current="true"`}>Já começaram</a></div>
    ${lista.length ? [...dias.values()].map((d) => html`<h2>${diaLongo(d[0].inicio)}</h2><ul class="sessoes">${d.map((s) => html`<li><a href="#sessao/${s.id}"><b>${s.hora}</b><span>${nome(s.filme)}<small>${audio(s.audio)}${s.bloqueados > 0 && `. ${contar(s.bloqueados, 'lugar bloqueado', 'lugares bloqueados')}`}</small></span>
      <span class="cheio"><strong>${s.vendidos} de ${s.total}</strong><meter min="0" max="${s.total}" value="${s.vendidos}" aria-label="Lugares vendidos"></meter></span></a></li>`)}</ul>`)
      : html`<p class="vazio">Nenhuma sessão aqui.</p>`}`, 'Sessões')
}

async function telaSessao(minha, id) {
  const [d, catalogo] = await Promise.all([api(`/dono/sessoes/${encodeURIComponent(id)}`), api('/dono/catalogo')])
  if (minha !== visita) return
  mapa = { ...d, em: new Map(d.lugares.map((l) => [l.lugar, l])) }
  marcados = marcados.filter((l) => ['livre', 'bloqueado'].includes(mapa.em.get(l)?.estado ?? 'livre'))
  const quantos = (e) => d.lugares.filter((l) => l.estado === e).length
  const entraram = quantos('entrou')
  mostrar(html`<a class="voltar" href="#sessoes${d.sessao.passou && '/antigas'}">Voltar</a>
    <h1>${d.filme}</h1><p class="nota">${diaLongo(d.sessao.inicio)}, ${d.sessao.hora}, ${audio(d.sessao.audio)}</p>
    <p class="contagem"><b>${quantos('vendido') + entraram}</b> vendidos, <b>${entraram}</b> já entraram, <b>${quantos('reservado')}</b> comprando agora, <b>${quantos('bloqueado')}</b> bloqueados <button class="botao-fino" data-acao="atualizar">Atualizar</button></p>
    <div class="mapa"><div>
      <ul class="legenda"><li><i class="lugar"></i>Livre</li><li><i class="lugar e-vendido"></i>Vendido</li><li><i class="lugar e-entrou"></i>Já entrou</li><li><i class="lugar e-reservado"></i>Comprando agora</li><li><i class="lugar e-bloqueado"></i>Bloqueado</li></ul>
      <div class="area-sala"><p class="arraste">Arraste para os lados para ver todos os lugares</p><div class="sala-rolagem" tabindex="-1"><div class="sala" role="group" aria-label="Mapa da sala, com a tela na frente da fila A. Use as setas para andar entre os lugares.">
        <div class="telao"><span>Tela</span></div>
        ${d.sala.toReversed().map(({ fila, lugares }) => html`<div class="fila" data-fila="${fila}"><span class="letra" aria-hidden="true">${fila}</span>${lugares.map((l) => {
          if (!l) return html`<i></i>`
          const o = mapa.em.get(l.id)
          const estado = o?.estado ?? 'livre'
          return html`<button class="lugar e-${estado}" data-acao="lugar" data-valor="${l.id}" tabindex="-1" aria-label="Fila ${fila}, lugar ${l.numero}, ${ESTADO[estado]}${o?.nome && `, ${o.nome}`}">${l.numero}</button>`
        })}<span class="letra" aria-hidden="true">${fila}</span></div>`)}</div></div></div>
    </div><aside id="lado" aria-live="polite"></aside></div>
    ${!d.sessao.passou && editar.mudarSessao(catalogo, d.sessao)}`, d.filme)
  ligarSala(tela)
  tela.querySelector('.lugar[data-valor="J7"], button.lugar').tabIndex = 0
  pintarMarcados()
}

function pintarMarcados() {
  for (const b of tela.querySelectorAll('button.lugar')) {
    b.classList.toggle('marcado', marcados.includes(b.dataset.valor))
    b.setAttribute('aria-pressed', marcados.includes(b.dataset.valor))
  }
  const lado = document.getElementById('lado')
  if (!marcados.length) {
    lado.innerHTML = html`<h2>Detalhes</h2><p class="nota">Clique em um lugar vendido para ver quem comprou, ou em lugares livres para bloquear.</p>`
    return
  }
  const presos = marcados.map((l) => mapa.em.get(l)).filter(Boolean)
  lado.innerHTML = presos.length ? html`<h2>${marcados.join(', ')}</h2>
      <ul class="fatos">${presos.map((b) => html`<li>${b.lugar}: ${b.motivo}${b.todas && ' (todas as sessões)'}</li>`)}</ul>
      <button class="botao" data-acao="liberar">Liberar para venda</button>${presos.some((b) => b.todas) && html`<p class="nota">Libera em todas as sessões.</p>`}`
    : html`<h2>Bloquear ${marcados.join(', ')}</h2>${mapa.sessao.passou ? html`<p class="nota">Esta sessão já começou.</p>` : html`<form id="bloquear">
      <label for="motivo">Motivo</label><input id="motivo" name="motivo" maxlength="200" placeholder="Cadeira quebrada" required>
      <label class="marcar"><input type="checkbox" name="todas"> Bloquear em todas as sessões</label>
      <p class="erro" role="alert"></p><button class="botao">Bloquear</button></form>`}`
}

function clicarLugar(id) {
  const o = mapa.em.get(id)
  const estado = o?.estado ?? 'livre'
  if (estado === 'vendido' || estado === 'entrou') {
    marcados = []
    pintarMarcados()
    tela.querySelector(`.lugar[data-valor="${id}"]`).classList.add('marcado')
    document.getElementById('lado').innerHTML = html`<h2>${id}: ${o.nome}</h2><ul class="fatos"><li>${TIPO[o.tipo]}</li><li>${o.entrou ? `Entrou ${quando(o.entrou)}` : 'Ainda não entrou'}</li><li>${o.celular || 'Sem celular'}</li><li>${o.email}</li><li>${o.codigo}</li></ul><a class="botao-fino" href="#compra/${o.codigo}">Ver a compra</a>`
  } else if (estado === 'reservado') {
    marcados = []
    pintarMarcados()
    document.getElementById('lado').innerHTML = html`<h2>${id}</h2><p class="nota">Alguém está comprando este lugar agora. Se não pagar no prazo, ele volta a ficar livre.</p>`
  } else {
    // Livres e bloqueados não se misturam: cada grupo tem uma ação
    marcados = marcados.filter((l) => mapa.em.has(l) === mapa.em.has(id))
    marcados = marcados.includes(id) ? marcados.filter((l) => l !== id) : [...marcados, id]
    pintarMarcados()
  }
  if (matchMedia('(max-width: 960px)').matches && marcados.length < 2) document.getElementById('lado').scrollIntoView({ block: 'nearest' })
}

// ---------- compras ----------
async function telaCompras(minha, busca = '') {
  const lista = await api(`/dono/pedidos?${new URLSearchParams({ busca })}`)
  if (minha !== visita) return
  mostrar(html`<h1>Compras</h1>
    <form id="busca" class="filtro"><label for="campo-busca">Nome, e-mail, celular ou código</label><input id="campo-busca" name="busca" type="search" value="${busca}" autocomplete="off"><button class="botao">Buscar</button></form>
    ${lista.length ? html`${tabela('Compras', ['Compra', 'Cliente', 'Filme', 'Sessão', 'Valor', 'Situação'], lista.map((p) => [html`<a href="#compra/${p.codigo}">${quando(p.pago)}</a>`, html`${p.nome}<small>${p.email}</small>`, p.filme, quando(p.inicio), reais(p.total), p.status === 'pago' ? 'Paga' : html`<em class="cancelado">Cancelada</em>`]))}
      ${lista.length === 50 && html`<p class="nota">Mostrando as 50 mais recentes. Busque para achar outras.</p>`}`
      : html`<p class="vazio">${busca ? 'Nenhuma compra encontrada.' : 'Ainda não há compras.'}</p>`}`, 'Compras')
}

async function telaCompra(minha, codigo, pronto) {
  const p = pronto ?? await api(`/dono/pedidos/${encodeURIComponent(codigo)}`)
  if (minha !== visita) return
  const usado = p.ingressos.some((i) => i.entrou) || p.snacks.some((s) => s.entregue)
  mostrar(html`<a class="voltar" href="#compras">Voltar</a>
    <h1>${p.nome}</h1><p class="nota">${p.codigo}</p>
    ${p.status === 'cancelado' && html`<p class="situacao ruim">Cancelada em ${quando(p.cancelado)}. ${p.motivo}</p>`}
    ${p.devolucao && html`<p>${p.devolucao.status === 'feita' ? `${reais(p.devolucao.valor)} devolvidos pelo Mercado Pago.` : `Devolução de ${reais(p.devolucao.valor)} em andamento. O site tenta de novo a cada minuto até dar certo.`}</p>`}
    ${p.teste && html`<p class="erro">Compra de teste: não entrou dinheiro de verdade.</p>`}
    <div class="colunas"><section>
      <h2>${p.filme.titulo}</h2><p>${diaLongo(p.sessao.inicio)}, ${hora(p.sessao.inicio)}, ${audio(p.sessao.audio)} <a href="#sessao/${p.sessao.id}">Ver o mapa</a></p>
      <ul class="itens">${p.ingressos.map((i) => html`<li><b>${i.lugar}</b><span>${TIPO[i.tipo] ?? 'Reservado'}${ESPECIAL[i.especial] && `, ${ESPECIAL[i.especial].toLowerCase()}`}${i.entrou && html`<small>Entrou ${quando(i.entrou)}</small>`}</span><span>${reais(i.preco ?? 0)}</span></li>`)}
        ${p.snacks.map((s) => html`<li><b>${s.qtd}x</b><span>${s.nome}<small>${s.escolhas.join(', ')}${s.entregue && ` Entregue ${quando(s.entregue)}`}</small></span><span>${reais(s.preco * s.qtd)}</span></li>`)}
        ${p.taxa > 0 && html`<li><b></b><span>Taxa do site</span><span>${reais(p.taxa)}</span></li>`}
        <li class="soma"><span>Total</span><span>${reais(p.total ?? 0)}</span></li></ul>
    </section><section>
      <h2>Cliente</h2><ul class="fatos"><li>${p.email}</li><li>${p.celular || 'Sem celular'}</li>${p.pago && html`<li>${METODO[p.metodo]}, ${quando(p.pago)}</li>`}</ul>
      ${p.registro.length > 0 && html`<h2>O que aconteceu</h2><ul class="fatos">${p.registro.map((r) => html`<li>${quando(r.quando)}, ${r.quem}: ${r.acao}${r.detalhe && `. ${r.detalhe}`}</li>`)}</ul>`}
      ${p.status === 'pago' && (usado ? html`<p class="nota">Não dá mais para cancelar: alguém já entrou ou os snacks já foram entregues.</p>`
        : html`<h2>Cancelar</h2><form id="cancelar" data-codigo="${p.codigo}"><p class="nota">O ingresso deixa de valer e os lugares voltam à venda. ${p.pagamento ? `Os ${reais(p.total)} são devolvidos ao cliente pelo Mercado Pago. Não dá para desfazer.` : 'Esta compra não passou pelo Mercado Pago, então não há dinheiro para devolver.'}</p>
        <label for="motivo">Motivo</label><input id="motivo" name="motivo" maxlength="200" required><label class="marcar"><input type="checkbox" required> Quero cancelar esta compra</label><label for="senha-cancelar">Sua senha do painel</label><input id="senha-cancelar" name="senha" type="password" autocomplete="current-password" required>
        <p class="erro" role="alert"></p><button class="botao">Cancelar compra</button></form>`)}
    </section></div>`, p.nome)
}

async function telaHistorico(minha) {
  const lista = await api('/dono/registro')
  if (minha !== visita) return
  mostrar(html`<h1>Histórico</h1><p class="nota">As 200 últimas ações de quem usa o painel e da equipe, e as tentativas de entrar com senha ou PIN errado.</p>
    ${lista.length ? tabela('Histórico', ['Quando', 'Quem', 'Ação', 'Detalhe'], lista.map((r) => [quando(r.quando), r.quem, r.acao, html`${r.detalhe}${r.pedido && html` <a href="#compra/${r.pedido}">Ver a compra</a>`}`])) : html`<p class="vazio">Nada por aqui ainda.</p>`}`, 'Histórico')
}

// ---------- filmes, sessões novas e cardápio ----------
const EDITAR = { filmes: 'Filmes', filme: 'Filme', cardapio: 'Cardápio', item: 'Item', 'nova-sessao': 'Criar sessões' }
async function telaEditar(minha, pagina, id = '') {
  const c = await api('/dono/catalogo')
  if (minha !== visita) return
  mostrar(pagina === 'nova-sessao' ? editar.novaSessao(c, id, hojeMais(1)) : editar[pagina](c, id), EDITAR[pagina])
}

async function telaAcessos(minha) {
  const a = await api('/dono/acessos')
  if (minha === visita) mostrar(acessos.tela(a), 'Acessos')
}

// ---------- navegação e ações ----------
async function abrir({ manterRolagem } = {}) {
  const minha = ++visita
  const [pagina, resto] = decodeURIComponent(location.hash.slice(1) || 'vendas').split(/\/(.*)/s)
  if (pagina !== 'sessao' || mapa?.sessao.id !== resto) marcados = []
  try {
    eu ??= await api('/dono/turno')
    if (minha !== visita) return
    if (eu.primeiro || eu.provisoria) {
      menu.hidden = true
      mostrar(eu.primeiro ? acessos.primeiroAcesso() : acessos.criarSenha(eu), 'Crie o seu acesso')
      eu = null // confere de novo depois de salvar
      return
    }
    instalando = false
    if (pagina === 'sessoes') await telaSessoes(minha, resto === 'antigas')
    else if (pagina === 'sessao') await telaSessao(minha, resto)
    else if (pagina === 'compras') await telaCompras(minha, resto)
    else if (pagina === 'compra') await telaCompra(minha, resto)
    else if (Object.hasOwn(EDITAR, pagina)) await telaEditar(minha, pagina, resto)
    else if (pagina === 'acessos') await telaAcessos(minha)
    else if (pagina === 'historico') await telaHistorico(minha)
    else await telaVendas(minha)
  } catch (e) {
    if (minha !== visita) return
    if (e.status === 401) return telaSenha()
    mostrar(html`<h1>Não abriu</h1><p class="erro" role="alert">${e.message}</p><p><button class="botao" data-acao="atualizar">Tentar de novo</button></p>`, 'Erro')
  }
  menu.hidden = false
  const aba = { sessao: 'sessoes', 'nova-sessao': 'sessoes', compra: 'compras', filme: 'filmes', item: 'cardapio' }[pagina] ?? pagina
  for (const a of menu.querySelectorAll('a')) a.toggleAttribute('aria-current', a.hash === `#${aba}`)
  if (!manterRolagem) scrollTo(0, 0)
}

async function executar(form, fn) {
  const botao = form.querySelector('.botao')
  botao.disabled = true
  try { await fn() } catch (e) {
    if (e.status === 401) return telaSenha('Seu acesso venceu. Entre de novo.')
    if (form.isConnected) { form.querySelector('.erro').textContent = e.message; botao.disabled = false }
  }
}

const recarregar = () => abrir({ manterRolagem: true })
const ACOES = {
  atalho(d) { periodo = { de: hojeMais(Number(d)), ate: hojeMais(0) }; abrir({ manterRolagem: true }) },
  atualizar: () => abrir({ manterRolagem: true }),
  lugar: clicarLugar,
  copiar: acessos.copiar,
  pessoa: (caminho, botao) => acessos.mudarPessoa(caminho, botao, recarregar).catch((e) => { if (e.status === 401) telaSenha(); else { avisar(e.message); recarregar() } }),
  semImagem: (_, botao) => editar.semImagem(botao),
  async liberar(_, botao) {
    botao.disabled = true
    const lugares = marcados
    try {
      await api('/dono/lugares/liberar', { sessao: mapa.sessao.id, lugares })
      marcados = []
      await abrir({ manterRolagem: true })
      avisar(`Liberado: ${lugares.join(', ')}.`)
    } catch (e) { if (e.status === 401) telaSenha(); else { avisar(e.message); abrir({ manterRolagem: true }) } }
  },
}

tela.addEventListener('click', (e) => {
  const b = e.target.closest('[data-acao]')
  if (b) ACOES[b.dataset.acao](b.dataset.valor, b)
})
tela.addEventListener('input', (e) => { if (e.target.form) editar.pedirSenha(e.target) })
tela.addEventListener('change', (e) => { if (e.target.type === 'file') editar.enviarImagem(e.target) })
tela.addEventListener('keydown', (e) => {
  const passo = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]
  const atual = e.target.closest?.('button.lugar')
  if (!passo || !atual) return
  e.preventDefault()
  const filas = [...tela.querySelectorAll('.fila')].map((f) => [...f.children].slice(1, -1))
  let l = filas.findIndex((f) => f.includes(atual)), c = filas[l].indexOf(atual), novo
  do { l += passo[0]; c += passo[1]; novo = filas[l]?.[c] } while (novo && !novo.matches('button'))
  if (!novo) return
  atual.tabIndex = -1
  novo.tabIndex = 0
  novo.focus()
})
tela.addEventListener('submit', (e) => {
  e.preventDefault()
  const f = e.target
  const d = new FormData(f, e.submitter)
  if (f.id === 'senha') entrar({ email: d.get('email') ?? '', senha: d.get('senha') })
  if (f.id === 'codigo') entrar(f.dados, d.get('codigo'))
  if (Object.hasOwn(acessos.FORMULARIOS, f.id)) executar(f, () => acessos.FORMULARIOS[f.id](Object.fromEntries(d), recarregar))
  if (f.id === 'periodo') { periodo = { de: d.get('de'), ate: d.get('ate') }; abrir({ manterRolagem: true }) }
  if (f.dataset.rota) executar(f, async () => {
    await api(f.dataset.rota, { ...Object.fromEntries(d), dias: d.getAll('dias') })
    if (f.dataset.volta) { location.hash = f.dataset.volta } else await abrir({ manterRolagem: true })
    avisar(f.dataset.pronto)
  })
  if (f.id === 'busca') {
    const novo = `#compras/${encodeURIComponent(d.get('busca').trim())}`
    if (location.hash === novo) abrir(); else location.hash = novo
  }
  if (f.id === 'planilha') executar(f, async () => {
    const { nome, texto } = await api('/dono/planilha', { ...f.dataset, senha: d.get('senha') })
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([texto], { type: 'text/csv' })), download: nome })
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
    f.reset()
    f.querySelector('.erro').textContent = ''
    f.querySelector('.botao').disabled = false
    avisar('Planilha baixada.')
  })
  if (f.id === 'cancelar') executar(f, async () => { const p = await api(`/dono/pedidos/${f.dataset.codigo}/cancelar`, { motivo: d.get('motivo'), senha: d.get('senha') }); await telaCompra(visita, p.codigo, p); scrollTo(0, 0); avisar('Compra cancelada. Os lugares voltaram à venda.') })
  if (f.id === 'bloquear') executar(f, async () => {
    const lugares = marcados
    const { vendidos } = await api('/dono/lugares/bloquear', { sessao: mapa.sessao.id, lugares, motivo: d.get('motivo'), todas: d.has('todas') })
    marcados = []
    await abrir({ manterRolagem: true })
    avisar(`Bloqueado: ${lugares.join(', ')}.`)
    if (vendidos.length) document.getElementById('lado').innerHTML = html`<h2>Já vendidos em outras sessões</h2><p class="nota">O bloqueio não cancela estas vendas. Fale com os clientes.</p><ul class="fatos">${vendidos.map((v) => html`<li><a href="#sessao/${v.sessao}">${v.lugar}, ${quando(v.inicio)}</a></li>`)}</ul>`
  })
})
const sair = (aviso) => { visita++; telaSenha(aviso); return api('/dono/sair', {}).catch(() => {}) }
document.getElementById('sair').addEventListener('click', () => sair())

// ---------- fechar sozinho depois de 30 minutos sem uso ----------
// O servidor também fecha. Aqui a tela some, e quem está só lendo ou digitando não é desconectado.
const PARADO = 30 * 60_000
let uso = Date.now(), avisado = uso
const ultimoUso = () => Math.max(uso, Number(localStorage.getItem('painel-uso')) || 0) // vale para todas as abas
const conferirUso = () => {
  if (menu.hidden || Date.now() - ultimoUso() < PARADO) return false
  sair('O painel fechou porque ficou 30 minutos sem uso.')
  return true
}
const usou = () => {
  if (conferirUso() || Date.now() - uso < 5000) return
  uso = Date.now()
  localStorage.setItem('painel-uso', uso)
}
for (const tipo of ['pointerdown', 'pointermove', 'keydown', 'scroll']) addEventListener(tipo, usou, { passive: true, capture: true })
document.addEventListener('visibilitychange', conferirUso)
setInterval(() => {
  if (menu.hidden || conferirUso() || uso <= avisado) return
  avisado = Date.now()
  api('/dono/turno').catch((e) => { if (e.status === 401 && !menu.hidden) { visita++; telaSenha('Seu acesso venceu. Entre de novo.') } })
}, 60_000)
addEventListener('hashchange', () => abrir())
await conferirPorta()
abrir()
