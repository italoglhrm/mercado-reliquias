"""Assinante do tópico SNS que envia o aviso do pedido por e-mail de verdade (SMTP).

As credenciais chegam por variáveis de ambiente (vindas do arquivo .env na hora do provisionamento).
Sem SMTP configurado, a função não faz nada e a loja continua funcionando normalmente.
"""
import json
import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr
from html import escape

NOME_LOJA = "Mercado de Relíquias"


def _config():
    cfg = {k: os.environ.get(k, "").strip() for k in ("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_DESTINO")}
    if not all(cfg[k] for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_DESTINO")):
        return None
    cfg["SMTP_PORT"] = int(cfg["SMTP_PORT"] or 587)
    return cfg


def _pecas(n):
    return "{} {}".format(n, "peça" if n == 1 else "peças")


def montar(dados):
    """Devolve (assunto, texto, html) a partir da mensagem publicada pela Lambda consumidora."""
    confirmada = dados.get("tipo") == "PEDIDO_CONFIRMADO"
    pedido = dados.get("pedidoId", "")
    itens = dados.get("itens") or []
    total = dados.get("total", "")
    mensagem = dados.get("mensagem", "")
    assunto = "{}: arrematação {} {}".format(NOME_LOJA, pedido, "confirmada" if confirmada else "não confirmada")

    linhas_texto = "\n".join("- {}, {}".format(i["nome"], _pecas(i["quantidade"])) for i in itens)
    texto = "{}\n\n{}\n\nTotal: {}\n\n{}\n".format(mensagem, linhas_texto, total, NOME_LOJA)

    cor_titulo = "#5eead4" if confirmada else "#fb7185"
    titulo = "Arrematação confirmada" if confirmada else "Lote esgotado"
    linhas_html = "".join(
        '<tr><td style="padding:6px 0;color:#efe9ff;font-size:15px">{}</td>'
        '<td align="right" style="padding:6px 0;color:#9a92b8;font-size:14px;white-space:nowrap">{}</td></tr>'.format(
            escape(i["nome"]), escape(_pecas(i["quantidade"])))
        for i in itens
    )
    html = (
        '<div style="background:#0b0816;padding:32px 12px;font-family:Georgia,\'Times New Roman\',serif">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        'style="max-width:560px;margin:0 auto;background:#130f24;border-radius:6px">'
        '<tr><td style="padding:28px 32px 8px;color:#b39dfa;font-size:15px;letter-spacing:.04em">{loja}</td></tr>'
        '<tr><td style="padding:0 32px;color:{cor};font-size:28px;font-weight:bold">{titulo}</td></tr>'
        '<tr><td style="padding:6px 32px 18px;color:#9a92b8;font-size:14px;font-family:Arial,sans-serif">'
        'Arrematação #{pedido}</td></tr>'
        '<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        'style="font-family:Arial,sans-serif">{linhas}</table></td></tr>'
        '<tr><td style="padding:18px 32px 6px;border-top:0">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
        '<td style="color:#efe9ff;font-family:Arial,sans-serif;font-size:15px">Total</td>'
        '<td align="right" style="color:#ffd23f;font-size:26px;font-weight:bold">{total}</td></tr></table></td></tr>'
        '<tr><td style="padding:14px 32px 28px;color:#9a92b8;font-family:Arial,sans-serif;font-size:14px">{mensagem}</td></tr>'
        '</table></div>'
    ).format(loja=escape(NOME_LOJA), cor=cor_titulo, titulo=titulo, pedido=escape(str(pedido)),
             linhas=linhas_html, total=escape(str(total)), mensagem=escape(mensagem))
    return assunto, texto, html


def enviar(cfg, assunto, texto, html):
    msg = EmailMessage()
    msg["Subject"] = assunto
    msg["From"] = formataddr((NOME_LOJA, cfg["SMTP_USER"]))
    msg["To"] = cfg["EMAIL_DESTINO"]
    msg.set_content(texto)
    msg.add_alternative(html, subtype="html")
    contexto = ssl.create_default_context()
    if cfg["SMTP_PORT"] == 465:
        servidor = smtplib.SMTP_SSL(cfg["SMTP_HOST"], 465, timeout=15, context=contexto)
    else:
        servidor = smtplib.SMTP(cfg["SMTP_HOST"], cfg["SMTP_PORT"], timeout=15)
        servidor.starttls(context=contexto)
    with servidor:
        servidor.login(cfg["SMTP_USER"], cfg["SMTP_PASSWORD"])
        servidor.send_message(msg)


def handler(evento, contexto):
    cfg = _config()
    if not cfg:
        print("E-mail não configurado (SMTP_* e EMAIL_DESTINO no .env): nada a enviar.")
        return {"enviados": 0}
    enviados = 0
    for registro in evento.get("Records", []):
        dados = json.loads(registro["Sns"]["Message"])
        assunto, texto, html = montar(dados)
        try:
            enviar(cfg, assunto, texto, html)
            enviados += 1
            print("E-mail enviado: arrematação", dados.get("pedidoId"))
        except Exception as erro:  # noqa: BLE001 - falha de e-mail não pode derrubar o pedido
            print("Falha ao enviar o e-mail:", type(erro).__name__, str(erro)[:200])
    return {"enviados": enviados}
