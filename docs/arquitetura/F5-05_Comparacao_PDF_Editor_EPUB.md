# F5-05 — Comparação PDF e editor EPUB
MarcialReader v0.5.0 · revisão 0.85 · 28/11/2026. Rastreabilidade: F5-00, RF-ORG-04, RF-EPUB-07.

## Comparação PDF
Ferramentas > Comparar PDFs. Selecionar dois PDFs distintos já abertos, anterior A e revisado B. Compara páginas pela mesma posição, sem realinhar páginas inseridas no meio. Intervalo de até 100 páginas, processamento sequencial, timeout cooperativo de 120 s; cancelamento. PDF protegido (permissões retornadas) bloqueado. PDF.js já aprovado, sem envio ao motor nativo, sem nova leitura arbitrária de caminhos.
- Normalização NFC e espaços, texto até 250.000 caracteres extraídos por página, trecho inicial da região divergente com contexto limitado, semanticamente não é diff completo.
- Geometria do viewport intrínseco; amostragem em canvas branco 420 × 420, limiar por pixel RGB acima de 16; prévias 750 × 750 e mapa vermelho. Não é prova de igualdade visual absoluta, binária ou forense. Não realiza OCR; conteúdo não visível/alterações sutis podem escapar.
- Classes: sem diferença detectada, modificada, adicionada e removida. Filtro e navegação. Relatório TXT UTF-8, intervalo e resultados, limitado a 512 KiB; salvamento exclusivo e cancelável.
- Amostras comparacao_A.pdf e comparacao_B.pdf: página 1 igual, página 2 texto alterado, página 3 imagem/forma colorida alterada sem alteração textual, página 4 nova em B. Inverter A/B identifica página removida.

## Editor EPUB
Ferramentas > Editar EPUB · laboratório. Fixture sintética EPUB 3 refluível, três capítulos, sem DRM. Edite título, autor, editora, idioma, descrição, título dos capítulos e conteúdo em texto simples. Sem importação de livros arbitrários, sem HTML livre, edição de imagens, anexos, reorganização ou DRM. Títulos/autor obrigatórios; corpo obrigatório; limites de comprimento e idiomas da interface. Escapamento XML; arquivo ZIP com mimetype de EPUB sem compressão e manifesto, spine e documento de navegação. Metadados (inclusive descrição) são gravados no OPF; título, autor, idioma, editora, sumário e texto conferidos pelo leitor integrado antes de habilitar salvamento. Data de modificação e ID fixos na demonstração para permitir verificação determinística. Não equivale a validação EPUBCheck ou suporte de editor universal.
- Descartar ajustes, restaurar original, última prévia válida após rejeição, cancelamento do salvamento, nova cópia exclusiva. Validação de arquivo pelo leitor e verificação da fixture intacta. Canais IPC de finalidade restrita, sem receber caminhos arbitrários.
- Nenhuma dependência nova, migração SQLite ou mudança no runtime privado. Não modifica originais, marcações e biblioteca. Gate de edição nativa de PDFs pessoais permanece bloqueado.

## Homologação
Executar check, test, 3 testes Python recuperação, 22 do editor privado, build e smoke completo. Testar comparação e editor EPUB pelo roteiro, confirmar regressões, originais e saída separada. Não criar commit até F5-06. Manter metas, riscos e gates existentes.
