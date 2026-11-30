// Gera o roteiro de apresentação (Word) para os quatro integrantes. Uso: node roteiro.js saida.docx
const fs = require('fs')
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType, HeadingLevel,
  AlignmentType, LevelFormat, Footer, PageNumber, VerticalAlign } = require('docx')

const VIOLETA = '4c1d95'
const ROXO = '7c3aed'
const CINZA = '6b7280'
const LARGURA = 9638

// **negrito** e `código` dentro do texto
function runs(texto, base = {}) {
  return String(texto).split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((t) => {
    if (t.startsWith('**')) return new TextRun({ ...base, text: t.slice(2, -2), bold: true })
    if (t.startsWith('`')) return new TextRun({ ...base, text: t.slice(1, -1), font: 'Consolas', size: (base.size || 22) - 2, color: '9a3412' })
    return new TextRun({ ...base, text: t })
  })
}
const p = (t, o = {}) => new Paragraph({ children: runs(t, o.run || {}), spacing: { after: o.depois ?? 110, line: 276 }, keepNext: o.manter })
const h1 = (t, quebra = true) => new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: quebra, children: [new TextRun(t)] })
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] })
const lista = (itens, ref = 'marcadores') => itens.map((t) => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 50, line: 264 } }))

const SEM = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const ROTULOS = { mostre: { titulo: 'Mostre', cor: '0e7490' }, diga: { titulo: 'Diga', cor: '15803d' }, atencao: { titulo: 'Atenção', cor: 'b91c1c' } }
// um quadro por tela, com os blocos "Mostre", "Diga" e "Atenção" que ela tiver
function quadro(blocos) {
  const filhos = []
  for (const [tipo, linhas] of blocos) {
    const c = ROTULOS[tipo]
    linhas.forEach((l, i) => {
      const rotulo = i === 0 ? [new TextRun({ text: c.titulo + (tipo === 'mostre' ? '' : ':') + ' ', bold: true, color: c.cor })] : []
      if (tipo === 'mostre') {
        if (i === 0) filhos.push(new Paragraph({ keepNext: true, spacing: { after: 20 }, children: [new TextRun({ text: c.titulo + ':', bold: true, color: c.cor })] }))
        filhos.push(new Paragraph({ numbering: { reference: 'marcadores', level: 0 }, children: runs(l), spacing: { after: 20, line: 252 } }))
      } else {
        filhos.push(new Paragraph({ children: [...rotulo, ...runs(l)], spacing: { after: 40, line: 252 } }))
      }
    })
  }
  return new Table({
    width: { size: LARGURA, type: WidthType.DXA }, columnWidths: [LARGURA],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: LARGURA, type: WidthType.DXA }, children: filhos, shading: { type: ShadingType.CLEAR, fill: 'f8f7fd' },
      margins: { top: 60, bottom: 30, left: 180, right: 160 },
      borders: { top: SEM, bottom: SEM, right: SEM, left: { style: BorderStyle.SINGLE, size: 22, color: ROXO } },
    })] })],
  })
}
function tabela(cab, linhas, larguras) {
  const soma = larguras.reduce((a, b) => a + b, 0)
  const L = larguras.map((x) => Math.round((x / soma) * LARGURA))
  L[L.length - 1] += LARGURA - L.reduce((a, b) => a + b, 0)
  const b = { style: BorderStyle.SINGLE, size: 4, color: 'd1d5db' }
  const cel = (t, i, cabeca) => new TableCell({
    width: { size: L[i], type: WidthType.DXA }, borders: { top: b, bottom: b, left: b, right: b }, verticalAlign: VerticalAlign.CENTER,
    shading: { type: ShadingType.CLEAR, fill: cabeca ? VIOLETA : 'ffffff' }, margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ children: runs(t, cabeca ? { bold: true, color: 'FFFFFF', size: 20 } : { size: 20 }) })],
  })
  return new Table({
    width: { size: LARGURA, type: WidthType.DXA }, columnWidths: L,
    rows: [new TableRow({ tableHeader: true, cantSplit: true, children: cab.map((t, i) => cel(t, i, true)) }),
      ...linhas.map((l) => new TableRow({ cantSplit: true, children: l.map((t, i) => cel(t, i, false)) }))],
  })
}
// uma tela da apresentação
function tela(n, titulo, tempo, { mostre, diga, atencao }) {
  const blocos = [['mostre', mostre], ['diga', diga], ['atencao', atencao]].filter(([, linhas]) => linhas)
  return [h2(`Tela ${n} · ${titulo}  (${tempo})`), quadro(blocos)]
}
const parte = (nome, assunto, telas) => [h1(`${nome}: ${assunto}`), p(telas, { run: { color: CINZA } })]
const perguntas = (itens) => [h2('Se o professor perguntar'), tabela(['Pergunta', 'Resposta curta'], itens, [34, 66])]

