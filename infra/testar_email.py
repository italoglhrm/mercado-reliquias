"""Envia um e-mail de teste com as credenciais do .env, usando o mesmo código da Lambda enviar_email.

Serve para conferir a conta e a senha de app antes de fazer um pedido de verdade.
Não precisa do LocalStack nem do Docker. Uso, na pasta do projeto:

    python infra/testar_email.py

As variáveis lidas são SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD e EMAIL_DESTINO
(do arquivo .env; variáveis do ambiente têm prioridade). A senha nunca é impressa.
"""
import importlib.util
import os
import smtplib
import socket
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
CHAVES = ("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_DESTINO")


def ler_env(caminho):
    """Lê um arquivo .env simples (CHAVE=valor), sem dependências."""
    valores = {}
    if not caminho.exists():
        return valores
    for linha in caminho.read_text(encoding="utf-8").splitlines():
        linha = linha.strip()
        if not linha or linha.startswith("#") or "=" not in linha:
            continue
        chave, _, valor = linha.partition("=")
        valores[chave.strip()] = valor.strip().strip('"').strip("'")
    return valores


def carregar_handler():
    caminho = RAIZ / "lambdas" / "enviar_email" / "handler.py"
    spec = importlib.util.spec_from_file_location("enviar_email_handler", caminho)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


def main():
    cfg = {**ler_env(RAIZ / ".env"), **{k: os.environ[k] for k in CHAVES if os.environ.get(k)}}
    cfg = {k: cfg.get(k, "").strip() for k in CHAVES}
    cfg["SMTP_HOST"] = cfg["SMTP_HOST"] or "smtp.gmail.com"

    faltando = [k for k in ("SMTP_USER", "SMTP_PASSWORD", "EMAIL_DESTINO") if not cfg[k]]
    if faltando:
        print("[x] Faltam no .env: " + ", ".join(faltando))
        print("    Preencha esses campos e rode de novo.")
        return 1

    if " " in cfg["SMTP_PASSWORD"]:
        print("[!] A senha de app tem espaços. Cole as 16 letras juntas, sem espaços, para evitar erro de login.")

    cfg["SMTP_PORT"] = int(cfg["SMTP_PORT"] or 587)
    handler = carregar_handler()
    dados = {
        "tipo": "PEDIDO_CONFIRMADO",
        "pedidoId": "TESTE",
        "itens": [{"nome": "Esferas do Dragão", "quantidade": 1}],
        "total": "R$ 84 tri",
        "mensagem": "Teste de envio: se você está lendo isto, o e-mail da loja está funcionando.",
    }
    assunto, texto, html = handler.montar(dados)

    print("Enviando de {} para {} via {}:{} ...".format(
        cfg["SMTP_USER"], cfg["EMAIL_DESTINO"], cfg["SMTP_HOST"], cfg["SMTP_PORT"]))
    try:
        handler.enviar(cfg, assunto, texto, html)
    except smtplib.SMTPAuthenticationError:
        print("[x] O servidor recusou o login. Confira:")
        print("    1. A verificação em duas etapas está ativa na conta?")
        print("    2. SMTP_PASSWORD é a SENHA DE APP (16 letras), não a senha normal da conta?")
        print("    3. SMTP_USER é o endereço completo, igual ao da conta que gerou a senha?")
        return 1
    except (socket.timeout, TimeoutError, ConnectionError, OSError) as erro:
        print("[x] Não foi possível conectar ao servidor de e-mail ({}).".format(type(erro).__name__))
        print("    Algumas redes (faculdade, empresa) bloqueiam a saída SMTP. Teste em outra rede, como a do celular.")
        return 1
    except smtplib.SMTPException as erro:
        print("[x] O servidor de e-mail rejeitou o envio: {}".format(type(erro).__name__))
        print("    " + str(erro)[:200])
        return 1

    print("[ok] E-mail enviado. Olhe a caixa de entrada de {} (e o spam).".format(cfg["EMAIL_DESTINO"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
