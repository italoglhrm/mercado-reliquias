"""Cria TODA a infraestrutura do e-commerce no LocalStack (idempotente).

Uso:  python infra/provisionar.py

Recursos: S3, DynamoDB (4 tabelas), SQS (3 filas, cada uma com sua DLQ), SNS, 10 Lambdas, API Gateway (REST).
Rodar de novo reinicia o estoque e recria a API (o frontend/.env.local é regravado).
"""
import io
import json
import os
import pathlib
import sys
import textwrap
import time
import urllib.request
import zipfile
from decimal import Decimal

import boto3
from botocore.exceptions import ClientError

RAIZ = pathlib.Path(__file__).resolve().parent.parent
# LOCALSTACK_URL: onde o provisionador alcança o LocalStack (na VM, dentro do Docker: http://localstack:4566).
# PUBLIC_URL: endereço público que o navegador usa (imagens e API); por padrão é o mesmo endereço.
ENDPOINT = os.environ.get("LOCALSTACK_URL", "http://localhost:4566").rstrip("/")
PUBLICO = os.environ.get("PUBLIC_URL", ENDPOINT).rstrip("/")
# Id fixo da API: o endereço dela não muda a cada provisionamento (importante para a variável da Vercel).
API_ID_FIXO = "mercado"
REGIAO = "us-east-1"
CONTA = "000000000000"
BUCKET = "ecommerce-anime-imagens"
NOME_API = "ecommerce-anime-api"
PAPEL_ARN = "arn:aws:iam::{}:role/lambda-role".format(CONTA)

_cfg = dict(
    endpoint_url=ENDPOINT,
    region_name=REGIAO,
    aws_access_key_id="test",
    aws_secret_access_key="test",
)
s3 = boto3.client("s3", **_cfg)
ddb = boto3.client("dynamodb", **_cfg)
ddb_res = boto3.resource("dynamodb", **_cfg)
sqs = boto3.client("sqs", **_cfg)
sns = boto3.client("sns", **_cfg)
iam = boto3.client("iam", **_cfg)
lam = boto3.client("lambda", **_cfg)
apigw = boto3.client("apigateway", **_cfg)


def log(msg):
    print("  " + msg, flush=True)


def ler_env(caminho):
    """Lê um arquivo .env simples (CHAVE=valor) sem dependências."""
    valores = {}
    if caminho.exists():
        for linha in caminho.read_text(encoding="utf-8").splitlines():
            linha = linha.strip()
            if linha and not linha.startswith("#") and "=" in linha:
                chave, _, valor = linha.partition("=")
                valores[chave.strip()] = valor.strip().strip('"').strip("'")
    return valores


def gravar_env(caminho, novos):
    """Atualiza só as chaves informadas, preservando o resto do arquivo."""
    linhas = caminho.read_text(encoding="utf-8").splitlines() if caminho.exists() else []
    restantes = dict(novos)
    saida = []
    for linha in linhas:
        chave = linha.split("=", 1)[0].strip()
        if chave in restantes:
            saida.append("{}={}".format(chave, restantes.pop(chave)))
        else:
            saida.append(linha)
    saida += ["{}={}".format(k, v) for k, v in restantes.items()]
    caminho.write_text("\n".join(saida) + "\n", encoding="utf-8")


# --------------------------------------------------------------------------- dados de demonstração
def carregar_catalogo():
    """Lê assets/produtos/catalogo.json (nome, obra, descrição, preço em reais, estoque, kanji e cores da arte provisória)."""
    arq = RAIZ / "assets" / "produtos" / "catalogo.json"
    try:
        itens = json.loads(arq.read_text(encoding="utf-8"))
    except (OSError, ValueError) as erro:
        sys.exit("Não consegui ler {}: {}".format(arq, erro))
    obrigatorios = ("id", "nome", "obra", "descricao", "preco", "estoque")
    for i, it in enumerate(itens):
        faltam = [c for c in obrigatorios if c not in it]
        if faltam:
            sys.exit("catalogo.json, item {}: faltam os campos {}".format(i + 1, ", ".join(faltam)))
    return itens


