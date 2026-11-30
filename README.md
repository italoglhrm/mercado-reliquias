# Mercado de Relíquias: e-commerce serverless (AWS no LocalStack)

Protótipo da atividade de Computação em Nuvem: loja de artigos raros de anime usando
**API Gateway, Lambda, DynamoDB, S3, SQS e SNS**, executados localmente no LocalStack.

## Como rodar

Pré-requisitos: Docker Desktop, Python 3.12, Node 22 e uma conta gratuita no LocalStack (token).

```powershell
# 1. Token do LocalStack
Copy-Item .env.example .env        # edite o .env e cole o LOCALSTACK_AUTH_TOKEN

# 2. Sobe o LocalStack
docker compose up -d

# 3. Cria toda a infraestrutura (S3, DynamoDB, SQS/SNS, Lambdas, API Gateway)
python -m venv .venv
.\.venv\Scripts\pip install -r infra\requirements.txt
.\.venv\Scripts\python infra\provisionar.py

# 4. Frontend
cd frontend
npm install
npm run dev                         # http://localhost:5173
```

Repetir a demo do zero (estoque, pedidos e notificações): `.\.venv\Scripts\python infra\provisionar.py --dados`

Antes de apresentar (ou depois de ~10 min parado, quando o LocalStack desliga as Lambdas ociosas), aqueça as funções para a primeira abertura da loja não demorar: `.\.venv\Scripts\python infra\provisionar.py --aquecer`

## Publicar (VM + Vercel)

O backend roda numa VM com Docker e o site na Vercel. O passo a passo, o script `deploy/subir.sh` e as regras de
segurança estão em [`deploy/LEIAME.md`](deploy/LEIAME.md).

## Catálogo e imagens

Os itens ficam em `assets/produtos/catalogo.json`. Cada item tem `id`, `nome`, `obra`, `descricao`, `preco` (em reais,
número inteiro, ex.: `84000000000000`), `estoque` e, opcionalmente, `kanji` e `cores` (arte provisória) e o enquadramento da imagem:
`ajuste` (`cover` corta para preencher o slot; `contain` mostra a imagem inteira), `foco` (ponto de interesse do corte, ex.: `"50% 40%"`)
e `fundo` (cor atrás da imagem, ex.: `"#ffffff"` para fotos com fundo branco).
`brilho` (cor do brilho em volta de imagens com fundo transparente, ex.: `"#c4b5fd"`; ajuda peças escuras a aparecerem no fundo escuro).

- **Imagem de cada item:** salve em `assets/produtos/` com o `id` do item como nome (`esferas-do-dragao.png`, `.jpg`
  ou `.webp`). Recomendado: 1000×800 px ou maior, no máximo ~1 MB. Sem imagem, a loja usa um degradê com kanji.
- **Aplicar mudanças** (itens, preços, estoque, imagens): `.\.venv\Scripts\python infra\provisionar.py --dados`.
  Itens removidos do JSON saem do acervo.
- **Preços na tela:** a partir de 1 milhão aparecem abreviados (`R$ 780 mi`, `R$ 4,2 bi`, `R$ 84 tri`); o valor completo aparece na
  ficha da peça e ao passar o mouse sobre o preço. Os valores são fictícios.

## Avisos e e-mail

Quando um pedido é processado, a Lambda consumidora publica no tópico SNS, e o tópico deixa uma cópia da mensagem em
duas filas SQS (padrão fan-out). A Lambda `registrar_notificacao` consome `fila-notificacoes` e grava o aviso mostrado na
tela; `enviar_email` consome `fila-email` e envia o e-mail (opcional). Cada fila tem a sua DLQ: uma falha no e-mail é
tentada de novo sem afetar o aviso na tela.

Para ligar o e-mail real, preencha no `.env` (que não vai para o git) `SMTP_USER`, `SMTP_PASSWORD` (senha de app do
Gmail, as 16 letras sem espaços) e `EMAIL_DESTINO`, confira com `python infra/testar_email.py` (envia um e-mail de exemplo
e diz o que verificar se falhar) e rode `provisionar.py` de novo. As credenciais chegam só à Lambda `enviar_email`. Sem essas
variáveis o e-mail fica desligado e o restante funciona normalmente. O LocalStack não entrega e-mail pela assinatura
`email` do SNS, por isso o envio é feito por SMTP dentro da Lambda.

## Rotas da API

| Método | Rota | Lambda |
|---|---|---|
| GET | `/produtos` | listar_produtos |
| POST | `/carrinho` | adicionar_carrinho |
| GET | `/carrinho/{visitanteId}` | consultar_carrinho |
| POST | `/pedidos` | criar_pedido |
| GET | `/pedidos?visitanteId=` | listar_pedidos |
| GET | `/pedidos/{id}` | consultar_pedido |
| GET | `/notificacoes/{visitanteId}` | listar_notificacoes |

Além das rotas, três Lambdas consomem filas: `processar_pedido` (`fila-pedidos`), `registrar_notificacao`
(`fila-notificacoes`) e `enviar_email` (`fila-email`).

## Fluxo de uma compra

1. React → **API Gateway** → Lambda `criar_pedido`.
2. A Lambda lê o carrinho, valida os produtos, calcula o total e **reserva o estoque de forma atômica** (transação
   condicional no DynamoDB: sem estoque, o pedido recebe `ESGOTADO`).
3. Grava o pedido no **DynamoDB** (`RECEBIDO`) e envia a mensagem para a fila **SQS** `fila-pedidos`; responde 202.
4. A Lambda `processar_pedido` (gatilho da fila) muda o status para `PROCESSANDO`, publica no **SNS** e confirma
   (`CONFIRMADO`).
5. O tópico SNS entrega uma cópia em `fila-notificacoes` e outra em `fila-email`. As Lambdas `registrar_notificacao`
   (grava o aviso mostrado na tela) e `enviar_email` consomem cada uma a sua fila.
6. Em qualquer das três filas, a mensagem que falha 3 vezes vai para a DLQ correspondente (`<fila>-dlq`).

Imagens dos produtos ficam no **S3** (`ecommerce-anime-imagens`); o DynamoDB guarda só o nome do arquivo.

## Demo sugerida (disputa pelo último item)

Não há login: cada aba do navegador é um visitante anônimo, com bolsa e arrematações próprias. Abra a loja em duas
abas, ponha a **Wado Ichimonji do Zoro** (estoque 1) na bolsa nas duas e arremate quase ao mesmo tempo: uma arrematação vira
`CONFIRMADO` e a outra `ESGOTADO`, com aviso em tela. Antes de repetir a demo, rode `provisionar.py --dados`.