const C = []
const add = (...x) => x.flat().forEach((e) => C.push(e))

// ===== página geral
add(
  new Paragraph({ children: [new TextRun({ text: 'Mercado de Relíquias', bold: true, size: 44, color: VIOLETA })], spacing: { after: 20 } }),
  new Paragraph({ children: [new TextRun({ text: 'Roteiro de apresentação do grupo', size: 28, color: '1f2937' })], spacing: { after: 180 } }),
  p('As telas guiam a conversa e o navegador mostra o sistema funcionando. As falas são sugestões: usem as próprias palavras.'),
  tabela(['Ordem', 'Quem', 'Assunto', 'Telas', 'Tempo'], [
    ['1º', '**Bruno**', 'Resumo e ambiente', '1 a 7', '5 min'],
    ['2º', '**Matheus**', 'Porta de entrada e regras', '8 a 10', '3 a 4 min'],
    ['3º', '**Ítalo**', 'Dados e arquivos', '11 a 14', '4 a 5 min'],
    ['4º', '**Julia**', 'Mensagens e avisos', '15 a 18', '4 min'],
    ['Fim', '**Todos**', 'Perguntas', '19', 'livre'],
  ], [10, 15, 39, 16, 20]),
  p('Total: cerca de 17 minutos.', { depois: 80 }),
  h2('Antes de começar (no computador da apresentação)'),
  lista([
    'Abrir o **Docker Desktop**.',
    'Na pasta do projeto: `docker compose up -d`',
    'Depois: `.venv/Scripts/python infra/provisionar.py` e **deixar essa saída aberta** no terminal.',
    'Num segundo terminal: `cd frontend` e `npm run dev`',
    'Abrir as abas: a apresentação, o site (`localhost:5173`), a API (`http://localhost:4566/_aws/execute-api/mercado/dev/produtos`) e a caixa de entrada do e-mail de destino.',
    'Se houver ensaio depois disso, rodar de novo o script com `--dados` e em seguida com `--aquecer`.',
  ], 'preparo'),
  h2('Regras das demonstrações'),
  lista([
    'Usar **sempre a mesma aba do site**. Aba nova é outro visitante, com a bolsa vazia.',
    '**Não rodar o script ao vivo**: ele demora e apaga os pedidos.',
    'O aviso flutuante cobre o botão **Arrematar** por uns 5 segundos. Esperar ou clicar no aviso.',
  ]),
)

