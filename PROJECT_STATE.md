# MarcialReader — Estado do projeto

Atualização: 26/11/2026 | Revisão 0.16 | Fase 0 — em andamento | POC-01/02/03 validadas no escopo funcional testado; MR-001–011 encerradas; segundo commit c5776da; terceiro commit pendente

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

## Decisões em avaliação (não definitivas)
- Windows 10 IoT Enterprise LTSC 2021 x64 como ambiente inicial de desenvolvimento e testes, conforme diagnóstico apresentado. Windows 11 e ARM64 a validar; compatibilidade inicial de Electron/React/PDF.js demonstrada na PoC Windows; demais bibliotecas e versões de Windows a validar.
- Electron, TypeScript, React, PDF.js e Readium Web; QPDF e outros motores especializados por adaptadores.
- Português brasileiro, preservação de originais, sem telemetria padrão; EPUB sem DRM no MVP.
- Versões de ferramentas, motor de edição real de PDF, metas de performance e licenças transitivas dependem de testes.

## Backlog da Fase 0
- [x] F0-01 — Emitir SRS v1.0 e registrar diretrizes.
- [x] F0-02 — MVP 0.3 e Design System v1.0 integralmente aprovados pelo responsável em 26/11/2026. Baseline SRS v1.0 + CR-001 rev0.3 + DS-001 v1.0; preservar requisitos M e metas S.
- [x] F0-03 — Inventariar ambiente Windows e ferramentas; versões confirmadas pelo diagnóstico informado pelo usuário.
- [x] F0-04 — Criar repositório Git, estrutura de documentação/testes e primeiro commit. Confirmados pelo usuário: branch main, commit inicial 26e080c, 12 arquivos, working tree clean. ADR técnico ainda pendente (F0-07).
- [x] F0-05 — Concluída no escopo de validação funcional das provas de leitura. POC-01/02 (shell/PDF) aceitas pelo responsável: 15/15 verificações após reteste MR-001 (6/6 verificações específicas). Segundo commit c5776da confirmado pelo responsável (19 arquivos alterados, árvore limpa). POC-03 EPUB executada no Windows: 21/21 itens originais aceitos após correções MR-002/003 (16/16 retestes); MR-004–009 validadas funcionalmente nos itens relatados; MR-010 aprovada e persistência revalidada (16/16 retestes); MR-011 aprovada (15/15 retestes, incluindo 43 testes automatizados aprovados no Windows segundo relato). Terceiro commit pendente. Auditoria de segurança, licenças e desempenho abrangente ficam em F0-07.
- [ ] F0-06 — Investigar edição real de PDF com prova de conceito.
- [ ] F0-07 — Em andamento. SAD-001 v1.0 candidato e ADR-001 a 004 elaborados; consolidação após provas, inventário e benchmarks.
- [ ] F0-08 — Aprovar decisão técnica e saída da Fase 0.

## Ambiente de desenvolvimento (diagnóstico informado pelo usuário)
- Windows 10 IoT Enterprise LTSC, build 19044, x64.
- Intel Core i3-9100T, 4 núcleos e 4 threads; RAM reconhecida: 7,81 GB.
- Intel UHD Graphics 630, driver 31.0.101.2141.
- Disco C: 118,62 GB totais; 22,73 GB livres no momento do diagnóstico.
- Node.js v24.22.3; npm 11.19.1; Git 2.56.0.windows.4; Python 3.14.2; VS Code 1.107.1 x64.
- Ambiente básico suficiente para iniciar; acompanhar espaço livre e memória. Evitar instalar dependências desnecessárias e modelos de IA locais nesta etapa. Testar compatibilidade das bibliotecas e desempenho; Python 3.14 não está aprovado para dependências específicas.

## Próxima ação prática
Repositório local `%USERPROFILE%\Projetos\Sistema-PDF-EPUB`, branch main, último commit confirmado c5776da. Fechar o leitor EPUB, copiar PROJECT_STATE_rev0.16.md para PROJECT_STATE.md na raiz, conferir git status e adicionar somente PROJECT_STATE.md e poc/f0-05-epub. Conferir git diff --cached --stat e git diff --cached --name-only antes de registrar o terceiro commit. Incluir código, fixtures sintéticas, testes e package-lock.json; excluir node_modules, dist, livros pessoais e credenciais. Commit sugerido: `feat: valida PoC EPUB e melhorias MR-002 a MR-011`. Confirmar git log --oneline -3 e git status. Não reinstalar dependências nem repetir os testes já confirmados se o código permaneceu inalterado. Depois, iniciar F0-06 em pasta experimental separada, preservando os leitores validados.

## Limitações atuais
Não há acesso direto ao Windows do usuário. O registro npm não está acessível no ambiente de preparação: as dependências não foram instaladas neste ambiente. Instalação, check, build e execução Windows da versão original foram confirmados pelo usuário; lockfile local ainda não foi inspecionado; correção MR-001 validada funcionalmente no Windows conforme relato do responsável; resultados de check e build após a correção não foram apresentados separadamente. Segundo commit confirmado (c5776da). O protótipo não é MVP; EPUB tem os requisitos originais da PoC validados por relato; novos controles MR-004–011 aceitos nos comportamentos relatados; edição, auditoria de licenças, benchmark e segurança abrangente estão pendentes. Identidade aprovada; logotipo final, fonte original e disponibilidade jurídica do nome ainda pendentes. Preservar SRS original. Não versionar capturas com dados pessoais.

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
