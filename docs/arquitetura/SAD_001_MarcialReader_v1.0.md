# MarcialReader — Documento de Arquitetura de Software

**SAD-001 | versão 1.0 | 26/11/2026 | Arquitetura candidata, F0-07 em andamento**

## 1. Objetivo e baseline
SRS-001 v1.0, CR-001 rev0.3 e DS-001 v1.0 constituem a baseline; o responsável aprovou integralmente o MVP e a identidade visual em 26/11/2026. F0-02 concluída. O SRS original é preservado. O produto 0.3 inclui RF-CORE-01 a 04, RF-PDF-01 a 04, RF-EPUB-01 a 03 (M), metas S RF-PDF-05/06 e RF-EPUB-04/05, UI-01 a 06 e RNFs aplicáveis. O protótipo não representa o MVP. Sem integração obrigatória com o portal; EPUB sem DRM. Plataforma inicial Windows 10 x64, expansão futura condicionada a testes. Nome do diretório permanece Sistema-PDF-EPUB.

## 2. Princípios e ambiente
Offline por padrão, segurança em profundidade, preservação dos originais, componentes substituíveis, operações pesadas assíncronas, distribuição comercial possível mediante auditoria de licenças. PC de referência informado: i3-9100T, 7,81 GB RAM, UHD 630, Windows build 19044, 22,73 GB livres; Node 24.22.3, npm 11.19.1. Não depender de Python para o núcleo. Sem IA local nesta prova.

## 3. Visões e componentes
```
React / TypeScript (renderer isolado)
    | API mínima via contextBridge / IPC
Electron main (orquestração, arquivos, preferências, jobs)
    | serviços e adaptadores por capacidade
PDF.js (worker) | Readium (navegador + publicação isolada)
    | processos auxiliares futuros: QPDF, editor, OCR, assinaturas
SQLite + sistema de arquivos (originais fora do banco)
```
- Renderer: shell, Ribbon contextual, tabs, acessibilidade, seleção de tema, visualizador PDF e EPUB por adaptadores. Não possui Node nem acesso arbitrário ao disco. PDF.js executa parsing no worker e desenha na interface; não trafegar pixels por IPC.
- Main: ciclo de vida, diálogo de arquivos, validação de remetente e argumentos, catálogo local, filas, permissões e gravação. Preload expõe funções específicas, não o IPC genérico.
- Serviços de domínio: DocumentService, SessionService, PreferencesService, LibraryService, JobService. Separar entidades e regras da GUI. Operações com side effects no main ou processos dedicados; interfaces versionadas.
- Adaptadores: PdfReaderAdapter, EpubReaderAdapter, PdfStructureAdapter, PdfEditAdapter, OcrAdapter, SignatureAdapter, ConversionAdapter. Cada um declara capacidades, limitações, versão e licença. Não presumir que os motores compartilham modelos de coordenadas/locators.
- OCR, conversão, indexação e edição pesadas: processos auxiliares, limite de concorrência inicialmente 1, progresso, timeout, cancelamento e limpeza de temporários. Execução sem shell, argumentos validados. SQLite somente no processo responsável pelo armazenamento.

## 4. Organização proposta após as PoCs
```
src/main/          # ciclo de vida, serviços e IPC
src/preload/       # API mínima exposta
src/renderer/      # React, layout, temas, componentes
src/core/          # contratos e regras independentes da plataforma
src/modules/pdf/   # adaptadores PDF
src/modules/epub/  # adaptadores EPUB
src/modules/ocr/   # demais capacidades em fases posteriores
src/shared/        # DTOs, erros e validação
resources/         # identidade e ativos licenciados
poc/               # experimentos isolados, não código de produção
tests/             # fixtures, unidade, integração, E2E e segurança
docs/              # SRS, SAD, ADR, relatórios e manuais
```

