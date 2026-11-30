// Gera "Mercado de Relíquias - Documentação.docx" (docx-js). Uso: node gerar.js <saida.docx>
const fs = require('fs')
const path = require('path')
const D = require('docx')
const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  AlignmentType, ImageRun, Header, Footer, PageNumber, TableOfContents, LevelFormat, VerticalAlign } = D

const IMG = path.join(__dirname, 'img')
const LARGURA = 9638 // largura útil da página A4 com margens de 2 cm (DXA)
const VIOLETA = '4c1d95', ROXO = '7c3aed', CINZA = '4b5563', CLARO = 'f5f3ff'
const CORES = {
  frase: { barra: ROXO, fundo: 'f5f3ff', titulo: ROXO },
  analogia: { barra: 'ca8a04', fundo: 'fefce8', titulo: '854d0e' },
  atencao: { barra: 'dc2626', fundo: 'fef2f2', titulo: 'b91c1c' },
  roteiro: { barra: '15803d', fundo: 'f0fdf4', titulo: '166534' },
  pergunta: { barra: '2563eb', fundo: 'eff6ff', titulo: '1d4ed8' },
  demo: { barra: '0e7490', fundo: 'ecfeff', titulo: '155e75' },
}

// ------------------------------------------------------------------ ajudantes
function pngDims(arq) { const b = fs.readFileSync(arq); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } }
function runs(t, base = {}) {
  return t.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((p) => {
    if (p.startsWith('**')) return new TextRun({ text: p.slice(2, -2), bold: true, ...base })
    if (p.startsWith('`')) return new TextRun({ text: p.slice(1, -1), font: 'Consolas', size: (base.size || 22) - 2, color: '7c2d12', shading: { type: ShadingType.CLEAR, fill: 'f3f4f6' } })
    return new TextRun({ text: p, ...base })
  })
}
const p = (t, o = {}) => new Paragraph({ children: runs(t, o.run || {}), spacing: { after: o.depois ?? 120, line: 300 }, alignment: o.alinha, keepNext: o.manter, indent: o.recuo })
const h1 = (t, quebra = true) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)], pageBreakBefore: quebra })
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] })
const h3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] })
const vazio = (n = 1) => Array.from({ length: n }, () => new Paragraph({ children: [] }))
const bullets = (itens, nivel = 0) => itens.map((t) => new Paragraph({ numbering: { reference: 'marcadores', level: nivel }, children: runs(t), spacing: { after: 60, line: 290 } }))
const listas = []
function numerada(itens) {
  const ref = 'num' + listas.length; listas.push(ref)
  return itens.map((t) => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 70, line: 290 } }))
}
const SEM = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
function caixa(tipo, titulo, conteudo) {
  const c = CORES[tipo]
  const filhos = [new Paragraph({ children: [new TextRun({ text: titulo, bold: true, color: c.titulo, size: 22 })], spacing: { after: 60 }, keepNext: true })]
  for (const item of conteudo) filhos.push(typeof item === 'string' ? new Paragraph({ children: runs(item), spacing: { after: 70, line: 290 } }) : item)
  return new Table({
    width: { size: LARGURA, type: WidthType.DXA }, columnWidths: [LARGURA],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: LARGURA, type: WidthType.DXA }, children: filhos,
      shading: { type: ShadingType.CLEAR, fill: c.fundo },
      margins: { top: 110, bottom: 80, left: 220, right: 200 },
      borders: { top: SEM, bottom: SEM, right: SEM, left: { style: BorderStyle.SINGLE, size: 24, color: c.barra } },
    })] })],
  })
}
const espaco = () => new Paragraph({ children: [], spacing: { after: 100 } })
function tabela(cab, linhas, larguras, compacto = false) {
  const soma = larguras.reduce((a, b) => a + b, 0)
  const L = larguras.map((x) => Math.round((x / soma) * LARGURA))
  L[L.length - 1] += LARGURA - L.reduce((a, b) => a + b, 0)
  const borda = { style: BorderStyle.SINGLE, size: 4, color: 'd1d5db' }
  const bordas = { top: borda, bottom: borda, left: borda, right: borda }
  const cel = (t, i, cabeca, par) => new TableCell({
    width: { size: L[i], type: WidthType.DXA }, borders: bordas, verticalAlign: VerticalAlign.CENTER,
    shading: { type: ShadingType.CLEAR, fill: cabeca ? VIOLETA : par ? 'ffffff' : 'faf9ff' },
    margins: compacto ? { top: 35, bottom: 35, left: 100, right: 100 } : { top: 70, bottom: 70, left: 110, right: 110 },
    children: [new Paragraph({ children: runs(t, cabeca ? { bold: true, color: 'FFFFFF', size: compacto ? 19 : 20 } : { size: compacto ? 19 : 20 }), spacing: { after: 0, line: compacto ? 250 : 270 } })],
  })
  return new Table({
    width: { size: LARGURA, type: WidthType.DXA }, columnWidths: L,
    rows: [new TableRow({ tableHeader: true, cantSplit: true, children: cab.map((t, i) => cel(t, i, true)) }),
      ...linhas.map((l, k) => new TableRow({ cantSplit: true, children: l.map((t, i) => cel(t, i, false, k % 2 === 0)) }))],
  })
}
function codigo(texto) {
  const linhas = texto.replace(/\n$/, '').split('\n')
  return new Table({
    width: { size: LARGURA, type: WidthType.DXA }, columnWidths: [LARGURA],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: LARGURA, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill: '1f2937' },
      margins: { top: 120, bottom: 120, left: 200, right: 160 }, borders: { top: SEM, bottom: SEM, left: SEM, right: SEM },
      children: linhas.map((l) => new Paragraph({ spacing: { after: 0, line: 260 }, children: [new TextRun({ text: l === '' ? ' ' : l, font: 'Consolas', size: 18, color: 'e5e7eb' })] })),
    })] })],
  })
}
let nFig = 0
function figura(arq, legenda, larg = 640) {
  const f = path.join(IMG, arq); const d = pngDims(f); nFig++
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 100, after: 40 }, keepNext: true, children: [new ImageRun({ type: 'png', data: fs.readFileSync(f), transformation: { width: larg, height: Math.round((larg * d.h) / d.w) }, altText: { title: legenda, description: legenda, name: arq } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: 'Figura ' + nFig + '. ' + legenda, italics: true, size: 18, color: CINZA })] }),
  ]
}
const RESPONSAVEL = { 1: 'Emanuel Bruno', 2: 'Matheus Campos', 3: 'Ítalo Guilherme', 4: 'Julia Matias' }
const cabecalhoParte = (n, titulo, servicos, tempo) => [
  h1('Parte ' + n + '. ' + titulo),
  new Table({
    width: { size: LARGURA, type: WidthType.DXA }, columnWidths: [Math.round(LARGURA * 0.6), Math.round(LARGURA * 0.4)],
    rows: [new TableRow({ children: [
      new TableCell({ width: { size: Math.round(LARGURA * 0.6), type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill: CLARO }, margins: { top: 90, bottom: 90, left: 160, right: 120 }, borders: { top: SEM, bottom: SEM, left: SEM, right: SEM },
        children: [new Paragraph({ spacing: { after: 20 }, children: runs('**Responsável:** ' + RESPONSAVEL[n]) }), new Paragraph({ spacing: { after: 0 }, children: runs('**Tempo sugerido de fala:** ' + tempo) })] }),
      new TableCell({ width: { size: Math.round(LARGURA * 0.4), type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill: CLARO }, margins: { top: 90, bottom: 90, left: 120, right: 160 }, borders: { top: SEM, bottom: SEM, left: SEM, right: SEM },
        children: [new Paragraph({ spacing: { after: 20 }, children: runs('**Serviços e temas**') }), new Paragraph({ spacing: { after: 0 }, children: runs(servicos) })] }),
    ] })],
  }),
  espaco(),
]
const perguntas = (lista) => [
  h2('Perguntas que o professor pode fazer'),
  ...lista.flatMap(([q, r]) => [
    new Paragraph({ children: runs('**' + q + '**', { color: '1d4ed8' }), spacing: { before: 100, after: 30 }, keepNext: true }),
    new Paragraph({ children: runs(r), spacing: { after: 100, line: 290 }, indent: { left: 240 } }),
  ]),
]

// ------------------------------------------------------------------ conteúdo
const C = []
const add = (...x) => x.flat().forEach((e) => C.push(e))