CATALOGO = carregar_catalogo()

TABELAS = {
    "Produtos": dict(chave=[("id", "S")]),
    "Carrinhos": dict(chave=[("visitanteId", "S"), ("produtoId", "S")]),
    "Pedidos": dict(
        chave=[("id", "S")],
        gsi=dict(nome="por-visitante", chave=[("visitanteId", "S"), ("criadoEm", "S")]),
    ),
    "Notificacoes": dict(chave=[("visitanteId", "S"), ("criadoEm", "S")]),
}

# fila -> (Lambda que consome, tempo limite da Lambda em segundos). Cada fila tem a sua DLQ.
FILAS = {
    "fila-pedidos": ("processar_pedido", 15),
    "fila-notificacoes": ("registrar_notificacao", 10),
    "fila-email": ("enviar_email", 30),
}
FILAS_DO_TOPICO = ("fila-notificacoes", "fila-email")  # assinam o tópico SNS (fan-out)
LIMITES = dict(FILAS.values())

# nome da Lambda -> (método, caminho). As Lambdas das filas não têm rota.
ROTAS = [
    ("listar_produtos", "GET", "/produtos"),
    ("adicionar_carrinho", "POST", "/carrinho"),
    ("consultar_carrinho", "GET", "/carrinho/{visitanteId}"),
    ("criar_pedido", "POST", "/pedidos"),
    ("listar_pedidos", "GET", "/pedidos"),
    ("consultar_pedido", "GET", "/pedidos/{id}"),
    ("listar_notificacoes", "GET", "/notificacoes/{visitanteId}"),
]
LAMBDAS = [r[0] for r in ROTAS] + ["processar_pedido", "registrar_notificacao", "enviar_email"]


# --------------------------------------------------------------------------- etapas
def esperar_localstack():
    print("[0] Aguardando o LocalStack em {} ...".format(ENDPOINT))
    for _ in range(60):
        try:
            with urllib.request.urlopen(ENDPOINT + "/_localstack/health", timeout=2) as r:
                if r.status == 200:
                    log("LocalStack no ar.")
                    return
        except Exception:  # noqa: BLE001
            time.sleep(2)
    sys.exit("LocalStack não respondeu. Rode: docker compose up -d")


def gerar_placeholders():
    pasta = RAIZ / "assets" / "produtos"
    pasta.mkdir(parents=True, exist_ok=True)
    for item in CATALOGO:
        pid = item["id"]
        if any((pasta / (pid + ext)).exists() for ext in (".png", ".jpg", ".jpeg", ".webp", ".svg")):
            continue
        # Arte provisória: degradê + kanji. Imagens reais em assets/produtos/ têm prioridade.
        kanji = item.get("kanji", "秘")
        c1, c2 = item.get("cores", ["#4c1d95", "#0b0816"])
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="640" viewBox="0 0 800 640">'
            '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient></defs>'
            '<rect width="800" height="640" fill="url(#g)"/>'
            '<text x="400" y="410" font-family="Shippori Mincho, Yu Mincho, Hiragino Mincho ProN, MS Mincho, serif" '
            'font-size="320" font-weight="800" fill="#ffffff" fill-opacity=".82" text-anchor="middle">{k}</text></svg>'
        ).format(c1=c1, c2=c2, k=kanji)
        (pasta / (pid + ".svg")).write_text(svg, encoding="utf-8")


def arquivo_da_imagem(pid):
    pasta = RAIZ / "assets" / "produtos"
    for ext in (".png", ".jpg", ".jpeg", ".webp", ".svg"):  # imagens reais têm prioridade sobre o placeholder
        if (pasta / (pid + ext)).exists():
            return pasta / (pid + ext)
    raise FileNotFoundError(pid)


TIPOS = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
         ".webp": "image/webp", ".svg": "image/svg+xml"}


