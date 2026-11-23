# Gera os diagramas da documentação (SVG). Cores seguem o padrão dos serviços da AWS.
import pathlib, sys
from xml.sax.saxutils import escape as esc

SAIDA = pathlib.Path(sys.argv[1]); SAIDA.mkdir(parents=True, exist_ok=True)
AGW, LAM, DDB, S3, SQS, SNS = "#8c4fff", "#d86613", "#3b48cc", "#3f8624", "#e7157b", "#b0105a"
CAD, NAV, MAIL, CINZA, ESC = "#0f766e", "#2563eb", "#64748b", "#475569", "#1f2937"
VERDE, VERM, AMAR = "#15803d", "#dc2626", "#ca8a04"


class Svg:
    def __init__(self, w, h, dy=0):
        self.w, self.h, self.o, self.dy = w, h, [], dy
        self.o.append('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" font-family="Arial, Helvetica, sans-serif">' % (w, h, w, h))
        self.o.append('<defs>'
                      '<marker id="seta" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto"><path d="M0,0 L14,7 L0,14 z" fill="%s"/></marker>'
                      '<marker id="setav" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto"><path d="M0,0 L14,7 L0,14 z" fill="%s"/></marker>'
                      '<marker id="setar" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto"><path d="M0,0 L14,7 L0,14 z" fill="%s"/></marker>'
                      '</defs>' % (ESC, VERDE, VERM))
        self.o.append('<rect width="%d" height="%d" fill="#ffffff"/>' % (w, h))
        self.o.append('<g transform="translate(0,%d)">' % (-dy))

    def text(self, x, y, t, size=17, peso=400, cor=ESC, anchor="middle", extra=""):
        self.o.append('<text x="%s" y="%s" font-size="%s" font-weight="%s" fill="%s" text-anchor="%s" %s>%s</text>' % (x, y, size, peso, cor, anchor, extra, esc(t)))

    def rect(self, x, y, w, h, fill="none", stroke="none", rx=10, sw=2, dash=False):
        d = ' stroke-dasharray="10 7"' if dash else ""
        self.o.append('<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" stroke="%s" stroke-width="%s"%s/>' % (x, y, w, h, rx, fill, stroke, sw, d))

    def moldura(self, x, y, w, h, titulo, cor=CINZA, lado="esquerda"):
        self.rect(x, y, w, h, fill="none", stroke=cor, rx=14, sw=2.5, dash=True)
        if lado == "direita":
            self.text(x + w - 16, y + 26, titulo, size=17, peso=700, cor=cor, anchor="end")
        else:
            self.text(x + 16, y + 26, titulo, size=17, peso=700, cor=cor, anchor="start")

    def caixa(self, x, y, w, h, cor, titulo, subs=(), tam=18, txt="#ffffff"):
        self.rect(x, y, w, h, fill=cor, rx=10)
        n = len(subs)
        topo = y + h / 2 - (n * 9) + 6 if n else y + h / 2 + 6
        self.text(x + w / 2, topo, titulo, size=tam, peso=700, cor=txt)
        for i, s in enumerate(subs):
            self.text(x + w / 2, topo + 22 + i * 19, s, size=14.5, cor=txt, extra='opacity=".92"')

    def seta(self, pts, tracejada=False, cor=ESC, marcador="seta", sw=2.5):
        d = "M" + " L".join("%s,%s" % p for p in pts)
        ds = ' stroke-dasharray="8 6"' if tracejada else ""
        self.o.append('<path d="%s" fill="none" stroke="%s" stroke-width="%s"%s marker-end="url(#%s)"/>' % (d, cor, sw, ds, marcador))

    def num(self, n, x, y, cor="#111827"):
        self.o.append('<circle cx="%s" cy="%s" r="15" fill="%s"/>' % (x, y, cor))
        self.text(x, y + 6, str(n), size=16, peso=700, cor="#fff")

    def rotulo(self, x, y, t, anchor="middle", tam=15, cor=ESC, peso=400, fundo=False):
        if fundo and t:
            w = len(t) * tam * 0.52 + 12
            x0 = x - w / 2 if anchor == "middle" else x - 6
            self.o.append('<rect x="%s" y="%s" width="%s" height="%s" rx="4" fill="#ffffff" fill-opacity="0.92"/>' % (x0, y - tam, w, tam + 7))
        self.text(x, y, t, size=tam, cor=cor, anchor=anchor, peso=peso)

    def salvar(self, nome):
        self.o.append("</g></svg>")
        (SAIDA / (nome + ".svg")).write_text("\n".join(self.o), encoding="utf-8")


