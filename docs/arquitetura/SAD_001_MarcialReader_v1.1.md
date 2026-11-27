# MarcialReader — Documento de Arquitetura de Software

**SAD-001 | versão 1.1 | 27/11/2026**
**Estado:** arquitetura aprovada pelo responsável em 27/11/2026; checkpoint Git pendente.
**Substitui:** SAD-001 v1.0 como referência para a próxima fase, preservando seu histórico.
**Baseline:** SRS-001 v1.0 (64 RF e 8 RNF), CR-001 rev0.3, DS-001 v1.0.

## 1. Objetivo, escopo e restrições

Construir um aplicativo desktop Windows x64 para leitura e, progressivamente, edição de PDF e leitura de EPUB, de identidade própria inspirada no portal Leitura Marcial. Uso pessoal, possibilidade de comercialização, tecnologias gratuitas e abertas quando viáveis, operação offline por padrão e serviços online exclusivamente opcionais. Português brasileiro; documentos originais preservados por padrão. O MVP 0.3 mantém todos os requisitos M RF-CORE-01 a 04, RF-PDF-01 a 04, RF-EPUB-01 a 03, UI-01 a 06 e RNFs aplicáveis, e as metas S RF-PDF-05/06 e RF-EPUB-04/05. Não se elimina nenhum requisito posterior do SRS. As PoCs 0.0.x não equivalem a versões de produto. Não se promete paridade com Adobe ou Foxit.

Plataforma de referência: Windows 10 IoT Enterprise LTSC build 19044 x64; Intel i3-9100T 4c/4t, 7,81 GB RAM, UHD 630; disco C: inicialmente 22,73 GB livres. Node 24.22.3, npm 11.19.1, Git 2.56.0.windows.4, VS Code 1.107.1, Python global 3.14.2 (não substituir). Validado apenas o ambiente relatado; outros Windows, ARM64 e instalação em máquina nova exigem testes. Manter diretório Sistema-PDF-EPUB e histórico Git.

## 2. Princípios e decisões arquiteturais

1. Um shell Electron e uma identidade visual comum; múltiplos tipos de documento usando adaptadores distintos.
2. Separar renderização de edição real; não editar PDFs por sobreposição nem usar PDF.js como motor geral de edição estrutural.
3. Núcleo TypeScript sem dependência do Python; edição nativa em processo auxiliar privado e versionado. Aplicação de leitura funciona mesmo que o serviço de edição não esteja disponível.
4. Operações locais, UI responsiva, cancelamento, limites de recursos, menor privilégio, entradas não confiáveis e nenhuma telemetria padrão.
5. Preservação de originais, salvar cópia, trilha de mudanças não sensível; evitar dependências e locks não controlados.
6. PoCs isoladas em poc/ e migração incremental para src/ somente após revisão e testes de regressão.
7. Tecnologias selecionadas para desenvolvimento, não certificadas para produção. Não trocar versões validadas sem análise de impacto e regressão.

## 3. Visões lógicas e de execução

```
USUÁRIO
  |
RENDERER (React + TypeScript; sandbox; sem acesso Node)
  |-- Shell / Ribbon própria / abas / Meu Espaço / preferências
  |-- PdfReaderAdapter -> PDF.js worker e canvas
  |-- EpubReaderAdapter -> EPUB.js / conteúdo isolado
  |-- EditController -> prévias / progresso / operações permitidas
  |
PRELOAD (contextBridge, contratos específicos)
  | IPC validado: remetente, frame, origem, schema e capacidade
MAIN ELECTRON
  |-- DocumentService / SessionService / PreferencesService
  |-- LibraryService / JobService / SaveService
  |-- Repositórios -> SQLite local (proposto)
  |-- Diálogos nativos / handles / arquivos originais
  |
BROKER DE EDIÇÃO (operador unitário, cancelamento e timeouts)
  | JSON v1 via stdin/stdout, sem shell, executável privado
PROCESSO PYTHON + pypdfium2/PDFium
  |-- operações reais em objetos PDF; validação e prévia
  |-- área temporária privada, saída verificada
  +-- confinamento SO e quotas rígidas (gate ainda não implementado)
```