def criar_s3():
    print("[1] S3: bucket e imagens dos produtos")
    try:
        s3.create_bucket(Bucket=BUCKET)
    except ClientError as erro:
        if erro.response["Error"]["Code"] not in ("BucketAlreadyOwnedByYou", "BucketAlreadyExists"):
            raise
    s3.put_bucket_cors(
        Bucket=BUCKET,
        CORSConfiguration={"CORSRules": [{"AllowedOrigins": ["*"], "AllowedMethods": ["GET"], "AllowedHeaders": ["*"]}]},
    )
    gerar_placeholders()
    nomes = {}
    for item in CATALOGO:
        pid = item["id"]
        caminho = arquivo_da_imagem(pid)
        s3.put_object(
            Bucket=BUCKET,
            Key="produtos/" + caminho.name,
            Body=caminho.read_bytes(),
            ContentType=TIPOS[caminho.suffix.lower()],
            ACL="public-read",
        )
        nomes[pid] = caminho.name
        log("s3://{}/produtos/{}".format(BUCKET, caminho.name))
    return nomes


def criar_tabelas():
    print("[2] DynamoDB: tabelas")
    existentes = set(ddb.list_tables()["TableNames"])
    for nome, cfg in TABELAS.items():
        if nome in existentes:
            atual = ddb.describe_table(TableName=nome)["Table"]
            chaves_atuais = [k["AttributeName"] for k in atual["KeySchema"]]
            indices_atuais = {g["IndexName"] for g in atual.get("GlobalSecondaryIndexes", [])}
            indices_esperados = {cfg["gsi"]["nome"]} if cfg.get("gsi") else set()
            if chaves_atuais == [n for n, _t in cfg["chave"]] and indices_atuais == indices_esperados:
                log(nome + " (já existe)")
                continue
            # estrutura antiga (ex.: chave renomeada): apaga e recria, as tabelas só guardam dados de demonstração
            ddb.delete_table(TableName=nome)
            ddb.get_waiter("table_not_exists").wait(TableName=nome)
            log(nome + " (estrutura antiga, recriando)")
        atributos = {n: t for n, t in cfg["chave"]}
        gsi = cfg.get("gsi")
        if gsi:
            atributos.update({n: t for n, t in gsi["chave"]})
        args = dict(
            TableName=nome,
            AttributeDefinitions=[{"AttributeName": n, "AttributeType": t} for n, t in atributos.items()],
            KeySchema=[
                {"AttributeName": n, "KeyType": "HASH" if i == 0 else "RANGE"}
                for i, (n, _t) in enumerate(cfg["chave"])
            ],
            BillingMode="PAY_PER_REQUEST",
        )
        if gsi:
            args["GlobalSecondaryIndexes"] = [
                dict(
                    IndexName=gsi["nome"],
                    KeySchema=[
                        {"AttributeName": n, "KeyType": "HASH" if i == 0 else "RANGE"}
                        for i, (n, _t) in enumerate(gsi["chave"])
                    ],
                    Projection={"ProjectionType": "ALL"},
                )
            ]
        ddb.create_table(**args)
        ddb.get_waiter("table_exists").wait(TableName=nome)
        log(nome + " (criada)")


def popular_dados(imagens):
    print("[3] DynamoDB: dados fictícios (reinicia estoque; limpa carrinhos, pedidos e notificações)")
    produtos = ddb_res.Table("Produtos")
    for item in CATALOGO:
        registro = dict(id=item["id"], nome=item["nome"], obra=item["obra"], descricao=item["descricao"],
                        preco=Decimal(str(item["preco"])), estoque=int(item["estoque"]), imagem=imagens[item["id"]])
        for extra in ("ajuste", "foco", "fundo", "brilho"):  # enquadramento da imagem na loja (opcional)
            if item.get(extra):
                registro[extra] = item[extra]
        produtos.put_item(Item=registro)
    ids = {item["id"] for item in CATALOGO}
    for antigo in produtos.scan()["Items"]:
        if antigo["id"] not in ids:
            produtos.delete_item(Key={"id": antigo["id"]})
    for nome, chaves in (("Carrinhos", ("visitanteId", "produtoId")), ("Pedidos", ("id",)),
                         ("Notificacoes", ("visitanteId", "criadoEm"))):
        tab = ddb_res.Table(nome)
        for item in tab.scan()["Items"]:
            tab.delete_item(Key={k: item[k] for k in chaves})
    log("{} produtos".format(len(CATALOGO)))


