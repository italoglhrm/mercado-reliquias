from comum import api, resposta, tabela, url_imagem


@api
def handler(evento, contexto):
    itens = tabela("Produtos").scan()["Items"]
    for produto in itens:
        produto["imagemUrl"] = url_imagem(produto)
    itens.sort(key=lambda p: p["nome"])
    return resposta(200, itens)
