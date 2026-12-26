// Campos do cartão. Número, validade e código ficam em molduras do Mercado Pago:
// este site só recebe um token de uso único.
let mp, carregando, campos = [], bin = ''

function carregar(chave) {
  carregando ??= new Promise((certo, erro) => {
    if (window.MercadoPago) return certo()
    const s = document.createElement('script')
    s.src = 'https://sdk.mercadopago.com/js/v2'
    s.onload = certo
    s.onerror = () => { carregando = null; s.remove(); erro(new Error('Os campos do cartão não abriram. Confira a internet e tente de novo, ou pague com PIX.')) }
    document.head.append(s)
  }).then(() => { mp ??= new window.MercadoPago(chave, { locale: 'pt-BR', deviceProfileCspNonce: document.querySelector('script[nonce]')?.nonce }) })
  return carregando
}

export async function montarCartao(chave) {
  if (campos.length) return
  if (!chave) throw new Error('O pagamento com cartão está fora do ar. Tente mais tarde.')
  await carregar(chave)
  if (campos.length || !document.getElementById('cartao-numero')) return
  const style = { color: '#ffffff', placeholderColor: '#cfa8b0', fontSize: '16px', fontFamily: 'Arial, sans-serif', height: '48px' }
  const criar = (tipo, id, placeholder, srLabel) => mp.fields.create(tipo, { placeholder, srLabel, style }).mount(id)
  campos = [
    criar('cardNumber', 'cartao-numero', '0000 0000 0000 0000', 'Número do cartão'),
    criar('expirationDate', 'cartao-validade', 'MM/AA', 'Validade'),
    criar('securityCode', 'cartao-codigo', 'CVV', 'Código de segurança'),
  ]
  campos[0].on('binChange', (d) => { bin = d?.bin ?? '' })
}

export function desmontarCartao() {
  for (const c of campos) { try { c.unmount() } catch {} }
  campos = []; bin = ''
}

export async function lerCartao({ titular, cpf }) {
  const confira = (m) => Object.assign(new Error(m), { status: 400 })
  if (!campos.length) throw confira('Espere os campos do cartão abrirem.')
  if (!bin) throw confira('Confira o número do cartão.')
  let token, tipo
  try {
    token = await mp.fields.createCardToken({ cardholderName: titular, identificationType: 'CPF', identificationNumber: cpf.replace(/\D/g, '') })
    tipo = (await mp.getPaymentMethods({ bin })).results?.find((m) => m.payment_type_id === 'credit_card')
  } catch { throw confira('Confira o número, a validade e o código do cartão.') }
  if (!token?.id) throw confira('Confira o número, a validade e o código do cartão.')
  if (!tipo) throw confira('Este cartão não é aceito. Use um cartão de crédito ou pague com PIX.')
  return { token: token.id, bandeira: tipo.id, emissor: tipo.issuer?.id }
}
