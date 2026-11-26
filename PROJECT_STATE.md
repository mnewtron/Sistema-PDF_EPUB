# Sistema Leitor PDF e EPUB — Estado do projeto

Atualização: 26/11/2026 | Revisão 0.3 | Fase 0 — em andamento | Software ainda não implementado

## Diretrizes confirmadas
- Windows inicialmente; uso pessoal e possível comercialização.
- Prioridade para tecnologias gratuitas e de código aberto.
- Offline com serviços online opcionais.
- Interface própria combinando referências Foxit e Adobe.
- Desenvolvimento guiado passo a passo para iniciante.
- Máxima cobertura de funcionalidades como objetivo de longo prazo.

## Fonte oficial proposta
SRS_001_Sistema_PDF_EPUB_v1.0.docx (SRS-001 v1.0, baseline para revisão): 64 requisitos funcionais, 8 não funcionais, critérios de aceitação, roadmap e riscos.

## Decisões em avaliação (não definitivas)
- Windows 10 IoT Enterprise LTSC 2021 x64 como ambiente inicial de desenvolvimento e testes, conforme diagnóstico apresentado. Windows 11 e ARM64 a validar; compatibilidade das bibliotecas ainda não testada.
- Electron, TypeScript, React, PDF.js e Readium Web; QPDF e outros motores especializados por adaptadores.
- Português brasileiro, preservação de originais, sem telemetria padrão; EPUB sem DRM no MVP.
- Versões de ferramentas, motor de edição real de PDF, metas de performance e licenças transitivas dependem de testes.

## Backlog da Fase 0
- [x] F0-01 — Emitir SRS v1.0 e registrar diretrizes.
- [ ] F0-02 — Revisar e aprovar escopo do MVP (versão 0.3: PDF + EPUB).
- [x] F0-03 — Inventariar ambiente Windows e ferramentas; versões confirmadas pelo diagnóstico informado pelo usuário.
- [x] F0-04 — Criar repositório Git e estrutura de documentação/testes (confirmado pelo usuário: branch main, sem commits). Primeiro commit pendente.
- [ ] F0-05 — Executar PoCs de leitura PDF/EPUB com isolamento e arquivos locais.
- [ ] F0-06 — Investigar edição real de PDF com prova de conceito.
- [ ] F0-07 — Consolidar arquitetura, licenças, corpus de testes e benchmarks.
- [ ] F0-08 — Aprovar decisão técnica e saída da Fase 0.

## Ambiente de desenvolvimento (diagnóstico informado pelo usuário)
- Windows 10 IoT Enterprise LTSC, build 19044, x64.
- Intel Core i3-9100T, 4 núcleos e 4 threads; RAM reconhecida: 7,81 GB.
- Intel UHD Graphics 630, driver 31.0.101.2141.
- Disco C: 118,62 GB totais; 22,73 GB livres no momento do diagnóstico.
- Node.js v24.22.3; npm 11.19.1; Git 2.56.0.windows.4; Python 3.14.2; VS Code 1.107.1 x64.
- Ambiente básico suficiente para iniciar; acompanhar espaço livre e memória. Evitar instalar dependências desnecessárias e modelos de IA locais nesta etapa. Testar compatibilidade das bibliotecas e desempenho; Python 3.14 não está aprovado para dependências específicas.

## Próxima ação prática
Repositório local confirmado em `%USERPROFILE%\Projetos\Sistema-PDF-EPUB`, branch `main`, sem commits. Pastas docs, resources, scripts, src e tests criadas; VS Code aberto. Próximo passo: extrair os arquivos de fundação (README, .gitignore, .gitattributes, SRS, registro de estado e marcadores de pastas), configurar a identidade Git apenas neste repositório, revisar os arquivos e realizar o primeiro commit. Após a confirmação, revisar e aprovar o escopo do MVP (F0-02). Não há necessidade de repositório remoto ainda.

## Limitações atuais
A instalação das ferramentas e o diagnóstico foram informados pelo usuário, não executados diretamente pelo ChatGPT. A criação do repositório local foi confirmada pelo resultado do PowerShell e pela captura do VS Code apresentados pelo usuário. Primeiro commit e repositório remoto ainda não confirmados; não há aplicação, build ou testes de produto executados. O documento DOCX anterior foi renderizado e revisado visualmente. A atualização deste registro não altera a baseline SRS v1.0.

## Regra de continuidade
Atualizar este arquivo a cada entrega validada, registrar decisões em ADRs e manter o código em Git. O repositório deverá ser a fonte de verdade após sua criação. Não confundir código gerado com recurso testado e aprovado.