def arn_da_fila(url):
    return sqs.get_queue_attributes(QueueUrl=url, AttributeNames=["QueueArn"])["Attributes"]["QueueArn"]


def criar_fila(nome, limite_lambda):
    """Cria a fila e a sua DLQ (para onde vai a mensagem que falhar 3 vezes)."""
    dlq_arn = arn_da_fila(sqs.create_queue(QueueName=nome + "-dlq")["QueueUrl"])
    url = sqs.create_queue(QueueName=nome)["QueueUrl"]
    sqs.set_queue_attributes(
        QueueUrl=url,
        Attributes={
            # A AWS recomenda visibilidade de pelo menos 6x o tempo limite da função que consome a fila.
            "VisibilityTimeout": str(6 * limite_lambda),
            "RedrivePolicy": json.dumps({"deadLetterTargetArn": dlq_arn, "maxReceiveCount": "3"}),
        },
    )
    return {"url": url, "arn": arn_da_fila(url)}


def criar_mensageria():
    print("[4] SQS e SNS")
    filas = {nome: criar_fila(nome, limite) for nome, (_consumidora, limite) in FILAS.items()}
    topico_arn = sns.create_topic(Name="topico-notificacoes")["TopicArn"]
    # Fan-out: o tópico deixa uma cópia do aviso em cada fila, e cada fila é consumida por sua própria Lambda.
    for nome in FILAS_DO_TOPICO:
        fila = filas[nome]
        politica = {
            "Version": "2012-10-17",
            "Statement": [{
                "Effect": "Allow", "Principal": {"Service": "sns.amazonaws.com"},
                "Action": "sqs:SendMessage", "Resource": fila["arn"],
                "Condition": {"ArnEquals": {"aws:SourceArn": topico_arn}},  # só este tópico pode enviar
            }],
        }
        sqs.set_queue_attributes(QueueUrl=fila["url"], Attributes={"Policy": json.dumps(politica)})
        sns.subscribe(TopicArn=topico_arn, Protocol="sqs", Endpoint=fila["arn"],
                      Attributes={"RawMessageDelivery": "true"})
    # Remove assinaturas antigas (Lambda direto no tópico) para o aviso não ser entregue em dobro.
    for sub in sns.list_subscriptions_by_topic(TopicArn=topico_arn)["Subscriptions"]:
        if sub["Protocol"] != "sqs" and sub["SubscriptionArn"].startswith("arn:"):
            sns.unsubscribe(SubscriptionArn=sub["SubscriptionArn"])
    log("{} (cada uma com sua DLQ, após 3 tentativas)".format(", ".join(FILAS)))
    log("topico-notificacoes -> " + ", ".join(FILAS_DO_TOPICO))
    return filas, topico_arn


def criar_papel():
    try:
        iam.create_role(
            RoleName="lambda-role",
            AssumeRolePolicyDocument=json.dumps(
                {"Version": "2012-10-17",
                 "Statement": [{"Effect": "Allow", "Principal": {"Service": "lambda.amazonaws.com"},
                                "Action": "sts:AssumeRole"}]}
            ),
        )
    except ClientError as erro:
        if erro.response["Error"]["Code"] != "EntityAlreadyExists":
            raise


def empacotar(nome):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        z.write(RAIZ / "lambdas" / nome / "handler.py", "handler.py")
        z.write(RAIZ / "lambdas" / "_comum" / "comum.py", "comum.py")
    return buf.getvalue()


