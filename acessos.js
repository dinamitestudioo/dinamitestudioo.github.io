// Tela "Acessos" do painel: o acesso de quem está usando, donos e gerentes, e o PIN de cada pessoa da equipe
import { api, avisar, hora, html } from './comum.js?v=1731962e65'

const fim = (botao) => html`<p class="erro" role="alert"></p><button class="botao">${botao}</button>`
const campoSenha = html`<label>Sua senha do painel<input name="senha" type="password" autocomplete="current-password" required></label>`
const campoCodigo = (rotulo) => html`<label>${rotulo}<input name="codigo" autocomplete="one-time-code" autocapitalize="off" maxlength="12" required></label>`
const POSTOS = { portaria: 'Portaria: libera a entrada', balcao: 'Balcão: entrega os snacks', ambos: 'Os dois' }
const campoPosto = (atual) => html`<label>Onde trabalha<select name="posto" required>${!atual && html`<option value="">Escolha</option>`}${Object.entries(POSTOS).map(([p, n]) => html`<option value="${p}" ${p === atual ? 'selected' : ''}>${n}</option>`)}</select></label>`
const dia = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' })

const codigo = ({ ligado, reservas }) => (ligado ? html`<p><strong class="ligado">Ligado.</strong> Para entrar no painel é preciso a senha e o código do seu celular.</p>
    <p class="${reservas < 3 ? 'erro' : 'nota'}">Códigos de reserva que ainda valem: ${reservas}.${reservas < 3 && ' Desligue e ligue de novo para receber outros.'}</p>
    <details class="desligar"><summary>Desligar ou trocar de celular</summary><form id="codigo-desligar" class="editar"><p class="nota">Para trocar de celular, desligue aqui e ligue de novo no aparelho novo.</p>${campoSenha}${campoCodigo('Código do aplicativo ou de reserva')}${fim('Desligar')}</form></details>`
  : html`<p><strong class="cancelado">Desligado.</strong> Hoje, quem descobrir a sua senha entra no painel.</p>
    <p class="nota">Com ele ligado, o painel também pede um número que só aparece no seu celular. Use um aplicativo gratuito, como o Google Authenticator.</p>
    <form id="codigo-comecar" class="editar">${campoSenha}${fim('Ligar o segundo código')}</form>`)

const copias = ({ protegidas, ultima }) => html`<section id="copias"><h2>Cópias de segurança</h2>
    <p>${protegidas ? html`<strong class="ligado">Protegidas com senha.</strong>` : html`<strong class="cancelado">Sem senha.</strong> Quem pegar um desses arquivos vê os dados dos clientes.`} ${ultima && `Última cópia: ${ultima.split('-').reverse().slice(0, 2).join('/')}.`}</p>
    ${protegidas ? html`<details class="desligar"><summary>Criar outra senha</summary>${formCopias}</details>` : formCopias}</section>`
const formCopias = html`<form id="copias-proteger" class="editar"><p class="nota">O site sorteia uma senha e mostra uma vez só. Sem ela, ninguém abre as cópias, nem você. Cada cópia abre só com a senha que valia quando foi protegida.</p>${campoSenha}${fim('Criar senha das cópias')}</form>`

const TIPOS = { dono: 'Dono: faz tudo', gerente: 'Gerente: não mexe nos acessos do painel nem nas cópias' }
const campoTipo = html`<label>O que pode fazer<select name="tipo" required><option value="">Escolha</option>${Object.entries(TIPOS).map(([t, n]) => html`<option value="${t}">${n}</option>`)}</select></label>`
const campoNome = (v = '') => html`<label>Nome<input name="nome" value="${v}" maxlength="40" autocomplete="off" required></label>`
const campoEmail = (v = '', proprio = false) => html`<label>E-mail<input name="email" type="email" value="${v}" maxlength="200" autocomplete="${proprio ? 'username' : 'off'}" required></label>`
const campoNova = (rotulo, obrigatoria) => html`<label>${rotulo}<input name="nova" type="password" minlength="12" autocomplete="new-password" ${obrigatoria ? 'required' : ''}></label>`

// Depois da senha de instalação, e na primeira entrada de quem recebeu uma senha provisória
export const primeiroAcesso = () => html`<form id="dono-primeiro" class="porta editar"><h1>Crie o seu acesso</h1>
  <p class="nota">Você vai entrar no painel com este e-mail e esta senha. A senha de instalação deixa de valer.</p>
  ${campoNome()}${campoEmail('', true)}${campoNova('Senha', true)}<p class="nota">Use 12 caracteres ou mais. Três palavras funcionam bem.</p>${fim('Criar meu acesso')}</form>`
export const criarSenha = (eu) => html`<form id="dono-eu" class="porta editar"><h1>Crie a sua senha</h1>
  <p class="nota">${eu.nome}, a senha que você recebeu serve só para esta primeira entrada.</p>
  <input type="hidden" name="nome" value="${eu.nome}">${campoEmail(eu.email, true)}<label>Senha que você recebeu<input name="senha" type="password" autocomplete="current-password" required></label>${campoNova('Senha nova', true)}<p class="nota">Use 12 caracteres ou mais. Três palavras funcionam bem.</p>${fim('Salvar e entrar')}</form>`