// ===== BRUNO
add(
  ...parte('Bruno', 'resumo e ambiente', 'Telas 1 a 7, cerca de 5 minutos'),
  ...tela(1, 'Capa', '20 s', { diga: ['“Somos Bruno, Matheus, Ítalo e Julia. Vamos apresentar o Mercado de Relíquias, uma loja feita com serviços da AWS.”'] }),
  ...tela(2, 'O projeto', '40 s', { diga: ['“É uma loja fictícia de relíquias raras de anime. O cliente escolhe uma peça, põe na bolsa e arremata. Por trás estão os serviços que a atividade pede: S3, Lambda, DynamoDB, SQS, SNS e API Gateway.”'] }),
  ...tela(3, 'Visão geral', '1 min', {
    mostre: ['Seguir os números do diagrama com o cursor.'],
    diga: ['“O site chama o API Gateway, que aciona as funções Lambda. Elas usam o DynamoDB para os dados e o S3 para as imagens.”', '“Quando o cliente arremata, o pedido entra numa fila, é processado em segundo plano, e o SNS espalha o aviso para a tela e para o e-mail.”'],
  }),
  ...tela(4, 'Os comandos do projeto', '30 s', { diga: ['“Com poucos comandos subimos o ambiente: um liga o LocalStack, um script cria tudo, e outro abre o site.”'] }),
  ...tela(5, 'O ambiente', '45 s', { diga: ['“Serverless é não administrar servidor: o código roda só quando alguém pede.”', '“O LocalStack simula a AWS no computador, sem conta e sem custo.”', '“Ele roda em Docker, e cada função Lambda em uso ganha o seu próprio container.”'] }),
  ...tela(6, 'Infraestrutura como código', '30 s', { diga: ['“Em vez de clicar em telas, um script em Python cria tudo em 8 etapas. Qualquer pessoa reproduz o ambiente.”'] }),
  ...tela(7, 'Demonstração: terminal e navegador', '1 min', {
    mostre: ['`docker ps`: o LocalStack e os containers das Lambdas.', 'A saída do `provisionar.py`, que já está aberta.', 'A aba da API (`.../produtos`): os dados em JSON.', 'A aba do site funcionando.'],
    diga: ['**Passagem:** “Agora Matheus mostra como os pedidos do site chegam até as funções.”'],
  }),
  ...perguntas([
    ['Por que LocalStack e não a AWS?', 'Para aprender e testar sem custo. Os serviços e a biblioteca são os mesmos. Para ir à AWS real, ajustaríamos o endereço, as credenciais e as permissões.'],
    ['O que é serverless?', 'Não administramos servidores. A nuvem executa, escala e cobra pelo uso.'],
    ['Por que a primeira chamada demora?', 'A Lambda ainda não tem um container ativo. Isso se chama cold start.'],
  ]),
)

// ===== MATHEUS
add(
  ...parte('Matheus', 'porta de entrada e regras', 'Telas 8 a 10, 3 a 4 minutos'),
  ...tela(8, 'A porta de entrada', '1 min', {
    diga: ['“O site nunca fala direto com o banco. Ele fala com o **API Gateway**, que recebe cada requisição e aciona a função **Lambda** certa.”', '“Temos 7 rotas e 10 funções em Python. Sete funções atendem a API e três trabalham em segundo plano.”'],
  }),
  ...tela(9, 'A compra, parte síncrona', '1 min 15 s', {
    mostre: ['Seguir os passos 1 a 7 do diagrama.'],
    diga: ['“Ao arrematar, o site envia `POST /pedidos`. A função lê a bolsa, reserva o estoque, grava o pedido como recebido e coloca uma mensagem na fila.”', '“Ela responde na hora, com o código 202, que significa aceito. O cliente não espera o resto.”'],
  }),
  ...tela(10, 'Demonstração: no site', '1 min 15 s', {
    mostre: ['No site, abrir a aba **Rede** do navegador (tecla F12).', 'Escolher o **Dedo de Sukuna** e apontar a ficha: preço, estoque e descrição.', 'Clicar em **Pôr na bolsa** e mostrar a chamada `POST /carrinho` na aba Rede.', 'Esperar o aviso sumir e abrir a **Bolsa**. Fechar a bolsa.'],
    diga: ['“Cada clique vira uma chamada ao API Gateway, que aciona uma Lambda.”', '**Passagem:** “Ítalo vai mostrar onde esses dados ficam guardados.”'],
    atencao: ['**Não clicar em Arrematar.** Ítalo usa essa bolsa na demonstração.', 'Na aba Rede aparece também uma chamada `OPTIONS`. É a checagem de CORS do navegador. Mostrar a chamada `POST`.'],
  }),
  ...perguntas([
    ['Por que Lambda e não um servidor?', 'A loja não precisa de servidor ligado o tempo todo. A Lambda roda quando há pedido e escala sozinha.'],
    ['Para que serve o API Gateway?', 'É a porta de entrada: encaminha cada rota para a função certa e dá um endereço único ao site.'],
    ['O que é CORS?', 'Uma regra do navegador: o site só conversa com uma API de outro endereço se ela autorizar.'],
    ['Como funciona sem login?', 'Cada aba é um visitante anônimo, com um identificador próprio. Em produção usaríamos o Amazon Cognito.'],
  ]),
)