// ===== capa
add(
  ...vazio(5),
  new Paragraph({ children: [new TextRun({ text: '秘宝', size: 120, color: ROXO, font: 'Yu Mincho' })], spacing: { after: 0 } }),
  new Paragraph({ children: [new TextRun({ text: 'Mercado de Relíquias', size: 72, bold: true, color: VIOLETA })], spacing: { after: 80 } }),
  new Paragraph({ children: [new TextRun({ text: 'Documentação da arquitetura e do funcionamento', size: 32, color: '1f2937' })], spacing: { after: 60 } }),
  new Paragraph({ children: [new TextRun({ text: 'Loja serverless na AWS, executada no LocalStack', size: 26, color: CINZA })], spacing: { after: 500 } }),
  new Paragraph({ children: runs('**Disciplina:** Computação em Nuvem, 2026/2'), spacing: { after: 60 } }),
  new Paragraph({ children: runs('**Integrantes:** Emanuel Bruno, Ítalo Guilherme, Julia Matias e Matheus Campos'), spacing: { after: 60 } }),
  new Paragraph({ children: runs('**Código:** github.com/italoglhrm/mercado-reliquias (repositório privado)'), spacing: { after: 600 } }),
  new Paragraph({ children: [new TextRun({ text: 'Novembro de 2026', size: 22, color: CINZA })] }),
)

// ===== sumário e como usar
add(
  new Paragraph({ children: [new TextRun({ text: 'Sumário', bold: true, size: 36, color: VIOLETA })], pageBreakBefore: true, spacing: { after: 160 } }),
  new TableOfContents('Sumário', { hyperlink: true, headingStyleRange: '1-2' }),
)

add(
  h1('Como usar este documento'),
  p('Este material foi escrito para que **cada integrante do grupo explique uma parte** do projeto, com segurança, usando palavras simples. Você não precisa decorar nada. Cada parte tem o conceito explicado do zero, como ele aparece na nossa loja, um diagrama, um roteiro de fala e as perguntas que o professor provavelmente fará, com respostas curtas.'),
  h2('Como o documento está organizado'),
  tabela(['Parte', 'Assunto', 'Serviços e temas', 'Tempo'], [
    ['**Resumo**', 'O projeto em uma página (todos leem)', 'Visão geral, analogia, uma compra em 8 passos', '2 min'],
    ['**Parte 1**', 'O ambiente', 'Nuvem, serverless, LocalStack, Docker e script de criação', '4 a 5 min'],
    ['**Parte 2**', 'A porta de entrada e as regras', 'Site em React, API Gateway e AWS Lambda', '4 a 5 min'],
    ['**Parte 3**', 'Os dados e os arquivos', 'DynamoDB, S3 e a reserva atômica de estoque', '4 a 5 min'],
    ['**Parte 4**', 'As mensagens e os avisos', 'SQS, SNS, e-mail, fluxo completo do pedido, limitações', '4 a 5 min'],
  ], [14, 26, 48, 12]),
  espaco(),
  caixa('frase', 'Quem fala o quê', [
    'A ordem combinada é: **Bruno** (Resumo e Parte 1), **Matheus** (Parte 2), **Ítalo** (Parte 3) e **Julia** (Parte 4).',
    'Cada parte funciona sozinha, mas todas contam a **mesma história**: o que acontece desde o clique do cliente até o aviso de pedido confirmado. Combinem quem apresenta o Resumo.',
  ]),
  espaco(),
  h2('O que tem em cada parte'),
  ...bullets([
    '**Em uma frase:** a ideia da parte, para abrir a fala.',
    '**O que é:** o conceito geral (serve para qualquer projeto, não só o nosso).',
    '**Como funciona no nosso projeto:** nomes reais de arquivos, tabelas, funções e rotas.',
    '**Demonstração:** o que clicar ou mostrar enquanto fala.',
    '**O que dizer:** um roteiro curto, para não se perder.',
    '**Perguntas que o professor pode fazer:** com respostas simples.',
  ]),
  h2('Os anexos'),
  p('No final há a tabela completa de **quem fala com quem**, um **glossário** de termos, o resumo de **como rodar** o projeto, o **mapa dos arquivos** e perguntas gerais para o grupo todo.'),
)

// ===== resumo
add(
  h1('O projeto em uma página'),
  h2('O que é o Mercado de Relíquias'),
  p('É uma loja virtual fictícia de itens raros de anime, como as Esferas do Dragão, a Gomu Gomu no Mi e o Dedo de Sukuna. O cliente vê o **acervo**, coloca peças na **bolsa**, **arremata** (finaliza a compra) e acompanha o pedido em tempo real. As peças custam trilhões de reais, e todos os valores e itens são fictícios.'),
  p('O que importa para a disciplina é como a loja foi construída: com **serviços da AWS** que se comunicam entre si, sem nenhum servidor que a gente precise administrar. Como não usamos uma conta AWS real, esses serviços rodam no **LocalStack**, que simula a AWS no computador.'),
  ...figura('app-acervo.png', 'A tela principal da loja (o Acervo), com a ficha da peça escolhida.', 560),
  h2('O que a atividade pede e onde está no projeto'),
  tabela(['O que foi pedido', 'Onde está no nosso projeto'], [
    ['**S3**, armazenamento de objetos', 'Guarda as imagens das peças. Parte 3.'],
    ['**Lambda**, funções serverless', '10 funções em Python com as regras da loja. Parte 2.'],
    ['**DynamoDB**, banco NoSQL', '4 tabelas: produtos, bolsas, pedidos e avisos. Parte 3.'],
    ['**SQS e SNS**, mensageria', '3 filas (SQS), cada uma com sua DLQ, e um tópico de avisos (SNS). Parte 4.'],
    ['**API Gateway**', 'Porta de entrada da API REST usada pelo site. Parte 2.'],
    ['Explicar **como as partes se comunicam**', 'Tabela de comunicação (Anexo A) e fluxo completo (Partes 2 e 4).'],
    ['Documento com **definição e arquitetura**', 'Este documento, com diagramas.'],
    ['Usar o **LocalStack**', 'Toda a AWS do projeto roda nele. Parte 1.'],
  ], [34, 66]),
  espaco(),
  h2('A analogia que vamos usar: uma casa de leilões'),
  caixa('analogia', 'Cada serviço é uma pessoa ou um setor da casa de leilões', [
    'Fica mais fácil entender a nuvem quando cada peça tem um papel que conhecemos do dia a dia.',
  ]),
  espaco(),
  tabela(['Serviço', 'Na casa de leilões', 'No projeto'], [
    ['**API Gateway**', 'O balcão de atendimento', 'Recebe cada pedido do site e encaminha para quem resolve'],
    ['**Lambda**', 'Atendentes que só aparecem quando chamados', 'Cada função faz uma tarefa (listar o acervo, criar um pedido...)'],
    ['**DynamoDB**', 'O fichário e o controle de estoque', 'Guarda produtos, bolsas, pedidos e avisos'],
    ['**S3**', 'O depósito das fotos das peças', 'Guarda as imagens'],
    ['**SQS**', 'A fila de senhas', 'Pedidos e avisos esperam a vez de serem tratados'],
    ['**SNS**', 'O sistema de alto-falante', 'Entrega o mesmo aviso a vários destinos'],
    ['**LocalStack**', 'Um ensaio geral da casa de leilões', 'Simula a AWS no nosso computador, sem custo'],
  ], [20, 32, 48]),
  ...figura('d01-arquitetura.png', 'Visão geral: quem conversa com quem. Os números mostram a ordem do caminho principal.'),
  h2('Uma compra em 8 passos'),
  ...numerada([
    'O cliente escolhe uma peça e a coloca na bolsa (API Gateway, Lambda `adicionar_carrinho`, DynamoDB).',
    'Ele clica em **Arrematar**. O site envia `POST /pedidos` para a API.',
    'A Lambda `criar_pedido` confere a bolsa e **reserva o estoque** de forma segura (tudo ou nada).',
    'Ela grava o pedido como **RECEBIDO** e coloca uma mensagem na **fila SQS**.',
    'O cliente recebe a resposta “recebido” na hora, sem esperar o resto.',
    'A Lambda `processar_pedido` pega a mensagem da fila e muda o status para **PROCESSANDO**.',
    'Ela publica um aviso no tópico **SNS** e marca o pedido como **CONFIRMADO**.',
    'O SNS deixa uma cópia do aviso em **duas filas**. Uma Lambda grava o aviso na tela (`registrar_notificacao`) e outra envia o e-mail (`enviar_email`). O site pergunta de 2 em 2 segundos e mostra o resultado.',
  ]),
  caixa('roteiro', 'Se alguém pedir “explique o projeto em 30 segundos”', [
    '“É uma loja de relíquias de anime feita só com serviços da AWS, sem servidor para administrar. O site chama o API Gateway, que aciona funções Lambda. Elas guardam os dados no DynamoDB e as imagens no S3. Quando o cliente arremata, o pedido vai para uma fila SQS e é processado em segundo plano. No fim, o SNS avisa o cliente na tela e por e-mail. Tudo roda no LocalStack, que simula a AWS no computador.”',
  ]),
)

