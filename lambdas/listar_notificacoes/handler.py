from boto3.dynamodb.conditions import Key

from comum import ErroHttp, api, resposta, tabela, identificar_visitante


@api
def handler(evento, contexto):
    informado = (evento.get("pathParameters") or {}).get("visitanteId")
    if not informado:
        raise ErroHttp(400, "visitanteId é obrigatório.")
    visitante_id = identificar_visitante(evento, informado)["id"]
    resultado = tabela("Notificacoes").query(
        KeyConditionExpression=Key("visitanteId").eq(visitante_id),
        ScanIndexForward=False,
        Limit=20,
    )
    return resposta(200, resultado["Items"])
