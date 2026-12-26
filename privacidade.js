// MODELO de política de privacidade. Antes de vender, preencha CONTROLADOR e peça revisão de um advogado.
import { html } from './comum.js?v=eabe23f72c'
const CONTROLADOR = { empresa: '', cnpj: '', email: '' }
const pronto = Object.values(CONTROLADOR).every(Boolean)

export const privacidade = () => html`<section class="texto"><h1>Privacidade</h1>
  ${!pronto && html`<p class="preencher">Modelo em preparação. Faltam a razão social, o CNPJ e o e-mail de contato do cinema.</p>`}
  <p>Esta página explica quais dados o site usa, para quê e como você pode vê-los ou apagá-los.</p>
  <h2>Quem cuida dos seus dados</h2><p>${pronto ? `${CONTROLADOR.empresa}, CNPJ ${CONTROLADOR.cnpj}. Fale sobre seus dados pelo e-mail ${CONTROLADOR.email}.` : 'O cinema, com os dados de contato que serão publicados aqui.'}</p>
  <h2>Quais dados usamos</h2><ul>
    <li><b>Cadastro:</b> nome, e-mail e celular, para identificar a compra e falar com você se a sessão mudar.</li>
    <li><b>Senha:</b> guardamos só um código gerado a partir dela, que não permite ler a senha.</li>
    <li><b>Compras:</b> filme, sessão, lugares, snacks, valor e se o ingresso já foi usado.</li>
    <li><b>CPF:</b> pedido no pagamento e enviado ao Mercado Pago. Não fica guardado no site.</li>
    <li><b>Cartão:</b> digitado em campos do Mercado Pago. O site não recebe o número.</li>
    <li><b>Endereço de internet (IP):</b> usado por até uma hora, para barrar tentativas de golpe.</li></ul>
  <h2>Por que podemos usar</h2><p>Para cumprir a venda que você fez, atender às obrigações legais do cinema e evitar fraudes. Não vendemos seus dados nem enviamos propaganda.</p>
  <h2>Com quem compartilhamos</h2><ul>
    <li><b>Mercado Pago</b>, para cobrar e devolver pagamentos.</li>
    <li><b>Google</b>, se você entrar com a conta Google ou abrir um trailer, que é exibido pelo YouTube.</li>
    <li><b>Empresa de hospedagem</b>, onde o site funciona.</li></ul>
  <h2>O que fica no seu navegador</h2><p>Só o necessário para funcionar: o acesso à sua conta, por até 30 dias, um código que reconhece este aparelho na hora de entrar, por até um ano, e a compra em andamento. O site não usa cookies de propaganda.</p>
  <h2>Por quanto tempo guardamos</h2><p>Os dados do cadastro ficam enquanto a conta existir. Depois da exclusão, o registro da venda continua, sem seu nome, e-mail ou celular. As cópias de segurança são apagadas depois de cerca de 30 dias.</p>
  <h2>Seus direitos</h2><p>Você pode ver seus dados e excluir a conta em <a href="/minha-conta">Minha conta</a>. Para corrigir dados, tirar dúvidas ou fazer outro pedido previsto na LGPD, fale com o cinema. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
</section>`