A visão acima é o alvo de produto, não um diagrama de componentes já reunidos: os três laboratórios permanecem separados. PDF.js interpreta e renderiza no worker; apenas a aba ativa deve renderizar, com cancelamento/destruição planejados e regressão de fechamento; não trafegar imagens de leitura PDF por IPC. A camada de EPUB deve manter conteúdo sem privilégios do shell. O subprocesso do editor não possui sandbox de SO atualmente. Para produto, aplicação deve impedir execução de edição arbitrária até implantação e validação do confinamento.

### 3.1 Responsabilidades e limites

| Componente | Responsabilidade | Estado |
|---|---|---|
| Shell | janela, Ribbon, abas, Meu Espaço, temas, atalhos, navegação, feedback | protótipos; integração F1 |
| DocumentService | diálogo, identidade opaca, validação tipo/tamanho, acesso restrito, ciclo de vida | PoCs com IPC de arquivos; handles finais pendentes |
| SessionService | página/zoom/locator por aba; encerramento, recuperação | PDF por aba e EPUB por livro comprovados separadamente |
| PreferencesService | preferências de interface e leitura, último diretório | PoCs persistem; esquema/migração comum pendentes |
| PdfReaderAdapter | render, seleção e navegação PDF; capacidades | PDF.js validado para leitura básica |
| EpubReaderAdapter | leitura refluível, CFI, sumário, fontes e aparência | EPUB.js validado EPUB 2/3 sem DRM |
| EditAdapter | editar objeto real, prévia, validar e gerar cópia | PDFium aprovado apenas para fixtures conhecidas |
| JobService | fila, cancelamento, progresso, timeout, erros sanitizados | broker PoC unitário; serviço unificado pendente |
| SaveService | autorização de destino, preparação, verificação, publicação, rollback | criação exclusiva PoC; transação/recuperação pendentes |
| LibraryService | catálogo, marcadores, anotações, indexação | SQLite testado isoladamente; domínio pendente |
| Outros adaptadores | estrutura PDF, OCR, assinaturas, conversão etc. | escopo posterior do SRS; seleção após PoCs dedicadas |

## 4. Tecnologias de referência

Versões registradas nos relatórios de validação Windows, não afirmação de atualidade ou ausência de vulnerabilidades. Preservar lockfiles e hashes. Escolha futura de atualização depende de revisão e testes.

| Componente | Versão/candidato | Decisão |
|---|---|---|
| Electron / Chromium | 45.5.0 / 156.0.8078.109 | shell e processos de leitura; manter baseline |
| React / React DOM | 19.3.1 | UI |
| Vite / TypeScript | 8.3.8 / 5.9.3 | build e tipagem |
| PDF.js | 6.5.438 | leitura; não editor geral |
| EPUB.js | 0.3.93 | leitura refluível; substitui Readium como primeira escolha |
| yauzl / @xmldom/xmldom | 3.4.0 / 0.8.15 | ZIP/XML, overrides SEC-001 |
| CPython privado x64 | 3.14.10 | processo auxiliar, não dependência global da leitura |
| pypdfium2 / PDFium | 5.15.2 / 159.0.8149.0 | motor de edição restrito às fixtures |
| SQLite | 3.50.4 na prova Python | persistência candidata; binding e distribuição por decidir |
| OpenSSL | 3.5.9 no runtime privado | dependência do runtime; não protocolo remoto obrigatório |
| Tcl/Tk | 9.0.4 no runtime privado | apenas PoC antiga, não GUI final |
| QPDF, Tesseract, pyHanko, motores de conversão | candidatos | ainda não selecionados; requisitos posteriores |

Hash DLL PDFium Windows verificado:
`42d87f68957d745ce9377dfb1d8d63691e19082a7ec29ff421d22779d3142b29`.
Wheel Windows x64 aprovado (SHA-256):
`74d1bace34fb01c660d0b64344d5a4b7d276942b7c6623c88ab59ea21c5acfbd`.
O candidato privado reside no diretório experimental de saída SEC-003C.1. Na promoção, reconstruir a partir de fontes/pacotes verificados, script versionado e locks; não depender de pasta saida, relatório local ou Python global, nem copiar .venv para src. Manter POC-04 original (5.8.0) como histórico; promover apenas patch de gestão de bitmap revisado em SEC-003B/C, com 45 testes de regressão. Não embarcar pip, Tk ou tooling se dispensáveis.

