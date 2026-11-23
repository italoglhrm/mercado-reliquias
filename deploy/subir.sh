#!/usr/bin/env bash
# Sobe o Mercado de Relíquias numa VM Linux (Ubuntu ou Debian).
# Uso, dentro da pasta do projeto:   bash deploy/subir.sh
# Pode rodar de novo à vontade: atualiza e reinicia o que for preciso.
set -euo pipefail
cd "$(dirname "$0")/.."

ARQ_ENV="deploy/.env"
COMPOSE=(docker compose -f deploy/docker-compose.prod.yml --env-file "$ARQ_ENV")

echo "==> 1/5 Docker"
if ! command -v docker >/dev/null 2>&1; then
  echo "Docker não encontrado. Instalando (pode pedir a senha do sudo)..."
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER" || true
fi
if ! docker info >/dev/null 2>&1; then
  # Na primeira instalação o grupo "docker" ainda não vale nesta sessão: usa sudo.
  COMPOSE=(sudo docker compose -f deploy/docker-compose.prod.yml --env-file "$ARQ_ENV")
fi

echo "==> 2/5 Arquivo de configuração"
if [ ! -f "$ARQ_ENV" ]; then
  cp deploy/.env.prod.example "$ARQ_ENV"
  echo
  echo "Criei $ARQ_ENV. Abra o arquivo, cole o LOCALSTACK_AUTH_TOKEN (e, se quiser, os dados do e-mail)"
  echo "e rode este script de novo:   nano $ARQ_ENV   &&   bash deploy/subir.sh"
  exit 0
fi
set -a; . "$ARQ_ENV"; set +a
if [ -z "${LOCALSTACK_AUTH_TOKEN:-}" ] || [[ "$LOCALSTACK_AUTH_TOKEN" == *COLE-SEU-TOKEN* ]]; then
  echo "Falta o LOCALSTACK_AUTH_TOKEN em $ARQ_ENV." >&2; exit 1
fi

echo "==> 3/5 Endereço público"
if [ -z "${DOMINIO:-}" ]; then
  IP="$(curl -4 -fsS https://api.ipify.org)"
  DOMINIO="${IP//./-}.sslip.io"          # ex.: 203-0-113-5.sslip.io aponta sozinho para 203.0.113.5
  if grep -q '^DOMINIO=' "$ARQ_ENV"; then sed -i "s|^DOMINIO=.*|DOMINIO=$DOMINIO|" "$ARQ_ENV"; else echo "DOMINIO=$DOMINIO" >> "$ARQ_ENV"; fi
  echo "Sem domínio próprio: usando $DOMINIO (IP da VM: $IP)"
else
  echo "Domínio: $DOMINIO"
fi

echo "==> 4/5 Subindo os containers (a primeira vez baixa as imagens e leva alguns minutos)"
"${COMPOSE[@]}" up -d --build

echo "==> 5/5 Esperando a loja responder em https://$DOMINIO ..."
URL_API="https://$DOMINIO/_aws/execute-api/mercado/dev"
for i in $(seq 1 90); do
  if curl -fsS -m 10 "$URL_API/produtos" -o /dev/null 2>/dev/null; then
    echo
    echo "Pronto! A API está no ar."
    echo
    echo "  Teste no navegador:  $URL_API/produtos"
    echo
    echo "  Na Vercel, crie esta variável de ambiente e faça o deploy:"
    echo "      VITE_API_URL=$URL_API"
    echo
    echo "  Acompanhar:   ${COMPOSE[*]} logs -f provisionar"
    exit 0
  fi
  printf '.'; sleep 5
done
echo
echo "A loja ainda não respondeu depois de 7 minutos. Veja os logs:" >&2
echo "  ${COMPOSE[*]} logs --tail=80 localstack provisionar caddy" >&2
exit 1
