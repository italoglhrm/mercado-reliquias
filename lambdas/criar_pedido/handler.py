import json
import os
import uuid
from datetime import datetime, timezone

from boto3.dynamodb.conditions import Key

from comum import ErroHttp, api, cliente, corpo_json, resposta, tabela, usuario_logado


@api
def handler(evento, contexto):
    usuario = usuario_logado(evento, corpo_json(evento).get("usuarioId"))
    usuario_id = usuario["id"]

    # 1. Recupera os itens do carrinho
    carrinho = tabela("Carrinhos").query(KeyConditionExpression=Key("usuarioId").eq(usuario_id))["Items"]
    if not carrinho:
        raise ErroHttp(400, "O carrinho está vazio.")

    # 2. Valida os produtos e 3. calcula o total
    produtos = tabela("Produtos")
    itens_pedido = []
    total = 0
    for linha in carrinho:
        produto = produtos.get_item(Key={"id": linha["produtoId"]}).get("Item")
        if not produto:
            raise ErroHttp(404, "Produto {} não existe mais.".format(linha["produtoId"]))
        quantidade = int(linha["quantidade"])
        total += produto["preco"] * quantidade
        itens_pedido.append(
            {
                "produtoId": produto["id"],
                "nome": produto["nome"],
                "preco": produto["preco"],
                "quantidade": quantidade,
            }
        )

    # 4. Reserva o estoque de TODOS os itens de forma atômica (tudo ou nada).
    #    A condição "estoque >= quantidade" impede vender o mesmo item raro duas vezes.
    status = "RECEBIDO"
    motivo = None
    try:
        cliente("dynamodb").transact_write_items(
            TransactItems=[
                {
                    "Update": {
                        "TableName": "Produtos",
                        "Key": {"id": {"S": item["produtoId"]}},
                        "UpdateExpression": "SET estoque = estoque - :q",
                        "ConditionExpression": "estoque >= :q",
                        "ExpressionAttributeValues": {":q": {"N": str(item["quantidade"])}},
                    }
                }
                for item in itens_pedido
            ]
        )
    except cliente("dynamodb").exceptions.TransactionCanceledException:
        status = "ESGOTADO"
        motivo = "Um ou mais itens ficaram sem estoque antes da confirmação."

    # 5. Registra o pedido
    pedido = {
        "id": uuid.uuid4().hex[:8].upper(),
        "usuarioId": usuario_id,
        "itens": itens_pedido,
        "total": total,
        "status": status,
        "criadoEm": datetime.now(timezone.utc).isoformat(),
    }
    if motivo:
        pedido["motivo"] = motivo
    if usuario.get("email"):
        pedido["email"] = usuario["email"]  # usado na notificação por e-mail
    tabela("Pedidos").put_item(Item=pedido)

    # Esvazia o carrinho somente se o estoque foi reservado
    if status == "RECEBIDO":
        carrinhos = tabela("Carrinhos")
        for linha in carrinho:
            carrinhos.delete_item(Key={"usuarioId": usuario_id, "produtoId": linha["produtoId"]})

    # 6. Envia a mensagem para a fila: o restante do processamento é assíncrono
    cliente("sqs").send_message(
        QueueUrl=os.environ["FILA_PEDIDOS_URL"],
        MessageBody=json.dumps(
            {
                "pedidoId": pedido["id"],
                "usuarioId": usuario_id,
                "criadoEm": pedido["criadoEm"],
                "status": status,
            }
        ),
    )
    return resposta(202, {"id": pedido["id"], "status": status, "total": total})
