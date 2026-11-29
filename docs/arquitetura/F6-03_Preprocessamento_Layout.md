# F6-03 — Pré-processamento e layout de OCR
Entrega 28/11/2026 (Manaus) · v0.6.0 · revisão 0.90.
Rastreabilidade RF-OCR-03 e RF-OCR-05 (parcial, layouts conhecidos).

## Interface
Ferramentas > Preparar digitalização · laboratório.
Prévia lado a lado original/tratamento; selecionar amostra, idioma (por, eng,
por+eng), rotação 0/90/180/270, redução de ruído, contraste, correção automática
da inclinação, binarização, layout texto comum/duas colunas/tabela conhecida.
Botões Sem tratamento/Recomendado, Reconhecer texto, Cancelar, indicador de
ângulo, dimensões, acurácia por referência e tempo de processamento.
Resultados: texto copiável, duas colunas na ordem de leitura e tabela 4×2.
O PDF aberto não é usado: aviso explícito no laboratório de F6-02 e F6-03.

## Algoritmos
Quatro amostras sintéticas em escala de cinza, 912.000 pixels cada, armazenadas
como PGM compactado gzip; hash de bytes compactados e limite/descompactação
exata antes de ler pixels. Uma amostra de cadastro fictício não oficial,
inclinada 6°, ruído impulsivo e contraste baixo; texto lateral; duas colunas;
tabela simples. Sem dados pessoais ou documento oficial reproduzido.
Rotação ortogonal exata, filtro mediano 3×3, normalização percentil 1–99,
estimador de inclinação ±12° em passos de 0,5°, projeção de pixels escuros,
rotação com amostragem por vizinho mais próximo e limiar Otsu.
Prévia PNG grayscale de geração própria; origem não modificada.
Regiões conhecidas: colunas esquerda/direita; grade 4×2 em ordem linha-coluna.
OCR Tesseract local recebe PGM gerado em memória, PSM 6 para texto/colunas
e PSM 7 para células; timeout de 30 s por chamada, saída limitada, cancelamento.

## Segurança e limitações
Somente IDs de fixture autorizadas e opções enumeradas. IPC da janela
autorizada; não aceita caminho ou bytes arbitrários. Não salva PDF pós-
tratamento nem combina deskew com grades conhecidas. Correção automática
de inclinação não é detecção de orientação 90°. Grade/colunas conhecidas
não são detecção universal de estrutura; tipos de layout complexos, texto
manuscrito, recorte de páginas e caminhos arbitrários pendentes. Acurácia
sobre o gabarito sintético não representa um corpus real. Tesseract continua
fora de sandbox do SO; gates de confinamento, limites, corpus e licenças
mantidos para documentos pessoais. Priorizar integração com PDF selecionado
assim que o gate for satisfatoriamente demonstrado. Sem telemetria nova,
sem dependência npm nova, runtime PDFium e SQLite preservados.

## Evidências locais e aceite
292 unitários (12 novos), TypeScript/build, 3 recuperação e 22 editor.
Quatro testes integrados focalizados Linux aprovados com Tesseract eng;
modelo por indisponível localmente, cadastro 94,83% com eng e
limiar local ajustado a 90%; rotação, duas colunas e grade 100% com eng.
Inclinação corrigida em 6°. Windows: 136 integrados esperados (quatro novos),
incluindo OCR por do cadastro com meta de 95%, eng nos outros três.
Validação funcional e suite completa ainda a executar no Windows do
responsável. Para testar a diferença, desativar filtros, reconhecer, ativar
Recomendado, reconhecer novamente; registrar acurácia e comparar com referência.
