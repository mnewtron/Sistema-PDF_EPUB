# MarcialReader — Estado do projeto

Atualização: 26/11/2026 | Revisão 0.9 | Fase 0 — em andamento | POC-01/02 e MR-001 validadas pelo responsável; segundo commit pendente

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
- [ ] F0-05 — Em andamento. POC-01/02 (shell/PDF) aceitas pelo responsável: 15/15 verificações após reteste MR-001 (6/6 verificações específicas). Segundo commit pendente. POC-03 EPUB ainda planejada.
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
Repositório local em `%USERPROFILE%\Projetos\Sistema-PDF-EPUB`, branch main, último commit confirmado 26e080c. MR-001 aplicada e reteste funcional aprovado pelo responsável. Atualizar PROJECT_STATE.md para revisão 0.9, executar check e build da versão corrigida, revisar arquivos preparados e registrar segundo commit da PoC PDF incluindo package-lock.json, sem node_modules, dist, public/pdf-assets nem documentos privados. Confirmar hash e working tree clean. Depois iniciar POC-03 EPUB em pasta experimental separada. Sem repositório remoto necessário.

## Limitações atuais
Não há acesso direto ao Windows do usuário. O registro npm não está acessível no ambiente de preparação: as dependências não foram instaladas neste ambiente. Instalação, check, build e execução Windows da versão original foram confirmados pelo usuário; lockfile local ainda não foi inspecionado; correção MR-001 validada funcionalmente no Windows conforme relato do responsável; resultados de check e build após a correção não foram apresentados separadamente. Segundo commit ainda não confirmado. O protótipo não é MVP; EPUB, edição, auditoria de licenças, benchmark e segurança abrangente estão pendentes. Identidade aprovada; logotipo final, fonte original e disponibilidade jurídica do nome ainda pendentes. Preservar SRS original. Não versionar capturas com dados pessoais.

## Evidências da validação POC-01/02 (relato do responsável)
- 14 itens integrais na rodada inicial: instalação de dependências, build, janela, PDF real, textos/imagens, tema noturno, check TypeScript, alternância de tema, navegação multipágina, PDF inválido sem travar, persistência de tema, leitura offline, Ctrl+O e fechamento de documento.
- 1 item inicialmente parcial: botões de zoom funcionavam; Ctrl + Scroll não funcionava. Registro MR-001: evento ausente no código original. Reteste aprovado, encerrando a pendência funcional.
- Captura anterior: primeira página renderizada em 244 ms após leitura (não é tempo total de abertura, nem benchmark representativo). Build anterior: 509 ms, aviso de chunk superior a 500 kB; otimização pendente.
- MR-001: listener wheel não passivo na área do documento, Ctrl + rolagem altera zoom em passos de 25 pontos percentuais, limitado a 50–200%; rolagem sem Ctrl permanece normal. Reteste confirmado pelo responsável: Ctrl + Scroll para cima aumenta zoom; para baixo diminui; scroll sem Ctrl rola página; botões permanecem funcionais; limites 50–200% respeitados; restante da interface não aumenta. 6/6, sem observações. MR-001 encerrada funcionalmente. Não inclui zoom ancorado no cursor ou novos níveis de zoom.
- Progresso Fase 0: 4/8 tarefas concluídas; F0-05 segue em andamento até validar EPUB.

## Próxima prova de conceito (planejada)
POC-03 EPUB: avaliar motor candidato, abrir EPUB 2/3 sem DRM, renderizar capítulos, navegar por sumário, ajustar fonte e tema, testar persistência de posição e leitura offline; verificar isolamento de conteúdo ativo e licenças. Ainda não implementada.

## Regra de continuidade
Atualizar este arquivo a cada entrega validada, registrar decisões em ADRs e manter o código em Git. O repositório deverá ser a fonte de verdade após sua criação. Não confundir código gerado com recurso testado e aprovado.