## 5. Contratos propostos para a Fase 1 (não APIs publicadas)

- DocumentHandle: id opaco emitido pelo main, formato, nome de exibição, tamanho, capacidades. Path original fica no main. Não aceitar comandos, caminhos livres ou bytes ilimitados por IPC.
- ReaderSession: open(handle), navigate(locator), getLocation(), setViewOptions(), close(). PDF: índice de página consistente e posição normalizada; EPUB: CFI/href associado à revisão do livro, progresso virtual independente de fonte/margem. Tratar locators antigos ou inválidos.
- Preferences: versão do esquema, tema da UI, tema de papel EPUB, fonte/tamanho/margens/entrelinha, painel/ferramentas, diretórios por formato. Usar valores validados e padrão seguro; migração versionada.
- Editor: operação discriminada por tipo, parâmetros validados, handle autorizado, versão/revisão e estado. A interface não assume suporte de qualquer objeto; habilitar ações conforme capacidade e proteção. Operações com efeitos em staging, não no original. Para futura edição cumulativa definir revisões, undo/redo e invalidação de prévia.
- Job: id, tipo, estado queued/running/succeeded/failed/cancelled, progresso quando mensurável, erro com código e mensagem pt-BR. Um job ativo no laboratório; aferir concorrência e custo antes de ampliar. Cancelamento tem efeito no filho e fecha recursos, sem prometer rollback fora de staging.
- SaveCopy: main solicita destino nativo, valida origem/identidade e autorização, rejeita caminho original, verifica assinatura e proteção, valida PDF reaberto e publica arquivo novo. Produto: staging no mesmo volume, flush e política de promoção sem sobrescrever, tratar falha/colisão/energia/arquivo bloqueado. Não aprovar sobrescrita silenciosa. A PoC usa criação exclusiva wx, não é transacional e uma saída parcial nova pode permanecer em falha.
- Erros e logs: código, contexto mínimo de operação, duração e versão; não registrar texto de livros, bytes, senhas, caminhos pessoais ou metadados sensíveis em logs distribuídos. Diagnóstico exportado apenas pelo usuário.

## 6. Comportamentos validados a preservar (regressão)

### PDF — MR-001, MR-012–015, MR-018, MR-019
- PDF real, texto e imagem, navegação, zoom 50–200% por botão e Ctrl+Scroll (não zoom da UI), atalhos Ctrl+O, operação offline.
- Cinco abas experimentais, seleção múltipla Ctrl/Shift/Ctrl+A, independência de página/zoom, menu contextual fechar esta/outras/todas, cancelar/arquivo inválido não descarta outras abas; lembrar pasta por formato.
- F7 recolhe/restaura Meu Espaço; F8 oculta/restaura cabeçalho e ferramentas, preservando abas, navegação por rodapé; compacto/expandido independente; persistência. Tema claro/noturno não altera PDF.
- Limites PoC: cinco abas, 100 MiB por PDF e 150 MiB agregados de bytes (não RAM). Não transformar esses limites em teto permanente do produto. Gerenciar renderização, workers, canvas e destruição com teste de ciclos; MR-018C corrigiu falha de ciclo de vida DOM, MR-019 confirmou cinco ciclos sem travar.
- Restauração de sessão/abas após reinício, busca, impressão e demais requisitos não demonstrados integralmente; seguir SRS.

### EPUB — MR-002–011 e MR-017
- EPUB 2/3 refluível sem DRM; sumário, anterior/próxima, setas e roda mudam página, Ctrl+Scroll ajusta fonte entre 8–52 pt, famílias tipográficas, margens e entrelinha, temas de papel claro/sépia/noturno separados da UI.
- Paginação global virtual estável ao mudar fonte, localização por CFI, retomada ao reabrir, preferências e último diretório persistentes; F7/F8 independentes.
- Limites ZIP PoC: 50 MiB compactado, 100 MiB expandido, 20 MiB por entrada e 4000 entradas; impedir traversal e caminhos absolutos; rejeitar encryption.xml, inclusive ofuscação nesta prova. Layout fixo, DRM, busca, biblioteca e compatibilidade ampliada ainda não comprovados.

