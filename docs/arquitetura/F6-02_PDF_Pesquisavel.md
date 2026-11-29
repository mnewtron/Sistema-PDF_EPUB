# F6-02 — OCR PDF digitalizado e cópia pesquisável
Entrega: 28/11/2026 (Manaus) · v0.6.0 · revisão 0.89.

## Escopo
Ferramentas > PDF pesquisável · laboratório. Fixture sintética de duas páginas
JPEG (português e inglês), 1500×720 a 300 dpi, sem texto original. Prévia,
seleção de idioma (automático conhecido por página, por, eng, por+eng),
reconhecimento das duas páginas, tempo, texto e acurácia por página, cancelamento,
salvamento explícito de nova cópia e reabertura pelo leitor normal.
Não modifica o PDF, as anotações ou o SQLite originais; a cópia é independente.

## Implementação
IPC limitado a operações da janela autorizada e objeto versionado de idioma;
nenhum caminho ou bytes externos aceitos. Original e streams JPEG fixos
verificados por SHA-256. Tesseract já instalado, via stdin/stdout e modo TSV;
geometria e tamanho de saída validados, tempo e cancelamento controlados.
A camada invisível (PDF text rendering mode 3) é posicionada por palavra usando
as caixas reconhecidas, fontes PDF básicas e codificação WinAnsi limitada.
Atualização incremental conserva cada byte original como prefixo. Não
rasteriza novamente nem recomprime as imagens. Salvar usa publicação exclusiva
existente, bloqueia sobrescrita; cancelar salvamento preserva a cópia preparada.
Nenhuma dependência npm nova nem alteração do runtime privado.

## Limites e gates
Apenas a fixture verificada, sem OCR de arquivo arbitrário, sem entrada do
scanner, sem garantia de Unicode geral, layout complexo, precisão em
documentos degradados, ordenação de colunas ou PDF/A. O modo automático é a
seleção do idioma já conhecido de cada página, não detecção automática.
Tesseract externo não é um sandbox de SO. Gates de confinamento, limites de
recursos, corpus, licenças e distribuição permanecem. F6-03 avaliará o
pré-processamento; F6-04 lotes e digitalização. Não usar a cópia como rasura.

## Qualidade
Desenvolvimento Linux: TypeScript/build, 280 unitários (12 novos), 3 recuperação
e 22 editor; smoke focalizado 4/4 com motor local inglês (o teste focalizado
usou eng também para a página portuguesa, limiar 90% nessa página).
Extração via PDF.js/Poppler e igualdade de renderização de páginas original e
cópia verificadas. Acurácia local inglesa 100%; português com modelo inglês
93,15%, não é um teste do modelo por. Windows: 132 integrados esperados com
motor real por/eng conforme F6-01, limiar 95% em ambas as páginas. O relatório
completo no Windows e homologação funcional ainda estão pendentes.

## Reteste
Abrir resources/fixtures/ocr/digitalizado_demo.pdf; constatar ausência de texto.
Gerar camada de texto no menu Ferramentas, selecionar modo conhecido por página,
conferir ambas e salvar em pasta externa ao Git. Reabrir, buscar Ação e
Optical character recognition, conferir seleção/cópia, paginação, aparência e
abertura em outro leitor. Cancelar OCR e salvar; tentar sobrescrever original
(será bloqueado). Repetir offline e validar regressão F6-01 e módulos anteriores.