## 5. Contratos e fluxos (alvo, não APIs implementadas)
- `openDocument()` -> diálogo nativo; main verifica tipo, tamanho e cabeçalho; retorna identificador opaco e metadados, sem expor caminhos arbitrários. A PoC simplifica: retorna nome e bytes de um único PDF selecionado, máximo 100 MiB. Futuramente adotar leitura por intervalos e limites por documento.
- `ReaderSession`: open, navigate(locator), getLocation, search, close; capacidades declaradas (zoom, reflow, text selection etc.). Locator PDF: página indexada de forma consistente e posição normalizada; EPUB: href e localizador Readium/CFI conforme motor. Histórico não depende de número de página EPUB.
- `saveCopy(documentId, destination, changes)` -> diálogo de destino, pré-validação e gravação em temporário no mesmo volume; validar arquivo e só então substituir destino autorizado. Não modificar original por padrão; confirmar substituição e detectar assinatura. Testar falhas, arquivo bloqueado e recuperação. Não implementado na PoC.
- `JobService`: id, estado, progresso, cancelamento, erro sanitizado. Erros com código, mensagem pt-BR e detalhe técnico sem conteúdo sensível. Não registrar bytes, senhas ou texto dos livros.
- Fluxo EPUB: validar ZIP/manifesto, limites de tamanho descompactado e número de entradas, impedir traversal e caminhos absolutos; recursos por origem isolada e sessão; sem scripts do livro por padrão; bloquear conexões externas e links automáticos. Avaliar Readium CLI/streamer local e Navigator; não habilitar serviço acessível à rede. Nenhuma implementação EPUB nesta entrega.

## 6. Modelo de dados e persistência (proposta)
SQLite local em app.getPath('userData'), migrações versionadas e transacionais. Tabelas: settings(key,value), documents(id,path,format,title,author,size,mtime,hash_optional), sessions(doc_id,locator,updated_at), bookmarks(id,doc_id,locator,label), annotations(id,doc_id,locator,type,payload), jobs(id,type,state,created_at). Índices por doc_id, formato e atualização; foreign keys habilitadas; arquivos e capas em diretório local controlado; exclusão de índice ao remover documento, nunca apagar original por padrão. Preferências de interface e de leitura independentes. PoC usa localStorage somente para tema; nenhuma base de dados ou catálogo real ainda.

## 7. Segurança e privacidade
- Electron: contextIsolation=true, sandbox=true, nodeIntegration=false; CSP restritiva; protocolo local padrão/seguro sem bypassCSP; negar novas janelas, navegação externa, permissões e HTTP(S)/WS no protótipo. Preload sem API de filesystem arbitrário. Validar frame principal e origem de IPC. Conteúdo EPUB separado da origem privilegiada; proibir acesso ao bridge.
- Documentos são entrada não confiável: validar extensões e cabeçalhos, limites de bytes/pixels/ZIP, tratar PDFs malformados e cancelar trabalhos. PDF.js atualizado, sem execução de JavaScript embutido na PoC; não renderizar links acionáveis. CSP permite estilos inline para o renderizador e wasm local se necessário; não permite scripts inline ou eval. Auditar essas exceções.
- Testar corpus malicioso, vazamento de caminhos, IPC forjado, arquivos externos, falha de gravação e acesso à rede. Sem telemetria automática; consentimento explícito e escopo antes de futura IA online. Credenciais em armazenamento seguro do SO; nunca em Git. A PoC não é segurança certificada e só deve abrir arquivos de teste confiáveis.

## 8. Design System e acessibilidade
Aplicar DS-001 v1.0: Azul Claro padrão, Ambiente Marcial Noturno opcional, menu azul-marinho, tipografia Segoe UI provisória, tokens CSS, Ribbon contextual e abas. UI-01 a 06. Tema de leitura EPUB separado; PDF permanece com papel e cores originais. Não incorporar dados pessoais das referências. Foco visível, teclado, contraste 4,5:1 texto normal e 3:1 texto grande/indicadores essenciais; avaliar Narrador, 1366×768 e 1920×1080, escala 100–200%. Logotipo final e fonte original pendentes.

## 9. Tecnologias e licenciamento
| Componente | Candidato / situação | Papel e condição |
|---|---|---|
| Electron | 45.5.0, MIT | PoC Windows x64; conferir compatibilidade e patches |
| React / React DOM | 19.3.1, MIT | UI; confirmar resolução no npm |
| Vite | 8.3.8, MIT | build; Node 24 satisfaz requisito publicado |
| TypeScript | 5.9.3, Apache-2.0 | tipagem; validar tsc com versões instaladas |
| PDF.js | 6.5.438, Apache-2.0 | render, worker, texto; validar assets e API |
| Readium Web | BSD-3-Clause (projeto) | navegador + publicação local; validar licenças de pacotes |
| QPDF | Apache-2.0 | operações estruturais; não editor visual |
| PDFium / PDFBox | candidatos | edição/objetos/fontes; testar fidelidade e distribuição |
| Tesseract / SQLite / pyHanko | candidatos | OCR / persistência / assinaturas |
Licenças principais não equivalem a auditoria. Gerar lockfile no Windows, inventário SBOM, avisos de terceiros, revisar dependências transitivas, fontes, imagens e redistribuição de binários. Sem componentes AGPL ou SDK comercial sem análise e decisão explícita. Não declarar paridade com Adobe/Foxit.