# ---------------------------------------------------------------------------------------------- D1 arquitetura geral
s = Svg(1000, 650)
s.caixa(20, 255, 150, 120, NAV, "Navegador", ["Site em React", "(no seu computador)"])
s.moldura(205, 15, 780, 620, "LocalStack (container Docker): a AWS rodando no computador", cor=ESC)
s.caixa(245, 255, 130, 120, AGW, "API Gateway", ["recebe os", "pedidos do site"])
s.caixa(545, 105, 190, 150, LAM, "Lambdas da API", ["listar_produtos", "adicionar_carrinho", "criar_pedido", "e mais 4"])
s.caixa(775, 80, 175, 105, S3, "S3", ["imagens dos produtos", "o navegador busca", "direto no S3"])
s.caixa(775, 205, 175, 105, DDB, "DynamoDB", ["produtos, bolsas,", "pedidos e avisos"])
s.caixa(545, 345, 190, 85, SQS, "Fila SQS", ["fila-pedidos (+ DLQ)"])
s.caixa(545, 455, 190, 70, LAM, "processar_pedido", ["Lambda da fila"], tam=17)
s.caixa(775, 455, 175, 70, SNS, "Tópico SNS", ["avisos do pedido"])
s.caixa(745, 545, 205, 60, LAM, "registrar_notificacao", ["enviar_email"], tam=16)
s.caixa(20, 545, 150, 70, MAIL, "E-mail", ["(SMTP, opcional)"])
# setas
s.seta([(170, 315), (245, 315)]); s.num(1, 188, 292)
s.seta([(375, 300), (528, 300), (528, 190), (545, 190)]); s.num(2, 528, 245)
s.seta([(735, 235), (775, 250)]); s.num(3, 755, 222)
s.seta([(640, 255), (640, 345)]); s.num(4, 662, 300)
s.seta([(640, 430), (640, 455)]); s.num(5, 662, 442)
s.seta([(735, 480), (775, 480)]); s.num(6, 755, 460)
s.seta([(735, 470), (758, 470), (758, 295), (775, 295)])
s.seta([(862, 525), (862, 545)]); s.num(7, 885, 535)
s.seta([(950, 575), (968, 575), (968, 275), (950, 275)])
s.seta([(745, 590), (170, 590)], marcador="seta"); s.num(8, 458, 570)
s.salvar("d01-arquitetura")

# ---------------------------------------------------------------------------------------------- D2a compra: parte síncrona
s = Svg(1000, 640)
cols = [("Cliente", "site React", NAV, 95), ("API Gateway", "", AGW, 290), ("criar_pedido", "Lambda", LAM, 490), ("DynamoDB", "", DDB, 700), ("Fila SQS", "", SQS, 900)]
for nome, sub, cor, x in cols:
    s.caixa(x - 80, 15, 160, 62, cor, nome, [sub] if sub else [], tam=17)
    s.o.append('<line x1="%d" y1="77" x2="%d" y2="625" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 6"/>' % (x, x))
X = {n: x for n, _, _, x in cols}
def msg(y, de, para, texto, num, cor=ESC, tr=False, marc="seta", lado="cima"):
    x1, x2 = X[de], X[para]
    s.seta([(x1, y), (x2, y)], tracejada=tr, cor=cor, marcador=marc)
    s.num(num, x1 + (22 if x2 > x1 else -22), y)
    s.rotulo((x1 + x2) / 2 + (20 if x2 > x1 else -20), y - 21, texto, tam=15, cor=cor, peso=700 if cor != ESC else 400, fundo=True)
