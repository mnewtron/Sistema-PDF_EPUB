# F4-02 — Criação de PDF a partir de imagens
MarcialReader v0.4.0 · 28/11/2026 · Homologação Windows pendente

## Escopo
- Arquivo → PDF de imagens, e Início → Criar PDF de imagens. Mantém F4-01.
- Seleção múltipla JPG/JPEG e PNG de arquivos locais; miniaturas e ordem editável, remoção individual e limpeza.
- Cada imagem corresponde a uma página. A4, A5, Carta, Legal; retrato ou paisagem; margem mínima 0, 10 ou 20 mm. Centralização proporcional sem recorte.
- Conversão JPEG RGB sobre branco, qualidade 0,90, até 2400 px no maior lado; respeita a orientação EXIF interpretada pelo Chromium. Não é conversão sem perdas, não preserva metadados, transparência, animação nem texto pesquisável. OCR fica em fase posterior.
- Limites: 20 páginas, 10 MiB/arquivo, 40 MiB/seleção, 40 MiB em JPEGs convertidos, dimensões até 8192 px e 16 milhões de pixels na origem. Limites são salvaguardas, não garantias de desempenho em qualquer hardware.
- Lista anterior preservada se seleção ou conversão falhar; salvar como PDF novo, sem substituir arquivo existente. Abrir o resultado pelo seletor de documentos usual.

## Fronteiras
- Seletor nativo no main: nenhum caminho de entrada ou saída aceito via IPC; retorna nomes, dimensões, tipo e bytes limitados. Verifica formato, cabeçalhos, tamanho e origem. Sem decodificação nativa antecipada no main.
- Renderer isolado decodifica sequencialmente via createImageBitmap e reencoda via canvas. Bitmap e canvases liberados; JPEG e miniatura ficam apenas durante o diálogo.
- Main valida DTO e dimensões JPEG RGB baseline; monta PDF com objetos fixos, fluxos binários com comprimentos e offsets xref em bytes, ID aleatório. Não recebe sintaxe PDF, somente bytes JPEG limitados. Checagem de cabeçalho não é verificação integral do fluxo de imagem.
- Publicação exclusiva com arquivo temporário sincronizado e hard link local. Não altera SQLite, CSP, sandbox, dependências, originais nem PDFium. Sem autorização de edição nativa arbitrária.
- Formatos fora do escopo inicial: TIFF, HEIC, GIF, BMP e WebP. Sem OCR, compressão configurável avançada ou captura de scanner. Riscos de codec, memória e corpus seguem para os gates existentes.

## Validação
Executar check, test, 3 testes Python, build, smoke (94 checks esperados) e roteiro funcional em Windows. Testes de criação em branco e recuperação permanecem ativos. Os dois arquivos sintéticos em resources/fixtures são originais do projeto e não contêm dados pessoais.
