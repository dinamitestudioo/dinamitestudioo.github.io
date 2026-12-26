// A fonte dos títulos (The Bold Font, versão grátis) não tem letras acentuadas nem ç.
// Aqui a letra sem acento é escrita com ela e o acento é desenhado por cima, em estilo.css.
// O texto de verdade continua na página, para leitor de tela, busca e copiar.
// Se a fonte for trocada por uma com acentos, basta apagar este arquivo e o import em comum.js.
const ONDE = 'h1, h2, h3, .endereco, .botao, .botao-fino, .topo nav a, .topo nav button'
const MARCA = { '\u0301': 'agudo', '\u0300': 'crase', '\u0302': 'circunflexo', '\u0303': 'til', '\u0308': 'trema', '\u0327': 'cedilha' }
const COM_ACENTO = /[À-ÖØ-öø-ÿªº]/

function letra(c) {
  const [base, marca] = c === 'º' ? ['O'] : c === 'ª' ? ['A'] : c.normalize('NFD').toUpperCase()
  const tipo = marca ? MARCA[marca] : 'ordinal'
  if (!tipo) return c
  const el = document.createElement('span'), real = document.createElement('i')
  el.className = `ac ac-${tipo}`; el.dataset.base = base; real.textContent = c
  el.append(real)
  return el
}

function acentuar(raiz) {
  const achados = []
  const passeio = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT)
  while (passeio.nextNode()) {
    const t = passeio.currentNode
    if (COM_ACENTO.test(t.data) && !t.parentElement.closest('.ac') && t.parentElement.closest(ONDE)) achados.push(t)
  }
  for (const t of achados) {
    const junto = document.createElement('span') // um elemento só, porque botões são flex
    junto.append(...t.data.normalize('NFC').split(/([À-ÖØ-öø-ÿªº])/).map((p) => (p.length === 1 && COM_ACENTO.test(p) ? letra(p) : p)))
    t.replaceWith(junto)
  }
}

acentuar(document.body)
new MutationObserver((mudancas) => {
  for (const m of mudancas) for (const n of m.addedNodes) {
    if (!n.isConnected) continue
    if (n.nodeType === 1) acentuar(n)
    else if (n.nodeType === 3 && COM_ACENTO.test(n.data)) acentuar(n.parentElement)
  }
}).observe(document.body, { childList: true, subtree: true })