msg(120, "Cliente", "API Gateway", "POST /pedidos  {visitanteId}", 1)
msg(185, "API Gateway", "criar_pedido", "chama a Lambda", 2)
msg(250, "criar_pedido", "DynamoDB", "lê a bolsa e confere os produtos", 3)
msg(315, "criar_pedido", "DynamoDB", "reserva o estoque (tudo ou nada)", 4)
msg(380, "criar_pedido", "DynamoDB", "grava o pedido (RECEBIDO)", 5)
msg(445, "criar_pedido", "Fila SQS", "envia mensagem {pedidoId}", 6)
msg(520, "criar_pedido", "Cliente", "resposta imediata: 202 “recebido”", 7, cor=VERDE, tr=True, marc="setav")
s.rotulo(500, 575, "O cliente já tem resposta. O resto acontece em segundo plano.", tam=16, cor=VERDE, peso=700)
s.salvar("d02a-compra-sincrona")

# ---------------------------------------------------------------------------------------------- D2b compra: segundo plano
s = Svg(1000, 700)
cols = [("Fila SQS", "", SQS, 85), ("processar_pedido", "Lambda", LAM, 285), ("DynamoDB", "", DDB, 485), ("Tópico SNS", "", SNS, 670), ("Avisos", "2 Lambdas", LAM, 865)]
for nome, sub, cor, x in cols:
    s.caixa(x - 80, 15, 160, 62, cor, nome, [sub] if sub else [], tam=16)
    s.o.append('<line x1="%d" y1="77" x2="%d" y2="685" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 6"/>' % (x, x))
X = {n: x for n, _, _, x in cols}
msg(125, "Fila SQS", "processar_pedido", "entrega a mensagem (gatilho)", 1)
msg(190, "processar_pedido", "DynamoDB", "RECEBIDO → PROCESSANDO", 2)
msg(255, "processar_pedido", "DynamoDB", "PROCESSANDO → CONFIRMADO", 3)
msg(320, "processar_pedido", "Tópico SNS", "publica o aviso do pedido", 4)
msg(385, "Tópico SNS", "Avisos", "entrega a mensagem às 2 Lambdas", 5)
msg(450, "Avisos", "DynamoDB", "registrar_notificacao grava o aviso", 6)
s.rotulo(990, 497, "enviar_email manda o e-mail (SMTP), se configurado", anchor="end", tam=14.5, cor=ESC)
s.rect(215, 540, 590, 118, fill="#ecfdf5", stroke=VERDE, rx=12)
s.rotulo(510, 572, "E o cliente? O site pergunta de 2 em 2 segundos:", tam=16, cor=VERDE, peso=700)
s.rotulo(510, 600, "GET /pedidos?visitanteId=...  e  GET /notificacoes/...", tam=15, cor=ESC)
s.rotulo(510, 628, "Quando o status vira CONFIRMADO, a barra completa e o aviso aparece na tela.", tam=15, cor=ESC)
s.salvar("d02b-compra-segundo-plano")

# ---------------------------------------------------------------------------------------------- D4 modelo de dados
s = Svg(1000, 580)
def tabela(x, y, w, nome, chaves, campos, cor=DDB, h=None):
    h = h or (60 + 22 * len(chaves) + 20 * len(campos) + 14)
    s.rect(x, y, w, h, fill="#ffffff", stroke=cor, rx=10, sw=2.5)
    s.rect(x, y, w, 40, fill=cor, rx=10)
    s.rect(x, y + 28, w, 12, fill=cor, rx=0)
    s.text(x + w / 2, y + 27, nome, size=18, peso=700, cor="#fff")
    yy = y + 62
    for k in chaves:
        s.text(x + 14, yy, "🔑 " + k if False else "● " + k, size=15, peso=700, cor=cor, anchor="start"); yy += 22
    for c in campos:
        s.text(x + 14, yy, c, size=14.5, cor="#374151", anchor="start"); yy += 20
    return h
tabela(20, 20, 270, "Produtos", ["id  (chave de partição)"], ["nome, obra, descricao", "preco   (número)", "estoque (número)", "imagem  (nome do arquivo no S3)", "ajuste, foco, fundo, brilho"])
tabela(360, 20, 290, "Carrinhos  (a “bolsa”)", ["visitanteId  (partição)", "produtoId  (ordenação)"], ["quantidade"])
s.rect(690, 20, 290, 196, fill="#eef2ff", stroke=DDB, rx=12, sw=1.5)
s.text(706, 50, "Como ler", size=16, peso=700, anchor="start")
for i, linha in enumerate(["● marca as chaves.", "A chave de partição escolhe", "“em qual gaveta” o item fica.", "A de ordenação organiza os", "itens da mesma gaveta.", "Assim a bolsa de um cliente", "vem inteira numa só consulta."]):
    s.text(706, 78 + i * 19, linha, size=14.5, anchor="start")
