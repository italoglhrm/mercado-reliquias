"""Lambda consumidora da fila SQS 'fila-pedidos'.

Atualiza o status do pedido no DynamoDB e publica a notificação no tópico SNS.
"""
import json
import os
import time

from botocore.exceptions import ClientError

from comum import cliente, tabela

# Pequena pausa só para a demo: deixa a transição PROCESSANDO -> CONFIRMADO visível na tela.
ATRASO_DEMO_S = float(os.environ.get("ATRASO_DEMO_S", "3"))


def _brl(valor):
    """Valores a partir de 1 milhão saem abreviados (R$ 780 mi, R$ 4,2 bi, R$ 84 tri); abaixo disso, completos."""
    v = float(valor)

    def casas(x):
        return "{:.2f}".format(x).rstrip("0").rstrip(".").replace(".", ",")

    if v >= 1e12:
        return "R$ " + casas(v / 1e12) + " tri"
    if v >= 1e9:
        return "R$ " + casas(v / 1e9) + " bi"
    if v >= 1e6:
        return "R$ " + casas(v / 1e6) + " mi"
    return "R$ " + "{:,.2f}".format(v).replace(",", "X").replace(".", ",").replace("X", ".")


def _publicar(pedido, tipo, mensagem):
    cliente("sns").publish(
        TopicArn=os.environ["TOPICO_ARN"],
        Subject="Pedido {} - {}".format(pedido["id"], tipo),
        Message=json.dumps(
            {
                "pedidoId": pedido["id"],
                "visitanteId": pedido["visitanteId"],
                "criadoEm": pedido["criadoEm"],
                "itens": [{"nome": i["nome"], "quantidade": int(i["quantidade"])} for i in pedido["itens"]],
                "total": _brl(pedido["total"]),
                "tipo": tipo,
                "mensagem": mensagem,
            },
            ensure_ascii=False,
        ),
    )


def handler(evento, contexto):
    pedidos = tabela("Pedidos")
    for registro in evento["Records"]:
        corpo = json.loads(registro["body"])
        pedido = pedidos.get_item(Key={"id": corpo["pedidoId"]}).get("Item")
        if not pedido:
            print("Pedido não encontrado, descartando:", corpo)
            continue

        if pedido["status"] == "ESGOTADO":
            _publicar(
                pedido,
                "PEDIDO_ESGOTADO",
                "Uma peça da arrematação {} esgotou antes da reserva. Nada foi cobrado.".format(pedido["id"]),
            )
            continue

        # Idempotência: a SQS pode entregar a mesma mensagem mais de uma vez. Pedido concluído é ignorado.
        # PROCESSANDO também é aceito, para que uma falha no meio do caminho não deixe o pedido travado.
        try:
            pedidos.update_item(
                Key={"id": pedido["id"]},
                UpdateExpression="SET #s = :novo",
                ConditionExpression="#s IN (:recebido, :novo)",
                ExpressionAttributeNames={"#s": "status"},
                ExpressionAttributeValues={":novo": "PROCESSANDO", ":recebido": "RECEBIDO"},
            )
        except ClientError as erro:
            if erro.response["Error"]["Code"] == "ConditionalCheckFailedException":
                print("Pedido já processado, ignorando:", pedido["id"])
                continue
            raise

        time.sleep(ATRASO_DEMO_S)

        # Publica ANTES de confirmar: se a publicação falhar, o pedido segue em PROCESSANDO,
        # a mensagem volta para a fila e, na 3ª falha, vai para a DLQ.
        _publicar(
            pedido,
            "PEDIDO_CONFIRMADO",
            "Arrematação {} confirmada. Total de {}.".format(pedido["id"], _brl(pedido["total"])),
        )
        pedidos.update_item(
            Key={"id": pedido["id"]},
            UpdateExpression="SET #s = :novo",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":novo": "CONFIRMADO"},
        )
    return {"processados": len(evento["Records"])}