## 10. Estratégia de testes e gates
| Prova | Critério mínimo | Estado |
|---|---|---|
| POC-01 shell | Janela no Windows, tema claro padrão, alternância persistente, sem navegação externa | Código entregue; teste local pendente |
| POC-02 PDF.js | PDF sintético de 3 páginas, render, navegação, zoom, troca de tema sem alterar hash, arquivo inválido tratado, offline | Código entregue; teste local pendente |
| POC-03 EPUB | EPUB 2/3 local, sumário, navegação, fonte, locator, layout fixo, isolamento e ZIP malicioso | Planejada; investigar Readium |
| POC-04 edição | Alterar texto existente (não sobreposição), substituir imagem, salvar cópia e abrir em leitor independente; comparar fontes/layout; testar QPDF, PDFium, PDFBox e alternativas | Planejada F0-06 |
| POC-05 segurança/perf | Verificar origem IPC, rede bloqueada, arquivos inválidos e limites; benchmark p95 e RAM | Planejada |

Benchmark alvo RNF-04: 20 execuções, p95 primeira página <=3 s em corpus textual até 100 MB, inicialização <=5 s; registrar versão, condições frio/quente, RAM e CPU; RNF-08: PDF de 1.000 páginas e EPUB grande. PoC mede apenas tempos indicativos e não prova conformidade. O limite experimental de 100 MiB não é requisito final. Testes unitários de contratos, integração com arquivos, E2E no Windows, validação em leitor independente. Corpus sintético ou autorizado, sem dados privados.

## 11. Matriz de rastreabilidade
| Escopo | Componente | Verificação |
|---|---|---|
| RF-CORE-01..04, UI-01..03/06 | shell, IPC, sessão, preferências | POC-01 + testes fase 1 |
| RF-PDF-01..04, UI-05 | PdfReaderAdapter / PDF.js | POC-02 + testes fase 2 |
| RF-EPUB-01..03, UI-04 | EpubReaderAdapter / Readium | POC-03 + testes fase 3 |
| RF-PDF-05/06; RF-EPUB-04/05 (S) | impressão, modos, biblioteca, layout fixo | testes fases 2–3 |
| RNF-01..08 | todas as camadas | POC-05 + testes de release |
| demais RF do SRS | adaptadores futuros | fases 4–9, sem redução do escopo |

## 12. Decisões e saída da Fase 0
ADR-001: Electron/React/TS/Vite como candidatos, por portabilidade e ecossistema; reavaliar RAM, segurança e integração nativa após PoC. ADR-002: separar leitura PDF de edição real; evitar acoplamento ao PDF.js. ADR-003: offline e documentos não confiáveis por padrão. ADR-004: PoCs isoladas em `poc/` e não promover sem testes. F0-05 exige PDF e EPUB reais; F0-06 exige prova de edição; F0-07 exige arquitetura consolidada, inventário, riscos, corpus e benchmark; F0-08 exige aprovação dos resultados e pendências explicitamente aceitas. Nenhum gate técnico encerrado nesta entrega.

## 13. Referências públicas para verificação
- Electron Security: https://www.electronjs.org/docs/latest/tutorial/security
- Electron 45.5.0: https://releases.electronjs.org/release/v45.5.0
- Protocol: https://www.electronjs.org/docs/latest/api/protocol
- PDF.js: https://github.com/mozilla/pdf.js/releases ; https://www.npmjs.com/package/pdfjs-dist
- Readium Web: https://github.com/readium/web ; https://github.com/readium/architecture
- Vite: https://vite.dev/guide/ ; https://www.npmjs.com/package/vite
- React: https://www.npmjs.com/package/react
- QPDF: https://github.com/qpdf/qpdf ; PDFium: https://pdfium.googlesource.com/pdfium/ ; PDFBox: https://pdfbox.apache.org/

**Limitações:** arquitetura candidata, não certificada. Sem instalação npm neste ambiente (registro inacessível), sem build, teste gráfico, benchmark, auditoria transitiva ou teste Windows realizado. Marca jurídica, logo final, Readium e motor de edição ainda pendentes.
