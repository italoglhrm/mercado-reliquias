from boto3.dynamodb.conditions import Key

from comum import ErroHttp, api, resposta, tabela, usuario_logado


@api
def handler(evento, contexto):
    informado = (evento.get("pathParameters") or {}).get("usuarioId")
    if not informado:
        raise ErroHttp(400, "usuarioId é obrigatório.")
    usuario_id = usuario_logado(evento, informado)["id"]
    resultado = tabela("Notificacoes").query(
        KeyConditionExpression=Key("usuarioId").eq(usuario_id),
        ScanIndexForward=False,
        Limit=20,
    )
    return resposta(200, resultado["Items"])