tabela(20, 330, 460, "Pedidos", ["id  (chave de partição)", "índice por-visitante:  visitanteId + criadoEm"], ["visitanteId, criadoEm", "itens  (lista: nome, preço, quantidade)", "total, motivo", "status: RECEBIDO, PROCESSANDO,", "            CONFIRMADO ou ESGOTADO"])
tabela(540, 330, 440, "Notificacoes  (os “avisos”)", ["visitanteId  (partição)", "criadoEm  (mais recente primeiro)"], ["pedidoId, tipo", "mensagem  (texto mostrado na tela)"])
s.seta([(360, 120), (290, 120)], cor=CINZA, tracejada=True)
s.text(325, 108, "produtoId", size=13.5, peso=700, cor=CINZA)
s.seta([(150, 330), (150, 222)], cor=CINZA, tracejada=True)
s.text(162, 285, "o pedido guarda uma cópia dos itens", size=13.5, cor=CINZA, anchor="start")
s.seta([(540, 450), (480, 450)], cor=CINZA, tracejada=True)
s.text(510, 438, "pedidoId", size=13.5, peso=700, cor=CINZA)
s.salvar("d04-modelo-dados")

# ---------------------------------------------------------------------------------------------- D5 reserva atômica
s = Svg(1000, 560)
s.caixa(20, 20, 200, 70, NAV, "Cliente A", ["quer o Dedo de Sukuna"])
s.caixa(780, 20, 200, 70, NAV, "Cliente B", ["quer a mesma peça"])
s.caixa(360, 20, 280, 90, DDB, "DynamoDB: Produtos", ["Dedo de Sukuna", "estoque = 1 (última unidade)"])
s.o.append('<line x1="120" y1="90" x2="120" y2="520" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 6"/>')
s.o.append('<line x1="880" y1="90" x2="880" y2="520" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 6"/>')
s.o.append('<line x1="500" y1="110" x2="500" y2="520" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 6"/>')
s.seta([(120, 170), (500, 170)]); s.num(1, 138, 170)
s.rotulo(310, 156, "arremata: “subtraia 1 SE estoque ≥ 1”", tam=14.5)
s.rect(335, 195, 330, 56, fill="#ecfdf5", stroke=VERDE, rx=10)
s.rotulo(500, 220, "condição verdadeira: estoque 1 → 0", tam=15, cor=VERDE, peso=700)
s.rotulo(500, 240, "(a verificação e a troca são um só passo)", tam=13.5, cor=VERDE)
s.seta([(500, 290), (120, 290)], cor=VERDE, marcador="setav"); s.num(2, 482, 290, cor=VERDE)
s.rotulo(310, 276, "pedido RECEBIDO", tam=15, cor=VERDE, peso=700)
s.seta([(880, 350), (500, 350)]); s.num(3, 862, 350)
s.rotulo(690, 336, "arremata: “subtraia 1 SE estoque ≥ 1”", tam=14.5)
s.rect(335, 375, 330, 56, fill="#fef2f2", stroke=VERM, rx=10)
s.rotulo(500, 400, "condição falsa: estoque já é 0", tam=15, cor=VERM, peso=700)
s.rotulo(500, 420, "(nada é alterado)", tam=13.5, cor=VERM)
s.seta([(500, 470), (880, 470)], cor=VERM, marcador="setar"); s.num(4, 518, 470, cor=VERM)
s.rotulo(690, 456, "pedido ESGOTADO + aviso", tam=15, cor=VERM, peso=700)
s.rotulo(500, 520, "Mesmo que A e B cliquem no mesmo milissegundo, só um recebe a última unidade.", tam=16, peso=700)
s.salvar("d05-reserva-atomica")