// ===== PARTE 1
add(
  ...cabecalhoParte(1, 'O ambiente', 'Computação em nuvem, serverless, LocalStack, Docker e criação por script', '4 a 5 minutos'),
  caixa('frase', 'Em uma frase', ['Toda a loja roda em serviços de nuvem **emulados** no nosso computador (LocalStack, dentro do Docker) e é criada por um script.']),
  h2('O que é computação em nuvem'),
  p('Em vez de comprar e cuidar de servidores, **alugamos recursos prontos pela internet** (processamento, banco de dados, armazenamento) e pagamos pelo que usamos. Se o site recebe mais visitas, a nuvem entrega mais capacidade. Se ninguém acessa, quase nada é cobrado.'),
  h2('O que é serverless'),
  p('“Serverless” quer dizer **“sem servidor para administrar”**. Os servidores existem, mas quem cuida deles é a AWS. Nós só escrevemos o código das funções e configuramos os serviços. A nuvem executa o código quando alguém precisa, escala sozinha e cobra por execução.'),
  caixa('analogia', 'Analogia', ['Ter um servidor é como ter um carro: você paga o seguro, a gasolina e a manutenção mesmo parado. Serverless é como usar aplicativo de transporte: você paga só pela corrida.']),
  espaco(),
  tabela(['Vantagem', 'Cuidado'], [
    ['Não precisa instalar nem manter servidores', 'A primeira chamada de uma função pode demorar (“cold start”)'],
    ['Escala sozinho conforme o uso', 'Cada função roda por pouco tempo e não guarda estado'],
    ['Paga só pelo que usa', 'O desenho fica mais distribuído e pede mais organização'],
  ], [50, 50]),
  espaco(),
  h2('O que é o LocalStack'),
  p('O LocalStack é uma plataforma que **simula serviços da AWS localmente**. Ele permite criar e testar aplicações sem conta real e sem custo. Usa os mesmos SDKs e a mesma linha de comando da AWS, bastando apontar para outro endereço (`http://localhost:4566`).'),
  tabela(['Na AWS de verdade', 'No LocalStack (o que usamos)'], [
    ['Conta com cartão de crédito e cobrança por uso', 'Conta gratuita e um token (plano Hobby, para uso educacional)'],
    ['Endereços da própria AWS na internet', 'Um único endereço local: `http://localhost:4566`'],
    ['Serviços 100% idênticos à documentação', 'Quase idênticos. Alguns detalhes diferem (ex.: a assinatura de e-mail do SNS não entrega mensagens)'],
    ['Rodar ou parar é com a AWS', 'Roda em um container Docker que a gente liga e desliga'],
  ], [50, 50]),
  espaco(),
  caixa('atencao', 'Limitação importante para citar', ['O LocalStack não é a AWS de verdade. Por isso o e-mail do pedido é enviado por **SMTP dentro de uma Lambda**, e não pela assinatura de e-mail do SNS, que no plano gratuito do LocalStack não entrega mensagens. Na AWS real usaríamos o SNS ou o SES.']),
  espaco(),
  h2('O que é o Docker e para que serve aqui'),
  p('O Docker executa programas em **containers**: caixas isoladas que já levam tudo o que o programa precisa. A **imagem** é a receita da caixa e o **Docker Compose** liga várias caixas de uma vez, usando um arquivo de configuração.'),
  ...bullets([
    'O próprio LocalStack roda em um container.',
    'Cada função Lambda em uso roda em um **container próprio**, criado pelo LocalStack (por isso ele precisa acessar o Docker da máquina). Chamadas simultâneas podem criar mais de um por função.',
    'É por isso que a primeira chamada de uma Lambda demora: o container está sendo criado. No nosso ambiente levou de 2 a 14 segundos. Na AWS de verdade costuma ser bem menos.',
  ]),
  h2('A infraestrutura é criada por um script'),
  p('Em vez de clicar em telas para criar bucket, tabelas, filas e funções, escrevemos o script `infra/provisionar.py`. Ele usa a biblioteca **boto3** (o SDK da AWS para Python) e cria tudo em 8 etapas. Pode ser executado de novo: atualiza o que já existe e reinicia os dados da demonstração. Esse conceito se chama **infraestrutura como código**.'),
  ...figura('d10-provisionamento.png', 'As 8 etapas do script de criação da infraestrutura.'),
  tabela(['Comando', 'O que faz'], [
    ['`.venv/Scripts/python infra/provisionar.py`', 'Cria tudo do zero (ou atualiza o que já existe)'],
    ['`... provisionar.py --dados`', 'Reinicia o estoque, apaga pedidos e reenvia as imagens (repetir a demonstração)'],
    ['`... provisionar.py --aquecer`', 'Chama cada Lambda uma vez, para a primeira visita não esperar'],
  ], [38, 62]),
  espaco(),
  h2('Onde cada coisa roda'),
  p('Tudo roda no computador de quem apresenta. O **site**, feito em React, abre em `http://localhost:5173` (`npm run dev`). O **LocalStack** roda em um container Docker, cria os containers das Lambdas e recebe as chamadas do site em `http://localhost:4566`.'),
  ...bullets([
    '**Segredos** (token do LocalStack, senha de app do e-mail) ficam só no arquivo `.env`, que nunca vai para o GitHub.',
    '**Id fixo da API:** o endereço da API não muda a cada criação (termina em `/execute-api/mercado/dev`). Assim o site não precisa ser reconfigurado quando a infraestrutura é recriada.',
    '**Segurança:** o LocalStack aceita qualquer pedido, sem senha. Por isso ele fica só no computador local e não é exposto na internet.',
  ]),
  h2('Demonstração'),
  caixa('demo', 'O que mostrar', [
    '1. O terminal com `docker ps` mostrando o LocalStack e os containers das Lambdas no ar.',
    '2. A saída do `provisionar.py` criando as 8 etapas.',
    '3. O endereço da API respondendo no navegador (`.../produtos`), mostrando os dados em JSON.',
    '4. O site aberto em `http://localhost:5173`, funcionando.',
  ]),
  espaco(),
  caixa('roteiro', 'O que dizer', [
    '“Usamos serviços serverless da AWS, que é quando a nuvem cuida dos servidores e a gente só escreve as funções.”',
    '“Como não temos conta AWS, usamos o LocalStack, que simula esses serviços no computador, com a mesma biblioteca da AWS, num endereço local.”',
    '“Tudo roda em containers Docker. Um script em Python cria toda a infraestrutura, então qualquer pessoa reproduz em poucos minutos.”',
    '“O site, feito em React, chama o API Gateway do LocalStack, e todo o resto acontece dentro dos containers.”',
  ]),
  ...perguntas([
    ['Por que o LocalStack e não a AWS de verdade?', 'Para aprender e testar sem custo e sem conta. Os serviços e a biblioteca (boto3) são os mesmos. Para ir à AWS real, ajustaríamos o endereço e as credenciais, criaríamos as permissões e os recursos lá.'],
    ['O que significa serverless?', 'Que não administramos servidores. Escrevemos funções e usamos serviços gerenciados. A nuvem escala e cobra por uso.'],
    ['Para que serve o Docker neste projeto?', 'Para rodar o LocalStack e as Lambdas em containers isolados e reproduzíveis, na nossa máquina.'],
    ['Por que a primeira chamada demora?', 'Porque a Lambda ainda não tinha um container ativo. Subir o container leva alguns segundos (cold start). Depois fica rápido. Por isso existe o comando de “aquecer”.'],
    ['O LocalStack não tem senha. Isso é um problema?', 'Para a demonstração não, porque ele roda só no nosso computador e não é exposto na internet. Em produção usaríamos a AWS de verdade, com permissões (IAM).'],
    ['O que mudaria para usar a AWS real?', 'O endereço e as credenciais (hoje fixos para o LocalStack), as permissões (IAM), o acesso às imagens do S3 e a forma de criar os recursos (CloudFormation ou Terraform). A lógica das Lambdas continuaria quase igual.'],
  ]),
)

