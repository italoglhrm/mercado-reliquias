from decimal import Decimal

from comum import ErroHttp, api, corpo_json, resposta, tabela, identificar_visitante


@api
def handler(evento, contexto):
    dados = corpo_json(evento)
    visitante_id = identificar_visitante(evento, dados.get("visitanteId"))["id"]
    produto_id = dados.get("produtoId")
    try:
        quantidade = int(dados.get("quantidade", 1))
    except (TypeError, ValueError):
        quantidade = 0

    if not visitante_id or not produto_id or quantidade < 1:
        raise ErroHttp(400, "Informe visitanteId, produtoId e quantidade (>= 1).")

    produto = tabela("Produtos").get_item(Key={"id": produto_id}).get("Item")
    if not produto:
        raise ErroHttp(404, "Produto não encontrado.")

    carrinhos = tabela("Carrinhos")
    existente = carrinhos.get_item(Key={"visitanteId": visitante_id, "produtoId": produto_id}).get("Item")
    nova_quantidade = quantidade + (int(existente["quantidade"]) if existente else 0)

    # Verificação "otimista" para dar feedback rápido; a reserva atômica ocorre no checkout.
    if nova_quantidade > int(produto["estoque"]):
        raise ErroHttp(409, "Estoque insuficiente para '{}'.".format(produto["nome"]))

    carrinhos.put_item(
        Item={"visitanteId": visitante_id, "produtoId": produto_id, "quantidade": Decimal(nova_quantidade)}
    )
    return resposta(200, {"visitanteId": visitante_id, "produtoId": produto_id, "quantidade": nova_quantidade})
