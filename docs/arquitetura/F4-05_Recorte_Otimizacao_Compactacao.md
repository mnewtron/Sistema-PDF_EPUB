# F4-05 — Recorte, otimização e compactação

MarcialReader v0.4.0 · revisão 0.78 · 28/11/2026 · em homologação

## Recursos

Aba de PDF ativo: Arquivo > Recortar / Compactar (atalho visual por ícone
de ajustes). Diálogo modal com três modos, preparação antes do salvamento,
tamanho de origem, tamanho da saída e economia percentual. A cópia é escrita
pelo fluxo exclusivo existente de PDF organizado; cancelamento mantém a
preparação, destino existente nunca é sobrescrito. Nenhuma nova dependência,
migração SQLite, leitura de arquivo arbitrário ou IPC.

### Recorte
Margens em mm na orientação efetiva da página (0/90/180/270), intervalo
de páginas específico ou todas, navegação de prévia com máscara. Validação
de dimensões, limites 0–1000 mm e área restante de pelo menos 10 pontos por
lado. O worker fixado usa CropBox dentro da área visível anterior, preservando
MediaBox e a rotação. Páginas não selecionadas conservam as caixas anteriores.
Conferência com worker padrão: reabertura, quantidade, rotação, geometria,
sumário, assinatura das anotações incorporadas e comparação visual reduzida
com a região correspondente da origem. Para páginas recortadas o texto
extraído pode variar (conteúdo fora da área); para demais páginas a igualdade
do texto é exigida. **Não é ferramenta de rasura ou remoção segura de conteúdo.**
Alterações de margens não são realizadas no original.

### Otimização estrutural
Reconstrução nativa via PDF.js, sem alteração deliberada da qualidade das
imagens. O writer pode comprimir fluxos elegíveis e descartar objetos não
referenciados; o resultado é reaberto e conferido como em F4-04: texto, geometria,
rotação, sumário, anotações e miniaturas. Não se promete economia para todos os
arquivos, em particular já otimizados. Se a saída não for menor, bloqueia o
salvamento e informa os tamanhos. Metadados, conformidade PDF/A, tags, links
complexos e outros recursos não são integralmente verificados nem garantidos.

### Compactação de digitalizações
Opt-in explícito; somente documentos com pelo menos uma imagem em cada página,
sem texto extraível (inclusive OCR extraível), anotações, sumário ou destinos.
Bloqueia os documentos com proteção, assinatura, formulários, scripts ou anexos.
Renderiza sequencialmente uma página por vez em fundo branco e JPEG RGB.
Alta: até 180 dpi (JPEG 0,88); equilibrada: até 120 dpi (0,72); arquivo menor:
até 96 dpi (0,54). Teto adicional de 3000 pixels no maior lado; DPI efetivos
podem ser inferiores. Mantém contagem, ordem, tamanho físico visível,
orientação e rotação. Confere abertura, dimensões, rotação e diferença média
de miniaturas (limite 22/255) com o worker padrão. Essa comparação não
garante legibilidade em todos os zooms: verificar visualmente a cópia.
A rasterização pode perder vetores, transparência, metadados, coordenadas
originais, estrutura e recursos não detectados; apenas cópia com perdas
explicitamente aceita. Se não houver redução, não oferece salvamento.

## Limites e riscos
Recorte/otimização: 500 páginas, 100 MiB origem/saída; compactação raster:
200 páginas, 100 MiB de origem, 90 MiB de JPEGs acumulados e 100 MiB de saída,
180 segundos de processamento por operação; largura/altura física de 10 a
14.400 pontos para digitalizações. Mantém limites do motor PDF.js. Pode
recusar documentos de geometria incomum, complexos, que não passem as
verificações ou excedam memória/tempo. Nenhuma alteração de metas originais.
Marcações locais permanecem no original, não são migradas para a nova cópia.
Sempre revisar o resultado antes de uso. Não substituir os originais.

## Gate
205 testes unitários, 111 integrados, 3 testes Python, TypeScript, build,
regressão funcional Windows. Consolidar somente na F4-06 após aceite F4-05.