def criar_lambdas(ambiente, por_funcao=None):
    print("[5] Lambda: {} funções (Python 3.12)".format(len(LAMBDAS)))
    criar_papel()
    arns = {}
    por_funcao = por_funcao or {}
    for nome in LAMBDAS:
        codigo = empacotar(nome)
        variaveis = {**ambiente, **por_funcao.get(nome, {})}
        limite = LIMITES.get(nome, 30)
        try:
            lam.create_function(
                FunctionName=nome, Runtime="python3.12", Role=PAPEL_ARN, Handler="handler.handler",
                Code={"ZipFile": codigo}, Timeout=limite, Environment={"Variables": variaveis},
            )
            acao = "criada"
        except ClientError as erro:
            if erro.response["Error"]["Code"] != "ResourceConflictException":
                raise
            lam.update_function_code(FunctionName=nome, ZipFile=codigo)
            lam.get_waiter("function_updated_v2").wait(FunctionName=nome)
            lam.update_function_configuration(FunctionName=nome, Environment={"Variables": variaveis}, Timeout=limite)
            acao = "atualizada"
        lam.get_waiter("function_active_v2").wait(FunctionName=nome)
        arns[nome] = lam.get_function(FunctionName=nome)["Configuration"]["FunctionArn"]
        log("{} ({})".format(nome, acao))
    return arns


def ligar_gatilhos(filas):
    print("[6] Gatilhos: cada fila aciona a sua Lambda")
    for nome, (consumidora, _limite) in FILAS.items():
        ja = lam.list_event_source_mappings(FunctionName=consumidora)["EventSourceMappings"]
        if not any(m["EventSourceArn"] == filas[nome]["arn"] for m in ja):
            lam.create_event_source_mapping(
                EventSourceArn=filas[nome]["arn"], FunctionName=consumidora, BatchSize=1, Enabled=True
            )
        log("{} -> {}".format(nome, consumidora))


def criar_api(arns):
    print("[7] API Gateway: rotas REST -> Lambda (proxy)")
    for api in apigw.get_rest_apis()["items"]:
        if api["name"] == NOME_API:
            apigw.delete_rest_api(restApiId=api["id"])
    api_id = apigw.create_rest_api(name=NOME_API, tags={"_custom_id_": API_ID_FIXO})["id"]
    if api_id != API_ID_FIXO:
        print("  [aviso] o LocalStack não aceitou o id fixo; o endereço da API mudará a cada provisionamento.")
    raiz = next(r["id"] for r in apigw.get_resources(restApiId=api_id)["items"] if r["path"] == "/")

    recursos = {"/": raiz}

    def recurso(caminho):
        if caminho in recursos:
            return recursos[caminho]
        pai, _, parte = caminho.rpartition("/")
        recursos[caminho] = apigw.create_resource(
            restApiId=api_id, parentId=recurso(pai or "/"), pathPart=parte
        )["id"]
        return recursos[caminho]

    opcoes_feitas = set()
    for nome, metodo, caminho in ROTAS:
        rid = recurso(caminho)
        metodos = [metodo] + ([] if caminho in opcoes_feitas else ["OPTIONS"])  # OPTIONS = CORS (preflight)
        opcoes_feitas.add(caminho)
        for m in metodos:
            apigw.put_method(restApiId=api_id, resourceId=rid, httpMethod=m, authorizationType="NONE")
            apigw.put_integration(
                restApiId=api_id, resourceId=rid, httpMethod=m, type="AWS_PROXY", integrationHttpMethod="POST",
                uri="arn:aws:apigateway:{}:lambda:path/2015-03-31/functions/{}/invocations".format(
                    REGIAO, arns[nome]),
            )
        try:
            lam.add_permission(
                FunctionName=nome, StatementId="apigw-" + api_id, Action="lambda:InvokeFunction",
                Principal="apigateway.amazonaws.com",
                SourceArn="arn:aws:execute-api:{}:{}:{}/*/*".format(REGIAO, CONTA, api_id),
            )
        except ClientError as erro:
            if erro.response["Error"]["Code"] != "ResourceConflictException":
                raise
        log("{:5s} {:28s} -> {}".format(metodo, caminho, nome))
    apigw.create_deployment(restApiId=api_id, stageName="dev")
    return "{}/_aws/execute-api/{}/dev".format(PUBLICO, api_id)


