from boto3.dynamodb.conditions import Key

from comum import api, resposta, tabela, identificar_visitante


@api
def handler(evento, contexto):
    informado = (evento.get("queryStringParameters") or {}).get("visitanteId")
    visitante_id = identificar_visitante(evento, informado)["id"]
    resultado = tabela("Pedidos").query(
        IndexName="por-visitante",
        KeyConditionExpression=Key("visitanteId").eq(visitante_id),
        ScanIndexForward=False,  # mais recentes primeiro
    )
    return resposta(200, resultado["Items"])
