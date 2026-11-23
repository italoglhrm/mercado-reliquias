# Publicar na máquina virtual (VM) + Vercel

O backend (LocalStack) roda numa VM com Docker. A Vercel hospeda só o site (frontend) e fala com a VM pela internet.

```
Navegador ──> Vercel (site React) ──HTTPS──> VM: Caddy ──> LocalStack (API Gateway, Lambda, DynamoDB, S3, SQS, SNS)
                                                  ▲
                                   provisionar (cria tudo e vigia)
```

O Caddy é a única porta aberta da VM e só deixa passar a API da loja e as imagens dos produtos. O restante do LocalStack
(que não tem senha) fica fechado para a internet.

## 1. A VM

- Linux **Ubuntu 22.04 ou 24.04**, com **2 vCPU e 4 GB de RAM** (mínimo 2 GB), 20 GB de disco e **IP público**.
- No firewall da VM (Security Group, regras de rede...), libere as portas **22** (SSH), **80** e **443**.
- Qualquer provedor serve (AWS, Azure, DigitalOcean, Oracle Cloud etc.). Escolha o que você já tem de crédito.
  Máquinas ARM devem funcionar (todas as imagens são multiplataforma), mas não foram testadas.

## 2. Preparar e subir (uma vez)

Dentro da VM, por SSH:

```bash
# 1) Baixar o código. O repositório é privado: use um token de acesso pessoal do GitHub só de leitura
#    (GitHub > Settings > Developer settings > Fine-grained tokens, só neste repositório).
git clone https://SEU_USUARIO:SEU_TOKEN@github.com/italoglhrm/mercado-reliquias.git
cd mercado-reliquias

# 2) Primeira execução: instala o Docker e cria o arquivo de configuração
bash deploy/subir.sh

# 3) Abra o arquivo, cole o LOCALSTACK_AUTH_TOKEN (e, se quiser, o e-mail) e rode de novo
nano deploy/.env
bash deploy/subir.sh
```

No fim o script mostra a variável que você vai usar na Vercel, algo como:

```
VITE_API_URL=https://203-0-113-5.sslip.io/_aws/execute-api/mercado/dev
```

O endereço `<ip>.sslip.io` aponta sozinho para o IP da VM, então não precisa comprar domínio. Se tiver um domínio próprio,
aponte o DNS para a VM e escreva em `DOMINIO=` no `deploy/.env`.

## 3. Vercel

1. Importe o repositório do GitHub na Vercel.
2. **Root Directory:** `frontend`. A Vercel detecta Vite: build `npm run build`, saída `dist`.
3. Em **Environment Variables**, crie `VITE_API_URL` com o valor que o script mostrou (sem barra no final).
4. Faça o deploy. Se mudar a variável depois, é preciso **fazer um novo deploy** (ela é lida na hora do build).

O endereço da API é fixo (`.../execute-api/mercado/dev`): enquanto o endereço da VM não mudar, a variável fica igual.

## 4. Dia a dia

| O que fazer | Comando (na pasta do projeto, na VM) |
|---|---|
| Atualizar para a última versão do GitHub | `git pull && bash deploy/subir.sh` |
| Ver o que está acontecendo | `docker compose -f deploy/docker-compose.prod.yml logs -f provisionar` |
| Ver os três serviços | `docker compose -f deploy/docker-compose.prod.yml ps` |
| Reiniciar a demo (estoque e pedidos do zero) | `docker compose -f deploy/docker-compose.prod.yml restart localstack` (o `provisionar` recria tudo sozinho em ~1 min) |
| Desligar tudo | `docker compose -f deploy/docker-compose.prod.yml down` |

- Se o LocalStack reiniciar (ou a VM reiniciar), o container `provisionar` percebe que a API sumiu e **cria tudo de novo
  sozinho**. Os dados voltam ao estado inicial (estoque cheio, sem pedidos).
- Para economizar, **desligue a VM** (pelo painel do provedor) quando não precisar. Ao ligar de novo, os containers sobem
  sozinhos e a loja volta em 1 a 2 minutos. O IP público pode mudar em alguns provedores: se mudar, rode
  `bash deploy/subir.sh` de novo e atualize a variável na Vercel.

## 5. Se algo der errado

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| O script termina com "A loja ainda não respondeu" | Portas 80/443 fechadas, ou o LocalStack ainda subindo | Confira o firewall; veja `logs localstack provisionar caddy` |
| Erro de certificado no navegador | Portas 80/443 não alcançáveis de fora (a Let's Encrypt não consegue validar) | Libere as portas e espere 1 minuto |
| `A API não respondeu` no site da Vercel | `VITE_API_URL` errada ou sem novo deploy | Confira o valor, sem barra no final, e refaça o deploy |
| Catálogo aparece, mas sem imagens | O navegador não alcança `https://<endereço>/ecommerce-anime-imagens/...` | Abra uma imagem direto no navegador para ver o erro |
| `LOCALSTACK_AUTH_TOKEN` rejeitado | Token errado ou expirado | Gere outro em app.localstack.cloud e rode `bash deploy/subir.sh` |
| E-mail não chega | SMTP bloqueado na rede da VM, ou senha de app errada | Veja `logs localstack` procurando "enviar_email"; os avisos na tela continuam funcionando |

## 6. Segurança e limites

- **Segredos** (token do LocalStack, senha de app do Gmail) ficam só no `deploy/.env` da VM, que o git ignora.
- **Não exponha o LocalStack direto na internet.** Ele aceita qualquer pedido, sem senha. O arquivo `deploy/Caddyfile`
  é a trava: só libera a API e as imagens (somente leitura). Qualquer outra rota recebe 404.
- Qualquer pessoa com o link pode fazer pedidos de teste. Os dados são fictícios e voltam ao normal ao reiniciar.
- O plano gratuito do LocalStack (Hobby) é para uso não comercial e educacional.
- Esta é uma demonstração acadêmica: não há login e o LocalStack não substitui a AWS de verdade em produção.