// ===== PARTE 2
add(
  ...cabecalhoParte(2, 'A porta de entrada e as regras', 'Site em React, API REST, API Gateway e AWS Lambda', '4 a 5 minutos'),
  caixa('frase', 'Em uma frase', ['O site faz o pedido, o **API Gateway** recebe e encaminha, e as funções **Lambda** executam as regras da loja.']),
  h2('O site (frontend)'),
  p('O site foi feito em **React** e tem três telas: o **Acervo** (as peças), a **Bolsa** (o carrinho) e as **Arrematações** (os pedidos). Ele não fala com o banco de dados. Só conversa com a API, por HTTP.'),
  ...figura('app-bolsa.png', 'A Bolsa aberta, com duas peças e o total em trilhões.', 540),
  ...bullets([
    '**Sem login:** cada aba do navegador é um visitante anônimo com bolsa e pedidos próprios (o identificador fica guardado só na aba). Duas abas abertas são dois clientes diferentes.',
    '**Atualização automática:** como a compra termina em segundo plano, o site pergunta à API de 2 em 2 segundos (isso se chama polling) e atualiza sozinho.',
    '**Endereço da API:** vem da variável `VITE_API_URL`, definida na hora de construir o site.',
  ]),
  h2('O que é uma API'),
  p('Uma **API** é um “cardápio” de pedidos que um programa aceita receber de outro. No nosso caso é uma **API REST**: o site faz pedidos pela internet usando verbos HTTP e recebe respostas em **JSON**.'),
  tabela(['Verbo', 'Significado', 'Exemplo na loja'], [
    ['`GET`', 'Buscar informação', '`GET /produtos` lista o acervo'],
    ['`POST`', 'Enviar algo novo', '`POST /pedidos` arremata a bolsa'],
    ['`OPTIONS`', 'Perguntar “posso?” (CORS)', 'O navegador pergunta antes de chamar a API'],
  ], [16, 34, 50]),
  espaco(),
  tabela(['Código', 'Quando aparece na loja'], [
    ['**200** OK', 'Deu certo (ex.: listar produtos)'],
    ['**202** Accepted', 'Pedido aceito, será processado em segundo plano'],
    ['**400** pedido inválido', 'Faltou algum dado (ex.: sem `visitanteId`)'],
    ['**404** não encontrado', 'Produto ou pedido inexistente'],
    ['**409** conflito', 'Estoque insuficiente ao pôr na bolsa'],
  ], [30, 70]),
  espaco(),
  h2('O API Gateway'),
  p('O **API Gateway** é a porta de entrada da nossa aplicação. Ele recebe as requisições HTTP, descobre qual rota foi pedida e **aciona a função Lambda correspondente**. Assim o site nunca fala direto com as funções nem com o banco.'),
  caixa('analogia', 'Analogia', ['É o balcão da casa de leilões. O cliente sempre fala com o balcão, que encaminha cada pedido ao atendente certo.']),
  espaco(),
  p('Criamos uma API REST chamada `ecommerce-anime-api`, no estágio `dev`, com as rotas abaixo. Cada rota tem também um `OPTIONS` para o **CORS**, que é a autorização que o navegador exige para o site conversar com a API.'),
  tabela(['Método e rota', 'Lambda acionada', 'Para que serve'], [
    ['`GET /produtos`', '`listar_produtos`', 'Lista o acervo'],
    ['`POST /carrinho`', '`adicionar_carrinho`', 'Põe uma peça na bolsa'],
    ['`GET /carrinho/{visitanteId}`', '`consultar_carrinho`', 'Mostra a bolsa e o total'],
    ['`POST /pedidos`', '`criar_pedido`', 'Arremata: reserva estoque e cria o pedido'],
    ['`GET /pedidos?visitanteId=`', '`listar_pedidos`', 'Lista os pedidos do visitante'],
    ['`GET /pedidos/{id}`', '`consultar_pedido`', 'Mostra um pedido'],
    ['`GET /notificacoes/{visitanteId}`', '`listar_notificacoes`', 'Mostra os avisos (os 20 mais recentes)'],
  ], [34, 28, 38]),
  espaco(),
  h2('O AWS Lambda'),
  p('A **Lambda** executa um pedaço de código **só quando alguém chama**. Cada função tem um **gatilho** (quem a aciona) e recebe um **evento** com os dados. Não existe servidor ligado esperando. No nosso projeto são **10 funções em Python 3.12**, e cada uma faz uma coisa só.'),
  tabela(['Função', 'Gatilho', 'O que faz'], [
    ['`listar_produtos`', 'API Gateway', 'Lê os produtos e monta o endereço das imagens'],
    ['`adicionar_carrinho`', 'API Gateway', 'Valida a peça e o estoque e grava na bolsa'],
    ['`consultar_carrinho`', 'API Gateway', 'Junta bolsa e produtos e calcula o total'],
    ['`criar_pedido`', 'API Gateway', 'Reserva o estoque, grava o pedido e envia à fila'],
    ['`listar_pedidos`', 'API Gateway', 'Busca os pedidos do visitante, do mais novo ao mais antigo'],
    ['`consultar_pedido`', 'API Gateway', 'Busca um pedido pelo número'],
    ['`listar_notificacoes`', 'API Gateway', 'Busca os 20 avisos mais recentes'],
    ['`processar_pedido`', 'Fila `fila-pedidos`', 'Atualiza o status e publica o aviso (Parte 4)'],
    ['`registrar_notificacao`', 'Fila `fila-notificacoes`', 'Grava o aviso que aparece na tela (Parte 4)'],
    ['`enviar_email`', 'Fila `fila-email`', 'Envia o aviso por e-mail, se configurado (Parte 4)'],
  ], [27, 24, 49]),
  espaco(),
  p('As funções de API compartilham um pequeno arquivo, o `comum.py`, que cuida de repetições: devolver os cabeçalhos de CORS, converter números e tratar erros. Veja como é curta a função que lista o acervo:'),
  codigo(`@api
def handler(evento, contexto):
    itens = tabela("Produtos").scan()["Items"]
    for produto in itens:
        produto["imagemUrl"] = url_imagem(produto)
    itens.sort(key=lambda p: p["nome"])
    return resposta(200, itens)`),
  espaco(),
  h2('Exemplo completo: “Pôr na bolsa”'),
  ...numerada([
    'O cliente clica em **Pôr na bolsa**. O site envia `POST /carrinho` com o produto e a quantidade.',
    'O API Gateway reconhece a rota e aciona a Lambda `adicionar_carrinho`.',
    'A função confere se a peça existe e se a quantidade não passa do estoque.',
    'Ela grava a linha na tabela `Carrinhos` do DynamoDB.',
    'Responde 200 e o site atualiza o contador da Bolsa.',
  ]),
  h2('Demonstração'),
  caixa('demo', 'O que mostrar', [
    '1. Abrir o Acervo e escolher uma peça: a ficha mostra preço, estoque e descrição.',
    '2. Clicar em **Pôr na bolsa** e abrir a Bolsa.',
    '3. Com a aba Rede aberta (F12), mostrar a chamada `POST /carrinho`.',
    '4. (Se sobrar tempo) Mostrar a pasta `lambdas/` e abrir uma função curta, como `listar_produtos`.',
  ]),
  espaco(),
  caixa('roteiro', 'O que dizer', [
    '“O site é só a vitrine. Ele fala com a API pela internet e nunca com o banco de dados.”',
    '“O API Gateway é a porta de entrada: recebe cada pedido e aciona a função certa. Temos 7 rotas.”',
    '“As regras da loja estão em 10 funções Lambda pequenas. Cada uma só roda quando é chamada, e não existe servidor ligado esperando.”',
    '“Não há login. Cada aba é um visitante diferente, e isso é uma limitação que conhecemos.”',
  ]),
  ...perguntas([
    ['Por que Lambda e não um servidor?', 'Porque a loja não precisa de um servidor ligado o tempo todo. A Lambda roda só quando há pedido, escala sozinha e cobra por execução.'],
    ['Por que ter um API Gateway se existe a Lambda?', 'Ele é a porta de entrada gerenciada: roteia cada endereço para a função certa, cuida de CORS e dá um endereço único e estável ao site.'],
    ['O que significa o código 202?', '“Aceito”. O pedido foi recebido e será processado em segundo plano. A resposta é rápida e o resultado final vem depois.'],
    ['Como o site descobre que o pedido foi confirmado?', 'Perguntando à API de 2 em 2 segundos (polling). Quando o status vira CONFIRMADO e o aviso chega, a tela atualiza.'],
    ['O que é CORS?', 'É uma regra de segurança do navegador. O site só pode conversar com uma API de outro endereço se ela autorizar. Nossas funções devolvem essa autorização.'],
    ['E a segurança, sem login?', 'É uma limitação do protótipo. O visitante é anônimo e a API confia no identificador enviado. Em produção usaríamos o Amazon Cognito e validaríamos o token.'],
  ]),
)