### Edição — POC-04A–D + POC-05C
- Texto real de primeiro nível, substituição com acento, cor, tamanho e deslocamento; imagem inserir/substituir/mover/redimensionar/excluir; prévia e navegação; salvar cópia e preservar originais. Não prometer reflow, fontes complexas, edição aninhada, remoção forense ou edição cumulativa.
- Duas fixtures sintéticas com hashes; operações independentes. Em POC-05C, renderer recebe prévias PNG limitadas; PDF editado mantido no main, saída até 1 MiB, reabertura e verificação da segunda página por pixels; original intacto. Subprocesso por operação com JSON v1 e Python -I, sem shell, um job, timeout 15 s, stdout 5 MiB/stderr 64 KiB. São limites do laboratório, não do produto.
- Preservar verificação de integridade e recusa de sobrescrita; processo separado não garante sandbox. Somente fixtures de teste confiáveis para edição até o gate de segurança.

## 7. Persistência, organização e UI

SQLite local em app.getPath('userData'), responsabilidade de um serviço no main, não do renderer. Escolher binding compatível com Electron/runtime e revisar distribuição; oito verificações SQLite experimentais comprovam viabilidade, não uma camada persistente implementada. Migrações versionadas transacionais; foreign keys, consultas parametrizadas, backup e recuperação testados.

| Entidade proposta | Campos conceituais |
|---|---|
| settings | key, value, version |
| documents | id, path privado, format, title, author, size, mtime, hash opcional |
| sessions | doc_id, locator, view_options, updated_at |
| bookmarks | id, doc_id, locator, label |
| annotations | id, doc_id, locator, type, payload |
| jobs | id, type, state, created_at, error_code |

Arquivos originais e capas fora do banco; índice e cache são descartáveis, exclusão de item da biblioteca nunca remove original sem decisão explícita. Não armazenar senhas em texto; serviços online opcionais requerem consentimento e armazenamento seguro do SO. Migração de preferências PoC exige validação; não importar automaticamente caminhos privados ou configurações defeituosas.

Estrutura proposta:

```
src/main/          ciclo de vida, serviços, IPC e armazenamento
src/preload/       exposição mínima de contratos
src/renderer/      React, shell, layout, temas e componentes
src/core/          domínio, regras e interfaces
src/modules/pdf/   adaptador PDF e integração de edição
src/modules/epub/  adaptador EPUB
src/shared/        schemas, DTOs, validação e erros
resources/         identidade e ativos com licenças
poc/               experimentos históricos isolados
tests/             unidade, integração, E2E, segurança, fixtures
docs/              SRS, SAD, ADR, validações e manuais
scripts/           automação reprodutível
```

Aplicar DS-001 v1.0: Azul Claro padrão, Ambiente Marcial Noturno, tipografia Segoe UI provisória, tokens CSS e Ribbon contextual original. Preservar modos compactos e recolhimento independentes. Acessibilidade: foco visível, navegação por teclado, nomes acessíveis, contrastes 4,5:1 texto normal/3:1 texto grande e estados essenciais; testar Narrador, 1366×768 e 1920×1080, escala de 100–200%. Não alterar cores próprias do PDF ao alternar tema. Marca, logotipo final, fonte original e disponibilidade jurídica pendentes.

## 8. Segurança e privacidade por camadas

