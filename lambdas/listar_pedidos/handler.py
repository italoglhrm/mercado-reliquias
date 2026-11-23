from boto3.dynamodb.conditions import Key

from comum import api, resposta, tabela, usuario_logado


@api
def handler(evento, contexto):
    informado = (evento.get("queryStringParameters") or {}).get("usuarioId")
    usuario_id = usuario_logado(evento, informado)["id"]
    resultado = tabela("Pedidos").query(
        IndexName="por-usuario",
        KeyConditionExpression=Key("usuarioId").eq(usuario_id),
        ScanIndexForward=False,  # mais recentes primeiro
    )
    return resposta(200, resultado["Items"])