// ===== PARTE 3
add(
  ...cabecalhoParte(3, 'Os dados e os arquivos', 'DynamoDB, S3 e a reserva atômica de estoque', '4 a 5 minutos'),
  caixa('frase', 'Em uma frase', ['Os dados estruturados ficam no **DynamoDB** e os arquivos (as imagens) ficam no **S3**. O banco guarda só o nome do arquivo, e uma transação impede vender a mesma peça duas vezes.']),
  h2('O que é o DynamoDB'),
  p('O **DynamoDB** é um banco de dados **NoSQL** da AWS, gerenciado e muito rápido. Em vez de tabelas ligadas por relacionamentos, ele guarda **itens** (como fichas) dentro de **tabelas**, e cada item é encontrado por uma **chave**.'),
  tabela(['Conceito', 'O que é', 'Exemplo na loja'], [
    ['**Tabela**', 'Uma coleção de itens', '`Produtos`, `Pedidos`'],
    ['**Item**', 'Uma ficha com atributos', 'Um produto, com nome, preço e estoque'],
    ['**Chave de partição**', 'Diz “em qual gaveta” o item fica', '`visitanteId` na tabela `Carrinhos`'],
    ['**Chave de ordenação**', 'Organiza os itens da mesma gaveta', '`produtoId` na bolsa, `criadoEm` nos avisos'],
    ['**Índice secundário (GSI)**', 'Uma segunda forma de procurar', 'Pedidos por visitante (`por-visitante`)'],
  ], [24, 36, 40]),
  espaco(),
  caixa('analogia', 'Diferença para um banco SQL', ['No SQL desenhamos as tabelas e depois juntamos tudo com consultas. No DynamoDB fazemos o contrário: **pensamos primeiro nas perguntas que o sistema fará** (por exemplo, “quais itens estão na bolsa deste cliente?”) e montamos as chaves para respondê-las rápido. Não existe JOIN.']),
  espaco(),
  h2('As tabelas da loja'),
  ...figura('d04-modelo-dados.png', 'As quatro tabelas, suas chaves e como se relacionam.'),
  p('Um produto, como fica guardado:'),
  codigo(`{
  "id": "esferas-do-dragao",
  "nome": "Esferas do Dragão (conjunto de sete)",
  "obra": "Dragon Ball Z",
  "preco": 84000000000000,
  "estoque": 1,
  "imagem": "esferas-do-dragao.jpg"
}`),
  espaco(),
  tabela(['Quando acontece', 'Operação no DynamoDB', 'Tabela'], [
    ['Abrir o Acervo', 'Ler todos os itens (`Scan`). Serve porque são poucos produtos', '`Produtos`'],
    ['Ver a bolsa', 'Buscar por `visitanteId` (`Query`)', '`Carrinhos`'],
    ['Ver os pedidos', '`Query` pelo índice `por-visitante`, do mais recente ao mais antigo', '`Pedidos`'],
    ['Ver os avisos', '`Query` por `visitanteId`, ordem decrescente, limite de 20', '`Notificacoes`'],
    ['Arrematar', 'Transação que subtrai o estoque (veja abaixo)', '`Produtos`'],
  ], [24, 56, 20]),
  espaco(),
  h2('A reserva atômica de estoque'),
  p('As relíquias são raras: muitas têm **uma única unidade**. Se duas pessoas arrematarem ao mesmo tempo, só uma pode ficar com a peça. Esse tipo de disputa se chama **condição de corrida**, e é um problema clássico.'),
  p('A solução é uma **transação com condição**. A função manda ao DynamoDB: “subtraia 1 do estoque, **desde que o estoque seja maior ou igual a 1**”. A verificação e a troca acontecem **juntas, em um único passo**, então não existe brecha entre as duas.'),
  ...figura('d05-reserva-atomica.png', 'Dois clientes disputam a última unidade. Só o primeiro vence.'),
  codigo(`cliente("dynamodb").transact_write_items(
    TransactItems=[{
        "Update": {
            "TableName": "Produtos",
            "Key": {"id": {"S": item["produtoId"]}},
            "UpdateExpression": "SET estoque = estoque - :q",
            "ConditionExpression": "estoque >= :q",
            "ExpressionAttributeValues": {":q": {"N": str(item["quantidade"])}},
        }
    } for item in itens_pedido]
)`),
  espaco(),
  ...bullets([
    '**Tudo ou nada:** se o pedido tem várias peças e uma delas esgotou, **nenhuma** é reservada.',
    'Se a condição falha, o pedido nasce com o status **ESGOTADO** e o cliente recebe um aviso.',
    'Existe uma segunda proteção parecida na função `processar_pedido`: ela ignora um pedido já CONFIRMADO. Assim, se a fila entregar a mesma mensagem outra vez, um pedido concluído não é processado de novo. Isso se chama **idempotência**.',
  ]),
  h2('O que é o S3'),
  p('O **Amazon S3** guarda **objetos** (arquivos de qualquer tipo) dentro de **buckets** (“pastas” de nível mais alto). Cada objeto tem uma **chave**, que funciona como o caminho do arquivo. É barato, durável e feito para arquivos grandes, como fotos e vídeos.'),
  caixa('analogia', 'Analogia', ['O S3 é o depósito das fotos da casa de leilões. O fichário (DynamoDB) só anota em qual prateleira cada foto está.']),
  espaco(),
  h2('Como usamos o S3'),
  ...bullets([
    'Existe um bucket só para as imagens. Cada uma fica em `produtos/<id-do-produto>.jpg` (ou `.png`, `.webp`).',
    'O script de criação envia as imagens da pasta `assets/produtos/` para o bucket e as deixa com **leitura pública**.',
    'No DynamoDB, o produto guarda só o **nome do arquivo** (`imagem`). A Lambda `listar_produtos` monta o endereço completo.',
    'O **navegador baixa a imagem direto do S3**, sem passar por nenhuma Lambda.',
    'O catálogo vive em `assets/produtos/catalogo.json`. Quem edita o arquivo e roda o script atualiza itens, preços, estoque e imagens sem mexer no código.',
  ]),
  ...figura('d03-caminho-imagem.png', 'O caminho de uma imagem: o banco guarda só o nome, e o navegador baixa o arquivo direto do S3.'),
  caixa('frase', 'Por que não guardar a imagem dentro do banco?', ['Imagens são arquivos grandes. No banco ficariam caras e lentas. No S3 ficam baratas e o banco guarda apenas uma referência de poucos bytes.']),
  h2('Demonstração'),
  caixa('demo', 'O que mostrar', [
    '1. Abrir `.../produtos` no navegador e mostrar o campo `estoque` de uma peça.',
    '2. Arrematar o **Dedo de Sukuna**, que tem duas unidades, e recarregar `.../produtos`: o estoque caiu de 2 para 1.',
    '3. No site, clicar com o botão direito numa imagem, copiar o endereço e abrir numa aba nova: ela vem direto do S3.',
  ]),
  espaco(),
  caixa('roteiro', 'O que dizer', [
    '“Usamos o DynamoDB porque a loja faz poucas perguntas bem definidas, e cada uma é rápida com a chave certa.”',
    '“São quatro tabelas. A bolsa de cada cliente fica agrupada pela chave de partição `visitanteId`, então vem inteira em uma consulta.”',
    '“Como as relíquias são únicas, usamos uma transação condicional: a verificação do estoque e a subtração acontecem juntas. Dois clientes nunca levam a mesma peça.”',
    '“O S3 é o armazenamento de objetos da AWS. As imagens ficam nele, e o banco guarda só o nome do arquivo.”',
    '“O DynamoDB guarda o que é consultado. O S3 guarda o que é grande.”',
  ]),
  ...perguntas([
    ['Por que um banco NoSQL?', 'Porque as consultas da loja são simples e conhecidas (buscar por cliente, por pedido). O DynamoDB responde isso muito rápido, escala sozinho e é gerenciado.'],
    ['O que é a chave de partição?', 'É o campo que decide em qual “gaveta” o item fica. Itens com a mesma chave ficam juntos, o que torna rápida a busca por ela. Na bolsa, é o `visitanteId`.'],
    ['Como vocês evitam vender duas vezes a mesma peça?', 'Com uma transação condicional no DynamoDB: subtrai 1 do estoque só se o estoque for maior ou igual a 1. A verificação e a troca são um passo único.'],
    ['Por que as imagens ficam no S3 e não no banco?', 'Porque são arquivos grandes. O S3 foi feito para isso e é barato. O banco guarda só o nome do arquivo.'],
    ['O DynamoDB tem JOIN?', 'Não. Por isso o pedido guarda uma **cópia** dos itens (nome, preço, quantidade) na hora da compra, em vez de depender do produto depois.'],
  ]),
)