def aquecer():
    """Chama cada Lambda uma vez. A primeira execução sobe o container (vários segundos);
    assim o primeiro visitante da loja não encontra o catálogo vazio."""
    print("[8] Aquecendo as Lambdas (primeira execução é lenta)")
    for nome in LAMBDAS:
        corpo = {"Records": []} if nome in ("processar_pedido", "registrar_notificacao", "enviar_email") else {"httpMethod": "OPTIONS"}
        inicio = time.time()
        lam.invoke(FunctionName=nome, Payload=json.dumps(corpo).encode("utf-8"))
        log("{} ({:.1f}s)".format(nome, time.time() - inicio))


def provisionar_tudo():
    imagens = criar_s3()
    criar_tabelas()
    popular_dados(imagens)
    filas, topico_arn = criar_mensageria()
    ambiente = {
        "FILA_PEDIDOS_URL": filas["fila-pedidos"]["url"].replace("localhost.localstack.cloud", "localhost"),
        "TOPICO_ARN": topico_arn,
        "BUCKET_IMAGENS": BUCKET,
        "S3_URL_PUBLICA": PUBLICO,
        "ATRASO_DEMO_S": os.environ.get("ATRASO_DEMO_S", "3"),
    }
    # E-mail real (opcional): variáveis SMTP_* e EMAIL_DESTINO do arquivo .env, entregues só à Lambda enviar_email
    cfg_env = {**ler_env(RAIZ / ".env"), **{k: v for k, v in os.environ.items() if k.startswith("SMTP_") or k == "EMAIL_DESTINO"}}
    smtp = {k: cfg_env[k] for k in ("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_DESTINO") if cfg_env.get(k)}
    if all(k in smtp for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_DESTINO")):
        print("[i] E-mail real: ATIVO (SMTP configurado no .env)")
    else:
        print("[i] E-mail real: desligado (faltam SMTP_* / EMAIL_DESTINO no .env). Os avisos na tela funcionam normalmente.")
    arns = criar_lambdas(ambiente, {"enviar_email": smtp})
    ligar_gatilhos(filas)
    url_api = criar_api(arns)
    aquecer()

    frontend = RAIZ / "frontend"
    if frontend.exists():
        gravar_env(frontend / ".env.local", {"VITE_API_URL": url_api})
    (RAIZ / "infra" / "saida.json").write_text(json.dumps({"api": url_api}, indent=2), encoding="utf-8")
    print("\nPronto! API: " + url_api)
    print("Teste:  curl {}/produtos".format(url_api))
    return url_api


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    esperar_localstack()
    if "--dados" in sys.argv:
        # Reset rápido para repetir a demo: só reinicia estoque e limpa pedidos (a API continua a mesma).
        popular_dados(criar_s3())  # também reenvia as imagens ao S3 (útil após trocar os arquivos)
        print("Dados reiniciados.")
        return
    if "--aquecer" in sys.argv:
        aquecer()
        return
    provisionar_tudo()
    if "--manter" in sys.argv:
        # Modo da VM: fica vigiando. Se o LocalStack reiniciar (e perder a API), provisiona de novo sozinho.
        print("\n[manter] Vigiando o LocalStack a cada 30 s.", flush=True)
        while True:
            time.sleep(30)
            try:
                existe = any(a["name"] == NOME_API for a in apigw.get_rest_apis()["items"])
            except Exception:  # noqa: BLE001
                existe = False
            if not existe:
                print("[manter] A API sumiu (o LocalStack reiniciou?). Provisionando de novo...", flush=True)
                try:
                    esperar_localstack()
                    provisionar_tudo()
                except (Exception, SystemExit) as erro:  # noqa: BLE001
                    print("[manter] Falhou, tentarei de novo:", erro, flush=True)


if __name__ == "__main__":
    main()
