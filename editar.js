// Telas do painel em que o dono muda filmes, sessões, cardápio e preços
import { api, avisar, html, reais } from './comum.js?v=eabe23f72c'
import { cartaz } from './cartazes.js?v=eabe23f72c'
import { CORES, pintar, tomDoCartaz } from './tons.js?v=eabe23f72c'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const SITUACAO = { breve: 'Em breve', encerrado: 'Já saiu de cartaz', fora: 'Fora do site' }
const AUDIOS = { DUB: 'Dublado', LEG: 'Legendado', NAC: 'Nacional' }
const IMAGEM = {
  cartaz: { largura: 700, altura: 1050, serve: (l, a) => a > l, falta: 'O cartaz precisa ser uma imagem em pé.' },
  banner: { largura: 2880, altura: 1600, serve: (l, a) => l >= a * 1.3, falta: 'A imagem do carrossel precisa ser larga, deitada.' },
}
const opcoes = (lista, atual) => lista.map(([v, nome]) => html`<option value="${v}" ${v === atual && html`selected`}>${nome}</option>`)
const campo = (nome, rotulo, valor, resto = '') => html`<label>${rotulo}<input name="${nome}" value="${valor}" ${resto}></label>`
const preco = (c) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','))
// data-rota: para onde o formulário vai; data-volta: tela que abre depois
const fim = (botao) => html`<p class="erro" role="alert"></p><button class="botao">${botao}</button>`
const tirar = ({ rota, volta, titulo, texto, certeza, botao, pronto }) => html`<h2>${titulo}</h2><form class="editar" data-rota="${rota}" data-volta="${volta}" data-pronto="${pronto}"><p class="nota">${texto}</p><label class="marcar"><input type="checkbox" required> ${certeza}</label>${fim(botao)}</form>`
const aviso = (qual, texto) => html`<form class="editar exemplo" data-rota="/dono/avisos" data-volta="" data-pronto="Aviso retirado do site."><input type="hidden" name="qual" value="${qual}"><p>${texto}</p>${fim('Tirar aviso')}</form>`

const achar = (lista, id) => {
  const x = lista.find((i) => i.id === id)
  if (!x) throw new Error('Este item não existe mais.')
  return x
}

export function filmes({ filmes: lista, avisos }) {
  return html`<div class="com-botao"><h1>Filmes</h1><a class="botao" href="#filme">Novo filme</a></div>
    ${avisos.programacao && aviso('programacao', 'O site ainda avisa aos clientes que os filmes e horários são de exemplo. Tire o aviso quando estiverem certos.')}
    <ul class="lista-filmes">${lista.map((f) => html`<li><a href="#filme/${f.id}">${cartaz(f)}<span><b>${f.titulo}</b><small>${[f.genero, f.duracao, f.formato].filter(Boolean).join(', ')}</small>
      <small>${f.situacao === 'cartaz' ? `Em cartaz, ${f.sessoes} ${f.sessoes === 1 ? 'sessão' : 'sessões'}` : SITUACAO[f.situacao]}${f.banner && '. No carrossel'}</small></span></a></li>`)}</ul>`
}

const envio = (nome, rotulo, ajuda, valor) => html`<div class="envio envio-${nome}" data-imagem="${nome}"><b>${rotulo}</b><div class="previa">${valor && html`<img src="${valor}" alt="">`}</div>
  <input type="hidden" name="${nome}" value="${valor}"><p class="nota">${ajuda}</p>
  <div class="linha"><label class="botao-fino">Escolher imagem<input class="oculto" type="file" accept="image/*"></label><button type="button" class="botao-fino" data-acao="semImagem" ${!valor && html`hidden`}>Tirar</button></div><p class="erro" role="alert"></p></div>`