const meuAcesso = (eu) => html`<section><h2>Meu acesso</h2><p><b>${eu.nome}</b>, ${eu.email}</p>
  <details class="desligar"><summary>Mudar nome, e-mail ou senha</summary><form id="dono-eu" class="editar">${campoNome(eu.nome)}${campoEmail(eu.email, true)}${campoNova('Senha nova, se quiser trocar')}<label>Sua senha atual<input name="senha" type="password" autocomplete="current-password" required></label>${fim('Salvar')}</form></details></section>`

const painel = (lista, eu) => html`<section><h2>Quem usa o painel</h2>
  <p class="nota">Cada pessoa entra com o próprio e-mail e senha, e o histórico mostra quem mudou cada coisa.</p>
  <div id="senha-nova" role="status"></div>
  <ul class="pessoas">${lista.map((d) => html`<li><span><b>${d.nome}</b><small>${d.email}. ${TIPOS[d.tipo].split(':')[0]}. ${d.provisoria ? 'Ainda não criou a senha' : d.ultimo ? `Último acesso: ${dia(d.ultimo)} às ${hora(d.ultimo)}` : 'Ainda não entrou'}</small></span>
    ${d.id === eu.id ? html`<small>Você</small>` : html`<details class="desligar"><summary>Sortear senha ou tirar acesso</summary><form id="dono-mudar" class="editar"><input type="hidden" name="pessoa" value="${d.id}">${campoSenha}<p class="erro" role="alert"></p><button class="botao" name="parte" value="senha">Sortear outra senha</button> <button class="botao-fino" name="parte" value="tirar">Tirar acesso</button></form></details>`}</li>`)}</ul>
  <details class="desligar"><summary>Dar acesso a um sócio ou gerente</summary><form id="dono-novo" class="editar"><div class="campos">${campoNome()}${campoEmail()}${campoTipo}${campoSenha}</div>${fim('Criar acesso ao painel')}</form></details></section>`

export const tela = (a) => html`<h1>Acessos</h1>
  ${a.eu.id && meuAcesso(a.eu)}
  <section id="codigo-dono"><h2>Meu segundo código</h2>${codigo(a.codigo)}</section>
  ${a.eu.id && a.donos && painel(a.donos, a.eu)}
  <section><h2>Equipe</h2>
    <p class="nota">Cada pessoa entra em <b>/validar</b> com o próprio PIN, vê só a parte do seu posto, e o histórico mostra quem liberou cada ingresso.${a.pinGeral && ' Por enquanto todos usam o PIN geral. Ele deixa de valer quando você criar o primeiro acesso.'}</p>
    <div id="pin-novo" role="status"></div>
    ${a.equipe.length > 0 ? html`<ul class="pessoas">${a.equipe.map((p) => html`<li><span><b>${p.nome}</b><small>${POSTOS[p.posto].split(':')[0]}. ${p.ultimo ? `Último acesso: ${dia(p.ultimo)} às ${hora(p.ultimo)}` : 'Ainda não entrou'}</small></span>
      <button class="botao-fino" data-acao="pessoa" data-valor="${p.id}/tirar" data-certeza="Confirmar: tirar">Tirar acesso</button>
      <details class="desligar"><summary>Mudar posto ou PIN</summary><form id="pessoa-mudar" class="editar"><input type="hidden" name="pessoa" value="${p.id}"><div class="campos">${campoPosto(p.posto)}${campoSenha}</div><p class="erro" role="alert"></p><button class="botao" name="parte" value="posto">Salvar posto</button> <button class="botao-fino" name="parte" value="pin">Sortear novo PIN</button></form></details></li>`)}</ul>`
      : !a.pinGeral && html`<p class="erro">Ninguém da equipe tem acesso agora.</p>`}
    <h3>Novo acesso da equipe</h3><form id="pessoa" class="editar"><div class="campos"><label>Nome da pessoa<input name="nome" maxlength="40" autocomplete="off" required></label>${campoPosto()}${campoSenha}</div>${fim('Criar acesso')}</form>
  </section>
  ${a.copias && copias(a.copias)}`

const mostrarPin = ({ nome, pin }) => {
  document.getElementById('pin-novo').innerHTML = html`<div class="exemplo"><p>PIN de <b>${nome}</b></p><p class="segredo">${pin}</p><p class="nota">Anote e entregue só para essa pessoa. Ele não aparece de novo.</p></div>`
  document.getElementById('pin-novo').scrollIntoView({ block: 'center' })
}

const mostrarSenha = ({ nome, email, provisoria }) => {
  const parte = document.getElementById('senha-nova')
  parte.innerHTML = html`<div class="exemplo"><p>Senha provisória de <b>${nome}</b> (${email})</p><p class="segredo">${provisoria}</p><p class="nota">Entregue só para essa pessoa. Ela não aparece de novo, e o painel pede uma senha nova na primeira entrada.</p></div>`
  parte.scrollIntoView({ block: 'center' })
}