// ===== ÍTALO
add(
  ...parte('Ítalo', 'dados e arquivos', 'Telas 11 a 14, 4 a 5 minutos'),
  ...tela(11, 'Os dados no DynamoDB', '1 min', {
    diga: ['“O **DynamoDB** é um banco NoSQL gerenciado pela AWS. Ele guarda itens, como fichas, e cada ficha é achada por uma chave.”', '“São quatro tabelas: produtos, bolsas, pedidos e avisos. A chave de partição é a gaveta onde o item fica. Na bolsa, é o identificador do visitante, então ela vem inteira numa consulta.”', '“Como não existe JOIN, o pedido guarda uma cópia do nome e do preço dos itens.”'],
  }),
  ...tela(12, 'Reserva atômica do estoque', '1 min 15 s', {
    mostre: ['Seguir as setas 1 a 4 do diagrama.'],
    diga: ['“Resta uma unidade e dois clientes querem a peça. O banco recebe: subtraia 1 **se** o estoque for maior ou igual a 1.”', '“O primeiro consegue e o estoque vai a zero. Para o segundo a condição é falsa, nada é alterado e o pedido fica esgotado.”', '“O DynamoDB não deixa duas operações alterarem o mesmo item ao mesmo tempo, e verificar e subtrair é um passo só.”'],
  }),
  ...tela(13, 'S3, os arquivos', '1 min', {
    mostre: ['Seguir os passos 1 a 4 do diagrama.'],
    diga: ['“O **S3** é o armazenamento de objetos da AWS, feito para arquivos como imagens.”', '“A Lambda lê o DynamoDB, que guarda só o nome do arquivo, e devolve o endereço completo. O navegador baixa a imagem direto do S3.”', '“O DynamoDB guarda o que é consultado. O S3 guarda o que é grande.”'],
  }),
  ...tela(14, 'Demonstração: nos dados', '1 min 15 s', {
    mostre: ['Na aba da API: o campo `estoque`. O Dedo de Sukuna tem **2**.', 'No site, abrir a **Bolsa** (o Dedo de Sukuna já está lá) e clicar em **Arrematar**.', 'Recarregar a aba da API (F5): o estoque caiu para **1**.', 'Voltar ao **Acervo**, clicar com o botão direito numa imagem, copiar o endereço e abrir numa aba nova.'],
    diga: ['“A reserva acontece na hora. E este endereço aponta direto para o S3, sem passar por nenhuma Lambda.”', '**Passagem:** “O pedido não termina aqui. Julia mostra o que acontece em segundo plano.”'],
  }),
  ...perguntas([
    ['Por que um banco NoSQL?', 'As consultas são simples e conhecidas. O DynamoDB responde rápido e escala sozinho.'],
    ['Como evitam vender a mesma peça duas vezes?', 'Com uma transação condicional: subtrai só se houver estoque, num passo único.'],
    ['E se os dois clicarem no mesmo instante?', 'O banco não aplica as duas alterações no mesmo item ao mesmo tempo. Só uma passa.'],
    ['Por que as imagens ficam no S3?', 'São arquivos grandes. No banco ficariam caras e lentas, e o banco guarda só o nome.'],
  ]),
)

