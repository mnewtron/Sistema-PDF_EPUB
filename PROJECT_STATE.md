# MarcialReader — Estado do projeto

Atualização: 28/11/2026 | Revisão 1.32 | Fase 0 — 8/8 tarefas concluídas | Fase 1 — 6/6 concluídas | Fase 2 — 6/6 concluídas | Fase 3 — 6/6 concluídas | Fase 4 — 6/6 concluídas | Fase 5 — 6/6 concluídas | Fase 6 — 6/6 concluídas | Fase 7 — 6/6 concluídas | Fase 8 — 6/6 concluídas | Fase 9 — 6/6 concluídas; 14º checkpoint confirmado | Fase 10 — 4/6; F10-04 homologada; F10-05 em validação | Baseline Git 74d9868dea25388adc2d52200862153cc8f01142

## Diretrizes confirmadas
- Windows inicialmente; uso pessoal e possível comercialização.
- Prioridade para tecnologias gratuitas e de código aberto.
- Offline com serviços online opcionais.
- Nome do aplicativo: MarcialReader (solicitado pelo responsável).
- Identidade visual baseada no portal Leitura Marcial (https://leituramarcial.com/), com tons mais claros e modo noturno. As referências Foxit e Adobe permanecem funcionais e de organização da interface.
- Tema claro por padrão (interpretação da preferência informada); modo noturno disponível desde o MVP. Referências recebidas: quatro imagens do ecossistema e marca. Paleta proposta extraída dos pixels; tipografia e ícone final ainda pendentes. DS-001 v1.0 aprovado em 26/11/2026.
- Desenvolvimento guiado passo a passo para iniciante.
- Máxima cobertura de funcionalidades como objetivo de longo prazo.

## Fonte oficial proposta
SRS_001_Sistema_PDF_EPUB_v1.0.docx (SRS-001 v1.0, baseline para revisão): 64 requisitos funcionais, 8 não funcionais, critérios de aceitação, roadmap e riscos.

## Decisões técnicas aprovadas para desenvolvimento (27/11/2026)
- Windows 10 IoT Enterprise LTSC 2021 x64 como ambiente inicial. Windows 11/ARM64 e instalador a validar.
- Electron 45.5.0, Chromium 156.0.8078.109, React 19.3.1, TypeScript 5.9.3, Vite 8.3.8; PDF.js 6.5.438 para leitura; EPUB.js 0.3.93 com overrides SEC-001 para EPUB refluível. Readium fica alternativa.
- Editor em subprocesso Python privado 3.14.10 com pypdfium2 5.15.2/PDFium 159.0.8149.0; JSON v1, IPC mínimo, sem shell; somente fixtures conhecidas até confinamento do SO.
- SQLite candidato à persistência; binding e integração ainda pendentes. QPDF, OCR, assinatura e demais capacidades por fases.
- Português brasileiro, preservar originais, offline e sem telemetria padrão; EPUB sem DRM no MVP.
- SAD-001 v1.1 e ADR-007 consolidam as decisões (sem alterar o SRS/MVP). Validar riscos de segurança, desempenho, licenças, instalação e compatibilidade antes dos gates correspondentes.

## Backlog da Fase 0
- [x] F0-01 — Emitir SRS v1.0 e registrar diretrizes.
- [x] F0-02 — MVP 0.3 e Design System v1.0 integralmente aprovados pelo responsável em 26/11/2026. Baseline SRS v1.0 + CR-001 rev0.3 + DS-001 v1.0; preservar requisitos M e metas S.
- [x] F0-03 — Inventariar ambiente Windows e ferramentas; versões confirmadas pelo diagnóstico informado pelo usuário.
- [x] F0-04 — Criar repositório Git, estrutura de documentação/testes e primeiro commit. Confirmados pelo usuário: branch main, commit inicial 26e080c, 12 arquivos, working tree clean. ADR técnico ainda pendente (F0-07).
- [x] F0-05 — Concluída no escopo de validação funcional das provas de leitura. POC-01/02 (shell/PDF) aceitas pelo responsável: 15/15 verificações após reteste MR-001 (6/6 verificações específicas). Segundo commit c5776da confirmado pelo responsável (19 arquivos alterados, árvore limpa). POC-03 EPUB executada no Windows: 21/21 itens originais aceitos após correções MR-002/003 (16/16 retestes); MR-004–009 validadas funcionalmente nos itens relatados; MR-010 aprovada e persistência revalidada (16/16 retestes); MR-011 aprovada (15/15 retestes, incluindo 43 testes automatizados aprovados no Windows segundo relato). Terceiro commit d220b58 confirmado (27 arquivos, 2195 inserções, 6 exclusões, branch main, árvore limpa). Auditoria de segurança, licenças e desempenho abrangente ficam em F0-07.
- [x] F0-06 — Viabilidade de edição real de texto e imagens por PDFium demonstrada pelas POC-04A–04D no escopo sintético. 45 testes automatizados e 19 verificações da última rodada confirmados no Windows pelo responsável.
- [x] F0-07 — Consolidação da viabilidade: POC-05A/B/C, MR-016A, SEC-001–003C.1, SAD-001 v1.1, ADR-007 e riscos residuais documentados. Metas e gates de produção permanecem abertos.
- [x] F0-08 — Aprovação registrada em 27/11/2026; quinto commit 34be833c60119cc45a6ba9c85988fc817234205c verificado localmente antes da fundação.

## Ambiente de desenvolvimento (diagnóstico informado pelo usuário)
- Windows 10 IoT Enterprise LTSC, build 19044, x64.
- Intel Core i3-9100T, 4 núcleos e 4 threads; RAM reconhecida: 7,81 GB.
- Intel UHD Graphics 630, driver 31.0.101.2141.
- Disco C: 118,62 GB totais; 22,73 GB livres no momento do diagnóstico.
- Node.js v24.22.3; npm 11.19.1; Git 2.56.0.windows.4; Python 3.14.2; VS Code 1.107.1 x64.
- Ambiente básico suficiente para iniciar; acompanhar espaço livre e memória. Evitar instalar dependências desnecessárias e modelos de IA locais nesta etapa. Testar compatibilidade das bibliotecas e desempenho; Python global 3.14.2 preservado; runtime privado 3.14.10 aprovado com PDFium 5.15.2 nas provas controladas.

## Backlog da Fase 1 — MarcialReader v0.1.0
- [x] F1-01 — Fundação validada no Windows: captura confirma janela, build 233 ms e smoke 5/5; regressão técnica executada antes da F1-02.
- [x] F1-02 — Shell integrado e Design System validados no Windows; 19/19 itens, 18 testes unitários, 11 integrados.
- [x] F1-03 — Serviços, persistência SQLite e base de estudo validados no Windows; 33 unitários e 15 integrados.
- [x] F1-04 — PDF (23/23) e EPUB (31/31) aprovados no Windows; cinco abas mistas, busca e regressão aprovadas. Edição segue restrita.
- [x] F1-05 — Diagnóstico e otimização aprovados no escopo de desenvolvimento; F1-05B 12/12, 4/5 metas preliminares. Riscos residuais aceitos sem alterar metas; gate final aberto.
- [x] F1-06 — Checkpoint da fundação v0.1.0 confirmado: 75b593eaede72353e638dc8ed78224feae2fcecd.

## Backlog da Fase 2 — MarcialReader v0.2.0
- [x] F2-01 — Marca-texto, sublinhado, cores, persistência e lista local; 20/20 aprovados no Windows.
- [x] F2-02 — MR-020/021/022 e MR-022A aprovadas no Windows; 31/31 critérios originais e 12/12 do reteste, 75 unitários e 41 integrados.
- [x] F2-03 — MR-023/024/025 validadas no Windows: 34/34 critérios; 81 testes unitários e 46 integrados.
- [x] F2-04 — F2-04A aprovada (18/18), F2-04B aprovada (29/29), F2-04C aprovada (27/27), F2-04D aprovada (29/29). MR-033 aprovada (13/13).
- [x] F2-05 — Impressão, texto livre, migração, acessibilidade e qualidade aprovadas; 119 unitários, 72 integrados, 4/5 metas; riscos aceitos sem alterar metas.
- [x] F2-06 — Regressão aprovada; sétimo commit confirmado: c83dfb87735cd2952d2ece7bc13921c9cd9b2210.

## Backlog da Fase 3 — MarcialReader v0.3.0 (sequência de trabalho)
- [x] F3-01 — Biblioteca e MR-036 aprovadas; reteste 14/14, 130 testes unitários e 76 integrados.
- [x] F3-02 — Cartões, capas locais e metadados PDF/EPUB aprovados; 22/22, 136 unitários, 78 integrados.
- [x] F3-03 — Favoritos, coleções e filtros aprovados; 143 testes unitários, 81 integrados.
- [x] F3-04 — Marcações EPUB, integração Caderno e exportação confirmadas pelo operador.
- [x] F3-05 — Pesquisa, histórico e progresso confirmados pelo operador.
- [x] F3-06 — Homologação integral e oitavo commit ccf65107f4127f25bcbd85b87c4065f625bc3e9c confirmados; 159 unitários, 89 integrados, 3 Python e qualidade aprovada com ressalvas.

## Backlog da Fase 4 — MarcialReader v0.4.0
- [x] F4-01 — Criação de PDFs com páginas em branco; homologação integral aprovada.
- [x] F4-02 — Criação de PDFs a partir de imagens; 35/35 homologados e MR-038 integralmente aprovada (16/16).
- [x] F4-03 — Organização visual; reordenação e rotação permanente; 37/37 homologados. MR-039/MR-040 homologadas (13/13 no reteste complementar).
- [x] F4-04 — União, divisão, extração, inserção, exclusão e duplicação; 39/39 homologados.
- [x] F4-05 — Recorte, otimização e compactação; 45/45 homologados.
- [x] F4-06 — 30/30 homologados; 205 unitários, 111 integrados e 3 Python aprovados; 4/5 metas, riscos residuais aceitos. Nono commit confirmado: 60b33161c66bb671358938b20f375412b6e379e5.

## Backlog da Fase 5 — MarcialReader v0.5.0
- [x] F5-01 — Homologada no Windows: 35/35 critérios, 214 unitários, 114 integrados, 3 recuperação e 6 editor; sem observações.
- [x] F5-02 — Homologada no Windows: 43/43 critérios, 220 unitários, 115 integrados, 3 recuperação e 14 editor; sem observações.
- [x] F5-03 — Homologada no Windows: 54/54 critérios, 227 unitários, 117 integrados, 3 recuperação e 22 editor; sem observações.
- [x] F5-04 — Homologada no Windows: 65/65 critérios, 238 unitários, 120 integrados, 3 recuperação e 22 editor; sem observações.
- [x] F5-05 — Homologada no Windows: 64/64 critérios, 252 unitários, 123 integrados, 3 recuperação e 22 editor; sem observações.
- [x] F5-06 — Homologada integralmente; 256 unitários, 123 integrados, 3 recuperação e 22 editor aprovados; 4/5 metas, riscos residuais aceitos. Décimo commit confirmado: 86319c56203113d4e649da4a6c2290ca4e19fcfa.

## Backlog da Fase 6 — MarcialReader v0.6.0
- [x] F6-01 — Motor OCR e laboratório local por/eng homologados; 268 unitários, 128 integrados, 3 recuperação e 22 editor; 100% por/eng.
- [x] F6-02 — OCR PDF digitalizado pesquisável homologado em laboratório; 280 unitários, 132 integrados, 3 recuperação, 22 editor; 100% por/eng. Arquivos pessoais ainda não habilitados.
- [x] F6-03 — Pré-processamento e layout conhecido homologados; 44/44, 453 testes; acurácia 100% antes/depois.
- [x] F6-04 — Lote OCR homologado; 7/7 amostras, 16/16 etapas; scanner WIA detectado; captura física pendente.
- [x] F6-05 — A: PDF→TXT/PNG/JPEG homologada; B: Office/HTML e PDF homologada; C: EPUB/PDF e PDF/A homologada.
- [x] F6-06 — Homologada tecnicamente; 356 unitários, 158 integrados, 3 recuperação e 22 editor aprovados; 4/5 metas, riscos residuais aceitos exclusivamente para desenvolvimento. 11º commit confirmado: 451936024674bfcac755c819e1d033d95c646ab7.

## Backlog da Fase 7 — MarcialReader v0.7.0
- [x] F7-01 — A e B homologadas: abertura autorizada, criptografia e criação de permissões; 40/40 critérios F7-01B.
- [x] F7-02 — Sanitização, redação definitiva e advertências sobre assinatura homologadas; 43/43 critérios.
- [x] F7-03 — A e B homologadas; validação CMS de laboratório e avaliação PAdES/ICP-Brasil; 45/45 critérios F7-03B.
- [x] F7-04 — AcroForm, criação de campos, dados e cálculos seguros; homologada sem ressalvas.
- [x] F7-05 — Automação em lote, pipelines e avaliação XFA/JS/portfólios; homologada sem ressalvas (51/51 critérios).
- [x] F7-06 — Homologada tecnicamente; 691 testes aprovados; 4/5 metas, riscos residuais aceitos exclusivamente para desenvolvimento. 12º commit confirmado: 8df5455787d9cb3f5209b3f30e67690da042f29a.

## Backlog da Fase 8 — MarcialReader v0.8.0
- [x] F8-01 — Homologada; 707 testes aprovados; observação de interface MR-041 para Fase 9.
- [x] F8-02 — Homologada; 732 testes aprovados, sem observações.
- [x] F8-03 — Homologada; F8-03A UTF-8 R2 e F8-03B R3; 801 verificações aprovadas.
- [x] F8-04 — Homologada; 831 verificações aprovadas, 48 critérios, sem observações.
- [x] F8-05 — Homologada; 849 verificações aprovadas, sem observações.
- [x] F8-06 — Homologada tecnicamente; 862 testes aprovados; 4/5 metas, riscos residuais aceitos exclusivamente para desenvolvimento. 13º commit confirmado: 2d0bab5014624f7cdda487d0fd060e87090c648a.

## Backlog da Fase 9 — MarcialReader v0.9.0
- [x] F9-01 — MR-041: menus responsivos e agrupados (homologada).
- [x] F9-02 — Acessibilidade e usabilidade (homologada; refinamento visual R1 homologado).
- [x] F9-03 — Robustez, desempenho e limites (homologada).
- [x] F9-04 — Instalador Windows, atualização e desinstalação (homologada; R1 homologada; R2 homologada).
- [x] F9-05 — Requisitos opcionais, licenças e gates de release (homologada).
- [x] F9-06 — Homologada; 983 verificações, 3/5 metas; riscos aceitos para desenvolvimento; 14º commit a confirmar.

## Backlog da Fase 10 — maturidade e versão 1.0
- [x] F10-01 — Revisão e plano rastreável dos requisitos (avanço autorizado; integridade e 12 testes verificados na aplicação F10-02A).
- [x] F10-02 — Ampliação funcional em incrementos controlados; homologada integralmente pelo responsável.
- [x] F10-03 — Desempenho, robustez, memória e integridade (homologada funcionalmente; métricas Windows não informadas).
- [x] F10-04 — Inteligência artificial, segurança e privacidade (homologada após R1).
- [ ] F10-05 — Licenças e instalador gráfico Windows x64 (em validação).
- [ ] F10-06 — Homologação final e 15º checkpoint após autorização.

## Próxima ação prática
Validar F10-05: gerar candidato gráfico privado, conferir hashes e testar instalação individual/global, associação PDF, isolamento e preservação. Sem commit; distribuição pública bloqueada.

## Limitações atuais
Não há acesso direto ao Windows ou Git do responsável; registros baseados nos relatórios e validações enviadas. PoCs permanecem isoladas e não constituem MVP. Fundação F1-04 aprovada no Windows integra leitura PDF/EPUB em shell comum; MVP e gates não concluídos. PDFium restrito às fixtures até confinamento, limites SO e teste de corpus; escrita transacional ainda pendente. Auditoria de licenças e SBOM de distribuição incompletos; npm audit não cobre todo componente nativo. F5-06 Windows 11: 4/5 metas, 373,21 MiB vazio vs 250; retenção +76,35 MiB working set/+68,51 MiB private após repouso, 534,91 MiB depois da carga F5. Inventário runtime 2.298/2.298; edição nativa e EPUB arbitrários bloqueados. Riscos residuais aceitos apenas no desenvolvimento, metas e gates mantidos. Não homologação final. SQLite local validado no Windows em F1-03; persistência, anotações, Caderno de Estudos, exportação e impressão de cópias implementados; backup/restauração isolada validada; recuperação produtiva e matriz de falhas pendentes; biblioteca local por referência validada; cartões e metadados validados; favoritos e coleções aprovados; marcações EPUB locais e integração Caderno validadas. Identidade visual aprovada; marca jurídica, ícone final e fonte original seguem pendentes; acessibilidade funcional F2-05B validada, não certificação WCAG. Preservar SRS original, escopo MVP e histórico, sem versionar capturas com dados pessoais. Ver SAD v1.1 e registro de riscos.
- F6-06 Windows 11: 4/5 metas, 375,48 MiB vazio vs 250; retenção +65,47 MiB working set/+65,70 MiB private após repouso. Runtime privado 2.298/2.298; OCR externo 76 arquivos inalterados, sem avisos identificados no escopo. Motores nativos restritos; WIA somente diagnóstico, conversões com perdas e PDF/A visual por amostra. Aceite restrito ao desenvolvimento, metas e gates mantidos. Não homologação comercial.
- F7-06 Windows: 4/5 metas, vazio 378,31 MiB vs 250; retenção +64,49/+61,07 MiB. Segurança nativa restrita, CMS fictício sem PAdES/ICP-Brasil demonstrados, XFA/JS/portfólios bloqueados; aceite apenas para desenvolvimento. Gates pré-release preservados.

## Evidências da validação POC-01/02 (relato do responsável)
- 14 itens integrais na rodada inicial: instalação de dependências, build, janela, PDF real, textos/imagens, tema noturno, check TypeScript, alternância de tema, navegação multipágina, PDF inválido sem travar, persistência de tema, leitura offline, Ctrl+O e fechamento de documento.
- 1 item inicialmente parcial: botões de zoom funcionavam; Ctrl + Scroll não funcionava. Registro MR-001: evento ausente no código original. Reteste aprovado, encerrando a pendência funcional.
- Captura anterior: primeira página renderizada em 244 ms após leitura (não é tempo total de abertura, nem benchmark representativo). Build anterior: 509 ms, aviso de chunk superior a 500 kB; otimização pendente.
- MR-001: listener wheel não passivo na área do documento, Ctrl + rolagem altera zoom em passos de 25 pontos percentuais, limitado a 50–200%; rolagem sem Ctrl permanece normal. Reteste confirmado pelo responsável: Ctrl + Scroll para cima aumenta zoom; para baixo diminui; scroll sem Ctrl rola página; botões permanecem funcionais; limites 50–200% respeitados; restante da interface não aumenta. 6/6, sem observações. MR-001 encerrada funcionalmente. Não inclui zoom ancorado no cursor ou novos níveis de zoom.
- Progresso Fase 0: 4/8 tarefas concluídas; F0-05 segue em andamento até validar EPUB.

## POC-03 EPUB (entrega experimental 0.0.2)
- EPUB.js 0.3.93 (BSD-2-Clause) como candidato alternativo para teste de integração local; Readium continua em avaliação, não foi descartado. Electron/React/TypeScript/Vite nas mesmas versões candidatas do PDF. yauzl 3.2.0 para pré-validação do ZIP; licenças transitivas e vulnerabilidades pendentes.
- Código inclui diálogo local, pré-validação ZIP (50 MiB compactado, 100 MiB expandido, 20 MiB por entrada, 4000 entradas), navegação paginada, sumário, fontes, margens, entrelinhas, papel claro/sépia/noturno e retomada por CFI associada ao SHA-256 do conteúdo. Rejeita encryption.xml, inclusive recursos ofuscados. Não altera o original. CSP, sandbox, IPC restrito, bloqueio de rede e redução de conteúdo ativo foram previstos; isolamento de origem dedicado exigido no SAD ainda não demonstrado. Abrir somente fixtures e livros confiáveis, não arquivos desconhecidos.
- Fixtures EPUB 2 e 3 sintéticas, 3 capítulos cada, imagem interna, arquivos de teste inválido e caminho ZIP inseguro. Validados localmente ZIP/CRC e XML bem-formado (não EPUBCheck); sintaxe JS e TSX verificada. Registro npm inacessível no ambiente de preparação; instalação, cinco testes yauzl, tipagem, build e execução Electron aprovados no Windows segundo relato do responsável. Lockfile local não inspecionado.
- Busca, layout fixo, EPUB interativo, DRM, conformidade completa, marcadores e biblioteca ficam pendentes; seleção de famílias tipográficas preparada na revisão 0.12; o MVP aprovado não foi reduzido. Testar também ausência de conexão e preservação do original. F0-05 encerrada no escopo funcional relatado na revisão 0.16; F0-07 não concluída.

## Validação POC-03 — relato do responsável
- 20/21 itens integrais: instalação, TypeScript, cinco testes automatizados, build, janela, EPUB 3 e 2, texto/imagem, sumário, anterior/próxima, fonte, margens, entrelinhas, alternância do tema geral, persistência de preferências, retomada da posição, rejeição dos dois arquivos inválidos, offline e EPUB próprio confiável.
- Tema do papel: claro e sépia funcionam, noturno só após mudar margens. MR-002 (prioridade alta): provável concorrência de CSS não condicionado ao tema ativo; fonte EPUB.js 0.3.93 themes.js/contents.js confirma injeção cumulativa e alternância de classe. Correção proposta usa classes mr-paper-light/sepia/dark e seletores escopados; conserva fonte, margens, navegação e posição. Não requer mudança de margem.
- MR-003 (prioridade média): diálogo de abertura não informa defaultPath. Correção: memorizar último diretório de um EPUB selecionado (inclusive se o conteúdo depois for rejeitado), sem guardar nome do livro, em last-epub-directory.json no userData da PoC EPUB; fallback Documentos ou padrão do sistema se indisponível. Cancelamento não altera a preferência. Não modifica a PoC PDF.
- Testes da correção no ambiente de preparação: sintaxe CJS/TSX, 7 testes Node do armazenamento de diretório aprovados, 8 transições de cores em iframe sintético no Chromium com regras cumulativas aprovadas. Não houve execução completa de EPUB.js/Electron; dependências não instaladas aqui. Na ocasião, retestes Windows pendentes; resultados posteriores registrados abaixo. Segurança abrangente continua pendente.
- Progresso Fase 0: 4/8 tarefas concluídas; F0-05 e F0-07 em andamento. Terceiro commit não realizado. Requisitos aprovados e identidade visual inalterados.

## Validação MR-002/003 e novas melhorias (relato do responsável)
- MR-002: 7/7 retestes (claro, sépia, noturno imediato, alternância repetida, sem alterar margens, papel preservado ao mudar capítulo e posição preservada). Encerrada.
- MR-003: 4/4 retestes (última pasta, atualização ao escolher outra pasta, persistência após reinício, cancelamento sem mudança). Encerrada.
- Regressão: 5/5 verificações (TypeScript, 5 testes ZIP, 7 testes de diretório, build, fonte/margens/entrelinhas). Total 16/16 retestes; 21/21 itens originais da PoC aceitos por relato, não auditoria de segurança.
- MR-004: roda do mouse sobre o conteúdo paginado não vira páginas. Correção candidata: listeners não passivos no documento de cada iframe via hook de conteúdo e no host, sem atingir sumário, acumulação de pequenos deltas e intervalo de 300 ms; ignorar modificadores e viradas durante processamento. Scroll para baixo avança, para cima retrocede. Reteste Windows pendente.
- MR-005: ampliar tamanho de fonte para 8–52 pt CSS (passos de 2, lista direta, 12 pt padrão); migrar preferência percentual anterior aproximando 100% a 12 pt. Aplicar ao corpo e texto comum, inclusive parágrafos com tamanho declarado, preservando semântica básica. Layout complexo, elementos especiais e zoom/DPI podem variar. Reteste Windows pendente.
- MR-006: 13 famílias locais (Georgia, Times New Roman, Cambria, Garamond, Palatino Linotype, Arial, Calibri, Segoe UI, Verdana, Tahoma, Trebuchet MS, Courier New, Consolas) e opção Original do livro, que retira apenas a substituição da família, não o tamanho escolhido. Fallback se fonte indisponível, sem distribuir fontes ou baixar recursos. Persistência local. Reteste Windows pendente.
- MR-007: botões independentes no cabeçalho recolhem sumário e ribbon; cabeçalho compacto e navegação no rodapé quando ribbon recolhida; preferências persistentes, host preservado e ResizeObserver existente. Reteste de repaginação e posição pendente.
- Entrega MR-004–007: altera apenas main.tsx, style.css; acrescenta reading-controls.ts e reading-controls.test.mjs; atualiza este registro. Nenhuma dependência nova. 8/8 testes Node de lógica, módulo TypeScript verificado isoladamente com tsc, sintaxe TSX sem diagnósticos na transpilação. Chromium sintético: tamanho 52 pt = 69,333 px CSS; 48 pt = 64 px CSS; mudança de família e retorno à fonte do livro; eventos de roda dentro de iframe em ambas direções; largura e altura aumentam com painéis recolhidos. Testes não equivalem à execução integrada EPUB.js/Electron. Tipagem completa, 5 testes ZIP, 7 de diretório, 8 novos testes e build devem ser repetidos no Windows.
- Progresso Fase 0: 4/8 tarefas concluídas. F0-05 e F0-07 em andamento; F0-06 e F0-08 pendentes. Terceiro commit ainda não realizado. MVP original preservado, novas melhorias passam a integrar backlog de conforto de leitura.

## MR-008/009 — Posição global e atalho de ferramentas
- Captura enviada pelo responsável: EPUB Negrinha aberto, tema noturno, sumário e ribbon recolhidos, fonte ampliada, rodapé com página 4/32 na seção. Evidência parcial de MR-005/007; não confirma todos os 25 retestes anteriores, que continuam pendentes de relato. Não guardar imagem no repositório.
- MR-008: manter contagem da seção e acrescentar posição no livro inteiro. Decisão candidata: páginas virtuais de referência por aproximadamente 1024 caracteres, com CFI via EPUB.js 0.3.93 `locations.generate`, `load`, `locationFromCfi`, `length`. Não equivalem a páginas físicas nem à quantidade de telas no layout atual. Posição começa em 1, total inclui todas as localizações, fim do livro indica total/total. Algumas viradas com fonte grande não mudam a referência virtual. Livros sem texto indexável podem não ter posição global disponível. Contagem exata das telas no layout corrente e paginação editorial ficam pendentes de avaliação futura.
- Indexação assíncrona em publicação auxiliar, serializada, sem descarregar seções do leitor ativo; descarte de resultados de livros substituídos mediante geração/id da instância; leitura pode continuar enquanto índice é gerado. Sem persistência do índice nesta PoC; recalculado ao abrir. Livros grandes podem demorar ou aumentar o consumo de memória; tempo e robustez da indexação não medidos com EPUB.js integrado. Se falhar, manter leitura e indicar indisponibilidade quando a falha for detectada.
- MR-009: F8 alterna a ribbon, sem alterar o estado do sumário. Listener em window e em documentos de capítulos (iframe), ignora repetição e modificadores, preserva preferências existentes; botão indica F8. Cabeçalho compacto e navegação do rodapé permanecem.
- Entrega: main.tsx, style.css, book-progress.ts, book-progress.test.mjs e PROJECT_STATE.md. Testes locais: 9/9 Node (posição e eventos), tipagem isolada do novo módulo, transpilação TSX sem diagnósticos, 3/3 acionamentos F8 em janela/iframe Chromium sintético. Compilação, tipagem completa, indexação real EPUB.js, desempenho e execução Electron/Windows ainda pendentes. Não é aprovação de MR-004–009 nem auditoria de segurança. Fase 0 4/8, F0-05/F0-07 em andamento; terceiro commit pendente.

## MR-010 — Ctrl + roda e regressão MR-008/009 (relato do responsável)
- 19/21 verificações da última rodada aprovadas: MR-008 6/6; MR-009 5/5; melhorias anteriores 5/7 (scroll, fontes até 52 pt, escolha de família, painéis e papéis); validação técnica 3/3 (TypeScript, 29 testes automatizados, build). MR-004 a MR-009 aceitas nos comportamentos explicitamente relatados. Último diretório e persistência de preferências/posição ficaram pendentes, sem relato de erro específico; MR-003 havia sido aprovado e precisa reconfirmação, não há diagnóstico de regressão confirmada. Não alterar a lógica de persistência sem reproduzir eventual problema. Reteste de retomada já aprovado em MR-008, mas confirmar novamente junto às preferências.
- MR-010 solicitado: Ctrl + roda sobre o conteúdo do EPUB aumenta/diminui tamanho do texto em passos de 2 pt (8–52 pt). Roda sem Ctrl continua virando páginas; não modificar zoom da janela. Listener de captura não passivo no host e no documento de cada capítulo; bloqueia ação padrão em eventos canceláveis; acumula pequenos deltas, intervalo de 100 ms entre mudanças; não altera fonte durante processamento de navegação. Reutiliza estado e persistência de fonte já existentes. Fonte, família, papel, sumário, F8 e paginação global não sofrem alteração de lógica.
- Pacote altera main.tsx, reading-controls.ts, acrescenta font-wheel.test.mjs e atualiza PROJECT_STATE.md. Verificados localmente: 24/24 testes de controles (8 anteriores + 9 paginação/atalhos + 7 novos de Ctrl/roda), tipagem isolada do módulo e transpilação TSX. Não houve execução integrada Electron/EPUB.js ou verificação completa do projeto aqui. No Windows, esperar 36 testes no total (5 ZIP + 7 diretório + 24 controles). Retestar sobre texto, após troca de capítulo, com ribbon recolhida, limites, ausência de zoom global, navegação e persistência.
- Fase 0 continua 4/8. F0-05 e F0-07 em andamento; terceiro commit pendente.

## MR-011 — Setas de navegação e aprovação MR-010
- Responsável confirmou MR-010: 8/8 controles de fonte; 5/5 persistência (última pasta, tamanho e família, papel/margens/entrelinhas, visibilidade dos painéis, posição ao reabrir); 3/3 validação técnica (TypeScript, 36 testes automatizados, build). Total 16/16. MR-010 encerrada e MR-003/preferências revalidadas. Todas MR-001–010 aceitas no escopo funcional relatado.
- Nova solicitação: seta para baixo avança página; seta para cima retrocede. Listener em window e documento de cada capítulo via hook, reutiliza navigate; funciona independentemente da visibilidade dos painéis. Ignora modificadores, composição IME e campos editáveis/seletores; bloqueia ação padrão de setas de leitura quando há livro e evita repetições automáticas e viradas durante processamento. Decisão: uma virada por pressão, sem repetir ao segurar. Atalhos indicados nos botões de navegação; F8 e roda não alterados.
- Entrega: main.tsx, page-keys.ts, page-keys.test.mjs e PROJECT_STATE.md. Sete novos testes Node aprovados, módulo com tipagem isolada e transpilação TSX sem diagnósticos. Testes usam EventTarget simulado; integração Electron/EPUB.js no Windows ainda pendente. Total esperado no Windows: 43 (5 ZIP + 7 diretório + 8 controles + 9 progresso + 7 roda/fonte + 7 setas). Não altera dependências nem leitor PDF.
- Fase 0: 4/8 concluídas; F0-05/F0-07 em andamento, terceiro commit pendente. Segurança, desempenho abrangente e motor de edição PDF ainda não validados.

## MR-011 — Resultado final dos retestes (revisão 0.16)
- Responsável confirmou 7/7 itens de teclado: seta para baixo avança; seta para cima retrocede; foco no texto, troca de capítulo e painéis recolhidos não impedem navegação; seletores não são interceptados; sem viradas múltiplas acidentais.
- Regressão 5/5: roda normal, Ctrl + roda, F8, posição global e persistência de preferências/posição aprovados.
- Validação técnica 3/3: TypeScript, 43 testes automatizados aprovados e compilação concluída, conforme relato do responsável. Total de verificações do reteste: 15/15. Observações: nenhuma. MR-011 encerrada; MR-001–011 aceitas nos comportamentos testados.
- F0-05 concluída no escopo funcional das PoCs PDF e EPUB. Fase 0: 5/8 tarefas concluídas (62,5%); F0-06 pendente (próxima), F0-07 em andamento, F0-08 pendente. Não representa porcentagem de conclusão do produto.
- Terceiro commit ainda pendente de confirmação. O registro não implica inspeção do Git local ou repetição independente dos testes Windows.
- Próxima prova: edição de texto e objetos existentes em PDF, distinguindo alteração real do conteúdo de sobreposição visual; validar preservação do original, fidelidade, extração do texto alterado, fontes, salvamento separado e licenças. Motor de edição ainda não escolhido. Testes de segurança e desempenho abrangentes, compatibilidade completa, MVP e instalador continuam pendentes.

## Regra de continuidade
Atualizar este arquivo a cada entrega validada, registrar decisões em ADRs e manter o código em Git. O repositório deverá ser a fonte de verdade após sua criação. Não confundir código gerado com recurso testado e aprovado.

## Revisão 0.17 — Terceiro commit e POC-04A
- Captura do responsável confirma `d220b58` — feat: valida PoC EPUB e melhorias MR-002 a MR-011; 27 arquivos, 2195 inserções, 6 exclusões, branch main, working tree clean. Supera as anotações históricas de terceiro commit pendente.
- F0-06 iniciada; F0-07 em andamento; F0-08 pendente. Fase 0: 5/8 tarefas concluídas.
- ADR-005 candidato: PDFium via pypdfium2 5.8.0, dependência isolada em ambiente virtual Python; não modifica leitores anteriores. Versão fixada para reproduzir teste local, não escolha de produção.
- Entrega v0.0.3a em `poc/f0-06-pdf-edit`: CLI, fixture sintético de 2 páginas, 11 testes, README e requirements. FPDFText_SetText substitui objeto real; regeneração de conteúdo e verificação após reabrir; saída nova exclusiva, original preservado.
- Ambiente local Linux/Python 3.13: 11/11 testes aprovados, comparação de renders com PDFium confirma diferença localizada na página 1 e página 2 idêntica. Windows/Python 3.14.2 e integração Electron pendentes.
- Limitações: texto horizontal de primeiro nível, fontes padrão não embutidas, Windows-1252, sem reflow; 10 MiB/20 páginas; rejeição de proteção/assinatura detectada; não é ferramenta de redação segura. Usar somente fixture ou PDF sintético confiável; segurança, licenças e motor final ainda pendentes.
- Próximo: validar PoC-04A no Windows; investigar edição de objetos/imagens, fontes e layout antes de concluir F0-06. Quarto commit após validação.

## Revisão 0.18 — POC-04A aprovada e POC-04B
- Responsável confirmou 11/11 verificações funcionais da POC-04A no Windows, inclusive instalação, 11 testes automatizados, geração de dois PDFs (um com acentuação), preservação visual e original intacto. Observações: nenhuma. Evidência anterior dos testes: 0,209 s.
- POC-04B v0.0.3b acrescenta `style_editor.py` e `tests/test_style_editor.py` sem modificar `editor.py`, fixture, dependências ou leitores. A CLI atua exclusivamente sobre a fixture fornecida e objeto 4 da página 1. Cor RGB por FPDFPageObj_SetFillColor, tamanho efetivo por escala da matriz (a versão 5.8.0 não expõe setter direto de tamanho), deslocamento em pontos via FPDFPageObj_SetMatrix. Não altera a família tipográfica nem reflow. Valores experimentais: 6–48 pt e deslocamento de até 200 pt por eixo, com verificação de caixa de página e colisão conservadora com demais objetos. Saída exclusiva, validação após reabertura, original preservado.
- Linux/Python 3.13/pypdfium2 5.8.0: 21/21 testes aprovados (11 de regressão + 10 novos); demonstração verde 22 pt, dx=30, dy=-10; comparação renderizada mostra diferença localizada na primeira página e segunda página idêntica em teste. Windows ainda pendente para POC-04B.
- F0-06 em andamento, F0-07 em andamento, F0-08 pendente; 5/8 tarefas da Fase 0. Quarto commit ainda pendente; próximos marcos: imagens, interface de edição, segurança e desempenho. Não versionar .venv, saídas ou PDFs pessoais.

## Revisão 0.19 — POC-04B aprovada e POC-04C
- Responsável confirmou 14/14 verificações da POC-04B, incluindo 21 testes automatizados, cor, tamanho, movimento e preservação. Nenhuma observação.
- POC-04C v0.0.3c: CLI image_editor.py, fixture PDF sintética de duas páginas e dois JPEGs, README e 14 testes novos. Inserção, substituição, deslocamento/redimensionamento e exclusão de objeto via PDFium. Verificação após reabertura, comparação de bitmap e geometria, preservação do original, texto e segunda página. Saídas independentes e exclusivas.
- Linux/Python 3.13/pypdfium2 5.8.0: 35/35 testes aprovados (21 anteriores + 14 novos); renderização de quatro resultados conferida, segunda página idêntica. Windows pendente. Sem dependências novas.
- Limitações: apenas fixture e JPEGs fornecidos, 24–300 pt, sem rotação, colisões bloqueadas, sem edição de imagens compartilhadas ou aninhadas, sem remoção forense. F0-06/F0-07 em andamento; 5/8 tarefas concluídas; quarto commit pendente. Próximo: validar no Windows, então POC-04D interface gráfica. Não versionar .venv, saida ou documentos pessoais.

## Revisão 0.20 — POC-04C aprovada e POC-04D
- Responsável confirmou 15/15 verificações da POC-04C no Windows, incluindo 35 testes automatizados, quatro operações de imagem e preservação do documento. Nenhuma observação.
- POC-04D v0.0.3d: janela experimental Python/Tkinter sobre os motores CLI existentes, sem novas dependências pip. Seleção gráfica dos objetos de teste na primeira página (texto status e imagem azul), painel de propriedades, salvar como cópia nova, prévia PDFium do resultado e navegação em duas páginas. Operações independentes a partir das fixtures; não abre PDF arbitrário nem realiza edição acumulativa. Mantém limitações dos motores anteriores. Tkinter escolhido para isolar a validação gráfica antes de IPC/Electron definitivo.
- Linux: 45/45 unittest aprovados (35 anteriores + 10 novos), smoke test de GUI com Xvfb passou para seleção, gravação programática, prévia, navegação, retorno ao original e imagem. Diálogo nativo e testes manuais Windows pendentes; não houve integração Electron. Nenhum arquivo de motor anterior alterado.
- Fase 0 permanece 5/8; F0-06/F0-07 em andamento; quarto commit pendente. Após validação POC-04D, preservar editor no Git, realizar POC-05 de segurança/desempenho e consolidar arquitetura.

## Revisão 0.21 — POC-04D aprovada e preparação do quarto commit
- Responsável confirmou 19/19 verificações no Windows: 3 técnicas (extração, 45 testes automatizados, abertura da GUI); 5 de edição visual de texto (seleção, substituição, cor, tamanho, posição); 5 de imagens (seleção, inserção, substituição, movimentação/redimensionamento, exclusão); 6 de preservação e usabilidade (salvar como, prévia, navegação, retorno ao original, original intacto e PDFs legíveis). Observações: nenhuma.
- POC-04A–04D aceitas funcionalmente no escopo dos documentos sintéticos. F0-06 encerrada como investigação de viabilidade. Fase 0: 6/8 (75%); F0-07 em andamento; F0-08 pendente. A validação Windows é baseada no relato do responsável, sem acesso direto ao repositório local.
- Quarto commit ainda pendente. Preservar os motores e leitores já validados. Não promover Tkinter a interface final; integração Electron–Python/PDFium, edição acumulativa, PDFs arbitrários e fontes complexas permanecem pendentes.
- Próxima etapa POC-05: verificar isolamento e IPC, limites de recursos, rejeição de entradas inválidas, integridade de originais, operação offline, dependências e licenças transitivas, métricas de abertura/RAM/CPU em corpus sintético representativo e riscos conhecidos. Nenhuma auditoria completa ou benchmark novo executado nesta revisão. Registrar evidências e pendências; revisar SAD e ADRs antes de concluir F0-07/F0-08. Não usar documentos desconhecidos ou pessoais nas provas de edição.

## Revisão 0.22 — Quarto commit confirmado e POC-05A
- Captura do responsável: commit `fdd366e` (feat: valida motor PDFium e interface experimental de edicao), 21 arquivos, 1051 inserções, 5 exclusões; branch main limpa. Histórico: d220b58, c5776da, 26e080c.
- F0-06 encerrada como investigação funcional de viabilidade. Fase 0: 6/8 (75%). F0-07 em andamento e F0-08 pendente.
- POC-05A v0.0.4a: novo diagnóstico offline em `poc/f0-07-quality`, corpus PDF sintético 100/500/1000 páginas, 3 processos independentes por tamanho; tempo de leitura, abertura PDFium, renderização primeira/central/última, CPU e pico de memória residente Python; SHA-256. SQLite temporário 8/8 verificações locais. Sem dependências novas.
- Linux/pypdfium2 5.8.0: 9 execuções bem-sucedidas, originais preservados; medições não representam hardware Windows nem interface Electron. Revisão estática de código reconstruído dos ZIPs: 12/12 marcadores presentes por leitor; não prova isolamento efetivo. Locks e instalação npm Windows não acessíveis localmente. Inventário e medidas Windows pendentes.
- POC-05B: segurança comportamental, métricas Electron, auditoria de vulnerabilidades/licenças; 05C: integração Electron–Python e consolidação. Não certificar distribuição ou segurança; edição de PDFs arbitrários ainda não demonstrada. Não fazer novo commit até validar a entrega.

## Revisão 0.23 — POC-05A aprovada e MR-012/013
- Relatório diagnostico.json do Windows: 9/9 medições PDFium, originais preservados; medianas 9,83 / 9,93 / 10,75 ms e picos 43,50 / 44,82 / 46,45 MiB para 100 / 500 / 1000 páginas. SQLite 3.50.4: 8/8. Verificação estática: 13/13 itens por leitor (incluindo presença dos arquivos), não auditoria comportamental. Inventário: 80 entradas PDF, 101 EPUB, sem licença declarada ausente no lock; avisos PDFium ainda a localizar.
- Responsável confirmou 15/15 verificações POC-05A, PDFs 100/500/1000 abertos no leitor gráfico sem travamentos, navegação e zoom aprovados; tempos de rodapé 167 / 161 / 151 ms após leitura. PDFs sintéticos simples; não são benchmarks de inicialização nem RAM do Electron completo. POC-05A encerrada no escopo testado.
- MR-012: abas PDF independentes com página e zoom por aba, fechamento individual, nova aba via Abrir/+/Ctrl+O; renderização apenas da ativa e liberação do documento ao fechar. Limites experimentais cinco abas, 100 MiB/arquivo, 150 MiB agregados de arquivos já abertos (não RAM). Sem restauração de abas após reiniciar, sem seleção múltipla no diálogo nem posição de scroll intra-página ao alternar.
- MR-013: reutiliza preferência de diretório MR-003 com armazenamento próprio para PDF; cancelamento não altera a pasta, fallback Documentos/padrão do sistema. Bloqueio de abertura IPC concorrente. Não altera dependências nem EPUB/editor.
- Código reconstruído dos pacotes 0.0.1 + MR-001 e módulo de diretório da MR-003. 20/20 testes Node locais (10 modelo de abas, 7 diretório, 3 IPC/seletor simulado); tipagem isolada TS e sintaxe JS/TSX aprovadas. Compilação completa, GUI e testes de consumo com múltiplas abas no Windows pendentes. MR-012/013 em reteste.
- Fase 0 6/8 (75%); F0-07 em andamento, F0-08 pendente. POC-05B/05C, auditoria de segurança/licenciamento, arquitetura definitiva e MVP pendentes. Quinto commit após validações previstas.

## Revisão 0.24 — Retestes MR-012/013 e MR-014
- Responsável confirmou 21/22 verificações: MR-012 10/11 (estabilidade com cinco abas pendente, sem relato explícito de falha); MR-013 4/4, encerrada; regressão 7/7, incluindo 20 testes automatizados, TypeScript e compilação.
- MR-014 solicitada: seleção múltipla por Ctrl. Implementada com diálogo nativo Electron openFile/multiSelections, suporte também a Shift e Ctrl+A. IPC recebe orçamento limitado por lote, preservando verificação de origem e bloqueio concorrente; seleção acima das vagas é rejeitada inteira. Arquivos lidos com validação e limite de tamanho; erros individuais não impedem os demais arquivos elegíveis. PDF.js carrega cada documento sequencialmente, último sucesso fica ativo. Preserva página/zoom das abas existentes e preferência de diretório.
- Limites mantidos: 5 abas, 100 MiB por PDF, 150 MiB agregados de arquivos (não RAM). Orçamento do lote conservador, sem deduplicação entre lotes. Nenhuma dependência nova. Não modifica EPUB/editor.
- Node 22 local: 26/26 testes (10 modelo, 7 diretório, 9 IPC simulado; seis novos). Sintaxe JS/TSX e tipagem isolada do modelo aprovadas. Sem compilação integrada ou GUI Electron neste ambiente; retestes Windows pendentes.
- POC-05A aprovada; Fase 0 6/8 (75%). Após MR-014 e teste de cinco abas, seguir POC-05B segurança, memória Electron e licenças, depois POC-05C integração Electron–Python e SAD v1.1. Quinto commit ainda pendente.

## Revisão 0.25 — MR-014 aprovada e MR-015
- Responsável confirmou 15/15 verificações da MR-014: seleção múltipla 7/7, regressão 5/5 (incluindo cinco abas sem travamento), técnica 3/3 (TypeScript, 26 testes, compilação). MR-012/013/014 encerradas funcionalmente. Nenhuma medição de RAM de cinco abas foi fornecida.
- MR-015 solicitada: menu contextual ao clicar com botão direito em uma aba. Três ações: Fechar esta aba; Fechar outras abas (preserva a aba clicada, inclusive se inativa, e a torna ativa); Fechar todas as abas. Página, zoom e objetos das abas mantidas são preservados. Limpeza existente destrói documentos removidos após cancelar a renderização anterior. Menu customizado com tokens claro/noturno, contenção na janela, Escape, clique externo, navegação por teclado e abertura por Shift+F10/tecla de menu. Fechar outras desabilitado com apenas uma aba. Sem novas dependências.
- Node 22 local: 34/34 testes (26 anteriores + 8 do modelo de fechamento); tipagem isolada do modelo e transpilação sintática TSX aprovadas. GUI, foco e liberação efetiva dos recursos do PDF.js não testados de forma integrada; compilação Windows pendente. Não alterados IPC, EPUB, editor ou limites atuais.
- Fase 0: 6/8 (75%); F0-07 em andamento. Próximo: validar MR-015 e retomar POC-05B (memória Electron, segurança comportamental, vulnerabilidades e licenças), POC-05C (integração Electron–Python), SAD v1.1 e encerramento. Quinto commit pendente.

## Revisão 0.26 — MR-015 aprovada e POC-05B.1
- Responsável confirmou 15/15 retestes MR-015 no Windows, incluindo menu contextual, fechamento de uma/outras/todas, abas inativas, preservação de página/zoom, Escape/clique externo, temas, reabertura, regressão, TypeScript, 34 testes automatizados e compilação. Nenhuma observação. MR-001 a MR-015 funcionalmente encerradas; não comprova liberação de RAM.
- POC-05B dividida em 05B.1 (auditoria/inventário e memória) e 05B.2 (segurança comportamental). Coletor Python e README novos em poc/f0-07-quality, 9/9 testes locais de lógica (não execução Windows ou npm audit real). Auditoria npm requer Internet e envia metadados de dependências ao registro configurado; sem audit fix. Medição de três amostras por estado na mesma sessão Electron PDF; working set agregado pode duplicar páginas compartilhadas e private bytes não equivale a RAM residente. Não mede pico absoluto. Nenhum leitor ou dependência alterado.
- Inventário anterior registra @xmldom/xmldom 0.7.13, afetado por CVE-2026-83611 conforme GHSA-6h8r-xr42-gp59. Avaliar alcance e atualização compatível, não concluir exploração. Licenças transitivas/binárias, vulnerabilidades Python/Chromium/PDFium e segurança efetiva continuam pendentes. Uso apenas de arquivos sintéticos/confiáveis.
- Fase 0: 6/8 (75%). F0-07 em andamento, F0-08 pendente. Aguardar relatórios Windows e tratar riscos antes de consolidar arquitetura. Quinto commit ainda pendente.

## Revisão 0.27 — Análise dos relatórios POC-05B.1
- Relatórios Windows de 26/11/2026 recebidos: quatro estados, três amostras cada, quatro processos Electron. Medianas working set agregado / private bytes (MiB): vazio 431,54/120,24; uma aba 510,13/234,64; cinco abas 572,84/329,29; fechadas 558,35/308,66. Working set pode duplicar páginas compartilhadas; private bytes é memória privada comprometida, não RAM residente. Metas preliminares 250/500/1000 MiB: vazio e uma aba acima; cinco abas abaixo. Após fechar, queda 14,49/20,63 MiB; residual sobre vazio 126,81/188,42 MiB. Não prova vazamento; MR-016 proposta para investigar ciclos repetidos de abertura/fechamento, retenção e limpeza PDF.js.
- npm audit PDF: código 0, zero achados reportados; EPUB: código 1, três entradas (uma alta, duas moderadas), 15 avisos diretos xmldom e um yauzl, epubjs sinalizado por dependência transitiva. Não equivale a 3 CVEs nem certificação de segurança. Versões lock: epubjs 0.3.93, @xmldom/xmldom 0.7.13, yauzl 3.2.0.
- Correção candidata SEC-001: manter epubjs 0.3.93, override direcionado de @xmldom/xmldom para 0.8.15 (corrige intervalos reportados), yauzl 3.4.0 sugerido pelo audit (aviso CVE-2026-31988 corrigido desde 3.2.1). Evitar migração automática para epubjs 0.4.2 (versão histórica, alteração de API potencial). Preservar package.json e lock antes; instalar apenas atualização controlada, revisar árvore e diffs, repetir npm audit, testes EPUB (43 anteriores), TypeScript, build e leitura manual. Compatibilidade e ausência de achados após atualização ainda não verificadas. Nenhum código ou dependência local do responsável alterado por esta análise.
- Inventário: 80 entradas PDF e 101 EPUB; avisos Electron LICENSE e LICENSES.chromium.html encontrados em ambos. pypdfium2 5.8.0 não teve arquivos de licença registrados pelo coletor; investigar conteúdo da distribuição antes de comercializar. Licenciamento e componentes nativos ainda pendentes.
- POC-05B.1 coleta concluída; remediação pendente. Fase 0 6/8 (75%), F0-07 em andamento. POC-05B.2, 05C, SAD v1.1 e quinto commit pendentes. Usar somente documentos sintéticos/confiáveis.

## Revisão 0.28 — SEC-001 e MR-017
- Responsável confirmou backup, instalação npm (código 0), epubjs 0.3.93 preservado, override xmldom 0.8.15, yauzl 3.4.0 e npm audit com zero achados. TypeScript, 43 testes, build e abertura EPUB aprovados. 21/22 verificações confirmadas; leitura offline ainda não validada, sem relato de falha. SEC-001 em validação final. Avisos de scripts de instalação não exigiram autorização. Não é certificação de segurança.
- MR-017 solicitada: F7 alterna sumário, independentemente de F8. Reutiliza estado showToc, persistência existente e ResizeObserver; registra atalhos no shell e documentos de capítulos. Ignora modificadores, composição e repetição; botão indica F7. MR-016 permanece reservada à investigação de memória PDF.
- Patch aditivo/substituição de três arquivos de código/teste reconstruídos dos ZIPs EPUB até MR-011; não inclui package.json nem package-lock.json, preservando SEC-001. Node 22: 44/44 testes locais sem dependências externas (38 anteriores + 6 novos); tipagem isolada do módulo e transpilação TSX sem diagnósticos. Cinco testes de arquivo ZIP dependentes de yauzl não executados localmente; total esperado no Windows: 49 testes. Build completo, foco gráfico, repaginação, persistência e leitura offline precisam de validação Windows.
- Fase 0: 6/8 (75%); próximos: validar MR-017 e offline, MR-016, SEC-002/003, POC-05C e SAD v1.1. Não fazer novo commit ainda.

## Revisão 0.29 — SEC-001 e MR-017 encerradas; MR-016A
- Responsável confirmou 17/17 retestes MR-017, incluindo F7/F8 independentes, foco no livro, persistência, regressão, TypeScript, 49 testes, build e leitura offline. SEC-001 encerrada no escopo testado (npm audit zero achados na rodada anterior; não certificação).
- MR-016A: código MR-015 recuperado do pacote e revisado. Já cancela renderização e chama loadingTask.destroy() para documentos fechados; isso não prova liberação de memória. Decisão: medir linha de base antes de modificar o leitor. Novo coletor memoria_mr016.py reutiliza qualidade_05b.py, cinco ciclos com mesmos cinco PDFs sintéticos, 30 s após fechar todas as abas, repouso final adicional de 60 s; 12 etapas/36 amostras, verificação de identidade do processo, SHA-256 do build e documentos, relatório incremental. Estados das abas confirmados manualmente. Sem forçar GC, alterar flags de segurança ou dependências.
- 18/18 testes Python locais (9 anteriores + 9 novos); coleta real e comportamento Windows pendentes. Não mede pico absoluto, working set pode duplicar memória compartilhada, private bytes não equivale a RAM residente. MR-016B dependerá da evidência da linha de base.
- Fase 0: 6/8 (75%). F0-07 em andamento; SEC-002/003, POC-05C, SAD v1.1, quinto commit e F0-08 pendentes. Não fazer novo commit ainda.

## Revisão 0.30 — MR-018: causa raiz confirmada; correção MR-018C
- MR-016A permaneceu incompleta: houve travamento da interface após fechamento de abas e reabertura de cinco documentos PDF; não é evidência de vazamento de memória. Prioridade: corrigir estabilidade antes de retomar a linha de base de memória.
- MR-018A instrumentou leitura de arquivos, eventos de processo e console. MR-018B adaptou o console-message e adicionou um Error Boundary; não era correção definitiva.
- Evidência Windows de 27/11/2026: log mr018_2026-11-27T10-53-44-953Z_16260.jsonl; Electron 45.5.0/Chrome 156.0.8078.109. Lote 1: 3 arquivos, 294532 bytes, zero rejeitados. Lote 2: 5 arquivos, 562649 bytes, zero rejeitados, leitura cerca de 8 ms. Cinco NotFoundError consecutivos, removeChild em nó ausente; nenhum renderer_gone, child_gone ou unresponsive registrado. Aviso de fonte TT não é a causa reproduzida. Não comprova ausência de vazamento.
- Causa reproduzida com React real 19.3.1 e DOM jsdom, PDF.js/IPC simulados: ao fechar última aba, React reutilizava div do leitor e do cartão inicial; o cleanup passivo do render chamava replaceChildren no nó já reutilizado, apagando cinco filhos React. Na reabertura, React emitia cinco NotFoundError idênticos e acionava o Error Boundary.
- MR-018C: separação por keys entre reader e welcome; canvas declarado no JSX, identidade por documento/página/zoom; módulo pdf-render.ts apenas dimensiona e desenha no canvas próprio, cancela tarefas antigas e ignora resultados/erros tardios. Nenhuma mutação manual de filhos React. Preserva limite de cinco abas, orçamento de bytes, zoom, menu, diretório, isolamento e diagnóstico. Sem mudança de dependências, lock, IPC ou EPUB/editor.
- Validação local Node 24.22.3: 47/47 testes (38 regressão + 9 novos), TypeScript 5.9.3 aprovado, build Vite 8.3.8 aprovado (aviso de chunk >500 kB). React DOM simulado: baseline reproduziu cartão vazio e cinco NotFoundError; correção preservou cinco filhos, cinco ciclos de abrir 5/alternar/zoom/fechar, 28 documentos simulados no total e 28 chamadas de destruição simuladas, zero erros de console. Chromium executável indisponível neste ambiente; teste real de PDF.js/Electron/Windows, memória e isolamento comportamental ainda pendentes. Regressão DOM opcional usa jsdom separado, sem dependência nova do aplicativo.
- MR-018C em reteste Windows. Usar arquivos sintéticos/confiáveis (lote de 3, fechar todas, lote de 5 em outra pasta, repetir cinco ciclos), verificar tela inicial, render/abas/zoom/menu/tema e log sem NotFoundError. Se aprovado, retomar MR-016A com os mesmos cinco PDFs em cada ciclo e completar relatório. Quinto commit somente após as validações previstas. Fase 0: 6/8 (75%); F0-07 em andamento, F0-08 pendente.

## Revisão 0.31 — MR-019: área de leitura PDF ampliada
- Log Windows MR-018C de 27/11/2026 (mr018_2026-11-27T11-06-06-407Z_5348.jsonl): quatro lotes de 3, 5, 5 e 3 (16 PDFs lidos, zero rejeitados), sem NotFoundError, erro de console, renderer_gone, child_gone ou unresponsive. Um aviso TT: undefined function: 32. Indício favorável de estabilidade; não há confirmação explícita dos cinco ciclos completos de Windows ou do restante da lista MR-018C. MR-016A continua pendente, sem conclusão sobre RAM.
- Solicitação: recolher Meu Espaço e reduzir cabeçalho/barra de ferramentas para ganhar área de leitura. MR-019 implementada no leitor PDF: F7 e botão da faixa de abas alternam painel; F8 e botão da faixa alternam cabeçalho e ferramentas em conjunto, sem ocultar abas. Tamanho compacto padrão (nome menor, marca menor, botões enxutos, subtítulo oculto), opção Expandir/Compactar. F8 restaura tamanho anterior. Preferências booleanas independentes persistidas em marcial-pdf-layout-v1. Navegação anterior/próxima no rodapé quando F8 oculta barras; Ctrl+O/Ctrl+roda, abas e menu preservados. Não altera leitura EPUB, dependências, IPC, segurança ou renderização MR-018C.
- Testes locais: 59/59 Node (47 anteriores + 12 novos), TypeScript aprovado e build Vite aprovado (aviso de chunk grande); regressão jsdom com React real repetiu 28 documentos simulados; teste MR-019 jsdom confirmou atalhos, preferências, navegação e preservação do canvas ao modificar layout. Chromium 158 local em build de produção (PDF.js/worker/canvas/CSS reais, IPC simulado com fixture PDF): cinco ciclos de 5 documentos após lote de 3, reabertura, alternância, navegação, tela inicial preservada, persistência após reload, sem erros/avisos. Área em viewport 1200×780: normal 990×576, compacta 990×632, painel recolhido 1200×632, ampliada 1200×692 (cerca de 46% maior em relação à área normal, medição específica do teste). Não equivale à validação integrada Electron/Windows nem medida de RAM.
- Próximo: validar MR-019 e regressão MR-018C no Windows, completar MR-016A, SEC-002/003, POC-05C, SAD v1.1 e quinto commit. Fase 0: 6/8 (75%); F0-07 em andamento, F0-08 pendente.

## Revisão 0.32 — MR-018 e MR-019 aprovadas; retomada MR-016A
- Responsável confirmou 13/13 verificações MR-019 no Windows em 27/11/2026: F7/F8 por tecla e botão, compactação/expansão, independência dos painéis, acesso a abas, navegação pelo rodapé, Ctrl+roda, persistência, temas claro/noturno, cinco ciclos de abertura/fechamento sem travamento, 59 testes automatizados, TypeScript e build. Observações: nenhuma.
- MR-019 e MR-018 encerradas no escopo funcional e de estabilidade testado. O resultado complementa o log MR-018C anterior, que registrou quatro lotes (16 PDFs) sem erros de console. Não é certificação de segurança nem validação de PDFs arbitrários.
- MR-016A retomada com build MR-019 como linha de base (rótulo antes da eventual otimização de memória). Usar o coletor já instalado, cinco ciclos na mesma sessão, cinco fixtures idênticas, zoom 100%, mesmas ações e ordem, 30 s de repouso por fechamento, mais 60 s final, três amostras por etapa (12 etapas/36 amostras). Para facilitar seleção, cópias byte a byte das cinco fixtures podem ser agrupadas em pasta temporária nova; coletor continua registrando SHA-256 dos originais. Executar em PowerShell interativo normal, não ISE, após fechar o leitor; diagnóstico MR018 desabilitado para reduzir interferência na linha de base. Deixar barras visíveis e manter configuração de layout durante a coleta. Não alterar o código/lock nem forçar GC. A coleta Windows ainda não foi enviada; não há conclusão sobre vazamento ou redução de RAM.
- Fase 0: 6/8 tarefas concluídas (75%). F0-07 em andamento; MR-016A, SEC-002/003, POC-05C, SAD v1.1 e F0-08 pendentes. Quinto commit ainda não autorizado nesta etapa. Avaliar medianas e tendência da memória privada comprometida após fechamento e repouso final antes de decidir se MR-016B é necessária.

## Revisão 0.33 — MR-016A concluída; POC-05B.2 / SEC-002
- Relatório Windows memoria_mr016_antes_20261127_114144_964310.json: completo=true, 5 ciclos, 12 etapas, 36 amostras; medianas recalculadas conferem, quatro processos Electron em todas as amostras. SHA-256 main.tsx coincide com MR-019 distribuída; build SHA-256 registrado no relatório. Cinco fixtures totalizam 1.689.769 bytes; ações/abas confirmadas manualmente pelo protocolo, não verificadas pelo script.
- Working set agregado / private bytes (MiB): vazio 380,06 / 106,66; aberto/fechado ciclo 1 568,89/309,23 e 474,84/210,59; ciclo 2 567,88/307,71 e 507,22/238,50; ciclo 3 566,59/308,50 e 483,34/215,19; ciclo 4 583,89/327,14 e 484,47/215,79; ciclo 5 582,55/323,99 e 506,17/242,15; repouso adicional 493,01/229,50. Mediana das cinco etapas abertas 568,89/309,23, fechadas 484,47/215,79. Pico de mediana das abertas 583,89/327,14 (não pico absoluto). Após repouso, residual sobre vazio 112,95/122,84 MiB; sobre fechamento ciclo 1 18,17/18,91 MiB. Não há crescimento monotônico, mas existe retenção após a primeira carga e diferença positiva entre ciclos 1 e 5; não demonstra ausência de vazamento. Working set pode contar páginas compartilhadas mais de uma vez; private bytes não é RAM física.
- MR-016A coleta concluída. Meta preliminar agregada 250 MiB vazio não atingida; 1000 MiB cinco abas atingida no corpus; uma aba não medida nesta rodada. Não introduzir MR-016B invasiva sem evidência melhor; manter otimização de startup/retensão e teste prolongado/corpus complexo no backlog. Sem certificação de desempenho.
- POC-05B.2 / SEC-002: harness aditivo independente carrega main.cjs, preload, protocolos, sessão e build reais de PDF (MR-019) e EPUB (MR-017/SEC-001); substitui apenas diálogo nativo no processo de teste por seleção determinística. Perfis temporários separados, arquivos gerados inofensivos, servidor loopback com controle positivo (sem rede externa). Testa isolamento configurado, ausência de Node no renderer/API mínima, CSP, rede renderer/sessão bloqueada, popup e navegação, permissão notificações query/request, IPC de outro renderer negado, cancelamento, extensão/inválido/limite tamanho/arquivo válido e integridade, orçamento/limite agregado/abas PDF e render, traversal ZIP e conteúdo EPUB inerte (scripts/eventos/forms/iframe removidos, sandbox sem allow-scripts/popups). Nenhuma alteração no leitor/IPC/dependências/lock.
- Validação local Electron 45.5.0/Chromium 156.0.8078.109, Linux headless, builds PDF e EPUB reais reconstruídos; 19/19 PDF e 17/17 EPUB, 36/36 controles. Python 23/23 (18 anteriores do coletor + 5 novos), sintaxe JS aprovada. Teste não reproduz diálogo nativo, não cobre tentativa de IPC forjado de subframe da mesma janela, permissões de todos os tipos, todas as variantes de PDF/EPUB, rede além de HTTP loopback, auditoria nativa/licenciamento ou isolamento do futuro serviço Python. Não é pentest/certificação. Windows pendente; enviar seguranca_05b2_*.json.
- Próximo: validar SEC-002 no Windows, SEC-003 inventário/licenças e vulnerabilidades de camadas nativas, POC-05C integração Electron–Python, SAD v1.1, F0-08 e quinto commit. Fase 0 permanece 6/8 (75%); não fazer commit até validar esta entrega.

## Revisão 0.34 — SEC-002: PDF aprovado; reteste EPUB SEC-002A
- Relatório Windows seguranca_05b2_20261127_115955_674010.json: completo=true, aprovado=false; Electron 45.5.0 e Chromium 156.0.8078.109. PDF 19/19 (exit 0), EPUB 16/17 (exit 1); 35/36 controles. Única falha epub_conteudo_ativo_inerte: "Condição não observada no prazo." Não comprova execução de código nem demonstra causa. Aprovação geral pendente.
- SEC-002A / coletor 05B2-2: nenhum código de produção, dependência ou lock alterado. Reteste focado EPUB com perfil temporário, recarga da janela de teste antes de cada leitura, confirmação de callback do seletor, até 60 s de observação por caso, detecção imediata de alerta da interface, registros limitados de console e transições de estado, versões das dependências, hashes de main.tsx/index.html/lock disponíveis. Critérios explícitos: arquivo identificado, leitor não ocupado, texto presente no documento do capítulo com dimensões positivas, sandbox presente, sem allow-scripts ou allow-popups; para probes, marcadores não executados e elementos/atributos ativos ausentes. Integridade do arquivo por SHA-256. Não considera rejeição ou silêncio como PASS.
- Três casos: EPUB3 já validado, probe sintético mínimo original, probe compatível derivado de cópia da fixture EPUB3 (altera c1.xhtml e manifesto, preserva original e demais entradas). Todos arquivos de teste inofensivos; sem rede externa, sem relaxar proteções. Dois novos controles EPUB, total atualizado 19 PDF/19 EPUB. PDF anterior já aprovado; executar apenas EPUB (--leitor epub). O JSON dessa execução cobre EPUB somente, deve ser avaliado junto ao anterior.
- Local Electron Linux headless real: 19/19 EPUB (três casos confirmaram texto, sandbox e ausência de execução), 19/19 PDF com revisão do coletor; Python 24/24 (6 testes novos do módulo de segurança, 18 anteriores). A falha Windows anterior não foi reproduzida; o reteste ainda precisa ocorrer no equipamento do responsável. Interpretação de avisos/erros de CSP deve considerar que os testes tentam acessos bloqueados intencionalmente.
- SEC-002 ainda em andamento. Fase 0 6/8 (75%); SEC-003, POC-05C, SAD v1.1, F0-08 e quinto commit pendentes. Não modificar segurança para fazer o teste passar.

## Revisão 0.35 — SEC-002 concluída e SEC-003A inventário
- Relatório Windows seguranca_05b2_20261127_122000_770247.json: reteste SEC-002A EPUB 19/19 controles aceitos; completo e aprovado; três casos com texto renderizado, sandbox, sem allow-scripts/popups, marcadores não executados e conteúdo ativo ausente nos probes. PDF anterior 19/19. Total consolidado 38/38 no escopo comportamental testado. Mensagens de CSP esperadas para tentativas bloqueadas. Não comprova resistência a todos os documentos maliciosos, vulnerabilidades nativas ou certificação.
- SEC-003 dividida em A (coleta offline de evidências) e B (análise de licenciamento, versões nativas, atualização controlada e critérios para distribuição). Novo inventario_sec003.py lê os dois locks, metadados de pacotes instalados referenciados pelos locks, avisos de licença, versão e hashes de binários Electron, avisos PDF.js (fontes, mapas, WASM e ICC), hashes dos builds, metadados Python/SQLite/OpenSSL e pacotes do ambiente virtual, incluindo arquivos do PDFium e avisos em diretórios internos do wheel. Produz ZIP com inventario.json e avisos. Não instala, não acessa a rede, não abre documentos, não executa bibliotecas de leitura nem altera código, lock ou configurações. A coleta não distingue automaticamente todos os componentes incluídos em um instalador futuro nem certifica licenças ou ausência de CVEs.
- Evidência de referência: wheel oficial Windows x64 pypdfium2 5.8.0 contém PDFium 149.0.7825.0 e 19 arquivos de aviso identificados nessa distribuição, incluindo build licenses para componentes nativos. Ainda confirmar se o wheel instalado pelo responsável corresponde. A ausência de arquivos registrados no coletor anterior não evidenciava ausência real de licenças. Electron 45.5.0 aparece como estável na consulta oficial de 27/11/2026; candidatos a avaliação posterior: pypdfium2 5.15.2 (inclui correções da série 5.15) e Python 3.14.10 (release de segurança em outubro). Não atualizar nem ampliar o uso de PDFs não confiáveis no motor Python antes de avaliação e isolamento.
- Testes locais Python: 32/32 (24 anteriores + 8 novos). Coleta integrada com dependências e builds reconstruídos em Linux, metadados/binário do wheel Windows x64 extraído sem executar a DLL: 80 entradas PDF, 100 EPUB; 151 avisos copiados, hashes de todos verificados, ZIP íntegro; 7 avisos de licença não encontrada na raiz de pacote, sujeitos a revisão. Ambiente local não equivale ao Windows do responsável. Relatório SEC-003A do seu ambiente ainda pendente.
- Fase 0 permanece 6/8 (75%); F0-07 em andamento; SEC-003B, POC-05C (integração segura Electron–Python), SAD v1.1, F0-08 e quinto commit pendentes. Manter originais, não modificar dependências até orientar mudança específica.

## Revisão 0.36 — SEC-003A aprovada; SEC-003B motor candidato
- Relatório Windows sec003_20261127_123858_933128.zip: coleta_completa=true, ZIP íntegro e 202 hashes verificados, zero falhas de coleta; inclui alguns arquivos auxiliares pip, não são 202 licenças únicas. PDF 80 entradas de lock / 38 instaladas / 42 opcionais ausentes; EPUB 100/68/32. 7 avisos de licença na raiz ausente (6 distintos), sem divergências de versão ou licenças declaradas ausentes. Opcionais ausentes não constituem falha por si. 19 avisos de licença pypdfium2 encontrados; DLL PDFium 149.0.7825.0 igual ao hash do wheel de referência.
- Inventário: Electron 45.5.0 (Chromium 156.0.8078.109), React 19.3.1, PDF.js 6.5.438, EPUB.js 0.3.93, yauzl 3.4.0, xmldom 0.8.15, Vite 8.3.8, TS 5.9.3; Python 3.14.2 x64, SQLite 3.50.4, OpenSSL 3.0.18, pip 25.3, pypdfium2 5.8.0. SEC-003A encerra coleta; não aprova segurança nativa ou distribuição.
- Parecer técnico SEC-003B_Analise_Tecnica_Licencas.md: principal conjunto de licenças permite avaliação favorável, escolher MIT do JSZip, revisar GPLv2 com exceções das fontes Liberation na versão instalada, WASM/ICC, MPL de tooling, avisos ausentes e runtime. Exigir SBOM do instalador, avisos, fontes correspondentes conforme obrigações e revisão comercial posterior. Não há parecer jurídico definitivo.
- Candidato pypdfium2 5.15.2 (wheel oficial Windows x64 SHA-256 74d1bace34fb01c660d0b64344d5a4b7d276942b7c6623c88ab59ea21c5acfbd), PDFium 159.0.8149.0. Python 3.14.10 é release de segurança candidato a rodada separada; manter 3.14.2 no teste atual para isolar diferença. Electron 45.5.0 estável na consulta oficial de 27/11. Não inferir ausência de CVEs.
- Recuperação das quatro entregas POC-04A–D. Teste Linux da versão 5.15.2 com código original: 45/45, mas avisos de fechamento explicitamente de bitmaps com buffer gerenciado por PDFium, mecanismo documentado desde 5.14. Ajuste somente na candidata: copiar bytes para hash e deixar finalizador do buffer liberar o bitmap, sem devolver ponteiro ou silenciar aviso. Reteste local com cópia independente: 45/45, nenhum aviso de fechamento, arquivos originais e candidatos preservados. Coletor de qualidade: 35/35 (32 anteriores + 3 novos). Validação Windows/pip/GUI pendente.
- SEC-003B em curso: script cria pasta única sob saida com allowlist de 9 fontes/testes e 4 fixtures de SHA-256 conhecido, aplica patch contextual somente na cópia, cria .venv separada, instala wheel com --require-hashes, verifica hash DLL/versão, executa 45 testes e registra relatório. Sem mudança de ambiente original, leitores, dependências ou locks. Uso apenas de fixtures confiáveis. Fase 0 mantém 6/8 (75%); SEC-003B, atualização Python, POC-05C, SAD v1.1, F0-08 e quinto commit pendentes.

## Revisão 0.37 — SEC-003B aprovada no motor; SEC-003C runtime privado
- Relatório Windows sec003b_20261127_125010_382303.json: aprovado=true; instalação 0, pypdfium2 5.15.2, PDFium 159.0.8149.0, DLL SHA-256 42d87f68957d745ce9377dfb1d8d63691e19082a7ec29ff421d22779d3142b29; 45/45 testes, sem aviso de bitmap, originais e candidato preservados. Python 3.14.2, SQLite 3.50.4, OpenSSL 3.0.18. Responsável confirmou oito de oito verificações gráficas (abertura, texto com acentuação, formatação, operações de imagem, prévia/navegação, salvar como e fechamento). Motor selecionado para desenvolvimento subsequente no escopo de fixtures. Revisão de licenças final e isolamento de PDFium para entradas não confiáveis continuam necessários.
- SEC-003C proposta: Python 3.14.10 privado por ZIP completo oficial PythonCore AMD64, não embeddable e não instalador. SHA-256 cc28026a650970cc1570bb127312f1f9634eb67abfe157ae6ca1acbbc627d091 conferido com manifesto oficial e ZIP obtido. 32.987.388 bytes, 2208 entradas, integridade e extração locais verificadas; contém venv/ensurepip pip 26.2.2, Tkinter e Tcl/Tk 9 com ZIPs de scripts/avisos nas DLLs. Não registrar, instalar globalmente, modificar PATH ou sobrescrever runtime atual.
- Novo sec003c_validacao.py verifica 13 hashes de código/testes/fixtures conhecidos (relatório SEC-003B), reconstrói patch candidato com hash Windows aprovado, extrai runtime em pasta única, cria venv privada, confirma versão/base_prefix, testa SQLite, SSL, Tcl e Tk/ttk, reinstala exatamente o wheel aprovado com hash fixado, confere DLL, roda 45 testes de edição e 41 de qualidade no novo runtime; compara originais e versões/hash DLL anteriores antes e depois. Relatório JSON, teste gráfico adicional. PIP requer Internet. Sem acesso a PDFs arbitrários. Python original e candidato anterior permanecem intactos.
- Validação local: 41/41 infraestrutura (35 anteriores + 6 novos), 45/45 editor em Linux/Python 3.12.14 + pypdfium2 5.15.2. Verificação real do ZIP oficial Windows e extração aprovadas; versão candidata Windows 3.14.10, GUI Tcl/Tk 9 e instalação venv ainda não executadas neste ambiente. Testes no equipamento do responsável pendentes.
- Fase 0 permanece 6/8 (75%); SEC-003C, POC-05C, SAD v1.1, F0-08 e quinto commit pendentes. SEC-003B aprovação técnica do motor não equivale à aprovação comercial definitiva. Não fazer commit de runtimes e saida.

## Revisão 0.38 — SEC-003C: runtime e GUI aprovados; reteste de codificação
- Relatório sec003c_20261127_125947_641968.json: aprovado=false; runtime privado e venv Python 3.14.10 x64, SQLite 3.50.4, OpenSSL 3.5.9 (29/09/2026), Tcl/Tk 9.0.4, testes básicos SQLite/SSL/Tk aprovados. Instalação pypdfium2 5.15.2 código 0; PDFium 159.0.8149.0 e hash DLL esperado. 45/45 testes de edição sem aviso de bitmap; código candidato e originais preservados, ambiente anterior 3.14.2 + pypdfium2 5.8.0 preservado. Responsável confirmou 8/8 verificações gráficas, sem observações.
- Única falha: test_sec003b.CandidateTests.test_copy_and_preserve em suíte 41 testes de qualidade (40/41). Comparação de texto UTF-8 lido com codificação padrão Windows e caracteres acentuados incorretos; erro na infraestrutura de teste, não no motor de edição. SEC-003C aprovação global ainda pendente.
- SEC-003C.1: somente teste SEC-003B corrigido para codificação explícita (UTF-8/ASCII). Script reteste reutiliza candidata identificada pelo relatório original; verifica versão, hashes esperados, ambiente antigo, PDFium, testes SQLite/SSL/Tk, 41 testes qualidade + 45 edição, gera JSON. Sem reinstalar ou alterar Python, leitores, arquivos de edição, fixtures, locks ou configurações.
- Validação local: erro reproduzido sob codificação ASCII padrão, 3/3 testes SEC-003B pós-correção; 41/41 qualidade tanto em locale padrão quanto ASCII; 45/45 editor em Linux/Python 3.12 + PDFium 5.15.2. Fluxo e gates do reteste também simulados com relatório Windows recebido. Ainda não executado reteste no Windows 3.14.10.
- Fase 0 permanece 6/8 (75%). Após SEC-003C.1, seguir POC-05C (integração segura de subprocesso; somente fixtures), SAD v1.1, F0-08 e quinto commit. Revisão final de distribuição/licenciamento continua pendente. Não versionar ambientes/relatórios locais.

## Revisão 0.39 — SEC-003C aprovada; POC-05C integração
- Reteste sec003c_reteste_20261127_131111_506338.json: aprovado=true, reutilizou ambiente, sem instalação. Python 3.14.10 AMD64, SQLite 3.50.4, OpenSSL 3.5.9, Tcl/Tk 9.0.4 e pypdfium2 5.15.2/PDFium 159.0.8149.0, hash DLL conferido. 41/41 testes de qualidade e 45/45 edição sem aviso bitmap. Originais, candidato e runtime original preservados. Soma-se às 8/8 verificações gráficas anteriores. SEC-003C aceita no escopo de prova; não é certificação nativa nem comercial. Baseline candidata para integração: Python privado 3.14.10 + motor aprovado. Manter versão antiga intacta.
- POC-05C v0.0.4c: laboratório aditivo em poc/f0-08-bridge. Launcher Windows confere relatório SEC-003C.1, hashes 13 arquivos de candidata, metadados DLL, Electron 45.5.0. Reutiliza executáveis existentes, sem alterar leitores/Tkinter/dependências. Renderer local com CSP, contextIsolation/sandbox, Node desligado e IPC mínimo (run/cancel/save), remetente/frame/origem validados; processo principal chama subprocesso efêmero Python -I, argumentos fixos sem shell, JSON v1, operações/campos permitidos, um job, timeout 15 s, cancelamento, saída limitada; diretório temporário por job. Apenas fixtures conhecidas com hashes. Motor reabre PDF, valida página 2 por pixels, prévias PNG página 1/2. Saída PDF fica no main, salvamento nativo exclusivo em novo nome. Tela própria clara/noturna e botões de texto/imagem independentes, não aplicativo unificado.
- Testes locais: 8/8 Node broker (inclui timeout, cancelamento, limite saída, colisão e resposta inválida); 4/4 Python worker. Electron Linux headless real 45.5.0/Chrome 156.0.8078.109, Python 3.12.14 + pypdfium2 5.15.2 e fixtures reais: 17/17 verificações integradas (validadores/origem/rede loopback, texto/imagens, prévia e navegação/tema, salvar via IPC com diálogo simulado, cancelamento). Windows 3.14.10 e interação diálogo real pendentes. ADR-006 candidato registrado.
- Separação de processos não é sandbox SO. Sem Job Object/limites RAM/CPU ou confinamento efetivo do subprocesso, não processar arquivos não confiáveis ou arbitrários. Staging e escrita transacional, handles de documentos, testes de corpus abrangentes, revisão de licenças/avisos e SBOM do instalador ficam como gates de produção. Fase 0 permanece 6/8 (75%); POC-05C, SAD v1.1, F0-08 e quinto commit pendentes. Não versionar ambientes e saídas.

## Revisão 0.40 — POC-05C aprovada; consolidação da Fase 0
- Relatório Windows poc05c_20261127_132031_275124.json: approved=true, 17/17 controles PASS, candidato_preservado=true, Electron 45.5.0/Chromium 156.0.8078.109, Python 3.14.10, pypdfium2 5.15.2/PDFium 159.0.8149.0, DLL SHA-256 42d87f68957d745ce9377dfb1d8d63691e19082a7ec29ff421d22779d3142b29, SQLite 3.50.4, OpenSSL 3.5.9. Relatório preservado em docs/validacao/evidencias. Responsável validou 18/18 itens manuais, inclusive texto acentuado, formatação, imagens, prévia, salvar cópia, colisão, originais, temas, offline e fechamento. Observações em branco. Resultados Node/Python unitários Windows não registrados separadamente; ambiente de preparação havia aprovado 8/8 e 4/4.
- POC-05C encerrada no escopo controlado (duas fixtures). Integração demonstrada, não produto unificado. F0-07 consolidada tecnicamente: SAD v1.1, ADR-007, F0-08 termo de aceitação e 11 riscos/gates. Mantidas metas RNF, SRS v1.0, CR-001 e DS-001 aprovados. EPUB.js selecionado para desenvolvimento em vez de Readium; PDF.js leitor; PDFium editor restrito, processo privado; SQLite candidato. Sem alteração de código ou dependências.
- Aprovação da Fase 0: 7/8 (87,5%); F0-08 pendente de manifestação explícita sobre decisões e riscos e quinto commit confirmado. Não confundir êxito de PoC com licença comercial, segurança de entradas arbitrárias ou performance final. Após aprovação, revisão Git e F1-01 fundação do projeto v0.1.0.


## Revisão 0.41 — Aprovação formal F0-08
- Manifestação do responsável recebida em 27/11/2026, registrada integralmente no F0-08_Termo_Aceitacao.md. SAD-001 v1.1 e ADR-007 aprovados para desenvolvimento, riscos residuais aceitos para tratamento nos gates definidos; autorização de quinto commit e entrada na Fase 1.
- F0-08 está aprovada em decisão, aguardando checkpoint Git. Não afirmar quinto commit sem hash real e árvore limpa. Nenhum requisito ou gate foi dispensado.
- Kit de transição preserva as PoCs e separa fisicamente o checkpoint F0 da fundação F1. Usar commit específico após revisão; não fazer git add .; não versionar dados pessoais, backups, logs, node_modules, dist, .venv ou runtime/saida. Fase 0 permanece 7/8 no controle de tarefas até o checkpoint.


## Revisão 0.42 — Fase 0 encerrada e F1-01 aplicada
- O script de transição verificou branch main, pai fdd366e, commit de consolidação 34be833c60119cc45a6ba9c85988fc817234205c, documentação aprovada registrada no HEAD e árvore limpa antes de aplicar a fundação.
- Fundação 0.1.0: package.json e lock próprios na raiz; Electron 45.5.0/React 19.3.1/Vite 8.3.8/TypeScript 5.9.3 conforme SAD. Lock com 67 entradas e integridades; instalação offline Linux sem scripts concluída a partir do cache. Dependências nativas/leitores ainda não promovidos. UI mínima informativa, sem acesso a arquivos ou IPC; protocolo local, origem restrita e CSP, rede do renderer bloqueada por sessão, sandbox e isolamento de contexto, perfil separado.
- Validação na preparação: TypeScript/sintaxe, 6/6 testes Node, build Vite, 5/5 testes Electron real em Linux headless (GPU desativada apenas no ambiente de teste), versão 45.5.0/Chromium 156.0.8078.109. Smoke: janela React, isolamento, ativos restritos, popup e conexão loopback controlada bloqueados. Não certifica segurança nativa nem performance. Windows npm ci, smoke e GUI ainda pendentes. Sem alterar PoCs ou arquivos pessoais.
- Fase 0 encerrada 8/8; Fase 1 iniciada com F1-01 em validação (0/6 concluídas). Não registrar F1-01 como concluída antes dos testes locais. Persistência, temas/menus, leitores e edição serão integrados por etapas.


## Revisão 0.43 — F1-01 validada e F1-02 interface principal
- Quinto commit 34be833 confirmado em captura do responsável. Captura F1-01 mostra build 233 ms, smoke 5/5 PASS approved=true (Electron 45.5.0/Chromium 156.0.8078.109) e janela aberta normalmente. O script verificou versão dos arquivos F1-01, executou check, seis testes Node, build e smoke no Windows antes de aplicar F1-02. Fechamento normal e preservação funcional das PoCs continuam verificações manuais.
- F1-02: shell DS-001 claro/noturno, Ribbon, Meu Espaço, F7/F8, compactação, início e até cinco áreas vazias de teste com menu contextual; tema/layout localStorage em partição dedicada persistente, smoke separado. Sem abertura de arquivos, sem IPC, sem motores integrados. Versões/lock inalterados; testes ampliados. PoCs não modificadas.
- Preparação Linux: TypeScript, 18/18 Node, build e 11/11 Electron real headless aprovados; persistência entre duas execuções em perfil isolado, inspeção visual 1366×768 e 900×600. Validação Windows F1-02 pendente. Fase 1 1/6 (16,7%). Após reteste, F1-03.


## Revisão 0.44 — F1-02 aprovada; F1-03 serviços e estudo PDF
- Responsável confirmou 19/19 itens de F1-02, incluindo tema, F7/F8 independentes, compactação, cinco áreas, menu e fechamento, persistência, janela reduzida/maximizada, offline, fechamento normal, TypeScript, 18 testes, 11 integrados e preservação das PoCs. Fase 1: 2/6 (33,3%).
- Sugestões transmitidas pelo responsável: texto selecionável, boa busca, marcações não destrutivas, sumário clicável, exportação e agrupamento dos trechos marcados. CR-002 EST-01–08 registra requisitos propostos e Caderno de Estudos, sem mudança formal de baseline ou redução de escopo. Busca e sumário na fase de leitura; marcações e exportação nas fases correspondentes; OCR para scanners futuro.
- F1-03: prova node:sqlite no Electron 45.5.0/Node 24.22.3, SQLite 3.54.1 observado. Banco local, schema v1 transacional, WAL/foreign keys, parâmetros, inicialização de preferências F1-02 uma única vez, bridge load/save validada, smoke em memória, instância única normal. Contratos e serviço interno de documento por SHA-256/revisão, anotações locais por página/retângulos/trechos, filtros cor/tipo/etiqueta, ordenação e geração TXT em memória. Somente dados sintéticos; não abre PDF real nem grava arquivo de exportação. Biblioteca e Caderno ainda planejados no shell. Nenhuma dependência nova; lock e PoCs preservados.
- Verificações Linux: 33/33 Node, check/build, 15/15 Electron real headless. Migração entre três execuções em perfil temporário aprovada com bypass de singleton apenas no teste devido a restrição de socket do ambiente; singleton normal Windows pendente. Sem prova de desempenho, backup/restauração produtivos, criptografia, edição/integração de leitores. ADR-008 candidato e documentos de validação entregues.
- F1-03 Windows pendente; F1-04 após validação; não assumir requisitos de estudo já implementados nem dispensar riscos do SAD.


## Revisão 0.45 — F1-03 aprovada; F1-04A PDF
- Responsável confirmou F1-03: atualização, TypeScript, 33 unitários, build, 15 integrados, UI, SQLite local Offline, migração e persistência das preferências, temas, F7/F8, abas/menu, instância única, offline, fechamento e preservação das PoCs. Fase 1: 3/6 (50%).
- Feedback de leitura: pesquisar termo simultaneamente nos PDFs abertos, modo noturno. CR-003 EST-09/10/11 registra pesquisa atual/todas as abas, papel escuro independente e possível pesquisa futura em biblioteca local; complementa CR-002 sem alterar baseline.
- F1-04A: PDF.js 6.5.438, worker por documento, abertura pelo diálogo nativo com limites e somente leitura, diretório SQLite separado, páginas/zoom por aba, camada textual, sumário, busca atual/todas as abas com navegação por resultado e destaque temporário, papel invertido opcional. Gates de segurança/memória e EPUB ainda pendentes; não confundir com OCR ou anotações persistentes. PoCs intactas.
- Preparação Linux: check/build, 46/46 unitários, 22/22 integrados Electron real headless, incluindo PDFs sintéticos, busca, navegação e originais intactos. Windows e desempenho amplo pendentes. Consultar roteiro F1-04A e CR-003. Sem novo commit.


## Revisão 0.46 — F1-04A aprovada; F1-04B EPUB
- Responsável confirmou F1-04A 23/23, sem observações: instalação, TypeScript, 46 unitários, build, 22 integrados; múltiplos PDFs, seleção/cópia, sumário, busca atual/todos PDFs e navegação, página/zoom por aba, Ctrl+Scroll, papel escuro, temas, F7/F8, cinco abas, cancelamento/inválido, diretório, preferências, originais, offline e fechamento. F1-04A aprovada.
- F1-04B: diálogo PDF/EPUB, cinco abas mistas, EPUB.js 0.3.93 e yauzl 3.4.0, xmldom 0.8.15, apresentação estrutural restrita sem executar CSS/scripts do livro, sem iframe, preserva CSP. EPUB 2/3 refluíveis, sumário, paginação por tela e virtual aproximada, papel claro/sépia/noturno, controle de fontes 8–52 pt, margens, entrelinhas, atalhos e posição por capítulo/fração no SQLite por hash; diretório separado. Não altera livros nem PoCs. Busca apenas PDFs preservada.
- ADR-009 proposta técnica registra diferença da PoC (sem CFI ou fidelidade CSS do autor; recursos avançados e gates pendentes); não reduz requisitos finais. Sem validação de licenças/segurança/desempenho completa. 58/58 unitários, 30/30 integrados no Electron Linux headless, check/build aprovados; Windows pendente, F1-04 ainda não concluída. Fase 1: 3/6 (50%). F1-05 depois da aprovação Windows.


## Revisão 0.47 — F1-04 concluída; F1-05A
- Responsável confirmou F1-04B 31/31, sem observações: instalação, TypeScript, 58 unitários, build, 30 integrados; EPUB 2/3 e próprio, PDF/EPUB simultâneos, texto/imagens, sumário, navegação, fontes 8–52 pt, margens/entrelinhas, papéis, paginação de seção e global virtual, F7/F8, persistência, posição aproximada, diretório, cinco abas mistas, inválidos, pesquisa PDF, regressões, originais, offline e fechamento. F1-04 aprovada. Fase 1: 4/6 (66,7%).
- F1-05A coleta real de UI Electron com fixtures sintéticas (PDF 100/500/1000 páginas e 2 EPUBs), perfil isolado, SQLite em memória, 20 aberturas PDF, 5 ciclos de 5 abas mistas, integridade e hashes, 5 novos processos para inicialização; CPU/working set/private bytes quando disponível. Inventário e auditoria npm opcionais, sem alterar versões. 7 novos testes (65 no total); smoke de 30 verificações preservado. Métricas preliminares SAD inalteradas. Diagnóstico Windows pendente; retenção e metas anteriores não resolvidas. Sem novo commit.
- F1-05B: analisar JSON, corrigir problemas encontrados, repetir evidências; depois F1-06 checkpoint da fundação, não release público. Anotações visuais/exportação e edição continuam no roadmap; nenhuma ampliação de escopo.


## Revisão 0.48 — Evidência F1-05A Windows e F1-05B
- Coleta Windows completa no i3-9100T, 8001,07 MiB: cinco inicializações (máx. 456,21 ms), 20 aberturas PDF (p95 310,03 ms), cinco ciclos/5 abas sem erro no coletor, integridade SQLite e originais preservados. Working set vazio 457,18 MiB e um PDF 504,54 MiB (acima das metas 250 e 500), cinco abas 704,23 MiB (meta 1000), maior mediana por ciclo 732,67 MiB, fechamento 653,37 MiB, repouso final 496,72 MiB; private 170,73 -> 198,53 MiB vazio/repouso. Retenção não prova vazamento. Evidência original preservada em docs/validacao/evidencias. Auditoria npm total 0, 113 entradas do lock, 71 instaladas encontradas, versões coincidem; licenças de distribuição/gates continuam abertos. Saídas Windows check/test/build/smoke não anexadas.
- F1-05B carrega PDF/EPUB e validador ZIP sob demanda; reduz JS inicial e cópias de bytes, melhora descarte de recursos PDF/EPUB. Mantém CSP, IPC, limites, perfil normal e lock. Testes integrados acrescentam verificação de carregamento por formato; 65 unitários, 32 integrados; coleta com métricas por processo. Não força GC/trim nem altera metas. Reteste Windows pendente. Fase 1: 4/6.


## Revisão 0.49 — F1-05 concluída; F1-06 preparação
- Responsável validou F1-05B 12/12 (PDF/EPUB simultâneos, busca, zoom, seleção, sumário, fontes, papéis, abas, persistência, F7/F8, offline e saída). Relatório: 5 inicializações, 20 PDFs, 5 ciclos, 5/5 checks, audit npm 0. Startup máx. 357,04 ms, p95 310,37 ms; vazio 440,15 MiB, 1 PDF 495,40, 5 abas 703,27, EPUB 644,73, após fechar 667,26, repouso final 514,39. 4/5 metas; riscos PERF-001/002/003 e demais gates mantidos. Evidências em docs/validacao/evidencias, resumo e termo em docs/validacao.
- Aprovação expressa do responsável em 27/11/2026: “Aprovo a validação funcional da F1-05B e aceito manter os riscos residuais de desempenho registrados, sem alterar as metas originais. Autorizo a consolidação da Fase 1, a preparação do sexto commit e o início da Fase 2.” F1-05 concluída; F1-06 exige commit confirmado. Sem release público. Check/test/build/smoke executados localmente antes de preparar, resultados em F1-06_Verificacao.json.
- Entregas extraídas fora do repositório, em Projetos/MarcialReader-Entregas; Downloads só trânsito. Não apagar backups/evidências únicas antes de verificar checkpoint. Fase 2 preparada separadamente.


## Revisão 0.50 — F1-06 confirmado; F2-01 iniciada
- Sexto commit efetivo: 75b593eaede72353e638dc8ed78224feae2fcecd; pai, mensagem, hashes, conteúdo e árvore limpa verificados antes de aplicar F2-01. Fase 1: 6/6 (100%); escopo de desenvolvimento. Metas/gates do SAD preservados.
- Fase 2 v0.2.0 iniciada: marca-texto e sublinhado local em 5 cores, lista e navegação, exclusão, SHA-256 no main, âncoras normalizadas canônicas, SQLite schema v1, IPC por lease PDF autorizada, até 500 marcações por revisão. Não altera o original, sem exportação/edição e sem novas dependências. Check/build e 71 unitários/34 integrados Linux aprovados; Windows pendente. Próximas etapas no backlog F2. Rastreabilidade CR-002/003; sem mudança de requisitos.


## Revisão 0.51 — F2-01 aprovada; F2-02 em validação
- Responsável reportou 20/20 itens validados, incluindo 71 unitários e 34 integrados. Registro docs/validacao/F2-01_Resultado.md. Fase 2: 1/6 concluída.
- MR-020: drop PDF/EPUB múltiplo, concessão de uso único em preload, validação no main, limites e originais mantidos. MR-021: oito modos de anotação (marca-texto, sublinhado, tachado, lápis, seta, retângulo, elipse e nota) mais cursor neutro; modos persistentes e cinco cores. MR-022: nota ancorada e edição de nota, etiqueta e cor pelo painel.
- SQLite schema v2 com migração transacional e backup consistente do v1. Preserva marcações existentes, preferências, IDs e originais. Limite 500 marcas/revisão; desenhos livres reamostrados até 256 pontos. Não gravar no PDF nem exportar nesta etapa. Sem dependência nova; lockfile preservado; 75 unitários e 38 integrados passaram em Linux, incluindo evento drop de arquivos via Chromium e migração em banco fixture. Windows pendente; F2-03 planejada. Riscos residuais e critérios de qualidade inalterados. Sem sétimo commit.


## Revisão 0.52 — F2-02 parcial; MR-022A
- Responsável reportou MR-020 6/6, MR-021 10/10, MR-022 3/7 e regressão 8/8 (27/31). Edição, etiquetas, comentário e navegação/exclusão não acessíveis. Causa no código: botão Marcações não podia abrir o painel quando Meu Espaço estava recolhido. MR-022A corrige abertura explícita independente, ações e feedback no painel, navegação e indicação visual de foco, acesso compacto F8. Sem alteração de schema, dependências ou originais.
- Localmente check/build, 75 unitários e 41 integrados aprovados, incluindo painel com F7 fechado, editar nota/etiqueta/cor, comentário e persistência, navegação e exclusão. Windows pendente.
- Pedido Salvar PDF/Exportar registrado; preservação do original e gates de escrita/compatibilidade mantidos; exportação planejada F2-03. Nenhuma captura com dados pessoais registrada no Git. Sem sétimo commit ou alteração de metas.

## Revisão 0.53 — F2-02 concluída; F2-03 em validação
- Reteste MR-022A relatado pelo responsável: 12/12 verificações aprovadas, incluindo 75 testes unitários e 41 integrados. F2-02 completa (31/31 critérios originais após reteste). Sem observações.
- MR-023: Caderno global SQLite, filtros de pesquisa/documento/cor/tipo/etiqueta, agrupamento, navegação para PDF aberto; acesso a marcas de PDFs fechados.
- MR-024: exportar relatório filtrado TXT, Markdown, DOCX, PDF de estudo. Sem sobrescrita e sem envio pela rede.
- MR-025 experimental: salvar nova cópia PDF anotada por atualização incremental PDF.js; prefixo original verificado por SHA-256, reabertura e consistência de páginas/texto/anotações/comentários testadas. Highlight nativo, demais formas em Ink. Limites de 500 páginas, 30 MiB de origem e 40 MiB de saída; bloqueio de PDFs protegidos, assinaturas e formulários detectados. Arquivos novos exclusivamente, sem sobrescrita; NTFS recomendado. Anotações embutidas da nova revisão não são importadas automaticamente no Caderno. Edição PDFium e gates residuais preservados.
- Ambiente local de preparação: TypeScript, build, 81 unitários e 46 integrados aprovados. Windows e compatibilidade com leitores externos pendentes. Nenhuma mudança no lockfile ou schema SQLite; sem alteração de metas do MVP, sem sétimo commit.

## Revisão 0.54 — F2-03 concluída; F2-04A em validação
- Windows: MR-023 9/9, MR-024 7/7, MR-025 9/9 e regressão/técnica 9/9, total 34/34; 81 unitários e 46 integrados. Exportação de cópia aberta em outro leitor segundo o responsável. F2-03 concluída no escopo de desenvolvimento, gates residuais preservados.
- MR-026: rotação somente visual de PDF digitalizado ou textual, em passos de 90° nos dois sentidos e reset; deslocamento independente por aba, relativo à orientação de cada página, nova abertura volta à orientação original. Controles mantidos com F8 recolhido. Marcações reprojetadas, sem tocar originais, schema, lockfile ou saída do exportador. Fixture sintética, nenhuma captura pessoal incorporada.
- Ambiente de preparação: TypeScript, build, 84 unitários e 49 integrados aprovados. Windows pendente; F2-04 ainda não encerrada. Sem sétimo commit.

## Revisão 0.55 — F2-04A aprovada; F2-04B em validação
- Responsável reportou 18/18 critérios F2-04A aprovados no Windows: MR-026 11/11 e regressão/técnica 7/7; 84 unitários e 49 integrados. Sem observações.
- F2-04B: MR-027 miniaturas em grupos de até 20, renderização sequencial de baixo tamanho, troca de grupo e clique para navegar; MR-028 ajuste à largura e MR-029 à página inteira via tamanho da região de leitura, rotação e escala limitada; modo por aba. Zoom manual preservado. Miniaturas refletem conteúdo do PDF e giro/papel escuro, não marcações locais. Sem alterações de lockfile, schema, originais ou metas.
- Ambiente de preparação: TypeScript, build, 88 unitários e 52 integrados aprovados. Windows pendente. F2-04 não encerrada; modos contínuo, duas páginas e busca refinada ainda pendentes. Sem sétimo commit.

## Revisão 0.56 — F2-04B aprovada; F2-04C em validação
- Windows: MR-027 9/9, MR-028/029 9/9 e regressão 11/11; total 29/29, 88 unitários e 52 integrados. Sem observações.
- MR-030 rolagem contínua virtualizada, até oito superfícies simultâneas, limite de 10.000 páginas; MR-031 pares de páginas e página ímpar final. Registro de superfícies por página para seleção, marcações, desenhos, notas e localização. Modos por aba; nova abertura em página única. Limites de pixels e gates de desempenho preservados. Sem alteração de schema, lockfile ou originais.
- Ambiente de preparação: TypeScript, build, 91 unitários e 55 integrados aprovados. Windows pendente. F2-04D busca refinada permanece pendente. Sem sétimo commit.

## Revisão 0.57 — F2-04C aprovada; F2-04D em validação
- Windows: MR-030 7/7, MR-031 6/6 e regressão 14/14; total 27/27; 91 unitários e 55 integrados. Sem observações.
- MR-032 filtros de caixa, palavra inteira, acentos; total e navegação por ocorrência em todos os PDFs ou documento atual, destaque visual exato temporário em camadas de texto, inclusive frases em múltiplas linhas e os três modos. Cancelamento com resultados parciais; limites e preservação dos originais. Sem OCR, dependências novas, alteração de schema ou lockfile.
- Ambiente de preparação: TypeScript, build, 97 unitários e 58 integrados aprovados. Windows pendente. F2-04 somente será concluída após validação F2-04D. Sem sétimo commit.

## Revisão 0.58 — F2-04 concluída; MR-033 em reteste; F2-05 preparada
- Windows: MR-032 17/17, regressão 12/12; total 29/29, 97 unitários e 58 integrados, TypeScript e build. Observação: Esc deveria fechar a busca Ctrl+F. Nova melhoria MR-033, sem revogar aprovação dos critérios anteriores.
- MR-033: Esc fecha pesquisa e limpa destaques temporários, com foco restaurado sem rolagem forçada; prioridade menu contextual, pesquisa, ferramentas de anotação. Eventos repetidos não desativam ferramentas. Nenhuma alteração de dependências, SQLite ou originais.
- Ambiente de preparação: TypeScript, build, 99 unitários e 60 integrados aprovados. Reteste Windows pendente. F2-05 subdividida em impressão, acessibilidade e qualidade; metas e riscos preservados. Sem sétimo commit.

## Revisão 0.59 — MR-033 aprovada; F2-05A em validação
- Windows: MR-033 13/13, 99 unitários e 60 integrados, TypeScript e build. Sem observações.
- MR-034: Ctrl+P, diálogo e prévia, todas/atual/intervalos, A4/Carta, retrato/paisagem, marcações locais opcionais, restrições de impressão PDF e cancelamento. Impressão rasterizada com limite de 25 páginas, 32 MiB PNG, 60 milhões de pixels. Serviço IPC restrito e janela isolada; nenhuma impressão silenciosa ou escrita de originais.
- Ambiente de preparação: TypeScript, build, 106 unitários e 63 integrados aprovados (prova de impressão PDF em memória). Impressora Windows/driver seguem em validação; não houve impressão física. Sem mudança de schema, lockfile, metas ou riscos. F2-05B e F2-05C pendentes. Sem sétimo commit.

## Revisão 0.60 — F2-05A aprovada; MR-035 em reteste
- Windows: MR-034 31/31; 106 unitários e 63 integrados, TypeScript e build. Observação: inserir texto diretamente na página.
- MR-035: anotação FreeText visível, 8–48 pt, sete cores, multiplas linhas, edição e exclusão, Caderno de Estudos, cópia PDF e impressão opcional. SQLite v3 com migração e backup, original preservado. Sem novas dependências. Testes locais 111 unitários e 66 integrados. Reteste Windows pendente. F2-05B/C permanecem pendentes. Sem sétimo commit.

## Revisão 0.61 — MR-035 e migração aprovadas; F2-05B em validação
- Windows original: MR-035 28/28, 111 unitários e 66 integrados. Migração Windows 11 Ryzen 5 5625U, 15,4 GiB: 14/14, mesmas contagens, DPAPI resolvida, SQLite e marcações preservadas. Documentação do termo de reteste e migração anexada. Preservar computador anterior como referência de hardware; metas não alteradas.
- F2-05B: ajuda F1, ciclo de regiões F6/Shift+F6, alternância Ctrl+Tab, foco e rótulos, estilos de contraste e layout responsivo. Sem alteração de dependências/SQLite. Preparação local: 115 testes unitários, 72 integrados, TypeScript e build. Avaliação manual Windows (Narrador, DPI) pendente. Sem certificação WCAG. F2-05C pendente e sem sétimo commit.

## Revisão 0.62 — F2-05B aprovada; F2-05C em validação
- F2-05B: Windows 11 33/33, foco e teclado, janela reduzida e escalas 150%/200%, Narrador reconhece botões/PDF textual/EPUB, regressão integral, 115 unitários e 72 integrados. Sem observações. Acessibilidade funcional validada, não certificação WCAG.
- F2-05C mantém linha de base F1-05B, acrescenta cenário separado de cinco abas, PDF digitalizado, EPUB 2/3, pesquisa de 602 páginas, modos, anotações e exportações. Coleta em SQLite em memória e perfil temporário, sem dados pessoais. Métricas completas e ausências explícitas; registro de risco de working set vazio e retenção, sem reduzir metas nem isolamento. 119 unitários; smoke de 72 inalterado. Nenhuma dependência ou migração. F2-05C ainda depende de coleta Windows e análise. Sem sétimo commit.

## Revisão 0.63 — F2-05C aprovada; preparação F2-06
- 27/11/2026: responsável confirma 119 unitários, 72 integrados, TypeScript, compilação e funcional complementar integral; aceita riscos de memória sem alteração das metas e autoriza F2-06. Observações: nenhuma. Termo F2-05C_Termo_Validacao.md.
- Coleta Windows 11 concluída 5 inicializações/20 PDFs/5 ciclos/7 checks/6 cenários; startup máximo 304,01 ms; PDF p95 95,28 ms; vazio 358,80 MiB vs 250; 1 PDF 404,97 MiB; 5 abas 557,65 MiB. Retenção +130,94/+177,58 MiB WS/private. npm audit zero achados reportados; riscos de segurança/licenças/corpus/gates permanecem abertos. F2-06_Riscos_e_Gates.md e evidências integrais incluídos. Não atribuir diferenças entre máquinas à otimização.
- F2-06: check/test/build/smoke reexecutados com sucesso antes de staging seletivo. F2-06_Verificacao.json registra evidência local. Sem novas dependências, mudança SQLite ou código de produção. Checkpoint preparado, conclusão 6/6 somente após confirmação do sétimo commit. 

## Revisão 0.64 — F2-06 confirmada e F3-01
- Responsável enviou confirmação no PowerShell: sétimo commit c83dfb87735cd2952d2ece7bc13921c9cd9b2210, FASE_2_CONCLUIDA: true e git status limpo. Fase 2 encerrada (6/6).
- F3-01: catálogo opt-in em SQLite schema 4, referências por SHA-256, migração transacional com backup v3, caminhos confinados ao processo principal; nenhuma cópia de originais. Sem novas dependências. Validação Windows pendente; preservar registros de estudo anteriores.

## Revisão 0.65 — F3-01 parcialmente validada; MR-036
- Relato: 15/16, TypeScript, 125 unitários, 75 integrados e build aprovados. Persistência após reinício pendente; ajuste à largura não restaurado. Registro F3-01_Resultado_Parcial.md.
- MR-036 salva fit e zoom manual por SHA-256 no SQLite existente; recupera em cada abertura do PDF. Sem alteração de schema, arquivos originais, dependências ou metas. Reteste Windows pendente.

## Revisão 0.66 — F3-01 concluída, F3-02
- Responsável confirma reteste MR-036 e F3-01 integral (14/14), TypeScript, 130 unitários, 76 integrados, build. Nenhuma observação. Termo F3-01_Termo_Validacao.md.
- F3-02: biblioteca visual com miniaturas locais, título/autor e campos incorporados; paginação de 12, armazenamento limitado, proteção de catálogo original, sem nova migração ou dependência, testes Windows pendentes. As metas de desempenho e riscos residuais permanecem inalterados.

## Revisão 0.67 — F3-02 concluída, F3-03
- Responsável confirma F3-02 integral (22/22), 136 unitários, 78 integrados, TypeScript e build; nenhuma observação. Termo F3-02_Termo_Validacao.md.
- F3-03: favoritos e coleções múltiplas por documento, criação, renomeação, exclusão confirmada e filtros, persistência local sem migração nem novas dependências. Validação Windows pendente.

## Revisão 0.68 — F3-03 concluída, F3-04A
- Responsável confirma todos os critérios da organização após cadastrar o documento e localizar os controles no cartão; TypeScript, 143 unitários, 81 integrados, build aprovados no relatório anterior. Termo F3-03_Termo_Validacao.md.
- F3-04A: marca-texto, sublinhado e tachado EPUB em cinco cores, comentário, etiqueta, filtro, navegação, exclusão confirmada; localizadores textuais por capítulo, offsets UTF-16 e citação exata por revisão SHA-256. Persistência SQLite schema 4, sem migração ou nova dependência. Windows pendente; Caderno e exportação EPUB reservados à F3-04B, sem reduzir escopo F3-04.

## Revisão 0.69 — F3-05
- F3-04A: operador confirmou a etapa anterior. F3-04B integra marcações EPUB ao Caderno e exportação; F3-05 pesquisa por metadados, histórico local e retomada. Nenhuma alteração de schema ou lockfile. Windows pendente; sem oitavo commit.

## Revisão 0.70 — F3-06
- F3-04B/F3-05 confirmadas pelo operador. F3-06 adiciona backup SQLite consistente, restauração offline com preservação da base anterior e coleta de qualidade sem alterar metas. Homologação Windows e checkpoint pendentes; riscos/gates anteriores preservados.

## MR-037 — Compatibilidade de backup Windows
- Reteste de consolidação F3-06 reportou EPERM em fsync do arquivo temporário aberto somente para leitura e remoção de diretório de teste antes de fechar SQLite. MR-037 usa descritor r+ sem truncamento, mantém sincronização, verificação e publicação exclusiva, e fecha banco de teste antes da limpeza. Manifestos F3-06/F4-01 atualizados para os dois arquivos. Regressão Windows obrigatória; não alterar metas, não criar commit automaticamente.

## Revisão 0.71 — F3-06
- Operador confirmou o checklist F3-06. Regressão Windows 159 unitários, 89 integrados e 3 testes Python de recuperação. Coleta integral arquivada; riscos de desenvolvimento: {"empty": {"value": 360.34, "limit": 250, "status": "ABOVE_TARGET"}}; auditoria sem achados confirmada: True. Metas/gates não reduzidos. Preparar oitavo commit seletivo; não equivale a homologação de distribuição.

## Revisão 0.72 — F4-01
- Oitavo commit da Fase 3 confirmado: ccf65107f4127f25bcbd85b87c4065f625bc3e9c. Operador autorizou início da Fase 4 em 28/11/2026. Metas originais preservadas; risco RAM vazia 360,34 MiB vs 250, retenção pós-fechamento 181,75 MiB, auditoria npm sem achados na coleta F3-06. Edição nativa arbitrária permanece bloqueada.
- F4-01: criação de arquivo PDF novo em branco, 4 formatos de papel, 2 orientações, 1–200 páginas. Nenhuma dependência nova ou alteração SQLite. Homologação Windows pendente.

## Revisão 0.73 — F4-01 aprovada; F4-02 em validação
- Responsável confirmou F4-01 integral, 166 unitários, 91 integrados, 3 Python, TypeScript e build aprovados; nenhuma observação. Oitavo commit ccf65107f4127f25bcbd85b87c4065f625bc3e9c. Termo F4-01_Termo_Validacao.md.
- F4-02: criar PDF local a partir de JPEG/PNG, uma imagem por página, miniaturas, ordem editável, quatro papéis, duas orientações e margens. Conversão limitada no renderer isolado; publicação exclusiva. Nenhuma dependência ou alteração SQLite. Riscos residuais e metas originais preservados. Windows pendente; sem nono commit.

## Revisão 0.74 — F4-02 homologada; MR-038 em reteste
- Responsável confirmou 35/35, 176 unitários, 94 integrados, 3 Python, TypeScript e build; observou limites baixos e rejeição JPEG. Termo F4-02_Termo_Validacao.md.
- MR-038: até 200 páginas, 100 MiB por origem, 64 MP, transferência sequencial sem teto agregado de origem, 90 MiB convertidos, variantes JPEG e diagnóstico preciso. Sem dependência, mudança SQLite ou alteração das metas e riscos residuais. Reteste Windows antes de F4-03. Sem nono commit.

## Revisão 0.75 — MR-038 aprovada; F4-03 em validação
- Responsável confirmou 16/16, inclusive JPEG anteriormente rejeitada, 183 unitários, 95 integrados, 3 Python, TypeScript e build; sem observações. Termo MR-038_Termo_Validacao.md.
- F4-03: organizador por miniaturas, reordenação, rotação permanente e nova cópia com conferência de conteúdo. Worker separado derivado do PDF.js fixado, sem dependência ou alteração SQLite. Sem transferência automática de marcações locais; limites 500 páginas/100 MiB; originais preservados. Metas e gates originais mantidos. Reteste Windows antes de F4-04. Sem nono commit.

## Revisão 0.76 — F4-03 homologada; MR-039/MR-040 em reteste
- Responsável confirmou 37/37 itens, 190 unitários, 100 integrados, 3 Python, TypeScript e build. Termo F4-03_Termo_Validacao.md.
- MR-039: Retrato e Paisagem por página selecionada, rotação sem deformar e respeito à rotação intrínseca. MR-040: padrão rolagem contínua (até 10.000 páginas) e página inteira, preservando fit/zoom explicitamente salvos. Sem migração ou dependência.
- Reteste Windows antes de F4-04. Metas e gates mantidos. Sem nono commit.

## Revisão 0.77 — MR-039/MR-040 homologadas; F4-04 em validação
- Responsável confirmou 13/13 itens, 194 unitários, 102 integrados, 3 Python, TypeScript e build; sem observações. Termo MR-039_MR-040_Termo_Validacao.md.
- F4-04: exclusão, duplicação, extração, divisão, inserção e união no organizador. Nova cópia conferida, originais e marcações locais preservados. Sem dependência ou migração SQLite. Limites e riscos documentados.
- Homologação Windows pendente; metas e gates mantidos. Sem nono commit.

## Revisão 0.78 — F4-04 homologada; F4-05 em validação
- Responsável confirmou 39/39 itens, 199 unitários, 106 integrados, 3 Python, TypeScript e build; nenhuma observação. Termo F4-04_Termo_Validacao.md.
- F4-05: recorte via CropBox, otimização estrutural e compactação JPEG opt-in de digitalizações elegíveis, três níveis e economia calculada antes de salvar. Cópia separada; originais e marcações locais preservados. Sem dependências ou migração SQLite. Restrições documentadas.
- Homologação Windows pendente; metas e gates mantidos. Sem nono commit.

## Revisão 0.79 — F4-05 homologada; F4-06 em validação
- Responsável confirmou 45/45 itens, 205 unitários, 111 integrados, 3 Python, TypeScript e build; nenhuma observação. Termo F4-05_Termo_Validacao.md.
- F4-06: coleta de qualidade com seis cenários adicionais de criação/manipulação; mantém métricas, riscos e metas originais. Sem dependências ou migração SQLite.
- Aguardando relatório Windows, auditoria npm, revisão de riscos e homologação complementar. Sem nono commit.

## Revisão 0.80 — F4-06 homologada; consolidação
- 28/11/2026: responsável confirmou 30/30 itens, 205 unitários, 111 integrados, 3 Python, TypeScript, build e qualidade integral; aceitou expressamente riscos residuais sem alterar metas e autorizou consolidação e preparação do nono commit. Termo F4-06_Termo_Validacao.md.
- Coleta Windows: 5 inicializações/20 PDFs/5 ciclos/9 checks/6 estudo/6 criação-manipulação aprovados; inicialização máxima 249,73 ms, abertura p95 96,90 ms, memória 366,36/419,33/545,94 MiB, retenção +63,25/+63,23 MiB. Vazio acima da meta de 250 MiB; demais metas atingidas. 543,80 MiB após carga F4. Auditoria npm zero achados; inventário preliminar. Relatório integral e registro F4-06_Riscos_e_Gates.md.
- Regressão de consolidação registrada em F4-06_Verificacao.json; sem dependências, migração SQLite ou código novo. Metas originais e gates pré-release preservados.
- Nono commit a confirmar com árvore Git limpa. Fase 5 não iniciada nesta entrega.


## Revisão 0.81 — F5-01 em validação
- Responsável confirmou consolidação integral F4-06 (205 unitários, 111 integrados, 3 testes Python, revisão 0.80, árvore Git limpa) e autorizou Fase 5. Nono commit: 60b33161c66bb671358938b20f375412b6e379e5.
- Plano Fase 5: docs/arquitetura/F5-00_Plano_Fase_5.md. F5-01: docs/arquitetura/F5-01_Editor_Laboratorio.md. Motor restrito à fixture aprovada; prévia, edição real, cópia exclusiva, protocolo mínimo e cancelamento.
- Sem alteração de dependências npm, SQLite, metas ou gates. Runtime privado fixado e offline, separado do Python global. Testes locais 214 unitários, 3 recuperação, 6 editor e smoke focado 4/4 no Linux; homologação Windows pendente (114 smoke previstos).

## Revisão 0.82 — F5-01 homologada; F5-02 em validação
- Responsável homologou 35/35 critérios da F5-01: 214 unitários, 114 integrados, 3 testes Python recuperação, 6 editor, TypeScript e build; sem observações. Termo docs/validacao/F5-01_Termo_Validacao.md.
- F5-02: seleção visual de quatro objetos de texto, formatação e posicionamento, alterações acumuladas, validação da estrutura e página de controle. docs/arquitetura/F5-02_Editor_Visual_Textos.md.
- Runtime e segurança nativa inalterados; documentação, protocolo e código atualizados. Testes locais 220 unitários, 3 recuperação, 14 editor e smoke focado 5/5 no Linux; 115 smoke completos e validação Windows pendentes. Sem novo commit.
    
## Revisão 0.83 — F5-02 homologada; F5-03 em validação
- Responsável confirmou 43/43 critérios da F5-02: 220 unitários, 115 integrados, 3 recuperação e 14 editor, TypeScript e build; sem observações. Termo docs/validacao/F5-02_Termo_Validacao.md.
- F5-03: edição real da fixture de imagens, seleção, inserção/substituição, movimentação/redimensionamento, exclusão e histórico de operações em ambos os laboratórios. docs/arquitetura/F5-03_Editor_Imagens_Historico.md.
- Runtime privado preservado, regra permanente /saida/editor-f501/ em .gitignore; nenhuma instalação nem migração. 227 unitários, 3 recuperação, 22 editor, check/build e smoke focalizado 7/7 no Linux. Suite completa Windows esperada: 117 integrados; homologação pendente. Sem novo commit; riscos e gates originais mantidos.

## Revisão 0.84 — F5-03 homologada; F5-04 em validação
- Responsável confirmou 54/54 critérios da F5-03: 227 unitários, 117 integrados, 3 recuperação, 22 editor, TypeScript e build; sem observações. Termo docs/validacao/F5-03_Termo_Validacao.md.
- F5-04: laboratório de três páginas sintéticas com links internos/HTTPS, elementos de página por intervalo, metadados, marcadores e anexo TXT. Escrita incremental controlada, prévia/reabertura PDF.js; cópia exclusiva. docs/arquitetura/F5-04_Estrutura_PDF.md.
- Runtime e regra .gitignore preservados. 238 unitários, 3 recuperação, 22 editor, check/build e smoke focalizado 12/12 Linux. Suite completa Windows esperada: 120 integrados. Homologação pendente, sem novo commit; metas e gates mantidos.
    
## Revisão 0.85 — F5-04 homologada; F5-05 em validação
- Responsável confirmou 65/65 critérios da F5-04: 238 unitários, 120 integrados, 3 recuperação, 22 editor, TypeScript e build; sem observações. Termo docs/validacao/F5-04_Termo_Validacao.md.
- F5-05: comparação por posição de páginas com PDF.js, diferenças textuais/visuais, relatório TXT; laboratório EPUB 3 de três capítulos sintéticos, edição de metadados e texto, exportação conferida. docs/arquitetura/F5-05_Comparacao_PDF_Editor_EPUB.md.
- Sem dependências, migração ou alteração no runtime privado. 252 unitários, 3 recuperação, 22 editor, check/build e smoke focalizado 16/16 Linux; suite completa Windows esperada 123 integrados. Homologação pendente, sem novo commit; metas e gates mantidos.

## Revisão 0.86 — F5-05 homologada; F5-06 em validação
- Responsável confirmou 64/64 critérios da F5-05: 252 unitários, 123 integrados, 3 recuperação, 22 editor, TypeScript e build; sem observações. Termo docs/validacao/F5-05_Termo_Validacao.md.
- F5-06: cenários anteriores preservados; 13 cenários de edição/comparação, integridade das fixtures, reabertura independente e métricas adicionais. Inventário do runtime privado (2.298 arquivos; 81 avisos/licenças), Electron e npm; coleta com --audit e sem --quick. docs/arquitetura/F5-06_Plano_Qualidade_Seguranca.md.
- Sem dependências, migração ou alteração no runtime. 256 unitários, 3 recuperação, 22 editor, check/build; suite completa Windows esperada 123 integrados. Homologação pendente; riscos, metas e gates mantidos; sem novo commit.

## Revisão 0.87 — F5-06 homologada; consolidação
- 28/11/2026 (Manaus): responsável confirmou homologação integral, 256 unitários, 123 integrados, 3 recuperação, 22 editor, TypeScript, build e coleta integral; aceitou expressamente riscos residuais sem alterar metas e autorizou consolidação e preparação do décimo commit. Termo F5-06_Termo_Validacao.md.
- Windows: 5 inicializações, 20 PDFs, 5 ciclos, 11 checks, 6 estudo, 6 criação/manipulação, 13 edição/comparação aprovados. Máximo inicialização 253,03 ms; PDF p95 109,31 ms; memória 373,21/421,04/558,55 MiB; retenção +76,35/+68,51 MiB. Vazio acima da meta de 250 MiB. Após carga F5 534,91 MiB. Auditoria npm zero achados, inventário runtime privado MATCH 2.298/2.298 e 81 avisos. Relatório integral e F5-06_Riscos_e_Gates.md.
- Regressão de consolidação e inventários registrados em F5-06_Verificacao.json; sem alterações de código funcional, dependências, runtime ou SQLite. Metas originais e gates de distribuição preservados.
- Décimo commit confirmado pelo responsável em 28/11/2026 (15/15 critérios; árvore limpa): 86319c56203113d4e649da4a6c2290ca4e19fcfa. Fase 5 concluída; início da Fase 6 autorizado separadamente.

## Revisão 0.88 — Fase 5 concluída; início da Fase 6
- 28/11/2026 (Manaus): consolidação F5-06 confirmada integralmente. Décimo commit 86319c56203113d4e649da4a6c2290ca4e19fcfa; árvore limpa, 15/15 critérios, sem observações. Autorização expressa subsequente para Fase 6. docs/validacao/F5-06_Confirmacao_Checkpoint.md.
- Plano F6-00: OCR, digitalização e conversões; requisitos RF-OCR-01–06 e RF-CNV-01–05 preservados. Tesseract 5 x64 instalado externamente, dados por/eng, sem dependências npm novas. Registro e gates de nativos, fontes, fidelidade e licenças preservados.
- F6-01: IPC restrito, duas amostras PNG registradas por SHA-256, leitura via stdin e texto stdout, limite de tempo/saída e cancelamento, prévia e acurácia. Imagens/PDF pessoais bloqueados até confinamento do SO, corpus e demais gates. Sem alteração do runtime privado PDFium ou banco pessoal.
- Desenvolvimento: 268 testes unitários, TypeScript, build, 3 recuperação e 22 editor em Linux, OCR real em inglês com 100% na amostra em smoke focalizado (3/3). Homologação português e Windows pendente; 128 integrados esperados. docs/arquitetura/F6-01_OCR_Laboratorio_Local.md.

## Revisão 0.89 — F6-01 homologada; F6-02
- 28/11/2026 (Manaus): validação F6-01 integral informada pelo responsável. Tesseract v5.5.3.20260724; português e inglês 100% em amostras controladas. 268 unitários, 128 integrados, 3 recuperação, 22 editor, TypeScript e build aprovados. Sem observações. docs/validacao/F6-01_Termo_Validacao.md.
- F6-02: OCR por página de PDF digitalizado de demonstração, texto invisível posicionado, atualização incremental com preservação exata dos bytes originais, prévia, métricas, cancelamento, nova cópia sem sobrescrita, pesquisa e seleção pelo leitor. Gate de documentos arbitrários mantido.
- Desenvolvimento Linux: TypeScript/build, 280 unitários, 3 recuperação, 22 editor, smoke focalizado 4/4 com modelo inglês local. Windows e modelo português real em F6-02 pendentes; 132 integrados esperados. docs/arquitetura/F6-02_PDF_Pesquisavel.md.

## Revisão 0.90 — F6-02 homologada; F6-03
- F6-02: relato do responsável em 28/11/2026 (Manaus), 42/42 critérios e 437 testes; por/eng 100%. docs/validacao/F6-02_Termo_Validacao.md.
- Observação: ao abrir documento pessoal, OCR continuou usando a fixture. Comportamento esperado nesta etapa. Requisito pendente: trabalhar diretamente sobre PDF da aba ativa, escolher páginas e salvar cópia pesquisável; condicionado aos gates de nativos. Nenhum documento de identificação real necessário para testes.
- F6-03: amostras sintéticas com prévia comparativa, rotação exata, redução de ruído, contraste, deskew, binarização e OCR por colunas/células de layout conhecido. Não detecta layouts universais. Nenhum original alterado.
- Desenvolvimento Linux: 292 unitários, TypeScript/build, 3 recuperação, 22 editor, 4/4 smoke focalizado com modelo eng local. 136 integrados e modelo por em F6-03 pendentes no Windows. docs/arquitetura/F6-03_Preprocessamento_Layout.md.

## Revisão 0.91 — F6-03 homologada; F6-04
- F6-03: relato do responsável em 28/11/2026 (Manaus), 44/44 critérios, 292 unitários, 136 integrados, 3 recuperação, 22 editor, TypeScript/build aprovados. Acurácia antes/depois 100%/100%, sem observações. docs/validacao/F6-03_Termo_Validacao.md.
- F6-04: fila sequencial de sete amostras conhecidas mais falha simulada, idiomas, etapas, cancelamento, continuidade após falha, relatório TXT e geração de PDF pesquisável sem sobrescrita; bloqueio de salvamento na raiz Git. WIA apenas diagnóstico por contagem, sem captura; RF-OCR-06, scanner real e OCR da aba ativa pendentes dos gates e hardware.
- Desenvolvimento Linux: 308 unitários, TypeScript/build, 3 recuperação e 22 editor, 5/5 smoke focalizados com modelo eng local; serviço completo 7 amostras/16 etapas com eng. Windows por/eng e diagnóstico real pendentes; 141 integrados esperados. docs/arquitetura/F6-04_OCR_Lote_Diagnostico_WIA.md.

## Revisão 0.92 — F6-04 homologada; F6-05A
- F6-04: relato do responsável em 28/11/2026 (Manaus), 50/50 critérios, 308 unitários, 141 integrados, 3 recuperação, 22 editor, TypeScript/build aprovados. Sete amostras, 16 etapas; scanner detectado. Aquisição física não homologada. docs/validacao/F6-04_Termo_Validacao.md.
- F6-05A: conversão PDF ativo para TXT UTF-8 e páginas rasterizadas PNG/JPEG com três resoluções, intervalos, progresso/cancelamento e destino externo exclusivo. PDF protegido bloqueado; texto sem OCR, sem reconstrução de layout; original preservado. Limites de memória por lote, sem alterar metas originais.
- Desenvolvimento Linux: 323 unitários, TypeScript/build, 3 recuperação, 22 editor, 5/5 smoke focalizados. Windows: 146 integrados esperados, homologação pendente. docs/arquitetura/F6-05A_Conversao_PDF.md.

## Revisão 0.93 — F6-05A homologada; F6-05B
- F6-05A: relato do responsável em 28/11/2026 (Manaus), 48/48 critérios, 323 unitários, 146 integrados, 3 recuperação, 22 editor, TypeScript/build aprovados; uso de PDFs próprios e digitalizados. Sem observações. docs/validacao/F6-05A_Termo_Validacao.md.
- F6-05B: PDF ativo para DOCX/XLSX/PPTX textual, Office/HTML para PDF A4 pesquisável com prévia de texto e perdas explícitas; sem motor Office externo, loops de fórmulas ou scripts; proteção e saída exclusiva. Layout, imagens e tabelas complexas não reconstruídos; alta fidelidade pendente dos gates. Requisitos e metas originais mantidos.
- Desenvolvimento Linux: 338 unitários, TypeScript/build, 3 recuperação, 22 editor, 13 smoke focalizados (5 antigos/8 novos); formatos Office abriram em leitores independentes. Windows: 154 integrados esperados, homologação pendente. docs/arquitetura/F6-05B_Conversao_Office_HTML.md.

## Revisão 0.94 — F6-05B homologada; F6-05C
- F6-05B: relato do responsável em 28/11/2026 (Manaus) sem observações. TypeScript/build, 338 unitários, 154 integrados (approved: true), 3 recuperação e 22 editor. docs/validacao/F6-05B_Termo_Validacao.md.
- F6-05C: PDF→EPUB 3 textual refluível com sumário; EPUB 2/3 sem DRM→PDF A4 pesquisável com prévia; candidato PDF/A-2b visual rasterizado com ICC/XMP, sem preservar texto pesquisável, links, formulários ou assinaturas. Validar cada saída PDF/A por ferramenta independente. Sem novas dependências e sem alteração de arquivos originais. docs/arquitetura/F6-05C_Conversao_EPUB_PDFA.md.
- Desenvolvimento: 348 unitários esperados/aprovados em Linux, 3 recuperação e 22 editor; check/build e smoke focado; Windows: 158 integrados esperados, ainda não homologados. Consulte o relatório de desenvolvimento. F6-05 permanece aberta até a homologação C.

## Revisão 0.95 — F6-05C homologada; F6-06
- F6-05C: relato do responsável em 28/11/2026 (Manaus), 51/51 critérios, 348 unitários, 158 integrados (approved: true), 3 recuperação e 22 editor, TypeScript/build e veraPDF aprovados; sem observações. docs/validacao/F6-05C_Termo_Validacao.md.
- F6-06: mantém metas e cargas SAD, acrescenta 35 cenários F6, 17 originais, 18 saídas, acurácia/tempos OCR, memória por etapa, inventários OCR externo e runtime privado inicial/final, amostra PDF/A sintética com SHA-256 e auditoria npm. Sem alterações funcionais, novas dependências, runtime, SQLite ou autorização de distribuição.
- Windows: 356 unitários, 3 recuperação, 22 editor, 158 integrados esperados. Coleta completa, relatório veraPDF 2b, análise de metas/gates e aceite explícito ainda pendentes. docs/arquitetura/F6-06_Plano_Qualidade_Seguranca.md. Não realizar commit até consolidação.

## Revisão 0.96 — F6-06 homologada; consolidação
- 28/11/2026 (Manaus): responsável confirmou checklist 44/44, 356 unitários, 158 integrados, 3 recuperação, 22 editor, TypeScript, build, coleta integral e validação funcional. Aceitou riscos remanescentes para continuidade do desenvolvimento e autorizou consolidação e preparação do 11º checkpoint. Termo F6-06_Termo_Validacao.md.
- Windows: 5 inicializações, 20 PDFs, 5 ciclos, 13 controles, 6 estudo, 6 criação/manipulação, 13 F5 e 35 F6 aprovados. Máximo inicialização 412,17 ms; PDF p95 190,45 ms; memória 375,48/418,82/527,55 MiB; retenção +65,47/+65,70 MiB. Vazio acima da meta de 250 MiB.
- OCR por/eng/por+eng: 100% nas três amostras; 17 originais intactos, 18 saídas registradas. PDF/A-2b da coleta Windows revalidado independentemente com veraPDF 1.30.4 (144 regras, 247 verificações, zero falhas), hash confirmado. Relatório integral, PDF e XML preservados.
- Auditoria npm zero achados na coleta; runtime privado MATCH 2.298/2.298, 81 avisos e 2 Electron; OCR externo 76 arquivos inalterados e 0 avisos identificados no escopo. Riscos e gates: docs/decisoes/F6-06_Riscos_e_Gates.md.
- Regressão de consolidação e inventários registrados em F6-06_Verificacao.json; sem alterações de código funcional, dependências, runtime ou SQLite. Metas e gates pré-release preservados.
- 11º commit confirmado pelo responsável em 28/11/2026 (17/17 critérios; árvore limpa): 451936024674bfcac755c819e1d033d95c646ab7. Fase 6 concluída; início Fase 7 autorizado em 29/11/2026.

## Revisão 0.97 — Fase 6 concluída; início da Fase 7
- 28/11/2026 (Manaus): 11º checkpoint confirmado pelo responsável 451936024674bfcac755c819e1d033d95c646ab7; árvore limpa, 17/17 critérios, sem observações. Início Fase 7 autorizado em 29/11/2026. docs/validacao/F6-06_Confirmacao_Checkpoint.md.
- Plano F7-00: SRS-001 seção 06, RF-SEC-01–07 e RF-AUT-01–04. Segurança, formulários e automação; requisitos preservados, sem liberação de motores nativos arbitrários nem distribuição.
- F7-01A: abertura autorizada por senha via PDF.js isolado, senha incorreta, cancelamento, limite de três tentativas, sem persistência; leitura visual conservadora para PDF que exige senha, políticas COPY e MODIFY_ANNOTATIONS para PDFs que abrem sem senha. Proteção de saída e demais gates pendentes. docs/arquitetura/F7-01A_Abertura_PDF_Protegido.md.
- Windows: 364 testes unitários, 3 recuperação, 22 editor, 162 integrados esperados; TypeScript e build. Sem nova dependência, runtime ou schema SQLite. Não realizar commit até consolidação F7-06.

## Revisão 0.98 — F7-01A homologada; F7-01B em validação
- 29/11/2026 (Manaus): responsável homologou F7-01A, 39 critérios, 364 unitários, 3 recuperação, 22 editor, 162 integrados, sem observações; F7-01B autorizada.
- F7-01B: laboratório de proteção AES-256 R6, senhas distintas e confirmadas, permissões de impressão/cópia/edição/anotações, cópia exclusiva e preservação da amostra. Runtime separado e fixado, offline após instalação.
- Desenvolvimento: 373 unitários, 4 Python de segurança (16 combinações), 3 recuperação e 9 verificações Electron focadas. Windows: 373 unitários, 4 segurança, 3 recuperação, 22 editor, 166 integrados esperados; homologação pendente. Sem liberação de PDF arbitrário, distribuição ou commit.
- docs/arquitetura/F7-01B_Protecao_PDF_AES256.md.

## Revisão 0.99 — F7-01 homologada; F7-02 em validação
- 29/11/2026 (Manaus): responsável homologou F7-01B, 40/40 critérios, 373 unitários, 3 recuperação, 22 editor, 4 segurança, 166 integrados, sem observações, autorizou F7-02. F7-01 concluída.
- F7-02: laboratório com amostras fixas, reconstrução exclusiva das páginas de texto, remoção de metadados, anotações, anexos, ações e texto oculto, redação definitiva selecionável e bloqueio de indicador de assinatura antes do salvamento, sem avaliação de validade.
- Desenvolvimento: 384 unitários, 3 recuperação, 4 proteção, 7 sanitização, 14 cenários Electron focados, verificação independente Poppler. Windows: 384 unitários, 3 recuperação, 22 editor, 4 proteção, 7 sanitização, 171 integrados esperados. Sem novos pacotes, PDF arbitrário, distribuição ou commit.
- docs/arquitetura/F7-02_Sanitizacao_Redacao_Definitiva.md.

## Revisão 1.00 — F7-02 homologada; F7-03A em validação
- 29/11/2026 (Manaus): responsável homologou F7-02, 43/43 critérios, 384 unitários, 3 recuperação, 22 editor, 4 proteção, 7 sanitização, 171 integrados, sem observações; F7-03 autorizada. F7-02 concluída.
- F7-03A: marca visual fictícia e CMS destacado RSA-2048/SHA-256, certificado autossinado efêmero; somente amostra fixa. Poppler verificou assinatura, certificado não confiável e alteração detectada. Não afirma PAdES nem validade jurídica.
- Desenvolvimento: 392 unitários, 3 recuperação, 4 proteção, 7 sanitização, 6 assinatura, 18 cenários Electron focados. Windows: 392 unitários, 3 recuperação, 22 editor, 4 proteção, 7 sanitização, 6 assinatura, 175 integrados esperados. F7-03B pendente; sem novos pacotes ou commit.
- docs/arquitetura/F7-03A_Assinaturas_Visual_Digital.md.

## Revisão 1.01 — F7-03A homologada; F7-03B em validação
- 29/11/2026 (Manaus): responsável homologou F7-03A, 39/39 critérios, 392 unitários, 3 recuperação, 22 editor, 4 proteção, 7 sanitização, 6 assinatura, 175 integrados, sem observações; F7-03B autorizada.
- F7-03B: validação CMS e detecção de adulteração, inspeção X.509, cadeia/LCR fictícias, expiração na referência simulada, relatório UI/JSON. Avaliação PAdES/ICP-Brasil A1/A3; nenhuma afirmação de conformidade, confiança real ou validade jurídica.
- Desenvolvimento: 402 unitários, 3 recuperação, 4 proteção, 7 sanitização, 6 assinatura, 10 validação, 24 cenários Electron focados; Poppler e OpenSSL. Windows: 402 unitários, 3 recuperação, 22 editor, 4 proteção, 7 sanitização, 6 assinatura, 10 validação, 181 integrados esperados. Sem novos pacotes ou commit.
- docs/arquitetura/F7-03B_Validacao_Assinaturas_Certificados.md.

## Revisão 1.02 — F7-03 homologada; F7-04 em validação
- 29/11/2026 (Manaus): responsável homologou F7-03B, 45/45 critérios, 402 unitários, 3 recuperação, 22 editor, 4 proteção, 7 sanitização, 6 assinatura, 10 validação, 181 integrados, sem observações; F7-04 autorizada. F7-03 concluída.
- F7-04: AcroForm fictício, preenchimento, criação de campo adicional, cálculo em centavos, cópia preenchível e versão para impressão, diagnóstico e bloqueio de JavaScript/XFA; sem entrada arbitrária.
- Desenvolvimento: 411 unitários, 3 recuperação, 4 proteção, 7 sanitização, 6 assinatura, 10 validação, 8 formulários, 28 cenários Electron focados e Poppler. Windows: 411 unitários, 3 recuperação, 22 editor, 4 proteção, 7 sanitização, 6 assinatura, 10 validação, 8 formulários, 185 integrados esperados. Sem novos pacotes ou commit.
- docs/arquitetura/F7-04_Formularios_AcroForm.md.

## Revisão 1.03 — F7-04 homologada; F7-05 em validação
- 29/11/2026 (Manaus): F7-04 homologada, 411 unitários, 185 integrados, 60 Python, total 656; sem observações. F7-05 autorizada.
- F7-05: lote em cinco amostras fixas, dois pipelines, prévia, confirmação, relatório JSON, cancelamento, diagnósticos XFA/JS/portfólio e cópias exclusivas. Sem novos pacotes.
- Desenvolvimento: 422 unitários, 45 Python (3 recuperação, 4 proteção, 7 sanitização, 6 assinatura, 10 validação, 8 formulários, 7 pipelines), 33 cenários Electron focados; no Windows esperados 422 unitários, 67 Python e 190 integrados.
- docs/arquitetura/F7-05_Automacao_Pipelines.md. Nenhum commit.

## Revisão 1.04 — F7-05 homologada; F7-06 em validação
- 29/11/2026 (Manaus): F7-05 homologada, 51/51 critérios, 422 unitários, 190 integrados, 67 Python, total 679; sem observações. F7-06 autorizada.
- F7-06: coleta integral cumulativa, 32 cenários F7, 18 originais, 16 saídas, inventário runtime F7-01B, build/lock preservados, 16 controles, auditoria npm e revisão dos riscos.
- Desenvolvimento: 434 unitários, 45 Python (sem editor privado), TypeScript/build, 32 cenários F7 focados reais, 18 originais e 16 saídas com hashes; gate rejeita runtime ausente. Windows: 434 unitários, 67 Python, 190 integrados esperados, coleta integral e veraPDF pendentes.
- docs/arquitetura/F7-06_Qualidade_Seguranca.md. Consolidação 1.05 e novo commit apenas após homologação e aceite de riscos.

## Revisão 1.05 — F7-06 homologada; consolidação
- 29/11/2026 (Manaus): responsável confirmou 57/57 critérios, 434 unitários, 190 integrados, 67 Python, TypeScript/build, coleta integral e validação complementar; aceitou riscos remanescentes para continuidade do desenvolvimento e autorizou a preparação do 12º checkpoint.
- Windows: 5 inicializações/20 PDFs/5 ciclos, 16 controles, 6 estudo, 6 criação/manipulação, 13 F5, 35 F6 e 32 F7 aprovados; 18 originais F7 preservados, 16 saídas verificadas. OCR 100% nas três amostras. PDF/A-2b veraPDF 1.30.4, 144 regras/247 verificações sem falhas; hash confirmado.
- Máximo startup 289,23 ms, PDF p95 140,44 ms; 378,31/420,02/541,70 MiB; 4/5 metas. Memória antes/depois/fechamento F7 568,55/563,93/526,54 MiB. Não prova ausência de vazamentos.
- Auditoria npm concluída, zero achados; runtime privado 2.298/2.298, OCR 76 arquivos, segurança 1.289/1.289, quatro wheels e 47 avisos; build e lock inalterados.
- Termo, relatório integral, PDF, XML e riscos em docs/validacao e docs/decisoes. Regressão de consolidação em F7-06_Verificacao.json. Sem alteração funcional, dependências, runtime ou SQLite.
- 12º commit confirmado pelo responsável em 29/11/2026: 8df5455787d9cb3f5209b3f30e67690da042f29a. Árvore limpa; Fase 8 autorizada.

## Revisão 1.06 — Fase 7 concluída; início Fase 8
- 29/11/2026 (Manaus): 12º checkpoint confirmado: 8df5455787d9cb3f5209b3f30e67690da042f29a; 691 testes aprovados, árvore limpa, sem observações. Fase 8 autorizada.
- SRS-001 v1.0 seção 07, RF-AI-01–05 e roadmap seção 09. Plano granular F8-00 em docs/arquitetura.
- F8-01: base lexical local experimental; corpus sintético, escopo explícito, referência, ausência e diagnóstico. Sem modelo, pesquisa semântica, execução externa, telemetria ou persistência de consultas. Sem alteração de runtimes, dependências ou schema SQLite. Riscos e gates F7 preservados.
- Windows esperados 446 unitários, 67 Python e 194 integrados; TypeScript e build. Nenhum commit até F8-06. docs/arquitetura/F8-01_Base_IA_Local.md.

## Revisão 1.07 — F8-01 homologada; F8-02 em validação
- 29/11/2026 (Manaus): 45/45 critérios F8-01 aprovados; 446 unitários, 67 Python, 194 integrados, total 707. F8-02 autorizada.
- MR-041: reorganização responsiva dos menus, alta prioridade, Fase 9, sem rolagem horizontal; critérios em docs/arquitetura/MR-041_Menus_Responsivos.md.
- F8-02: candidato multilingual-e5-small quantizado, ONNX Runtime CPU em venv separado, 21 wheels e dois arquivos modelo fixados por SHA-256, corpus sintético, embeddings de 384 dimensões, referências, limiar experimental e margem, sem modelo generativo. Instalação explícita; inferência offline; sem documentos pessoais. Sem alteração de lock npm, runtimes existentes ou SQLite.
- Windows esperados 458 unitários, 75 Python, 199 integrados; TypeScript e build. Riscos e gates de isolamento preservados. Nenhum commit até F8-06.

## Revisão 1.08 — F8-02 homologada; F8-03A em validação
- 29/11/2026 (Manaus): F8-02 homologada pelo responsável, 458 unitários, 75 Python, 199 integrados, total 732; nenhuma observação. F8-03A autorizada.
- F8-03A: Qwen2.5-0.5B-Instruct Q4_K_M, llama.cpp CPU b9354, runtime separado e hashes fixados. Três perguntas sintéticas, resposta gerada e conferida, referências, offline sem persistência; sem processamento de documentos pessoais. F8-03B pendente.
- Windows esperados 470 unitários, 75 Python, 203 integrados e 3 inferências reais adicionais; TypeScript e build. MR-041 permanece na Fase 9. Nenhum commit até F8-06.

## Revisão 1.09 — F8-03A declarada homologada pelo responsável; F8-03B em validação
- Autorização de avanço recebida; confirmação explícita pelo responsável ao aplicar com --confirmar-f803a, exigida após a homologação local da F8-03A (não se inferem resultados da autorização).
- F8-03B: estudo generativo experimental restrito a quatro trechos sintéticos, 21 atividades reais, perguntas reconhecidas e seguimentos, resumo, explicação, tradução PT-EN e extração estruturada. Resposta conferida, referência, ausência, histórico temporário, revisão/cópia/exportação TXT explícitas.
- Runtime F8-03A preservado, sem novos pesos, lock npm ou schema SQLite. Windows esperados 491 unitários, 75 Python, 209 integrados, 3 inferências F8-03A e 21 F8-03B. MR-041 mantém Fase 9; 13º checkpoint somente após consolidação F8-06.

## Revisão 1.10 — F8-03 homologada; F8-04 em validação
- 29/11/2026 (Manaus): F8-03B R3 homologada pelo responsável, 16/16 critérios e 801 verificações (493 unitários, 75 Python, 209 integrados, 24 inferências reais); três execuções da explicação aprovadas; sem observações. F8-04 autorizada.
- F8-04: questões e flashcards com perguntas canônicas e respostas geradas e conferidas; mapas com tema predefinido e ramos gerados. Quatro trechos sintéticos, 12 atividades reais, edição temporária, revisão humana e exportação TXT/JSON com referências e indicação de edição. Sem novos pesos, runtimes, dependências ou SQLite.
- Windows esperados 505 unitários, 75 Python, 215 integrados, 36 inferências reais; 831 verificações. MR-041 permanece na Fase 9. Nenhum commit até F8-06.

## Revisão 1.11 — F8-04 homologada; F8-05 em validação
- 29/11/2026 (Manaus): F8-04 homologada pelo responsável, 48 critérios, 831 verificações (505 unitários, 75 Python, 215 integrados, 36 reais), sem observações. F8-05 autorizada.
- F8-05: índice lexical em memória no renderer isolado, PDFs/EPUBs reais já abertos após autorização individual, escopo separado, referências, revogação, exclusão, limites e proteção. Nenhum texto pessoal enviado aos modelos nativos, nenhum IPC novo, provedor externo indisponível, consentimento externo não concedido. Sem novos pesos, runtimes, dependências ou SQLite.
- Windows esperados 517 unitários, 75 Python, 221 integrados, 36 inferências reais; 849 verificações. MR-041 permanece na Fase 9. Nenhum commit até F8-06.

## Revisão 1.12 — F8-05 homologada; F8-06 em validação
- 29/11/2026 (Manaus): F8-05 homologada pelo responsável: 517 unitários, 75 Python, 221 integrados, 36 inferências reais, total 849; sem observações. F8-06 autorizada.
- F8-06: benchmark ampliado com 31 cenários F8, 36 inferências reais adicionais, 20 controles, hashes, inventários IA, medições e evidências PDF/A. Sem novas dependências, pesos, runtimes ou SQLite.
- Windows esperados 530 unitários, 75 Python, 221 integrados, 36 inferências reais; 862 verificações e coleta integral separada. MR-041 permanece na Fase 9. Nenhum commit até revisão de riscos e consolidação.

## Revisão 1.13 — F8-06 homologada; consolidação
- 29/11/2026 (Manaus): responsável confirmou 66/66 critérios, 530 unitários, 75 Python, 221 integrados, 36 inferências reais (862), TypeScript/build, coleta integral e validação complementar, sem observações; aceitou expressamente os riscos remanescentes exclusivamente para continuidade do desenvolvimento e autorizou a preparação do 13º checkpoint.
- Windows: 5 inicializações/20 PDFs/5 ciclos; 123 cenários (6+6+13+35+32+31), 20 controles, 36 inferências adicionais; 4 originais e 3 saídas F8 conferidos. OCR 100% nas três amostras. veraPDF 1.30.4 PDF/A-2b, 144 regras/247 verificações, zero falhas; hash confirmado.
- 4/5 metas: startup máximo 303,85 ms; PDF P95 124,71 ms; 384,36/426,59/562,91 MiB; retenção +57,34 MiB. Memória F8 inicial/fechamento 565,84/538,93 MiB; não mede picos nativos. IA medianas 2,08/2,27/2,27 s (corpus controlado).
- Auditoria npm concluída, zero achados, inventários privado/Tesseract/segurança/IA e build/lock estáveis; modelos e dependências preservados. Termo, riscos, JSON/PDF/XML e regressão de consolidação em docs/validacao e docs/decisoes. Sem alteração funcional, runtime, dependências ou SQLite.
- Riscos/gates acumulados preservados; sem autorização de produção ou ampliação de escopo dos motores nativos. MR-041 permanece para Fase 9.
- 13º commit confirmado pelo responsável: 2d0bab5014624f7cdda487d0fd060e87090c648a. Árvore limpa; Fase 9 autorizada.

## Revisão 1.14 — Fase 8 concluída; início Fase 9
- 29/11/2026 (Manaus): responsável confirmou 31/31 critérios de consolidação, 862 verificações, 13º checkpoint 2d0bab5014624f7cdda487d0fd060e87090c648a, árvore limpa e sem observações. Fase 9 autorizada.
- F9-01: MR-041 em validação, grupos semânticos responsivos e controles rápidos sem rolagem horizontal; comandos, atalhos, proteção, temas e leitura preservados. Em janela estreita/baixa, permite rolagem vertical.
- SRS-001: qualidade, acessibilidade, instalador e release; plano F9-00. Gates F6–F8 preservados; sem liberação irrestrita ou publicação.
- Windows esperados 535 unitários, 75 Python, 226 integrados e 36 inferências reais (872); sem alteração de runtime, dependências, modelos ou SQLite. Nenhum commit até consolidação.

## Revisão 1.15 — F9-01 homologada; F9-02 em validação
- 29/11/2026 (Manaus): responsável homologou F9-01, MR-041 e 872 verificações sem observações; autorizou F9-02.
- Acessibilidade: acesso direto por teclado à leitura, anúncios de página/área, navegação PDF por botão Ir, fonte EPUB sem rótulo composto inválido, ajuda e retorno de foco, descrição de senha, cores forçadas e contraste de tokens.
- Windows esperados: 545 unitários, 75 Python, 232 integrados e 36 inferências reais (888). Narrador e alto contraste Windows pendentes de homologação; não constitui certificação WCAG. Restrições de segurança e limitações de conteúdo mantidas.
- Runtimes, modelos, SQLite e dependências preservados. Nenhum commit até consolidação.

## Revisão 1.16 — F9-02 homologada; refinamento visual R1
- 29/11/2026 (Manaus): responsável homologou a F9-02 (49 critérios reportados, 888 verificações, Narrador e contraste nativos testados); solicitou menu menos alto para ampliar a leitura, mantendo o agrupamento MR-041.
- Ajuste F9-02 R1: densidade de cabeçalho, categorias, grupos e controles rápidos; fonte legível de 12 px nos comandos, alvos de pelo menos 28 px, rótulos completos, foco, temas e quebra responsiva mantidos. Identidade visual do MarcialReader preservada.
- Windows esperados: 547 unitários, 75 Python, 234 integrados, 36 inferências reais (892). Reteste visual e regressão pendentes no Windows. Sem mudança de lógica, dependências, runtimes, modelos, SQLite, documentos ou permissões. Nenhum commit.

## Revisão 1.17 — F9-02 R1 homologada; F9-03 em validação
- 29/11/2026 (Manaus): responsável homologou F9-02 R1, 28/28 critérios, 892 verificações, novo tamanho dos menus aprovado, sem observações. F9-03 autorizada.
- F9-03: abertura cancelável, leitura em blocos, liberação de reservas e motores pendentes, prazos EPUB, limpeza de recursos PDF, cancelamento da verificação IA, encerramento de subprocessos e revogação de sessão após falha do renderer. Limites de 5 abas, 100 MiB PDF e 150 MiB agregado preservados; seleção até 64 arquivos.
- Métricas isoladas: abertura, startup, PDF 1000 páginas, 3 ciclos de 5 abas, memória total e leases. Contadores zerados não provam ausência de vazamento; não se promete ganho universal.
- Windows esperados: 558 unitários, 75 Python, 240 integrados, 36 inferências reais (909). Dependências, lock, runtimes, modelos, SQLite, menus e originais preservados. Nenhum commit.

## Revisão 1.18 — F9-03 homologada; F9-04 em validação
- 29/11/2026 (Manaus): responsável homologou F9-03, 41/41 critérios, 909 verificações, sem observações; F9-04 autorizada.
- F9-04: pacote local Windows x64 a partir do Electron e build homologados, instalador Python por usuário sem elevação, manifesto SHA-256, atalho Iniciar e registro HKCU. Perfil MarcialReader-F9-Laboratorio isolado e preservado no ciclo de instalação/atualização/desinstalação/reinstalação; nenhuma migração automática. Reaplicação da mesma versão testa atualização, sem alegar migração entre versões.
- Runtimes de segurança, IA e Tesseract permanecem externos; runtime privado do editor copiado somente com inventário MATCH. Nenhum download, alteração de lock, mudança de menus ou assinatura comercial. Distribuição pública bloqueada até gates de F9-05/F9-06.
- Windows esperados: 563 unitários, 75 Python anteriores + 14 instalador, 240 integrados, 36 inferências reais (928). Teste de inicialização instalada e ciclo manual complementares. Nenhum commit.

## Revisão 1.19 — F9-04 homologada; migração homologada; F9-04 R1 em validação
- 30/11/2026 (Manaus): responsável homologou F9-04 e migração para novo computador; 928 verificações anteriores preservadas. Migração dos dois venvs com evidência local e inventários MATCH; checkpoint 13 mantido.
- R1 autorizada: escopos usuário/todos os usuários; Program Files e HKLM no segundo caso; perfil por usuário; associação PDF opt-in pelas Configurações do Windows, abertura local com limites da sessão. Nenhuma alteração automática de UserChoice.
- Runtimes externos continuam individuais; instalação não transfere perfis ou modelos privados. Menus compactos preservados. R2: identidade visual, logo fornecida, animações e cores; fora do escopo R1.
- Windows esperados: 570 unitários, 75 Python anteriores + 22 instalador/registro, 240 integrados, 36 inferências reais. Homologação manual em duas contas pendente. Nenhum commit.

## Revisão 1.20 — F9-04 R1 homologada; F9-04 R2 em validação
- 30/11/2026 (Manaus): responsável homologou F9-04 R1, 45/45 critérios, 943 verificações, sem observações. R2 autorizada.
- Logo original fornecida preservada byte a byte; variantes locais PNG e ICO de sete resoluções para cabeçalho, Início, Sobre e executável. Alteração de recursos PE apenas na cópia empacotada; Electron original intacto; sem assinatura comercial. Ícones de atalhos e associação continuam usando o executável instalado.
- Faixa compacta preservada, realce por categoria, bordas arredondadas, transições discretas, temas e movimento reduzido. Sem modificar o documento, perfil ou preferências, sem ampliar IPC ou CSP.
- Esperados no Windows: 576 unitários, 103 Python (75 anteriores + 14 instalador + 8 registro + 6 ícone), 36 inferências, 245 integrados (960 verificações). F9-05 posterior à homologação. Nenhum commit.

## Revisão 1.21 — F9-04 R2 homologada; F9-05 em validação
- 30/11/2026 (Manaus): responsável homologou R2 e autorizou F9-05; 960 verificações anteriores aprovadas, sem observações.
- Revisão documental: 72 requisitos SRS, inventário de componentes e licenças, revisão de riscos e verificador somente leitura de pacote R2/auditoria npm. Distribuição pública bloqueada; nenhum novo executável, versão da janela Sobre permanece 1.20.
- Esperados no Windows: 576 unitários, 115 Python (103 anteriores + 12 revisão), 36 inferências e 245 integrados. Runtimes, modelos, lock npm, código da aplicação e instâncias instaladas preservados. Nenhum commit.

## Revisão 1.22 — F9-05 homologada; F9-06 em validação
- 30/11/2026 (Manaus): responsável homologou F9-05, 35/35 critérios, 972 verificações; SHA-256 pacote R2 confirmado no reteste. Auditoria npm registrada sem contagens informadas.
- F9-06 autorizada: benchmark integral F8-06 e regressão F9-04 R2, PDF/A independente, integridade SQLite e pacote R2; relatório final novo, 11 testes de revisão adicionais.
- Esperados: 576 unitários, 126 Python, 36 inferências, 245 integrados (983 verificações), mais benchmark integral. Revisão documental 1.22; aplicativo R2 permanece 1.20. Distribuição pública bloqueada; nenhum commit.

## Revisão 1.23 — F9-06 homologada; consolidação final
- 30/11/2026 (Manaus): 70/70 critérios informados, 983 verificações; reteste integrado 245/245 conferido; seis evidências cruzadas, PDF/A-2b veraPDF 144/247 sem falhas. Responsável aceitou riscos exclusivamente para continuidade do desenvolvimento e autorizou consolidação e preparação do 14º checkpoint.
- Benchmark 5 inicializações, 20 PDFs, 5 ciclos, 123 cenários, 20 controles e 36 inferências adicionais; OCR 100% em três amostras. F9-03 três ciclos adicionais com leases/bytes zero. Auditoria npm zero achados naquela execução, não auditoria integral.
- 3/5 metas indicativas; memória vazia 478,04/250 MiB e um PDF 517,65/500 MiB acima. Matriz 26/41/5; licenças, segurança, requisitos parciais e gates de publicação mantidos.
- ZIP R2 histórico não recuperado; novo candidato de laboratório, 2.768 arquivos, hash próprio, não instalado; evidências originais preservadas em arquivo ZIP no Git. Aplicativo versão 0.9.0, revisão binária 1.20; sem mudanças funcionais nesta consolidação.
- Fases 0–9 homologadas no escopo de desenvolvimento. Distribuição pública bloqueada. 14º commit a confirmar; revisão 1.23 não contém o próprio hash futuro.

## Revisão 1.24 — Fase 10 iniciada
- 30/11/2026 (Manaus): 14º checkpoint confirmado: 74d9868dea25388adc2d52200862153cc8f01142. Fases 0–9 concluídas no escopo de desenvolvimento.
- F10-01 autorizada: 26/41/5 preservados; 22 lacunas M/RNF e 24 S/C, todas com ação e etapa. Nenhum requisito promovido. Gates G1–G6 bloqueados até evidências.
- Aplicativo permanece v0.9.0, revisão binária 1.20. Revisão documental 1.24; nenhum commit criado. Objetivo final: instalador gráfico x64 para versão 1.0 após homologação.

## Revisão 1.25 — F10-02A em validação
- 30/11/2026 (Manaus): responsável autorizou avanço. A integridade F10-01 e 12 testes são pré-condições; não se presume que a regressão Windows anterior foi executada.
- Cópias anotadas e organizadas com destino local novo fora do projeto, confirmação de lease antes da publicação e mensagens específicas. 9 novos testes (585 unitários); versão 0.9.0 e dependências inalteradas.
- F10-02 ainda incompleta; matriz anterior preservada. Nenhum commit, distribuição bloqueada.

## Revisão 1.26 — F10-02A homologada; F10-02B em validação
- 30/11/2026 (Manaus): 34 critérios F10-02A aprovados, 585 unitários, 12 Python F10-01 e 245 integrados; responsável autorizou F10-02B.
- Corpus PDF 1.7/2.0 e EPUB 2/3; semântica de idioma, direção e tabelas; diagnóstico explícito de layout fixo. 8 novos unitários e 7 novos integrados (593/252 esperados).
- Layout fixo real, TTS e conformidade plena não comprovados; versão 0.9.0, dependências fixadas e bancos preservados. Matriz anterior inalterada, sem commit; distribuição bloqueada.

## Revisão 1.27 — F10-02B homologada; F10-02C em validação
- 30/11/2026 (Manaus): responsável confirmou 593 unitários, 12 Python F10-01, 252 integrados e critérios manuais F10-02B; autorizou F10-02C.
- Biblioteca: formato, posição registrada, busca por termos e ordenação; histórico: busca e formato; Caderno: fonte, comentários, ordenação e exportação com os mesmos filtros. 12 novos unitários e 6 novos integrados (605/258 esperados).
- Esquema SQLite, IPC autorizados existentes, arquivos originais, dependências e versão 0.9.0 preservados. Sem commit; distribuição pública bloqueada.

## Revisão 1.28 — F10-02C homologada; F10-02D/E/F em validação conjunta
- 30/11/2026 (Manaus): responsável confirmou 605 unitários, 12 Python F10-01, 258 integrados e critérios F10-02C; solicitou entrega conjunta D/E/F.
- D: proteção de rascunhos no editor de texto PDF e EPUB; reordenação de capítulos e conferência de sumário. E: rotação por posições, prévia de conversão, idioma em lote OCR. F: intercâmbio JSON de dados fictícios e terceiro pipeline.
- 15 novos testes unitários e 3 novos Python do pipeline; 7 novos integrados esperados (620/265). Limites sintéticos e dependências preservados; não comprova requisitos universais, sem migração SQLite ou commit. Versão 0.9.0; distribuição pública bloqueada.

## Revisão 1.29 — F10-02 homologada; F10-03 em validação
- 30/11/2026 (Manaus): responsável confirmou toda F10-02 e autorizou F10-03; não foram informadas contagens específicas D/E/F.
- Cache lexical PDF volátil e limitado, 11 novos unitários e 4 novos controles integrados; medição fria/repetida, RAM e integridade. Metas Windows pendentes.
- Versão 0.9.0; dependências, SQLite, permissões e baseline preservados; nenhum commit e publicação bloqueada.

## Revisão 1.30 — F10-03 homologada; F10-04 em validação
- 30/11/2026 (Manaus): responsável confirmou 631 unitários, 269 integrados e todos os critérios funcionais F10-03; métricas quantitativas Windows não informadas. Avanço autorizado.
- Consulta extrativa local em documentos autorizados, citações literais e consentimento por consulta; modelos nativos continuam restritos ao laboratório. 13 novos unitários e 5 integrados previstos (644/274).
- Versão 0.9.0; sem novos IPC, dependências, runtime, SQLite ou commit. Distribuição pública bloqueada; metas quantitativas e geração em documentos reais permanecem sem comprovação.

## Revisão 1.31 — F10-04 R1 em reteste
- Windows: 273/274; único FAIL f1002e_conversao_previa_posicoes. R1 sincroniza teste com permissões, confirma intervalo, erro, bloqueio e recuperação. Código funcional inalterado.
- Métricas F10-03: 139/24 ms, p95 29 ms, RAM 637,78/649,25 MiB acima das metas indicativas; delta 16,94 MiB, recursos zerados.
- F10-04 permanece em validação até 274 PASS. Sem commit; versão 0.9.0 e distribuição bloqueada.

## Revisão 1.32 — F10-05 em validação
- F10-04 R1 homologada pelo responsável: 644 unitários, 274 integrados; approved true.
- Candidato privado 1.0.0 RC1, núcleo 0.9.0. Instalador gráfico por Inno Setup, perfil separado e associação opcional. Compilação e testes Windows pendentes.
- Licenças, assinatura e redistribuição ainda pendentes; distribuição pública bloqueada. Metas RAM indicativas acima do limite, registradas. Sem commit.
