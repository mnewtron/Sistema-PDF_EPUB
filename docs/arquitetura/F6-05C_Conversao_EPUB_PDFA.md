# F6-05C — PDF ↔ EPUB e candidato PDF/A-2b

Revisão proposta 0.94 · MarcialReader v0.6.0 · fase em validação.

## Escopo entregue

- Arquivo > Converter PDF > EPUB: EPUB 3 refluível, um capítulo por página selecionada, sumário de navegação, identificador UUID, metadados da conversão, escapamento XML, texto editável e acentos. Limites 200 páginas, 512 KiB e 4.000 linhas. Sem OCR embutido, reconstrução de layout, imagens ou tabelas originais.
- Arquivo > Office / HTML / EPUB para PDF: EPUB 2/3 sem DRM, UTF-8, XHTML bem formado. Ordem do spine OPF e prévia de texto. PDF A4 pesquisável por impressão HTML isolada já homologada. Sem preservar imagens, links, estilos, tipografia ou paginação original. Não segue recursos externos e não executa scripts. EPUB que use DTD/entidades, conteúdo ativo, criptografia/ofuscação ou capítulos em formato não suportado é rejeitado. Limite de arquivo 25 MiB; ZIP 100 MiB expandido; 4.000 entradas; XML 2 MiB por parte e 8 MiB total; até 200 capítulos e mesmos limites de texto.
- Arquivo > Converter PDF > PDF/A-2b (candidato visual): 96/150/300 DPI, até 25 páginas, 16 MP por página, 64 MP e 64 MiB por lote. Rasterização RGB com fundo branco, JPEG de linha de base, PDF 1.7 reconstruído sem copiar objetos do original, ICC sRGB embutido, OutputIntent, XMP de identificação, xref e ID. Preserva aproximadamente tamanho/orientação física (arredondamento de pixels); JPEG é com perdas. Não mantém texto pesquisável, fontes vetoriais, formulários, links, assinaturas ou metadados originais. Não é PDF/A-2a nem PDF/A-2u.
- Validação formal por arquivo: use veraPDF no perfil 2b, não apenas a extensão ou o XMP. O aplicativo sinaliza candidato mesmo quando amostras foram aprovadas, pois a confirmação aplica-se a cada saída.
- Sem dependências novas no package-lock, sem acesso à internet durante as conversões, sem alteração do runtime privado, SQLite, Git ou documentos de origem.

## Arquitetura e segurança

Reaproveita os IPCs estritos da F6-05A/B, a autorização de origem e lease do PDF, seleção nativa e gravação exclusiva. EPUB é analisado em memória: nomes/duplicatas/DRM/limites por yauzl; XML em DOM inerte, manifesto e spine, texto sem anexar nós de origem. Não usa caminhos vindos do renderer para leitura ou gravação. PDFs protegidos não são convertidos. Destino fora do projeto, sem sobrescrita; cancelamentos sem modificar documentos. Saídas estruturais textuais não são substitutos dos originais.

Perfil ICC sRGB gerado pelo Little CMS via Pillow, declaração de copyright do perfil "No copyright, use freely"; bytes incorporados como base64 em pdfa-srgb.json. Sem introduzir biblioteca em runtime.

## Homologação

A execução Windows integral é exigida (158 casos integrados esperados), incluindo os 154 anteriores e quatro novos. O resultado Linux focado e evidência veraPDF estão documentados no relatório de desenvolvimento. A conformidade da amostra não garante a de qualquer documento futuro. F6-06 após validação; nenhum commit nesta etapa.

### Resultados de desenvolvimento
348 unitários, 3 recuperação, 22 editor, TypeScript/build e 17 smoke focalizados aprovados (5 F6-05A, 8 F6-05B, 4 F6-05C). O EPUB produzido reabriu no próprio leitor; EPUB 2/3 convertido reabriu com texto. veraPDF 1.30.4: saída visual de duas páginas da interface aprovada no perfil 2b, 144 regras aprovadas e 0 falhas (247 verificações). O smoke integral Linux headless foi incompleto e apresentou 7 falhas em casos anteriores de busca/marcações/impressão, sem diagnóstico causal concluído. Homologação Windows obrigatória. Evidências em docs/validacao/evidencias/F6-05C_Desenvolvimento.json e F6-05C_veraPDF_2b.xml.