- Electron: contextIsolation, sandbox, nodeIntegration=false, webSecurity=true, protocolo local restrito, CSP sem scripts inline/eval, bloquear navegação/novas janelas/permissões e conexões externas por padrão. Validar origem, frame principal, remetente, schema, tipos e limites IPC; métodos mínimos preload, sem API de filesystem ou shell genérica.
- PDF.js: parsing no worker, sem execução de JavaScript do PDF, limitar bytes/complexidade de parser, recursos de renderização e abortar em falha. Atualizações revisadas, corpus sintético e autorizado. Não extrapolar êxito de testes a documentos hostis.
- EPUB: validar ZIP e XML antes de uso; conteúdo sanitizado, sandbox sem scripts/popups, sem bridge, sem fetch externo; isolar origem/publicação com política explícita antes de produção. SEC-002 prova 19 controles por leitor, não demonstra cobertura completa.
- Editor nativo: processo externo, argumentos fixos, JSON versionado, limite de saída, timeout/cancelamento, verificação de resposta/código, diretório temporário próprio. **Python -I não isola acesso ao sistema operacional.** Exigir identidade/restrições de acesso a arquivos e rede, Job Object/limites de RAM/CPU e árvore de processos, comportamento em crash e auditoria específica. Job Object sozinho não é sandbox. Até esse gate, permitir somente fixtures aprovadas.
- Operações de arquivos: nenhum acesso arbitrário via renderer; validação de caminhos, links/junctions, identidade do arquivo, TOCTOU, proteção/assinatura, disco cheio, bloqueio, interrupção e recuperação. Salvar nova cópia, não modificar original. Segredos não vão para Git.
- Software de terceiros: fixar versões, verificar hashes e procedência, audit npm e inventário de Python/binários; auditoria npm não cobre todos os componentes nativos. Atualizações e regressões planejadas, nunca auto-correção indiscriminada. Nenhuma certificação de segurança nesta fase.

## 9. Evidências, desempenho e qualidade

| Prova | Evidência disponível | Conclusão limitada |
|---|---|---|
| POC-01/02 + MR PDF | leitura real, MR-001–019 aplicáveis, 59 testes PDF, check/build, cinco ciclos sem travar (relato Windows) | viabilidade de leitura e UI |
| POC-03 + SEC-001 | EPUB 2/3, MR-002–011/017, 49 testes, check/build, offline; audit zero achados reportados após overrides | viabilidade refluível; não certificação |
| POC-04A–D | 45 testes de edição e validação gráfica Windows; originais preservados | edição restrita a fixtures |
| POC-05A | 9 medições PDFium; 8 verificações SQLite; PDF.js 100, 500, 1000 páginas | viabilidade indicativa |
| POC-05B.1/MR-016A | 5 ciclos, 36 amostras Windows, 4 processos Electron | memória retida após fechar; meta inicial não atendida |
| SEC-002 | PDF 19/19, EPUB 19/19 controles inofensivos | cobertura comportamental delimitada |
| SEC-003A/B/C.1 | inventário 202 hashes, 180 entradas de lock; 45 editor + 41 qualidade, runtime/dll e GUI | candidato atualizado comprovado; licenças pendentes |
| POC-05C | relatório JSON approved=true, 17/17 PASS, versões/dll, candidato preservado; 18/18 itens manuais | integração Electron–Python com as fixtures aprovada |

Tempos PDF.js 167/161/151 ms para 100/500/1000 páginas são valores indicativos de renderização após leitura, não tempos completos de abertura. PDFium 9,83/9,93/10,75 ms medianas na prova sintética independente; não comparar diretamente os motores. Metas SAD v1.0/RNF: startup <=5 s e p95 de abertura/primeira página <=3 s em corpus textual até 100 MB (20 execuções e condições frio/quente definidas); RNF-08 inclui 1000 páginas e EPUB grande. Gates de performance ainda abertos.

| Memória MR-016A (MiB) | Working set agregado | Private bytes |
|---|---:|---:|
| Vazio | 380,06 | 106,66 |
| Mediana dos ciclos com 5 abas | 568,89 | 309,23 |
| Mediana após fechamento | 484,47 | 215,79 |
| Repouso adicional final | 493,01 | 229,50 |

Working set agregado pode contar páginas compartilhadas múltiplas vezes; private bytes mede compromisso privado, não RAM física. Cinco abas no corpus pequeno (1.689.769 bytes) abaixo da meta preliminar de 1000 MiB; vazio excede 250 MiB; coleta prévia de uma aba 510,13 MiB excede meta preliminar de 500 MiB e não foi repetida nesta rodada. Há retenção após fechar, não se confirma nem se exclui vazamento. Manter metas abertas, medir app unificado, CPU, responsividade, frio/quente, corpus textual/gráfico, EPUB grande, repetição longa e pressão de RAM/disco. Não alterar os requisitos para declarar aprovação artificial.

