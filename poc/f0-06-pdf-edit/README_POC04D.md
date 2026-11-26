# POC-04D — Interface gráfica experimental v0.0.3d

Esta janela Tkinter reutiliza as funções dos três motores CLI anteriores (editor.py, style_editor.py, image_editor.py). Não modifica os leitores ou seus códigos; não é ainda a interface Electron definitiva. Não requer nova dependência pip. Tkinter vem habitualmente com a instalação oficial do Python para Windows.

A partir de `poc/f0-06-pdf-edit`:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe editor_gui.py
```

45 testes esperados. Abra Documento de texto, clique na caixa tracejada azul do status para selecionar (contorno verde). Escolha Substituir texto, informe `Status: APROVADO` e clique Aplicar e salvar como. Salve com nome novo na pasta saida. A prévia passa a mostrar a cópia salva em modo somente leitura. Use Próxima para conferir página 2. Voltar ao original permite um novo experimento independente. Para Formatar texto, selecione novamente o objeto, escolha a operação, mantenha os valores padrão (verde #059669, 22 pt, dx=30, dy=-10) e salve com outro nome.

Documento de imagens: selecione a imagem azul para substituir, mover/redimensionar ou excluir. Para inserir, não é necessário selecionar. A imagem verde JPEG fornecida é usada para inserir/substituir. Valores padrão de geometria: X=330, Y=500, largura=150, altura=90 pt; origem PDF inferior esquerda. Salve cada resultado com nome novo e volte ao original antes do próximo teste. Nenhum resultado sobrescreve arquivo existente. A seleção e a caixa de contorno são somente controles visuais; as alterações são feitas nos objetos reais do PDF.

Limites: apenas as duas fixtures fornecidas e seus objetos de teste na primeira página; segunda página e resultados são somente leitura. Sem edição acumulativa, arrastar diretamente, desfazer/refazer, abertura de PDFs arbitrários, alteração de família de fonte, edição complexa ou escolha de imagens externas. Não constitui remoção segura de dados. Não use documentos pessoais. Mantenha saídas na pasta saida, não versione .venv, arquivos gerados ou documentos pessoais. Segurança e licenças de produção permanecem pendentes.

Validação Linux: 45 testes unittest (35 anteriores + 10 novos), renderização PPM RGB sem Pillow em tempo de execução e smoke test gráfico Tkinter com Xvfb: seleção por coordenadas, edição/salvamento de texto, prévia do resultado, navegação, retorno ao original, seleção e movimentação de imagem. Diálogo nativo de salvamento e interação manual no Windows ainda pendentes; smoke test programático chamou save_to diretamente. Não confundir teste gráfico local com teste de integração Electron.
