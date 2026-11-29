# F6-05A — Conversão de PDF aberto
**MarcialReader v0.6.0 | revisão 0.92 | 28/11/2026 (Manaus)**

## Escopo
Arquivo > Converter PDF: usa o PDF ativo, com seleção de página atual, todas ou intervalo; TXT UTF-8 com BOM, páginas identificadas, texto extraível na ordem do PDF.js (sem garantia de reconstrução de layout); PNG/JPEG com 96, 150 ou 300 DPI, uma imagem rasterizada por página, fundo branco e rotação intrínseca. Não inclui as marcações locais, o papel escuro nem a rotação meramente visual. Não extrai imagens internas como objetos. Páginas sem texto são identificadas; se todas estiverem sem texto, a exportação TXT é recusada e informa necessidade de OCR. PNG/JPEG funcionam em digitalizações sem OCR.

## Segurança
PDF.js no renderer isolado (mesmo leitor homologado); sem execução do editor nativo ou Tesseract para esse caminho. Qualquer PDF com restrições detectadas ou impossibilidade de verificar permissões é bloqueado no renderer, alinhado à política conservadora de exportação existente. O main autoriza origem e lease aberto, valida contrato e limites de tamanho/dimensões/cabeçalho, não interpreta o PDF. A verificação de permissões depende do renderer confiável e não equivale a DRM robusto. Diálogo nativo escolhe destino; não aceita caminhos enviados pelo renderer. TXT ou imagem única: gravação exclusiva (hard link após staging sincronizado); várias imagens: subpasta exclusiva com nomes por página original, limpeza best-effort de arquivos próprios em falha. Pasta do projeto, caminhos de rede UNC, links e sobrescrita são bloqueados. Nenhum upload ou alteração de DB/original. Falha fechada para sistemas de arquivos sem hard links; escolha disco local NTFS.

## Recursos
200 páginas por lote TXT e 8 MiB; 25 páginas PNG/JPEG, 16 MP por página, 64 MP e 64 MiB por lote; proporção preservada; JPEG 92% de qualidade. Em documentos grandes, selecionar intervalos menores ou DPI menor. Limites provisórios de memória; não constituem limite total do documento. Processamento sequencial, progresso por página, cancelamento durante preparação (extração de texto pode concluir a página em curso antes de parar). Cancelamento pelo diálogo nativo não escreve saídas.

## Verificação
15 novos unitários, 5 novos smoke de UI/IPC: TXT acentuação/intervalo, PNG 96 DPI, JPEG digitalização e pasta múltipla, intervalo inválido/cancelamento/sobrescrita/pasta do projeto, PDF protegido e digitalizado sem texto. Desenvolvimento Linux: 323 unitários, 3 recuperação, 22 editor em runtime Linux aprovado, TypeScript/build e 5 smoke focalizados aprovados. Esperados 146 smoke Windows após execução completa; não equivalem à homologação no computador do responsável.

## Gates
F6-05B e C ainda pendentes. OCR da aba ativa, captura física scanner e edição nativa de PDF pessoal não habilitados por esta entrega. Não altera metas de desempenho, auditoria ou gate final.
