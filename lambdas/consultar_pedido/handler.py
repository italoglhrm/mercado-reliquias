from comum import ErroHttp, api, resposta, tabela, usuario_logado


@api
def handler(evento, contexto):
    pedido_id = (evento.get("pathParameters") or {}).get("id")
    if not pedido_id:
        raise ErroHttp(400, "id do pedido é obrigatório.")
    pedido = tabela("Pedidos").get_item(Key={"id": pedido_id}).get("Item")
    if not pedido:
        raise ErroHttp(404, "Pedido não encontrado.")
    # Só o dono do pedido pode consultá-lo (no modo demonstração, o usuarioId vem na query string).
    informado = (evento.get("queryStringParameters") or {}).get("usuarioId")
    dono = usuario_logado(evento, informado or pedido["usuarioId"])["id"]
    if dono != pedido["usuarioId"]:
        raise ErroHttp(403, "Você não tem acesso a este pedido.")
    return resposta(200, pedido)
