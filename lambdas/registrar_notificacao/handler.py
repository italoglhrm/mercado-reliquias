"""Assinante do tópico SNS: guarda a notificação para o frontend exibir na tela."""
import json
from datetime import datetime, timezone

from comum import tabela


def handler(evento, contexto):
    notificacoes = tabela("Notificacoes")
    for registro in evento["Records"]:
        dados = json.loads(registro["Sns"]["Message"])
        notificacoes.put_item(
            Item={
                "visitanteId": dados["visitanteId"],
                "criadoEm": datetime.now(timezone.utc).isoformat(),
                "pedidoId": dados["pedidoId"],
                "tipo": dados["tipo"],
                "mensagem": dados["mensagem"],
            }
        )
    return {"registradas": len(evento["Records"])}
