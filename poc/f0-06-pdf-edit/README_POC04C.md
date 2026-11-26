# POC-04C — Imagens em PDF (v0.0.3c)

Prova de conceito restrita ao PDF sintético `fixtures/MarcialReader_imagens_teste.pdf` e às duas imagens JPEG fornecidas. Reutiliza pypdfium2 5.8.0, o ambiente virtual existente e `editor.py`, sem instalar dependências novas. Não substitui o editor anterior nem os leitores. Coordenadas PDF em pontos, origem inferior esquerda; largura e altura de 24–300 pt, sem rotação, colisões bloqueadas. Não constitui ferramenta de redação segura: excluir um objeto não garante a eliminação forense dos dados da imagem.

No PowerShell, a partir de `poc/f0-06-pdf-edit`:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe image_editor.py inserir --saida saida/imagens_inserida.pdf
.\.venv\Scripts\python.exe image_editor.py substituir --saida saida/imagens_substituida.pdf
.\.venv\Scripts\python.exe image_editor.py mover --x 330 --y 500 --largura 150 --altura 90 --saida saida/imagens_movida.pdf
.\.venv\Scripts\python.exe image_editor.py excluir --saida saida/imagens_excluida.pdf
explorer.exe .\saida
```

Cada comando parte do original sintético, gera um arquivo independente e recusa sobrescrever saídas existentes. Se repetir, use nome de saída novo. Na página 1: inserir mantém A azul e adiciona B verde; substituir troca A por B na mesma posição; mover desloca A para a direita e reduz; excluir remove A. Página 2 permanece igual. Não use PDFs pessoais/importantes/assinados. Nenhuma interface gráfica adicionada.

14 novos testes + 21 regressões = 35 aprovados em Linux, Python 3.13, pypdfium2 5.8.0. A validação Windows é pendente. Os testes verificam objetos, bitmap das imagens, caixas, texto, original, página 2 e rejeições. A comparação visual de quatro resultados foi feita com PDFium. Não cobre documentos arbitrários, imagens compartilhadas, transparência, PNG ou imagens dentro de Form XObjects.