// ===== PARTE 4
add(
  ...cabecalhoParte(4, 'As mensagens e os avisos', 'SQS, SNS, e-mail, estados do pedido, limitações e melhorias', '4 a 5 minutos'),
  caixa('frase', 'Em uma frase', ['Depois de gravar o pedido, o trabalho continua **em segundo plano**: as **filas (SQS)** organizam o trabalho e um **tópico (SNS)** espalha os avisos, sem o cliente esperar.']),
  h2('Síncrono e assíncrono'),
  p('Uma operação **síncrona** faz o cliente esperar até acabar. Uma **assíncrona** responde logo e termina o trabalho depois. A loja usa as duas: a reserva do estoque é síncrona (o cliente precisa saber se conseguiu a peça), mas o processamento do pedido e os avisos são assíncronos.'),
  caixa('analogia', 'Analogia', ['No restaurante, você faz o pedido, recebe uma senha e senta. Não fica de pé na cozinha até o prato ficar pronto. A senha é a fila, e o painel que chama seu número é o aviso.']),
  espaco(),
  p('Isso traz vantagens: o cliente recebe resposta rápida, os serviços ficam **desacoplados** (um pode falhar ou atrasar sem derrubar o outro) e cada parte escala por conta própria.'),
  h2('O que é o SQS'),
  p('O **Amazon SQS** é uma **fila de mensagens**. Quem produz coloca uma mensagem na fila, e quem consome retira e processa quando puder. A mensagem fica guardada até alguém tratar dela.'),
  ...bullets([
    '**Três filas:** `fila-pedidos` (pedidos a processar), `fila-notificacoes` (avisos para a tela) e `fila-email` (avisos para o e-mail).',
    '**Produtora e consumidora:** a `criar_pedido` coloca o número do pedido na `fila-pedidos`, e a `processar_pedido` é acionada **automaticamente** por ela (esse é o gatilho).',
    '**Entrega ao menos uma vez:** uma mensagem pode chegar mais de uma vez. Por isso as funções são preparadas para repetição (idempotência).',
    '**Fila de mensagens mortas (DLQ):** cada fila tem a sua. Se uma mensagem falha **3 vezes**, vai para a DLQ, para não travar a fila nem ser perdida.',
    '**Visibilidade:** enquanto uma mensagem é tratada, ela fica escondida. Usamos 6 vezes o tempo limite da função (90 s, 60 s e 180 s), como a AWS recomenda.',
  ]),
  h2('O que é o SNS'),
  p('O **Amazon SNS** é um serviço de **publicar e assinar**. Alguém publica uma mensagem em um **tópico**, e **todos os assinantes** recebem uma cópia. É como um alto-falante: um aviso, vários ouvintes.'),
  p('O nosso tópico, `topico-notificacoes`, tem **dois assinantes, ambos filas SQS**: `fila-notificacoes` e `fila-email`. Ele deixa uma cópia da mensagem em cada uma (padrão **fan-out**), e cada fila aciona a sua Lambda. Se o e-mail falhar, ele é tentado de novo sem afetar o aviso na tela.'),
  tabela(['', 'SQS (fila)', 'SNS (tópico)'], [
    ['**Modelo**', 'Fila: a mensagem espera ser retirada', 'Publicar e assinar: a mensagem é enviada a todos'],
    ['**Quantos recebem**', 'Um consumidor trata cada mensagem', 'Todos os assinantes recebem uma cópia'],
    ['**Para que serve aqui**', 'Guardar o trabalho de cada consumidor, com novas tentativas', 'Distribuir o aviso para as duas filas'],
    ['**Analogia**', 'Fila de senhas', 'Alto-falante'],
  ], [20, 40, 40]),
  espaco(),
  ...figura('d06-mensageria.png', 'O tópico deixa uma cópia do aviso em duas filas. Cada fila tem a sua DLQ e aciona a sua Lambda.'),
  h2('O caminho completo do pedido'),
  p('A figura abaixo mostra a **parte síncrona**, que é a resposta rápida ao cliente. Os números seguem a ordem dos acontecimentos.'),
  ...figura('d02a-compra-sincrona.png', 'A parte síncrona: o cliente arremata e recebe “recebido” na hora.'),
  p('Em seguida acontece a **parte em segundo plano**, enquanto o cliente já vê a tela de acompanhamento.'),
  ...figura('d02b-compra-segundo-plano.png', 'A parte assíncrona: fila, processamento, tópico, filas e avisos.'),
  h2('Os estados do pedido'),
  p('Todo pedido tem um **status**, que muda ao longo do caminho. A barra com quatro etapas na tela de Arrematações acompanha esse status.'),
  ...figura('d08-estados-pedido.png', 'O status do pedido e a barra de etapas da tela.', 600),
  ...figura('app-arrematacoes.png', 'A tela de Arrematações com o pedido confirmado e o aviso do SNS ao lado.', 560),
  h2('O e-mail'),
  p('A Lambda `enviar_email` consome a `fila-email`, que assina o tópico SNS, e envia o aviso por **SMTP**, que é o protocolo de envio de e-mail. Na nossa demonstração ele está **ligado**: a cada pedido tratado, o aviso chega à caixa de entrada configurada. O recurso continua **opcional**: sem as credenciais no arquivo `.env`, a função não faz nada e o restante funciona normalmente.'),
  p('**Por que SMTP e não a assinatura de e-mail do SNS?** No plano gratuito do LocalStack, a assinatura de e-mail do SNS não entrega mensagens. Na AWS real usaríamos esse recurso ou o Amazon SES.'),
  new Paragraph({ heading: HeadingLevel.HEADING_3, pageBreakBefore: true, children: [new TextRun('Quem envia e quem recebe')] }),
  p('São dois papéis diferentes, e cada um tem a sua variável no arquivo `.env`:', { manter: true }),
  tabela(['Papel', 'Variável', 'O que é'], [
    ['**Remetente** (quem envia)', '`SMTP_USER` e `SMTP_PASSWORD`', 'Uma conta Gmail criada só para o projeto. A Lambda entra nela como um programa de e-mail e envia em nome dela. A mensagem chega com o nome “Mercado de Relíquias” no campo “De”.'],
    ['**Destinatário** (quem recebe)', '`EMAIL_DESTINO`', 'A caixa de entrada que recebe os avisos, por exemplo a de um integrante do grupo. Como a loja não tem login, todos os avisos vão para este único endereço.'],
    ['**Servidor**', '`SMTP_HOST` e `SMTP_PORT`', 'No Gmail, `smtp.gmail.com` e a porta `587`, com conexão protegida (TLS).'],
  ], [24, 26, 50]),
  espaco(),
  h3('Como foi configurado'),
  ...numerada([
    'Criamos uma conta Gmail **só para o projeto**, em vez de usar uma conta pessoal. A senha fica guardada no servidor, então é melhor que seja de uma conta descartável.',
    'Ativamos a **verificação em duas etapas** nessa conta. Sem ela, o Google não oferece a “senha de app”.',
    'Em `myaccount.google.com/apppasswords`, criamos uma **senha de app**: um código de 16 letras que só serve para enviar e-mail e pode ser revogado a qualquer momento. Ela é usada no lugar da senha normal da conta, que nunca entra no projeto.',
    'Preenchemos no `.env` os campos `SMTP_USER`, `SMTP_PASSWORD` (as 16 letras, juntas) e `EMAIL_DESTINO`.',
    'Testamos as credenciais com `python infra/testar_email.py` e recriamos a infraestrutura com `provisionar.py`, que escreve “E-mail real: ATIVO” quando encontra as credenciais.',
  ]),
  h3('Como conferir que funcionou'),
  ...bullets([
    '**Teste isolado:** `python infra/testar_email.py` envia um e-mail de exemplo com as credenciais do `.env`, sem precisar do Docker. Se algo estiver errado, o script diz o que verificar e nunca mostra a senha.',
    '**Teste completo:** fazer um pedido pelo site. Poucos segundos depois de “Notificada”, o e-mail chega. O registro da Lambda `enviar_email` mostra a linha “E-mail enviado: arrematação” seguida do número do pedido.',
    'Fizemos os dois testes. O e-mail do script chegou à caixa de entrada, e o de um pedido real foi registrado como enviado pela Lambda.',
  ]),
  ...figura('email-exemplo.png', 'Como o e-mail chega: à esquerda o de pedido confirmado e à direita o de lote esgotado.', 600),
  h3('Se o e-mail não chegar'),
  tabela(['Sintoma', 'Causa provável', 'O que fazer'], [
    ['O script diz que o servidor **recusou o login**', 'Verificação em duas etapas desligada, senha normal no lugar da senha de app, ou usuário diferente da conta que gerou a senha', 'Conferir os três itens e gerar uma nova senha de app'],
    ['O script diz que **não conseguiu conectar**', 'A rede bloqueia a saída de SMTP, o que é comum em faculdades e empresas', 'Testar em outra rede, como a do celular. O aviso na tela continua funcionando'],
    ['O e-mail foi enviado, mas **não aparece**', 'Caixa de spam, ou filtro de e-mail institucional', 'Olhar o spam. Se o destino for conta da faculdade, usar um endereço pessoal'],
    ['O pedido foi feito, mas **nada foi enviado**', 'A infraestrutura não foi recriada depois de preencher o `.env`', 'Rodar `provisionar.py` de novo'],
    ['O registro mostra **Falha ao enviar o e-mail**', 'Rede ou senha. A fila tenta de novo a cada 3 minutos e, na 3ª falha, move a mensagem para `fila-email-dlq`', 'Corrigir a causa. O pedido e o aviso na tela não são afetados'],
  ], [27, 38, 35]),
  espaco(),
  caixa('atencao', 'Cuidados com o e-mail', [
    '**Senha de app:** fica só no `.env`, que o git ignora. Nunca em mensagens, prints ou no repositório.',
    '**Depois da apresentação:** revogue a senha de app na conta Google, ou apague `SMTP_PASSWORD` do `.env` e rode o `provisionar.py` de novo.',
    '**Rede da apresentação:** o e-mail sai pela rede da sala, então rode o teste antes da aula.',
  ]),
  espaco(),
  p('A mensagem publicada no SNS é um JSON como este:'),
  codigo(`{
  "pedidoId": "552637DF",
  "visitanteId": "v-3f9a1c2e",
  "criadoEm": "2026-11-30T14:05:12+00:00",
  "itens": [{"nome": "Wado Ichimonji do Zoro", "quantidade": 1}],
  "total": "R$ 4,7 tri",
  "tipo": "PEDIDO_CONFIRMADO",
  "mensagem": "Arrematação 552637DF confirmada. Total de R$ 4,7 tri."
}`),
  espaco(),
  h2('Limitações e melhorias'),
  p('É importante falar das limitações com franqueza. Elas mostram que entendemos onde o protótipo difere de um sistema de produção.'),
  tabela(['Limitação atual', 'O que faríamos em produção'], [
    ['Sem login: o visitante é anônimo e a API confia no `visitanteId` enviado', 'Autenticação com **Amazon Cognito** e validação do token na API'],
    ['Não há pagamento', 'Integração com um meio de pagamento e novo estado no pedido'],
    ['As DLQs não têm quem as observe', 'Alarme no **CloudWatch** e rotina para reprocessar as mensagens'],
    ['Se o envio à fila falhar depois da reserva, o estoque fica preso', '**DynamoDB Streams** para levar todo pedido gravado até a fila'],
    ['O site pergunta de 2 em 2 segundos (polling)', 'Atualização por **WebSocket** (API Gateway WebSocket)'],
    ['A role das Lambdas não tem permissões definidas (o LocalStack não exige) e o CORS é aberto', 'Uma role **IAM** por função, com o mínimo necessário, e CORS restrito ao site'],
    ['Infraestrutura criada por script próprio', '**CloudFormation** ou **Terraform**'],
    ['Imagens enviadas pelo script', 'Cadastro de peças com **URL pré-assinada** do S3'],
    ['LocalStack não é 100% igual à AWS', 'Validar em uma conta AWS real antes de ir ao ar'],
  ], [48, 52]),
  espaco(),
  h2('Demonstração'),
  caixa('demo', 'O que mostrar', [
    '1. Arrematar uma peça e ficar na tela de Arrematações: a barra avança de “Em fila” para “Processando” e “Notificada”.',
    '2. Mostrar o aviso que aparece ao lado e o aviso flutuante.',
    '3. Abrir a caixa de entrada definida em `EMAIL_DESTINO` (olhar também o spam) e mostrar o e-mail recebido. Se o e-mail estiver desligado, pular este passo.',
  ]),
  espaco(),
  caixa('roteiro', 'O que dizer', [
    '“Quando o cliente arremata, a API responde rápido e o resto continua em segundo plano. É o que chamamos de processamento assíncrono.”',
    '“A fila SQS guarda a mensagem do pedido até a função de processamento tratar. Se falhar 3 vezes, a mensagem vai para uma fila de mensagens mortas, para investigar.”',
    '“O SNS deixa uma cópia do aviso em duas filas, e cada função consome a sua: uma grava na tela e outra manda o e-mail.”',
    '“Se o e-mail falhar, o sistema tenta de novo e, depois de 3 falhas, guarda a mensagem numa fila de mensagens mortas, sem afetar o resto.”',
    '“Sabemos das limitações, como a falta de login. Em produção usaríamos o Cognito e outras proteções.”',
  ]),
  ...perguntas([
    ['Por que usar uma fila em vez de fazer tudo na hora?', 'Para responder rápido ao cliente e separar as etapas. Se o processamento falhar ou atrasar, o pedido não se perde e o cliente não fica esperando.'],
    ['Qual a diferença entre SQS e SNS?', 'O SQS é uma fila: a mensagem espera até um consumidor tratar. O SNS publica para vários assinantes ao mesmo tempo. Usamos o SNS para distribuir o aviso e o SQS para guardar o trabalho de cada consumidor.'],
    ['Por que colocar filas entre o SNS e as Lambdas?', 'Para cada aviso ter onde esperar e ser tentado de novo se falhar, sem um consumidor atrapalhar o outro. É o padrão fan-out recomendado pela AWS.'],
    ['O que é a DLQ?', 'É uma fila para mensagens que falharam várias vezes (3 no nosso caso). Cada uma das três filas tem a sua. Evita travar a fila principal e guarda as mensagens para análise.'],
    ['E se a mesma mensagem chegar duas vezes?', 'A `processar_pedido` ignora pedidos já CONFIRMADOS, e a `registrar_notificacao` usa uma chave que vem do pedido, então uma repetição não duplica o aviso. Isso se chama idempotência.'],
    ['Por que o e-mail é enviado por SMTP?', 'Porque, no plano gratuito do LocalStack, a assinatura de e-mail do SNS não entrega mensagens. Na AWS real usaríamos o SNS ou o SES. A Lambda de e-mail é opcional e não afeta o restante.'],
    ['Que conta envia o e-mail e como ela foi configurada?', 'Uma conta Gmail criada só para o projeto, com verificação em duas etapas e uma senha de app, que dá acesso apenas ao envio de e-mail e pode ser revogada. As credenciais ficam no `.env`, fora do GitHub, e só a Lambda `enviar_email` as recebe.'],
    ['E se o e-mail não chegar na hora da apresentação?', 'O sistema não depende dele. O aviso na tela vem do mesmo tópico SNS, por outra fila, e continua funcionando. A falha no e-mail não afeta o pedido.'],
  ]),
)

