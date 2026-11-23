"""Utilitários compartilhados por todas as Lambdas (empacotado junto de cada função)."""
import json
import os
from decimal import Decimal
from functools import wraps

import boto3

REGIAO = "us-east-1"


def _endpoint():
    # Dentro do container da Lambda o LocalStack injeta AWS_ENDPOINT_URL.
    return os.environ.get("AWS_ENDPOINT_URL") or "http://{}:4566".format(
        os.environ.get("LOCALSTACK_HOSTNAME", "localhost")
    )


def _config():
    return dict(
        endpoint_url=_endpoint(),
        region_name=REGIAO,
        aws_access_key_id="test",
        aws_secret_access_key="test",
    )


def cliente(servico):
    return boto3.client(servico, **_config())


def tabela(nome):
    return boto3.resource("dynamodb", **_config()).Table(nome)


def url_imagem(produto):
    base = os.environ.get("S3_URL_PUBLICA", "http://localhost:4566")
    bucket = os.environ.get("BUCKET_IMAGENS", "ecommerce-anime-imagens")
    return "{}/{}/produtos/{}".format(base, bucket, produto["imagem"])


CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Content-Type": "application/json",
}


class _Codificador(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, Decimal):
            return int(o) if o == o.to_integral_value() else float(o)
        return super().default(o)


def resposta(status, corpo):
    return {
        "statusCode": status,
        "headers": CORS,
        "body": json.dumps(corpo, cls=_Codificador, ensure_ascii=False),
    }


def corpo_json(evento):
    bruto = evento.get("body") or "{}"
    try:
        return json.loads(bruto)
    except ValueError:
        return {}


class ErroHttp(Exception):
    def __init__(self, status, mensagem):
        super().__init__(mensagem)
        self.status = status
        self.mensagem = mensagem


def api(funcao):
    """Decorator das Lambdas ligadas ao API Gateway: CORS, OPTIONS e erros padronizados."""

    @wraps(funcao)
    def interna(evento, contexto):
        if evento.get("httpMethod") == "OPTIONS":
            return resposta(200, {})
        try:
            return funcao(evento, contexto)
        except ErroHttp as erro:
            return resposta(erro.status, {"erro": erro.mensagem})
        except Exception as erro:  # noqa: BLE001 - devolve 500 em vez de quebrar a demo
            print("ERRO:", repr(erro))
            return resposta(500, {"erro": "Erro interno", "detalhe": str(erro)})

    return interna


# --------------------------------------------------------------------------- visitante
def identificar_visitante(evento, informado=None):
    """Sem login: cada aba do navegador é um visitante anônimo e informa o próprio visitanteId."""
    if not informado:
        raise ErroHttp(400, "visitanteId é obrigatório.")
    return {"id": informado, "email": None}