## 10. Licenças e distribuição

A análise técnica SEC-003B é favorável à continuidade experimental, não parecer jurídico. Principais licenças declaradas/verificadas: Electron/React/Vite MIT, TypeScript/PDF.js Apache-2.0, EPUB.js BSD-2-Clause; PDFium/pypdfium2 avisos BSD/Apache e documentação CC-BY, runtime Python e dependências com avisos específicos. Escolha MIT do JSZip. Confirmar arquivos reais do pacote final, não só metadados.

SEC-003A registrou 202 hashes, 180 entradas (106 instaladas, 74 opcionais ausentes), sete registros de aviso raiz ausente (seis distintos). Antes de distribuição: resolver ausências; revisar fontes Liberation da versão instalada (GPLv2 com exceções) e avisos Foxit, WASM/ICC, dependências nativas e fontes correspondentes conforme obrigação; confirmar licenças do runtime e de todos os ativos; SBOM do instalador, THIRD_PARTY_NOTICES, revisão de marca e termos comerciais, compatibilidade, desinstalação/atualizações, segurança de binários. Não copiar interface nem ativos exclusivos de Adobe/Foxit. Não declarar liberdade de comercialização com base nas PoCs.

## 11. Rastreabilidade e evolução

| Baseline | Alvo | Evidência / fase |
|---|---|---|
| RF-CORE-01..04, UI-01..03/06 | shell, IPC, sessão, preferências, temas | POC-01 e MR; F1 |
| RF-PDF-01..04, UI-05 | PdfReaderAdapter/PDF.js | POC-02/MR; F2 |
| RF-EPUB-01..03, UI-04 | EpubReaderAdapter/EPUB.js | POC-03/MR; F3 |
| RF-PDF-05/06, RF-EPUB-04/05 (S) | impressão, modos, biblioteca, layout fixo conforme SRS | F2/F3, evidência ainda parcial |
| RNF-01..08 | todas as camadas | POC-05, testes por fase e release |
| Demais RF SRS, incluindo edição | adaptadores especializados | fases posteriores conforme SRS; PoC-04/05C demonstram viabilidade, não antecipam toda entrega |

Fase 1 (v0.1.0, alvo de desenvolvimento): F1-01 preparar baseline e workspace único, sem novas funcionalidades; F1-02 shell integrado com layout e tokens; F1-03 contratos/serviços e persistência segura; F1-04 integração controlada dos adaptadores, regressão das PoCs e conforme fases 2/3; F1-05 qualidade/segurança e medições iniciais; F1-06 checkpoint de fundação. Planejamento granular a detalhar após F0-08; não alterar roadmap SRS. Edição permanece laboratório restrito até gate de isolamento e requisitos da fase correspondente. Não introduzir OCR, IA, assinaturas ou conversão na fundação sem escopo aprovado.

## 12. Saída da Fase 0 e critérios de aprovação

F0-01 a F0-06 já concluídas. F0-07: consolidada no escopo de avaliação de viabilidade, com evidências, SAD v1.1, ADR consolidado e registro de riscos. Não significa metas de performance/segurança/licença atendidas. F0-08: aprovação explícita registrada em 27/11/2026; quinto commit ainda não confirmado. A aprovação não libera os gates de produção. Gates de desenvolvimento, uso de documentos não confiáveis e distribuição são distintos. Ver `docs/validacao/F0-08_Termo_Aceitacao.md` e `docs/decisoes/ADR-007-Consolidacao-Fase-0.md`.

Referências de evidência: PROJECT_STATE.md rev0.40 (histórico completo), POC-05_plano_validacao.md, ADR-001 a 006, SEC-003B_Analise_Tecnica_Licencas.md, relatório POC-05C em docs/validacao/evidencias. Referências técnicas já registradas nos documentos anteriores: documentação oficial Electron Security, PDF.js, EPUB.js, pypdfium2, Python e npm audit. Versões não foram reconsultadas nesta consolidação.