// ===== ANEXOS
add(
  h1('Anexo A. Quem fala com quem'),
  p('Esta tabela resume **toda a comunicação** do sistema, na ordem em que acontece. É a resposta direta ao pedido da atividade de explicar como as partes se comunicam.'),
  tabela(['De', 'Para', 'Como', 'Finalidade'], [
    ['Site (navegador)', 'API Gateway', 'HTTP, requisições REST (JSON)', 'Pedir produtos, bolsa, pedidos e avisos'],
    ['API Gateway', 'Lambdas da API', 'Chamada de função (proxy)', 'Executar a regra da rota pedida'],
    ['Lambdas da API', 'DynamoDB', 'SDK (boto3)', 'Ler e gravar produtos, bolsas e pedidos'],
    ['`criar_pedido`', 'DynamoDB', 'Transação condicional', 'Reservar o estoque de forma atômica'],
    ['`criar_pedido`', '`fila-pedidos`', 'Enviar mensagem', 'Pedir o processamento em segundo plano'],
    ['`fila-pedidos`', '`processar_pedido`', 'Gatilho automático', 'Entregar a mensagem do pedido'],
    ['`processar_pedido`', 'DynamoDB', 'Atualização condicional', 'Mudar o status do pedido'],
    ['`processar_pedido`', 'Tópico SNS', 'Publicar mensagem', 'Avisar que o pedido foi tratado'],
    ['Tópico SNS', '`fila-notificacoes` e `fila-email`', 'Assinatura (fan-out)', 'Deixar uma cópia do aviso em cada fila'],
    ['`fila-notificacoes`', '`registrar_notificacao`', 'Gatilho automático', 'Entregar o aviso para ser gravado'],
    ['`fila-email`', '`enviar_email`', 'Gatilho automático', 'Entregar o aviso para ser enviado'],
    ['`registrar_notificacao`', 'DynamoDB', 'SDK (boto3)', 'Gravar o aviso para o site mostrar'],
    ['`enviar_email`', 'Servidor SMTP', 'SMTP com TLS', 'Enviar o e-mail ao destinatário configurado (opcional)'],
    ['Navegador', 'S3', 'HTTP, só leitura', 'Baixar as imagens das peças'],
    ['Cada fila', 'Sua DLQ', 'Após 3 falhas', 'Guardar mensagens que não puderam ser tratadas'],
  ], [19, 22, 26, 33]),

  h1('Anexo B. Glossário'),
  tabela(['Termo', 'Significado simples'], [
    ['**API**', 'Conjunto de pedidos que um programa aceita receber de outro'],
    ['**API Gateway**', 'Serviço da AWS que recebe os pedidos da API e os encaminha'],
    ['**Assíncrono**', 'Responde logo e termina o trabalho depois'],
    ['**AWS**', 'A nuvem da Amazon, com centenas de serviços'],
    ['**boto3**', 'Biblioteca em Python para usar os serviços da AWS'],
    ['**Bucket**', 'Contêiner de objetos no S3, parecido com uma pasta de topo'],
    ['**Cold start**', 'Demora da primeira chamada de uma Lambda, enquanto o container sobe'],
    ['**Container**', 'Caixa isolada que leva um programa e tudo o que ele precisa'],
    ['**CORS**', 'Regra do navegador que exige autorização para um site falar com outra API'],
    ['**DLQ**', 'Fila de mensagens mortas: guarda o que falhou várias vezes'],
    ['**Docker / Compose**', 'Ferramenta de containers e arquivo que liga vários deles'],
    ['**DynamoDB**', 'Banco de dados NoSQL gerenciado da AWS'],
    ['**Evento**', 'Algo que aciona uma função (um pedido, uma mensagem...)'],
    ['**Fan-out**', 'Uma mensagem entregue a vários destinos (o SNS deixando o aviso em duas filas)'],
    ['**Gatilho**', 'O que aciona uma Lambda (API, fila ou tópico)'],
    ['**GSI**', 'Índice que permite consultar o DynamoDB por outra chave'],
    ['**Handler**', 'A função principal de uma Lambda, que recebe o evento'],
    ['**HTTP / HTTPS**', 'Protocolo da web (o “S” é a versão criptografada)'],
    ['**Idempotência**', 'Repetir uma operação não muda o resultado além da primeira vez'],
    ['**Infraestrutura como código**', 'Criar os recursos por script, e não clicando em telas'],
    ['**JSON**', 'Formato de texto para trocar dados entre programas'],
    ['**Lambda**', 'Serviço que executa funções só quando são chamadas'],
    ['**LocalStack**', 'Simulador de serviços da AWS que roda no computador'],
    ['**NoSQL**', 'Banco que não usa tabelas relacionadas por JOIN'],
    ['**Objeto (S3)**', 'Um arquivo guardado no S3, identificado por uma chave'],
    ['**Polling**', 'Perguntar repetidamente se há novidade (a cada 2 s no site)'],
    ['**Provisionar**', 'Criar e configurar os recursos de que o sistema precisa'],
    ['**Publicar / assinar**', 'Modelo em que alguém publica e os assinantes recebem'],
    ['**REST**', 'Estilo de API que usa verbos HTTP e endereços de recursos'],
    ['**Senha de app**', 'Senha gerada pela conta Google só para um programa, que pode ser revogada sem trocar a senha da conta'],
    ['**Serverless**', 'Usar a nuvem sem administrar servidores'],
    ['**SMTP**', 'Protocolo usado para enviar e-mail'],
    ['**SNS**', 'Serviço de avisos (tópicos com vários assinantes)'],
    ['**SQS**', 'Serviço de filas de mensagens'],
    ['**Status code**', 'Número que a API devolve (200, 404, 409...) dizendo o que ocorreu'],
    ['**Transação**', 'Conjunto de operações que acontecem todas juntas ou nenhuma'],
    ['**Visibilidade (SQS)**', 'Tempo em que a mensagem fica escondida enquanto é tratada'],
  ], [28, 72], true),

  h1('Anexo C. Como rodar o projeto'),
  ...numerada([
    'Instale o **Docker Desktop**, o **Python 3.12** e o **Node 22**, e crie uma conta gratuita no LocalStack para obter o token.',
    'Copie `.env.example` para `.env` e cole o `LOCALSTACK_AUTH_TOKEN`.',
    'Suba o LocalStack: `docker compose up -d`.',
    'Crie o ambiente Python e instale: `python -m venv .venv`, depois `.venv\\Scripts\\pip install -r infra\\requirements.txt`.',
    'Crie toda a infraestrutura: `.venv\\Scripts\\python infra\\provisionar.py`.',
    'Opcional, e-mail real: preencha `SMTP_USER`, `SMTP_PASSWORD` e `EMAIL_DESTINO` no `.env`, confira com `.venv/Scripts/python infra/testar_email.py` e rode o `provisionar.py` de novo (Parte 4 explica cada campo).',
    'Rode o site: `cd frontend`, `npm install` e `npm run dev`. Abra `http://localhost:5173`.',
  ]),

  h1('Anexo D. Mapa dos arquivos do projeto', false),
  codigo(`mercado-reliquias/
  assets/produtos/        catalogo.json e as imagens das peças
  docs/                   esta documentação
  frontend/               o site em React (Vite)
    src/App.jsx           lógica principal e telas
    src/componentes/      Acervo, Bolsa, Arrematações, navegação
  infra/provisionar.py    cria toda a infraestrutura no LocalStack
  infra/testar_email.py   testa o envio de e-mail com as credenciais do .env
  lambdas/                uma pasta por função (handler.py)
    _comum/comum.py       código compartilhado (CORS, erros)
  docker-compose.yml      sobe o LocalStack no computador
  README.md               guia de uso do repositório`),

  h1('Anexo E. Perguntas para o grupo todo', false),
  ...perguntas([
    ['Qual é a arquitetura em poucas palavras?', 'Um site em React chama um API Gateway, que aciona funções Lambda. Elas usam DynamoDB para os dados e S3 para as imagens. O pedido segue por uma fila SQS e um tópico SNS avisa o cliente. Tudo roda no LocalStack, dentro do Docker.'],
    ['Por que essa arquitetura é boa para uma loja?', 'Escala sozinha nos picos, cobra só pelo uso, separa responsabilidades e evita que uma etapa lenta atrase o cliente.'],
    ['O que cada integrante apresentou?', 'Parte 1: o ambiente. Parte 2: a porta de entrada e as regras. Parte 3: os dados e os arquivos. Parte 4: as mensagens e os avisos.'],
    ['Qual foi a decisão técnica mais importante?', 'A reserva atômica do estoque no DynamoDB, que impede vender a mesma peça única duas vezes, e o processamento assíncrono com fila e tópico.'],
    ['O que vocês aprenderam?', 'A pensar em serviços pequenos que se comunicam por eventos, a modelar dados pelas consultas e a automatizar a criação da infraestrutura.'],
    ['Quais são as limitações?', 'Sem login, sem pagamento, LocalStack no lugar da AWS real e permissões simplificadas. Em produção isso mudaria.'],
  ]),
)

