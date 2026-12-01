# F10-02B — compatibilidade e semântica de leitura
30/11/2026 (Manaus) | v0.9.0 | revisão documental 1.26 | 14º checkpoint preservado.
F10-02A homologada pelo responsável (34 critérios, 585 unitários, 12 Python F10-01 e 245 integrados). F10-02B autorizada. F10-02 permanece em execução por incrementos.
 
## Entrega
- RF-PDF-01: corpus sintético de PDF 1.7/2.0, duas páginas cada, Helvetica/WinAnsi, raster RGB, acentuação, rotação da segunda página. Poppler extraiu texto e renderizou ambos independentemente em desenvolvimento. Não representa conformidade completa PDF 2.0, fontes incorporadas complexas ou todos os recursos ISO.
- RF-PDF-05/06: regressão de duas páginas, prévia de impressão e cancelamento estendida ao corpus. Tela cheia nativa não implementada neste incremento; modos compacto/expandido, F7/F8, zoom, navegação e retomada anteriores são preservados e reavaliados manualmente.
- RF-EPUB-05: reconstrução XHTML preserva apenas dir (ltr/rtl/auto), idioma de sintaxe restrita, colspan/rowspan de 1–32 e scope de cabeçalho. Tags bdi, bdo e tfoot permitidas; raster por Blob local. A direção herdada é aplicada em invólucro interno, não muda direção da paginação externa. Conteúdo ativo, CSS do autor, atributos arbitrários, rede e SVG não são habilitados. Textos continuam no mesmo fluxo lógico para âncoras. Tabelas simples e bidirecionalidade dentro do conteúdo são ampliadas, não implica layout fixo ou progressão RTL de páginas.
- EPUB de layout fixo global ou seção linear pre-paginated é recusado com diagnóstico explícito, não refluído silenciosamente. EPUB de teste com layout fixo comprova a recusa; caso por capítulo coberto também por unidade.
- Corpus contém atributos descartáveis e é conjunto de testes de compatibilidade, não corpus certificado formalmente por EPUBCheck. Nenhum DRM removido ou executado. Somente texto sintético e raster criado para este teste.
 
## Leitura em voz alta / RF-PDF-07 e RF-EPUB-06
Avaliação de escopo: síntese de voz requer inventário de vozes locais, teste de rede desligada e verificação de origem/privacidade. Não usar serviço remoto ou voz que dependa de conexão sem autorização; não ler conteúdo protegido que não permita cópia. Parar fala ao fechar aba, separar seleção e capítulo, testar Narrador, foco e pronúncia pt-BR. Não instalar motor de voz nesta etapa. TTS, dicionário, mídia e layout fixo real permanecem pendentes. Avaliar implementação dedicada antes de 1.0; nenhuma promoção de requisitos.
 
## Aceite
8 novos testes unitários (593 no total), 7 novos cenários integrados (252 esperados). 12 testes F10-01, TypeScript, build, hashes dos cinco originais preservados e leases liberadas. Validar no Windows; sem alteração em banco, runtime, modelos ou lock npm, sem novo commit ou mudança de versão do aplicativo. Gates G1–G6 e distribuição pública bloqueados.
