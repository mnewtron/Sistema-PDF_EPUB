# F7-02 — Sanitização e redação definitiva
MarcialReader v0.7.0, revisão 0.99 | 29/11/2026 (Manaus)
RF-SEC-03/07; F7-01 homologada.

## Laboratório e decisão de segurança
Amostras sintéticas fixas, sem seletor de arquivo, sem caminho ou bytes na IPC:
- sanitizacao_demo.pdf: duas páginas, Helvetica/WinAnsi, três linhas visíveis por página, uma linha invisível por página, metadados Info e XMP, anotações, anexo e ações JavaScript inertes de demonstração. SHA-256 fd85dfe48ae57cd5b361404dc8a1cd6d36a083d5c9a22c77a2ba79b9b6b85491.
- assinatura_marcador_demo.pdf: marcador /Sig, /ByteRange e /SigFlags de teste, sem assinatura criptográfica válida; não serve para avaliar autenticidade ou certificado. SHA-256 1d8cdb4e73436247576f338eb5457ae17452ec415a717f61b2110fc3057cef6a.
Amostras não são abertas nem executadas pelo laboratório. São lidas como dados pelo worker após hash e tamanho; nenhuma ação é executada. Não importar os PDFs de origem por outros fluxos para este teste. Nenhum documento pessoal, protegido, imagem, formulário, camada ou PDF arbitrário é sanitizado. A F7-02 não altera as políticas F7-01A/B.

## Método
pypdf 6.21.4, mesmo runtime verificado da F7-01B, sem novos pacotes.
O subprocesso é fixo, usa -I -B, stdin JSON de tamanho limitado, timeout e saída limitada, motor com inventário conferido. A fonte é restrita pelo SHA-256 no processo principal e no worker. Os objetos da amostra são examinados quanto a indícios de assinatura; o bloqueio ocorre antes de abrir a caixa de salvamento. Não há validação de PAdES nesta etapa.
Para a amostra normal, reconhece uma gramática de operações textuais exata das duas páginas, em coordenadas conhecidas, preserva texto visível, posição, tamanho e acentuação. Remove a linha invisível e, em modo redação definitiva, substitui cada trecho escolhido (p1/p2) por [TRECHO REMOVIDO]. Os caracteres originais selecionados não são copiados. O novo PDF é construído com páginas e recursos novos, nunca clonado nem salvo incrementalmente; sem copiar objetos antigos, metadados, anexos, anotações ou ações. Substituição textual não é simples sobreposição gráfica.
Antes de publicar, reabre a saída, verifica os textos esperados, caixas de página, dicionários permitidos, ausência de metadados, anotações, segredos selecionados, marcadores ocultos/ativos e história incremental; revalida os hashes. Salvamento exclusivo fora do projeto; arquivo temporário de saída já sanitizada e link exclusivo. Cancelamento não publica.
As duas amostras cobrem uma família controlada de documentos simples. O método não prova sanitização genérica de PDFs complexos, objetos de imagem, OCR, fontes especiais, conteúdo comprimido arbitrário ou assinatura real; ampliação depende dos gates e corpus adicionais. Nenhuma promessa de eliminação de dados da fonte, backups, memória ou outras cópias.

## Evidência de desenvolvimento
- 384 unitários, TypeScript, build; 3 Python recuperação, 4 Python proteção, 7 Python sanitização.
- 14 cenários Electron focados, incluindo 5 F7-02: confirmação/cancelamento, sanitização visível, redação com PDF.js em duas páginas, bloqueio de marcador, exclusividade e originais.
- Poppler pdfinfo: dois PDFs gerados com 2 páginas, Letter, sem form, JavaScript, metadados personalizados ou stream XMP. pdfdetach: 0 anexos. pdftotext: sanitização mantém os dois tokens visíveis; redação retém somente texto público, marcadores de remoção e linhas preservadas; texto invisível não consta de nenhuma saída.
- Windows: 384 unitários, 3 recuperação, 22 editor privado, 4 proteção, 7 sanitização e 171 integrados esperados, homologação pendente. O runtime de segurança já homologado não é reinstalado. Sem alteração de lock npm, SQLite, Tesseract, runtime privado ou commit. F7-03 somente após homologação e autorização.