// ------------------------------------------------------------------ documento
const estiloH = (tam, cor, antes, depois) => ({ run: { font: 'Calibri', size: tam, bold: true, color: cor }, paragraph: { spacing: { before: antes, after: depois }, keepNext: true, keepLines: true } })
const doc = new Document({
  creator: 'Grupo Mercado de Relíquias', title: 'Mercado de Relíquias: documentação', description: 'Documentação da arquitetura e do funcionamento',
  styles: {
    default: { document: { run: { font: 'Calibri', size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...estiloH(40, VIOLETA, 0, 200), paragraph: { spacing: { before: 0, after: 200 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...estiloH(28, ROXO, 280, 120), paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: 'TOC1', name: 'toc 1', basedOn: 'Normal', next: 'Normal', run: { size: 21, bold: true }, paragraph: { spacing: { before: 90, after: 20 } } },
      { id: 'TOC2', name: 'toc 2', basedOn: 'Normal', next: 'Normal', run: { size: 19 }, paragraph: { spacing: { before: 0, after: 0 }, indent: { left: 260 } } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...estiloH(24, '1f2937', 200, 80), paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: 'marcadores', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }, { level: 1, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1000, hanging: 270 } } } }] },
    ...listas.map((ref) => ({ reference: ref, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 340 } } } }] })),
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } }, titlePage: true },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Mercado de Relíquias  |  Documentação', size: 18, color: '6b7280' })] })] }), first: new Header({ children: [new Paragraph({ children: [] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Página ', size: 18, color: '6b7280' }), new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '6b7280' }), new TextRun({ text: ' de ', size: 18, color: '6b7280' }), new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '6b7280' })] })] }), first: new Footer({ children: [new Paragraph({ children: [] })] }) },
    children: C,
  }],
})
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(process.argv[2] || 'saida.docx', b); console.log('docx gerado:', process.argv[2], Math.round(b.length / 1024) + ' KB,', C.length, 'blocos,', nFig, 'figuras') })