# ---------------------------------------------------------------------------------------------- D3 caminho da imagem (S3)
s = Svg(1000, 615)
for cx, cor, nome, sub in [(100, NAV, "Navegador", "Site em React"), (300, AGW, "API Gateway", "porta da API"),
                           (500, LAM, "listar_produtos", "Lambda"), (700, DDB, "DynamoDB", "tabela Produtos"),
                           (900, S3, "S3", "arquivos de imagem")]:
    s.caixa(cx - 80, 15, 160, 62, cor, nome, [sub], tam=16)
    s.o.append('<line x1="%d" y1="77" x2="%d" y2="480" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 6"/>' % (cx, cx))
# 1a viagem: o navegador descobre o endereço da imagem
s.seta([(100, 120), (300, 120)]); s.num(1, 118, 120)
s.rotulo(210, 108, "GET /produtos", tam=14.5)
s.seta([(300, 160), (500, 160)]); s.num(2, 318, 160)
s.rotulo(400, 148, "chama a Lambda", tam=14.5)
s.seta([(500, 200), (700, 200)]); s.num(3, 518, 200)
s.rotulo(600, 188, "lê os produtos", tam=14.5)
s.seta([(700, 240), (500, 240)], cor=VERDE, marcador="setav"); s.num(4, 682, 240, cor=VERDE)
s.rotulo(522, 228, "só o nome do arquivo", anchor="start", tam=14)
s.rect(340, 262, 320, 58, fill="#ecfdf5", stroke=VERDE, rx=10)
s.rotulo(500, 286, "monta o endereço completo da imagem", tam=14.5, cor=VERDE, peso=700)
s.rotulo(500, 306, ".../produtos/dedo-sukuna.jpg", tam=14, cor=ESC)
s.seta([(500, 360), (100, 360)], cor=VERDE, marcador="setav"); s.num(5, 482, 360, cor=VERDE)
s.rotulo(300, 348, "JSON com o endereço (imagemUrl) de cada peça", tam=14.5, fundo=True)
# 2a viagem: o navegador busca a imagem direto no S3
s.seta([(100, 410), (900, 410)]); s.num(6, 118, 410)
s.rotulo(500, 398, "o navegador pede a imagem: GET .../produtos/dedo-sukuna.jpg", tam=14.5, fundo=True)
s.seta([(900, 460), (100, 460)], cor=VERDE, marcador="setav"); s.num(7, 882, 460, cor=VERDE)
s.rotulo(500, 448, "devolve a imagem (nenhuma Lambda no caminho)", tam=14.5, fundo=True)
s.rect(20, 500, 960, 100, fill="#f8fafc", stroke="#cbd5e1", rx=12)
s.rotulo(40, 528, "Duas viagens:", anchor="start", tam=16, peso=700)
s.rotulo(40, 553, "1ª viagem (passos 1 a 5): traz o endereço da imagem, passando por API Gateway, Lambda e DynamoDB.", anchor="start", tam=14.5)
s.rotulo(40, 577, "2ª viagem (passos 6 e 7): traz a imagem, direto do S3. O navegador pede, e nenhuma Lambda participa.", anchor="start", tam=14.5)
s.salvar("d03-caminho-imagem")

# ---------------------------------------------------------------------------------------------- D6 mensageria
s = Svg(1000, 395, dy=125)
s.caixa(20, 170, 190, 90, LAM, "criar_pedido", ["Lambda (produtora)"], tam=17)
s.caixa(280, 150, 200, 130, SQS, "Fila SQS", ["fila-pedidos", "guarda as mensagens", "até alguém buscar"], tam=18)
s.caixa(550, 170, 190, 90, LAM, "processar_pedido", ["Lambda (consumidora)"], tam=17)
s.caixa(280, 380, 200, 90, "#9a1b4b", "DLQ", ["fila-pedidos-dlq", "mensagens que falharam"], tam=18)
s.caixa(810, 150, 170, 130, SNS, "Tópico SNS", ["topico-notificacoes", "avisa vários", "interessados"], tam=17)
s.caixa(790, 330, 200, 70, LAM, "registrar_notificacao", ["grava o aviso na tela"], tam=16)
s.caixa(790, 425, 200, 70, LAM, "enviar_email", ["manda o e-mail (SMTP)"], tam=16)
s.seta([(210, 215), (280, 215)]); s.num(1, 245, 192)
s.seta([(480, 215), (550, 215)]); s.num(2, 515, 192)
s.seta([(740, 215), (810, 215)]); s.num(3, 775, 192)
s.seta([(895, 280), (895, 330)]); s.num(4, 920, 305)
s.seta([(960, 280), (975, 280), (975, 460), (990, 460)] if False else [(895, 280), (895, 300), (775, 300), (775, 460), (790, 460)])
s.seta([(380, 280), (380, 380)], tracejada=True, cor=VERM, marcador="setar")
s.rotulo(395, 335, "depois de 3 falhas", anchor="start", tam=14.5, cor=VERM, peso=700)
s.rect(20, 330, 230, 150, fill="#fdf2f8", stroke=SQS, rx=10)
s.rotulo(135, 358, "Fila = fila de senhas", tam=16, peso=700, cor=SQS)
s.rotulo(135, 384, "Quem pede não espera", tam=14.5); s.rotulo(135, 404, "quem vai atender.", tam=14.5)
s.rotulo(135, 436, "Tópico = alto-falante", tam=16, peso=700, cor=SNS)
s.rotulo(135, 462, "Um aviso, vários ouvintes.", tam=14.5)
s.salvar("d06-mensageria")

