"""Consumidora da fila 'fila-email', que assina o tópico SNS: envia o aviso do pedido por e-mail (SMTP).

As credenciais chegam por variáveis de ambiente (vindas do arquivo .env na hora do provisionamento).
Sem SMTP configurado, a função não faz nada e a loja continua funcionando normalmente.
Se o envio falhar, o erro sobe e a SQS tenta de novo; na 3ª falha a mensagem vai para a DLQ.
"""
import json
import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr
from html import escape

NOME_LOJA = "Mercado de Relíquias"
SERIFA = "Georgia,'Times New Roman',serif"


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
    # Na confirmação a frase só repetiria o número e o total; no lote esgotado ela traz a informação "nada foi cobrado".
    nota = "" if confirmada else dados.get("mensagem", "")
    titulo = "Arrematação confirmada" if confirmada else "Lote esgotado"
    assunto = "{}: arrematação {} {}".format(NOME_LOJA, pedido, "confirmada" if confirmada else "não confirmada")

    linhas_texto = "\n".join("- {}, {}".format(i["nome"], _pecas(i["quantidade"])) for i in itens)
    texto = "{}\nArrematação #{}\n\n{}\n\nTotal: {}\n".format(titulo, pedido, linhas_texto, total)
    if nota:
        texto += "\n{}\n".format(nota)
    texto += "\n{}\n".format(NOME_LOJA)

    linhas_html = "".join(
        '<tr><td style="padding:14px 0;border-bottom:1px solid #272240;font-size:15px;color:#efe9ff">{}</td>'
        '<td align="right" style="padding:14px 0;border-bottom:1px solid #272240;font-size:14px;color:#8d86a8;'
        'white-space:nowrap">{}</td></tr>'.format(escape(i["nome"]), escape(_pecas(i["quantidade"])))
        for i in itens
    )
    bloco_nota = (
        '<div style="margin-top:28px;font-size:14px;line-height:1.5;color:#a9a3c2">{}</div>'.format(escape(nota))
        if nota else ""
    )
    html = (
        '<div style="background:#0d0a1a;padding:44px 32px;font-family:Arial,Helvetica,sans-serif;color:#efe9ff">'
        '<div style="max-width:480px;margin:0 auto">'
        '<div style="font-family:{serifa};font-size:15px;color:#b39dfa">{loja}</div>'
        '<div style="font-size:13px;color:#8d86a8;margin-top:36px">Arrematação #{pedido}</div>'
        '<div style="font-family:{serifa};font-size:28px;line-height:1.2;margin:6px 0 26px;color:#efe9ff">{titulo}</div>'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #272240">{linhas}</table>'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
        '<td style="padding:18px 0 0;font-size:14px;color:#8d86a8">Total</td>'
        '<td align="right" style="padding:18px 0 0;font-family:{serifa};font-size:22px;color:#ffd23f">{total}</td>'
        '</tr></table>{nota}</div></div>'
    ).format(serifa=SERIFA, loja=escape(NOME_LOJA), pedido=escape(str(pedido)), titulo=titulo,
             linhas=linhas_html, total=escape(str(total)), nota=bloco_nota)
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
        dados = json.loads(registro["body"])
        assunto, texto, html = montar(dados)
        try:
            enviar(cfg, assunto, texto, html)
        except Exception as erro:
            print("Falha ao enviar o e-mail:", type(erro).__name__, str(erro)[:200])
            raise  # devolve a mensagem à fila; o pedido não é afetado, pois o e-mail é uma etapa separada
        enviados += 1
        print("E-mail enviado: arrematação", dados.get("pedidoId"))
    return {"enviados": enviados}
