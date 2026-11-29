# F5-06 — Qualidade, riscos e gates
28/11/2026 (Manaus) | MarcialReader v0.5.0 | SAD-001 v1.1.
O aceite expresso é limitado à continuidade do desenvolvimento; metas, gates e riscos anteriores permanecem.

## Medição Windows 11 x64
Windows build 26200, Ryzen 5 5625U, 12 processadores lógicos, 15.774,54 MiB RAM. Electron 45.5.0, Node 24.22.3, Chromium 156.0.8078.109, SQLite 3.54.1. Coleta completa, 11 controles, 6 estudo, 6 criação/manipulação, 13 edição/comparação; 5 saídas, 8 originais F5 íntegros.

| Indicador | F4-06 | F5-06 | Meta | Resultado |
|---|---:|---:|---:|---|
| Inicialização máxima de cinco (ms) | 249,73 | 253,03 | 5000 | Atingida |
| PDF P95 de vinte (ms) | 96,90 | 109,31 | 3000 | Atingida |
| Working set vazio (MiB) | 366,36 | 373,21 | 250 | Acima: 123,21 MiB (49,28%) |
| Working set 1 PDF (MiB) | 419,33 | 421,04 | 500 | Atingida |
| Working set cinco abas, mediana (MiB) | 545,94 | 558,55 | 1000 | Atingida |

Mediana PDF 94,58 ms. Maior mediana de cinco abas: 594,88 MiB. Repouso 30 s: 449,56 MiB (F4 429,61 MiB); retenção +76,35 MiB working set e +68,51 MiB private (F4 +63,25/+63,23). Aumento descritivo de 13,10 MiB de retenção working set; não prova vazamento. F5 após edição/comparação 549,08 MiB, após fechamento e repouso curto 534,91 MiB; não comparar diretamente com repouso 30 s. Amostragens agregadas Electron, não picos nem consumo completo do Python. Cache não controlado, corpus sintético e equipamento diferente do mínimo; não inferir causalidade nem homologação geral.

## Integridade e licenças
Lock e hashes dos fixtures e 81 avisos conferidos contra a baseline local; relatório aprovado. Runtime privado MATCH, 2.298/2.298, sem ausentes/alterados/extras/links reportados. Dois arquivos de avisos Electron presentes. npm audit COMPLETED, total zero na coleta; 113 entradas lock com licença declarada, 71 instaladas inventariadas, outras 42 opcionais não instaladas. Licenças incluem permissivas, MPL-2.0 e alternativa MIT/GPL do JSZip; conferir obrigações de distribuição conforme versões e ativos efetivamente distribuídos. Não é SBOM definitivo, análise jurídica, verificação de procedência ou auditoria CVE do runtime nativo.

## Riscos e gates remanescentes
| Risco | Prioridade | Ação/gate |
|---|---|---|
| R01/PERF-001 | Alta | Vazio 373,21 MiB > 250. Medir por processo/perfil real; otimização sem reduzir segurança antes de lançamento. |
| R01/PERF-002 | Alta | Retenção +76,35/+68,51 MiB; investigar heap, caches, buffers, GPU e subprocesso, repetir ciclos longos. Não declarar ausência de vazamento. |
| R01/PERF-003 | Alta | Corpus amplo, documentos complexos, hardware mínimo i3/Windows 10, RAM/disco sob pressão e inicialização ponta a ponta. |
| R02 | Crítica | PDFium restrito às fixtures; isolamento real no Windows, identidade restrita, rede/arquivos, limites, árvore de processos e corpus adversarial antes de edição arbitrária. |
| R03 | Alta | EPUB editor restrito à demonstração sem DRM. Testar parser ZIP/XML, conteúdo ativo e corpus não confiável antes de ampliar edição. |
| R04 | Alta | Cópias exclusivas e originais preservados no escopo; escrita sob falhas, assinaturas, disco cheio, junctions e recuperação ainda pendentes. Recorte não é rasura; compactação com perdas exige aceite. |
| R05 | Alta | CVEs nativos e demais componentes embarcados não cobertos pelo npm audit. Validar em cada release. |
| R06 | Alta | SBOM, avisos THIRD_PARTY_NOTICES, licenças transitivas, fontes e ativos no instalador antes de distribuição. |
| R07 | Alta | Instalação limpa em Windows e reprodução verificável da distribuição. |
| R08 | Alta | Edição geral de conteúdo/recursos/fontes, EPUB pessoal, histórico, interoperabilidade, assinaturas; comparação por posição e amostragem, sem garantia forense/OCR. |
| R09 | Média | Backup e recuperação isolada validados; migrações, falhas, disco cheio e recuperação real com cópias independentes pendentes. |
| R10 | Média | Acessibilidade funcional não é certificação WCAG; ampliar matrizes escalas, teclado, narrador e hardware. |
| R11 | Média | OCR, conversão e demais requisitos seguem roadmap; não anunciar paridade integral Adobe/Foxit. |

Metas originais inalteradas. Relatório integral anexado ao checkpoint; aceite não dispensa gates pré-release. A consolidação não altera código funcional, dependências, runtime nem schema SQLite. Próxima fase não iniciada neste pacote.
