from boto3.dynamodb.conditions import Key

from comum import ErroHttp, api, resposta, tabela, url_imagem, identificar_visitante


@api
def handler(evento, contexto):
    informado = (evento.get("pathParameters") or {}).get("visitanteId")
    if not informado:
        raise ErroHttp(400, "visitanteId é obrigatório.")
    visitante_id = identificar_visitante(evento, informado)["id"]

    linhas = tabela("Carrinhos").query(KeyConditionExpression=Key("visitanteId").eq(visitante_id))["Items"]
    produtos = tabela("Produtos")

    itens = []
    total = 0
    for linha in linhas:
        produto = produtos.get_item(Key={"id": linha["produtoId"]}).get("Item")
        if not produto:
            continue
        quantidade = int(linha["quantidade"])
        subtotal = produto["preco"] * quantidade
        total += subtotal
        itens.append(
            {
                "produtoId": produto["id"],
                "nome": produto["nome"],
                "preco": produto["preco"],
                "quantidade": quantidade,
                "subtotal": subtotal,
                "imagemUrl": url_imagem(produto),
            }
        )
    return resposta(200, {"visitanteId": visitante_id, "itens": itens, "total": total})
