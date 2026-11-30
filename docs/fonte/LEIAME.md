# Como regenerar a documentação

O PDF e o Word em `docs/` são gerados por estes arquivos. Para editar só o texto, é mais fácil abrir o `.docx` no Word.
Para regenerar tudo (precisa de Node 22, Python 3 e Microsoft Word instalado):

```powershell
cd docs/fonte
npm install docx                                   # biblioteca que escreve o .docx
python diagramas.py svg                            # desenha os diagramas em SVG
node render_svgs.js svg img                        # converte os SVG em PNG (usa o Edge)
node gerar.js saida.docx                           # monta o documento
powershell -File converter.ps1 -Docx <caminho completo>\saida.docx -Saida <caminho>\final.docx -Pdf <caminho>\final.pdf
```

As capturas de tela do site (`img/app-*.png`) e o exemplo de e-mail são imagens prontas; para trocá-las, substitua os arquivos.

O roteiro de apresentação (`docs/Roteiro-de-Apresentacao.pdf`) é gerado por `node roteiro.js saida.docx` e convertido do mesmo
jeito, com o `converter.ps1`.