# ---------------------------------------------------------------------------------------------- D8 estados do pedido
s = Svg(1000, 330)
def pilula(x, y, w, cor, t):
    s.rect(x, y, w, 46, fill=cor, rx=23); s.text(x + w / 2, y + 30, t, size=17, peso=700, cor="#fff")
pilula(30, 40, 170, SQS, "RECEBIDO"); pilula(300, 40, 190, "#b45309", "PROCESSANDO"); pilula(590, 40, 190, VERDE, "CONFIRMADO")
pilula(30, 150, 170, VERM, "ESGOTADO")
s.seta([(200, 63), (300, 63)]); s.rotulo(250, 52, "fila", tam=14)
s.seta([(490, 63), (590, 63)]); s.rotulo(540, 52, "Lambda", tam=14)
s.rotulo(225, 170, "ou, se faltar estoque, o pedido já nasce assim", anchor="start", tam=15, cor=VERM)
s.rotulo(225, 194, "(e não passa por PROCESSANDO)", anchor="start", tam=15, cor=VERM)
s.text(30, 270, "Na tela do site, a barra de 4 etapas acompanha o status:", size=16, peso=700, anchor="start")
for i, (t, cor) in enumerate([("Registrada", VERDE), ("Em fila", VERDE), ("Processando", VERDE), ("Notificada", VERDE)]):
    s.rect(30 + i * 235, 285, 215, 26, fill=cor, rx=4); s.text(30 + i * 235 + 107, 304, t, size=15, peso=700, cor="#fff")
s.salvar("d08-estados-pedido")

# ---------------------------------------------------------------------------------------------- D10 provisionamento
s = Svg(1000, 330)
passos = [("1", "S3", "bucket e imagens", S3), ("2", "DynamoDB", "4 tabelas", DDB), ("3", "Dados", "11 relíquias", DDB), ("4", "SQS e SNS", "fila, DLQ, tópico", SQS),
          ("5", "Lambdas", "10 funções", LAM), ("6", "Gatilhos", "fila e tópico → Lambda", LAM), ("7", "API Gateway", "rotas → Lambdas", AGW), ("8", "Aquecer", "primeira chamada", CINZA)]
for i, (n, nome, sub, cor) in enumerate(passos):
    x = 20 + (i % 4) * 245; y = 30 + (i // 4) * 140
    s.rect(x, y, 215, 100, fill=cor, rx=12)
    s.o.append('<circle cx="%d" cy="%d" r="17" fill="#fff"/>' % (x + 26, y + 28)); s.text(x + 26, y + 34, n, size=17, peso=700, cor=cor)
    s.text(x + 120, y + 45, nome, size=19, peso=700, cor="#fff"); s.text(x + 107, y + 76, sub, size=15, cor="#fff")
    if i % 4 != 3: s.seta([(x + 215, y + 50), (x + 245, y + 50)])
s.seta([(900, 130), (900, 150), (127, 150), (127, 170)], cor=CINZA)
s.text(500, 310, "Um único comando (provisionar.py) executa as 8 etapas e pode ser repetido sem estragar nada.", size=16, peso=700)
s.salvar("d10-provisionamento")
print("diagramas gerados em", SAIDA)