// Cada formulário recebe os dados e "recarregar", que busca a tela de novo
export const FORMULARIOS = {
  async 'dono-primeiro'(d, recarregar) { await api('/dono/primeiro', d); await recarregar(); avisar('Acesso criado. Use este e-mail e esta senha para entrar.') },
  async 'dono-eu'(d, recarregar) { await api('/dono/eu', d); await recarregar(); avisar(d.nova ? 'Senha nova salva.' : 'Seu acesso foi atualizado.') },
  async 'dono-novo'(d, recarregar) { const r = await api('/dono/donos', d); await recarregar(); mostrarSenha(r) },
  async 'dono-mudar'({ pessoa, parte, ...d }, recarregar) {
    const r = await api(`/dono/donos/${pessoa}/${parte}`, d)
    await recarregar()
    if (r.provisoria) mostrarSenha(r); else avisar(`${r.nome} não entra mais no painel.`)
  },
  async 'codigo-comecar'(d) {
    const { segredo, qr } = await api('/dono/codigo/comecar', d)
    const parte = document.getElementById('codigo-dono')
    parte.innerHTML = html`<h2>Meu segundo código</h2><div class="ligar"><div id="qr" role="img" aria-label="QR Code para o aplicativo autenticador"></div><div>
      <ol><li>Abra o aplicativo autenticador no celular.</li><li>Toque em adicionar e aponte para este QR Code.</li><li>Digite aqui o número que aparecer.</li></ol>
      <p class="nota">Sem câmera? Digite esta chave no aplicativo: <b class="chave-secreta">${segredo.match(/.{4}/g).join(' ')}</b></p>
      <form id="codigo-ligar" class="editar">${campoCodigo('Número de 6 dígitos')}${fim('Confirmar')}</form></div></div>`
    document.getElementById('qr').innerHTML = qr // desenho feito pelo nosso servidor
    parte.querySelector('input').focus()
  },
  async 'codigo-ligar'(d) {
    const { reservas } = await api('/dono/codigo/ligar', d)
    document.getElementById('codigo-dono').innerHTML = html`<h2>Meu segundo código</h2><p><strong class="ligado">Ligado.</strong></p>
      <div class="exemplo"><p><b>Guarde estes códigos de reserva agora.</b> Eles não aparecem de novo. Se perder o celular, cada um serve para entrar uma vez.</p><ul class="reservas">${reservas.map((r) => html`<li>${r}</li>`)}</ul></div>
      <p class="acoes-codigo"><button class="botao-fino" data-acao="copiar" data-valor="${reservas.join('\n')}">Copiar códigos</button><button class="botao" data-acao="atualizar">Já guardei</button></p>`
    scrollTo(0, 0)
  },
  async 'codigo-desligar'(d, recarregar) { await api('/dono/codigo/desligar', d); await recarregar(); avisar('Segundo código desligado.') },
  async 'copias-proteger'(d) {
    const { senha } = await api('/dono/copias/senha', d)
    const parte = document.getElementById('copias')
    parte.innerHTML = html`<h2>Cópias de segurança</h2><p>Falta um passo: guarde a senha e confirme.</p>
      <div class="exemplo"><p><b>Anote esta senha agora.</b> Ela não aparece de novo.</p><p class="segredo">${senha}</p><p class="nota">Guarde fora deste computador, em papel ou num gerenciador de senhas.</p></div>
      <p class="nota">Ela só passa a valer quando você confirmar.</p>
      <form id="copias-guardada" class="editar"><input type="hidden" name="guardada" value="${senha}"><button type="button" class="botao-fino" data-acao="copiar" data-valor="${senha}">Copiar senha</button>${fim('Já guardei, proteger as cópias')}</form>`
    parte.scrollIntoView({ block: 'center' })
  },
  async 'copias-guardada'(d, recarregar) {
    const { falhas } = await api('/dono/copias/proteger', d)
    await recarregar()
    avisar(falhas ? `Senha ativada, mas ${falhas === 1 ? '1 cópia antiga ficou' : `${falhas} cópias antigas ficaram`} sem proteção. O site tenta de novo a cada hora.` : 'Cópias protegidas.')
  },
  async 'pessoa-mudar'({ pessoa, parte, ...d }, recarregar) {
    const r = await api(`/dono/equipe/${pessoa}/${parte}`, d)
    await recarregar()
    if (r.pin) mostrarPin(r); else avisar(`Posto de ${r.nome} atualizado.`)
  },
  async pessoa(d, recarregar) { const r = await api('/dono/equipe', d); await recarregar(); mostrarPin(r) },
}

export async function mudarPessoa(caminho, botao, recarregar) {
  if (!botao.dataset.certo) { // o primeiro clique só pergunta
    const antes = botao.textContent
    botao.dataset.certo = '1'
    botao.textContent = botao.dataset.certeza
    setTimeout(() => { delete botao.dataset.certo; botao.textContent = antes }, 5000)
    return
  }
  botao.disabled = true
  const r = await api(`/dono/equipe/${caminho}`, {})
  await recarregar()
  avisar(`${r.nome} não entra mais.`)
}
export const copiar = (texto) => navigator.clipboard.writeText(texto).then(() => avisar('Copiado.'), () => avisar('Não deu para copiar. Anote em um papel.'))
