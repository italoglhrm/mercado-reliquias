"""Consumidora da fila 'fila-notificacoes', que assina o tópico SNS: guarda o aviso para o site exibir.

Se algo falhar, o erro sobe e a SQS entrega a mensagem de novo; na 3ª falha ela vai para a DLQ.
"""
import json

from comum import tabela


def handler(evento, contexto):
    notificacoes = tabela("Notificacoes")
    for registro in evento["Records"]:
        # Entrega "crua" do SNS (raw message delivery): o corpo da mensagem é o próprio JSON publicado.
        dados = json.loads(registro["body"])
        notificacoes.put_item(
            Item={
                "visitanteId": dados["visitanteId"],
                # Idempotência: a chave vem do pedido, e não do relógio. Uma entrega repetida regrava o mesmo aviso.
                "criadoEm": dados["criadoEm"],
                "pedidoId": dados["pedidoId"],
                "tipo": dados["tipo"],
                "mensagem": dados["mensagem"],
            }
        )
    return {"registradas": len(evento["Records"])}