// ===== JULIA
add(
  ...parte('Julia', 'mensagens e avisos', 'Telas 15 a 18, cerca de 4 minutos'),
  ...tela(15, 'Fila e tópico', '1 min 15 s', {
    mostre: ['Seguir os passos 1 a 5 do diagrama.'],
    diga: ['“O **SQS** é uma fila: a mensagem espera até alguém tratar. O **SNS** é um tópico: quem publica avisa vários de uma vez.”', '“O SNS deixa uma cópia do aviso em duas filas, e cada função consome a sua: uma grava na tela e outra manda o e-mail.”', '“Cada fila tem uma fila de mensagens mortas. Depois de 3 falhas a mensagem vai para lá, sem se perder.”'],
  }),
  ...tela(16, 'O pedido em segundo plano', '1 min', {
    diga: ['“Uma função pega o pedido na fila, marca como processando, publica o aviso e marca como confirmado.”', '“O site pergunta de 2 em 2 segundos e atualiza a tela sozinho.”'],
  }),
  ...tela(17, 'Os estados do pedido', '30 s', { diga: ['“O pedido passa por recebido, processando e confirmado. Se faltar estoque, ele já nasce esgotado.”'] }),
  ...tela(18, 'Demonstração: o pedido completo', '1 min 30 s', {
    mostre: ['No site, escolher a **Gomu Gomu no Mi** e clicar em **Pôr na bolsa**.', 'Abrir a **Bolsa**, esperar o aviso sumir e clicar em **Arrematar**.', 'Na tela de Arrematações: a barra avança até **Notificada** em poucos segundos.', 'Apontar o aviso ao lado e o aviso flutuante.', 'Abrir o e-mail que chegou (olhar também o spam).'],
    diga: ['“O cliente teve resposta na hora, e o resto aconteceu em segundo plano. Se o e-mail falhar, o sistema tenta de novo sem afetar o aviso na tela.”', '**Encerramento:** “Essa é a nossa arquitetura. Ficamos abertos a perguntas.”'],
    atencao: ['Explicar **antes** de clicar: a etapa “Em fila” passa tão rápido que quase não se vê.', 'Já haverá um pedido anterior na tela, feito por Ítalo. O novo aparece no topo.'],
  }),
  ...perguntas([
    ['Qual a diferença entre SQS e SNS?', 'O SQS guarda a mensagem até um consumidor tratar. O SNS entrega a mesma mensagem a vários assinantes.'],
    ['Por que filas entre o SNS e as Lambdas?', 'Cada aviso tem onde esperar e ser tentado de novo, sem um consumidor atrapalhar o outro. É o padrão fan-out.'],
    ['E se a mensagem chegar duas vezes?', 'Um pedido concluído é ignorado, e o aviso repetido não duplica na tela. Isso é idempotência.'],
    ['Por que o e-mail usa SMTP?', 'No plano gratuito do LocalStack, a assinatura de e-mail do SNS não entrega mensagens.'],
    ['O que melhorariam?', 'DynamoDB Streams entre o pedido e a fila, uma permissão (IAM) por Lambda e login com Cognito.'],
  ]),
)

// ===== apoio
add(
  h1('Apoio para o dia'),
  h2('Tela 19 · Perguntas (todos)'),
  p('Cada um responde sobre a própria parte. Quem não souber pode dizer que vai verificar.'),
  h2('Se algo der errado'),
  tabela(['O que aconteceu', 'O que fazer'], [
    ['O site não carrega as peças', 'Conferir o Docker Desktop e rodar `docker compose up -d` e depois o `provisionar.py`.'],
    ['O site não abre', 'No terminal do site: `cd frontend` e `npm run dev`.'],
    ['O Dedo de Sukuna não está com 2 unidades', 'Rodar `.venv/Scripts/python infra/provisionar.py --dados`.'],
    ['O primeiro clique demora', 'É a Lambda acordando. Antes de começar, rodar o script com `--aquecer`.'],
    ['O e-mail não chega', 'Olhar o spam e seguir a fala: o aviso na tela funciona. O sistema tenta de novo em 3 minutos.'],
    ['O botão Arrematar está coberto', 'Esperar o aviso sumir ou clicar nele.'],
  ], [36, 64]),
  h2('Se faltar tempo'),
  lista([
    '**Telas 4, 6 e 17:** só apontar e passar adiante.',
    '**Matheus:** pular a aba Rede.',
    '**Ítalo:** pular a imagem aberta direto do S3.',
  ]),
)

const estilo = (tam, cor, antes, depois) => ({ run: { font: 'Calibri', size: tam, bold: true, color: cor }, paragraph: { spacing: { before: antes, after: depois }, keepNext: true, keepLines: true } })
const doc = new Document({
  creator: 'Grupo Mercado de Relíquias', title: 'Mercado de Relíquias: roteiro de apresentação',
  styles: {
    default: { document: { run: { font: 'Calibri', size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...estilo(34, VIOLETA, 0, 60) },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...estilo(23, ROXO, 110, 50) },
    ],
  },
  numbering: { config: [
    { reference: 'marcadores', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 260 } } } }] },
    { reference: 'preparo', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 320 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 794, bottom: 794, left: 1134, right: 1134, footer: 400 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Roteiro  |  página ', PageNumber.CURRENT, ' de ', PageNumber.TOTAL_PAGES], size: 18, color: CINZA })] })] }) },
    children: C,
  }],
})
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(process.argv[2] || 'roteiro.docx', b); console.log('docx gerado:', process.argv[2], Math.round(b.length / 1024) + ' KB') })
