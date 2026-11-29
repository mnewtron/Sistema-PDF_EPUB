# MarcialReader v0.6.0 — Plano de desenvolvimento da Fase 6
Data: 28/11/2026 (Manaus). Baseline: SRS-001 v1.0, SAD-001 v1.1, ADR-007; décimo commit confirmado pelo responsável 86319c56203113d4e649da4a6c2290ca4e19fcfa.

## Objetivo
OCR português/inglês, digitalização e conversões locais, preservando arquivos originais, dados de estudo e leitura. Prioridade a código aberto e operação sem rede. Requisitos e prioridades originais mantidos.

| entrega | escopo e rastreabilidade | aceite esperado |
|---|---|---|
| F6-01 | Motor Tesseract 5 x64 instalado separadamente; protocolo de OCR restrito a imagens de laboratório, idiomas por/eng, prévia, texto e métrica de acurácia (RF-OCR-01 M, parcial) | reconhecer duas amostras 300 dpi, >=95% de caracteres corretos por amostra; erros claros; ausência de modelo tratada; regredir leitura/edição |
| F6-02 | PDF digitalizado, texto alinhado e PDF pesquisável (RF-OCR-01/02 M) | imagem visual preservada, texto localizável e selecionável, geometria conferida, arquivo original intacto; gate antes de documentos arbitrários |
| F6-03 | Idiomas/páginas, orientação, deskew, ruído, prévia comparativa (RF-OCR-03 S); tabelas e colunas (RF-OCR-05 C) | corpus variado, amostras inclinadas, estrutura comparada a gabarito, limitações informadas |
| F6-04 | OCR em lote com progresso/cancelamento/relatório (RF-OCR-04 S); captura de scanner Windows (RF-OCR-06 C) | falhas independentes; nenhum original sobrescrito; scanner real se disponível e tratamento de ausência |
| F6-05A | PDF para TXT, PNG e JPEG (RF-CNV-01 M) | arquivos abrem, conteúdo/páginas e seleção respeitados |
| F6-05B | PDF para DOCX/XLSX/PPTX (RF-CNV-02 S); Office/HTML para PDF local (RF-CNV-03 S) | abrir em aplicativos independentes, fidelidade e perdas reportadas, conteúdo ativo e conversores confinados |
| F6-05C | PDF→EPUB, EPUB→PDF (RF-CNV-04 S); PDF/A de perfil explícito (RF-CNV-05 S) | leitura independente, capítulos quando reconstruíveis, validação independente de conformidade |
| F6-06 | regressão, qualidade, desempenho, inventário, licenças, gates, homologação e checkpoint Git | coleta completa, aceite explícito, 11º commit limpo |

RF-CNV-06 PDF/X permanece na Fase 9. C = desejável, condicionado à viabilidade/dispositivo; S e M permanecem previstos como no SRS.
 
## Tecnologias / decisões
- Tesseract 5 e modelos por/eng LSTM como candidatos aprováveis em laboratório; instalação externa x64 pelo responsável, sem redistribuição neste kit.
- PDF.js para renderização e extração. PDFium permanece restrito como no ADR-007; outras ferramentas nativas só após gate equivalente.
- LibreOffice para Office→PDF como candidato; reconstrução PDF→Office requer adaptadores e avaliação de fidelidade, não simples inversão.
- veraPDF candidato a validar PDF/A; não declarar conformidade sem relatório independente.
- WIA candidato a scanner no Windows; F6-04 depende de dispositivo compatível.
- EPUB.js para fluxo de leitura, geração EPUB sem DRM e validação independente.

## Gates
1. Nativos: identidade restrita, limites de CPU/memória/tempo/árvore de processos, acesso mínimo a arquivos, rede e corpus adversarial antes de entrada arbitrária. Laboratório não é sandbox do SO.
2. Conversão: cópias exclusivas, permissões do documento e conteúdo ativo respeitados; leitores independentes e relatório de perdas; sem promessa de reconstrução perfeita.
3. Qualidade: meta RF-OCR-01 de >=95% de caracteres em corpus limpo a 300 dpi; duas fixtures da F6-01 não substituem corpus. Medir rotação, layout, línguas e hardware mínimo.
4. Privacidade/licenças: inventariar versões/hashes/modelos e avisos, CVEs e proveniência; sem telemetria e sem dependências pagas obrigatórias.
5. Manter metas de desempenho e riscos/permissões anteriores. Não autoriza distribuição comercial.