export function filme({ filmes: lista }, id) {
  const f = id ? achar(lista, id) : { formato: '2D' }
  return html`<a class="voltar" href="#filmes">Voltar</a><h1>${id ? f.titulo : 'Novo filme'}</h1>
    ${id && html`<p>${f.sessoes ? `${f.sessoes} ${f.sessoes === 1 ? 'sessão marcada' : 'sessões marcadas'}.` : 'Nenhuma sessão marcada.'} <a href="#nova-sessao/${id}">Criar sessões</a></p>`}
    <form class="editar largo" data-rota="/dono/filmes" data-volta="#filmes" data-pronto="Filme salvo."><input type="hidden" name="id" value="${id}">
      <div class="campos">
        ${campo('titulo', 'Nome do filme', f.titulo, html`maxlength="100" required`)}
        ${campo('genero', 'Gênero', f.genero, html`maxlength="40" placeholder="Animação"`)}
        ${campo('minutos', 'Duração em minutos', f.minutos, html`type="number" min="1" max="400"`)}
        <label>Classificação<select name="classificacao"><option value="">Ainda não saiu</option>${opcoes([['L', 'Livre'], ...['10', '12', '14', '16', '18'].map((n) => [n, `${n} anos`])], f.classificacao)}</select></label>
        <label>Formato<select name="formato">${opcoes([['2D', '2D'], ['3D', '3D']], f.formato)}</select></label>
        ${campo('trailer', 'Link do trailer no YouTube', f.trailer && `https://youtu.be/${f.trailer}`, html`placeholder="https://youtu.be/..."`)}
      </div>
      <label class="sinopse">Sinopse<textarea name="sinopse" rows="4" maxlength="400" placeholder="A história em duas ou três frases, sem contar o final">${f.sinopse}</textarea></label>
      <div class="imagens">${envio('cartaz', 'Cartaz', 'Imagem em pé.', f.cartaz)}
        ${envio('banner', 'Imagem do carrossel', 'Imagem larga, deitada. Com ela, o filme passa no carrossel da página inicial enquanto estiver em cartaz.', f.banner)}</div>
      <fieldset class="cores"><legend>Cor do filme</legend><p class="nota">Pinta o carrossel, a página do filme e o ingresso.</p>
        ${[['', 'Do cartaz'], ...CORES].map(([v, n]) => html`<label><input type="radio" name="tom" value="${v}" ${v === (f.tom ?? '') && html`checked`}><i data-tom></i>${n}</label>`)}</fieldset>
      <label class="marcar"><input type="checkbox" name="visivel" value="1" ${!f.oculto && html`checked`}> Mostrar no site</label>
      <p class="nota">Sem sessão marcada, o filme aparece em "Em breve".</p>
      ${fim('Salvar filme')}</form>`
}

const escolhaFilme = (lista, atual) => html`<label>Filme<select name="filme" required><option value="">Escolha</option>${opcoes(lista.filter((f) => !f.oculto).map((f) => [f.id, f.titulo]), atual)}</select></label>`
const escolhaAudio = (atual) => html`<label>Áudio<select name="audio">${opcoes(Object.entries(AUDIOS), atual)}</select></label>`

export function novaSessao({ filmes: lista }, id, amanha) {
  return html`<a class="voltar" href="#sessoes">Voltar</a><h1>Criar sessões</h1>
    <form class="editar largo" data-rota="/dono/sessoes" data-volta="#sessoes" data-pronto="Sessões criadas."><div class="campos">
      ${escolhaFilme(lista, id)}${escolhaAudio()}
      ${campo('de', 'Primeiro dia', amanha, html`type="date" required`)}${campo('ate', 'Último dia', amanha, html`type="date" required`)}
      ${campo('hora', 'Horário', '', html`type="time" required`)}</div>
      <fieldset><legend>Em quais dias da semana</legend>${DIAS.map((d, i) => html`<label class="marcar"><input type="checkbox" name="dias" value="${i}" checked> ${d}</label>`)}</fieldset>
      <p class="nota">Para um dia só, deixe as duas datas iguais. O site não deixa uma sessão começar antes de a outra acabar.</p>${fim('Criar sessões')}</form>`
}

// Fica embaixo do mapa da sessão
export function mudarSessao({ filmes: lista }, s) {
  return html`<section class="mudar"><h2>Mudar esta sessão</h2><p class="nota">Só dá para mudar ou tirar enquanto ninguém comprou.</p>
    <form class="editar largo" data-rota="/dono/sessoes/${s.id}/mudar" data-volta="#sessoes" data-pronto="Sessão mudada."><div class="campos">
      ${escolhaFilme(lista, s.filmeId)}${escolhaAudio(s.audio)}${campo('data', 'Dia', s.data, html`type="date" required`)}${campo('hora', 'Horário', s.hora, html`type="time" required`)}</div>${fim('Salvar sessão')}</form>
    ${tirar({ rota: `/dono/sessoes/${s.id}/tirar`, volta: '#sessoes', titulo: 'Tirar esta sessão', texto: 'Ela sai do site e ninguém mais consegue comprar.', certeza: 'Quero tirar esta sessão', botao: 'Tirar sessão', pronto: 'Sessão retirada.' })}</section>`
}

const campoSenha = (some) => html`<label class="senha-preco" ${some && html`hidden`}>Sua senha do painel, para mudar o preço<input name="senha" type="password" autocomplete="current-password" ${!some && html`required`}></label>`
// Num item que já existe, a senha só aparece quando o preço muda
export function pedirSenha(entrada) {
  const caixa = entrada.form.querySelector('.senha-preco')
  if (entrada.name !== 'preco' || !caixa || !entrada.form.elements.id.value) return
  caixa.hidden = entrada.value === entrada.defaultValue
  caixa.querySelector('input').required = !caixa.hidden
}

export function cardapio({ cardapio: lista, precos, avisos }) {
  return html`<div class="com-botao"><h1>Cardápio e preços</h1><a class="botao" href="#item">Novo item</a></div>
    ${avisos.snacks && aviso('snacks', 'O site ainda avisa aos clientes que o cardápio e os preços são de exemplo. Tire o aviso quando estiverem certos.')}
    <h2>Ingresso</h2><form class="editar largo" data-rota="/dono/precos" data-volta="" data-pronto="Preço do ingresso salvo."><div class="campos">
      ${campo('inteira', 'Inteira (R$)', preco(precos.inteira), html`inputmode="decimal" required`)}${campo('meia', 'Meia (R$)', preco(precos.meia), html`inputmode="decimal" required`)}</div>
      <p class="nota">Vale para as próximas compras. As já pagas não mudam.</p>${campoSenha()}${fim('Salvar preços')}</form>
    ${lista.map((c) => html`<h2>${c.categoria}</h2><ul class="itens">${c.itens.map((i) => html`<li><a href="#item/${i.id}">${i.nome}</a>${i.esgotado && html`<em class="cancelado">Em falta</em>`}<span>${reais(i.preco)}</span></li>`)}</ul>`)}`
}

export function item({ cardapio: lista }, id) {
  const i = id ? achar(lista.flatMap((c) => c.itens), id) : { opcoes: [] }
  const categoria = lista.find((c) => c.itens.includes(i))?.categoria
  return html`<a class="voltar" href="#cardapio">Voltar</a><h1>${id ? i.nome : 'Novo item'}</h1>
    <form class="editar largo" data-rota="/dono/cardapio" data-volta="#cardapio" data-pronto="Item salvo."><input type="hidden" name="id" value="${id}">
      <div class="campos">${campo('nome', 'Nome', i.nome, html`maxlength="60" required`)}${campo('preco', 'Preço (R$)', preco(i.preco), html`inputmode="decimal" placeholder="12,50" required`)}
        ${campo('categoria', 'Categoria', categoria, html`maxlength="40" list="categorias" autocomplete="off" required`)}<datalist id="categorias">${lista.map((c) => html`<option value="${c.categoria}"></option>`)}</datalist>
        ${campo('descricao', 'Descrição (opcional)', i.descricao, html`maxlength="120" placeholder="Pipoca média e bebida"`)}</div>
      <label>O que o cliente escolhe (opcional)<textarea name="opcoes" rows="4" placeholder="Sabor: Salgada, Doce">${i.opcoes.map((o) => `${o.nome}: ${o.itens.join(', ')}`).join('\n')}</textarea></label>
      <p class="nota">Uma escolha por linha, como "Bebida: Coca-Cola, Guaraná".</p>
      <label class="marcar"><input type="checkbox" name="disponivel" value="1" ${!i.esgotado && html`checked`}> Tem para vender</label>${campoSenha(id)}${fim('Salvar item')}</form>
    ${id && tirar({ rota: `/dono/cardapio/${id}/tirar`, volta: '#cardapio', titulo: 'Tirar do cardápio', texto: 'Se o item só acabou por hoje, desmarque "Tem para vender". Compras já feitas não mudam.', certeza: 'Quero tirar este item', botao: 'Tirar item', pronto: 'Item retirado.' })}`
}

// Cada amostra na cor que o site vai usar. A primeira acompanha o cartaz escolhido
export function pintarCores(form) {
  if (!form?.elements.tom) return
  const [doCartaz, ...outras] = form.querySelectorAll('.cores i')
  outras.forEach((i, n) => pintar(i, CORES[n][0]))
  tomDoCartaz(form.elements.cartaz.value).then((t) => pintar(doCartaz, t))
}

export function semImagem(botao) {
  const caixa = botao.closest('.envio')
  caixa.querySelector('.previa').textContent = ''
  caixa.querySelector('[type=hidden]').value = ''
  botao.hidden = true
  pintarCores(botao.form)
}

// Reduz a imagem aqui mesmo, para o site continuar rápido
export async function enviarImagem(entrada) {
  const caixa = entrada.closest('.envio')
  const regra = IMAGEM[caixa.dataset.imagem]
  const erro = caixa.querySelector('.erro')
  const salvar = entrada.form.querySelector('.botao')
  const [arquivo] = entrada.files
  if (!arquivo) return
  erro.textContent = ''
  salvar.disabled = true
  try {
    const foto = await createImageBitmap(arquivo).catch(() => { throw new Error('Esta imagem não pôde ser lida. Tente um arquivo JPG ou PNG.') })
    if (!regra.serve(foto.width, foto.height)) throw new Error(regra.falta)
    const escala = Math.min(1, regra.largura / foto.width, regra.altura / foto.height)
    const tela = Object.assign(document.createElement('canvas'), { width: Math.round(foto.width * escala), height: Math.round(foto.height * escala) })
    tela.getContext('2d').drawImage(foto, 0, 0, tela.width, tela.height)
    const { caminho } = await api('/dono/imagens', await new Promise((r) => tela.toBlob(r, 'image/jpeg', 0.88)))
    caixa.querySelector('.previa').innerHTML = html`<img src="${caminho}" alt="">`
    caixa.querySelector('[type=hidden]').value = caminho
    caixa.querySelector('[data-acao=semImagem]').hidden = false
    pintarCores(entrada.form)
    avisar('Imagem enviada. Salve o filme para usar.')
  } catch (e) { erro.textContent = e.message } finally { salvar.disabled = false; entrada.value = '' }
}
