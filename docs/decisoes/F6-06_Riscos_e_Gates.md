# F6-06 — Qualidade, riscos e gates
28/11/2026 (Manaus) | MarcialReader v0.6.0 | SAD-001 v1.1.
Aceite expresso restrito ao desenvolvimento; preservadas metas, gates e riscos anteriores.

## Medição Windows 11 x64
Windows build 26200, Ryzen 5 5625U, 12 processadores lógicos, 15.774,54 MiB RAM. Electron 45.5.0, Node 24.22.3, Chromium 156.0.8078.109, SQLite 3.54.1. Mesmo perfil da coleta F5. Cinco inicializações, 20 PDFs, cinco ciclos, 13 controles; 6 estudo, 6 criação/manipulação, 13 F5 e 35 F6; 17 originais F6 e 18 saídas.

| Indicador | F5-06 | F6-06 | Meta | Resultado |
|---|---:|---:|---:|---|
| Inicialização máxima (ms) | 253,03 | 412,17 | 5000 | Atingida |
| PDF P95 (ms) | 109,31 | 190,45 | 3000 | Atingida |
| Working set vazio (MiB) | 373,21 | 375,48 | 250 | Acima: 125,48 MiB (50,19%) |
| Working set 1 PDF (MiB) | 421,04 | 418,82 | 500 | Atingida |
| Working set cinco abas, mediana (MiB) | 558,55 | 527,55 | 1000 | Atingida |

Inicialização mediana 370,32 ms; PDF mediana 172,13 ms. Maior mediana de cinco abas 555,92 MiB. Repouso 30 s: 440,95 MiB; retenção +65,47 MiB working set/+65,70 MiB private (F5 +76,35/+68,51). Redução descritiva de 10,88 MiB working set, não prova ausência de vazamento. F6 antes OCR 487,03 MiB, após OCR 538,63, após conversão 564,94, fechamento e repouso curto 519,43. Memória agregada dos processos Electron, não máximos nem total de subprocessos nativos. Cache do SO não controlado, corpus sintético, apenas um perfil de hardware; não inferir causalidade, paridade nem homologação geral.

OCR Tesseract 5.5.3.20260724: nas três amostras por, eng, por+eng, 100% e 323/333/446 ms. Meta >=95% por amostra atingida, não generalizável ao corpus real. PDF/A visual da coleta Windows: 59.595 bytes, hash confirmado; veraPDF 1.30.4, 144 regras/247 verificações aprovadas, zero falhas. Perdas de rasterização (camada de texto, links e assinaturas); não confundir conformidade PDF/A-2b com preservação semântica ou PDF/A de cada saída.

## Integridade e licenças
Lock conferido, hashes de 30 registros de fixtures F4/F5/F6 conferidos; runtime privado inicial/final MATCH 2.298/2.298, 81 avisos e dois Electron, sem divergências. Tesseract externo 76 arquivos com hashes (executáveis/DLLs, por/eng, TSV), inventário inicial/final idêntico; 0 avisos localizados no escopo, verificar procedência e obrigações no pacote original antes da distribuição. npm audit COMPLETED com zero achados na coleta; 113 entradas lock, 71 instaladas inventariadas, 0 licenças declaradas ausentes das entradas. Não é SBOM, parecer de licenciamento, avaliação de CVEs nativos ou prova de segurança irrestrita.

## Riscos e gates remanescentes
| Risco | Prioridade | Ação/gate |
|---|---|---|
| R01/PERF-001 | Alta | Vazio 375,48 MiB > 250. Perfil por processo, otimizar sem enfraquecer segurança. |
| R01/PERF-002 | Alta | Retenção +65,47/+65,70 MiB; heap, caches, buffers, GPU e subprocessos, ciclos longos. Não declarar ausência de vazamento. |
| R01/PERF-003 | Alta | Corpus representativo, hardware mínimo i3/Windows 10, RAM/disco sob pressão, inicialização ponta a ponta. |
| R02 | Crítica | PDFium/Tesseract restritos ao laboratório e fixtures aprovadas; confinamento Windows real, identidade restrita, rede/arquivos, limites, árvore de processos e corpus adversarial antes de entrada arbitrária. |
| R03 | Alta | EPUB editor restrito à demonstração sem DRM; robustez ZIP/XML e conteúdo ativo; importação/conversão com testes adversariais antes de ampliar confiança. |
| R04 | Alta | Cópias exclusivas e originais preservados no escopo; falhas de escrita, assinaturas, disco cheio, junctions, recuperação pendentes. Recorte não é rasura; compactação com perdas exige aceite. |
| R05 | Alta | CVEs nativos e demais embarcados não cobertos por npm audit; monitorar antes de release. |
| R06 | Alta | SBOM, avisos THIRD_PARTY_NOTICES, licenças transitivas e OCR (zero avisos localizados no escopo), fontes, modelos e ativos no instalador. |
| R07 | Alta | Instalação limpa Windows e reprodução verificável da distribuição. |
| R08 | Alta | Edição geral, fontes, EPUB pessoal, histórico, interoperabilidade, assinaturas; comparação não forense. |
| R09 | Média | Backup e recuperação isolada aprovados; migrações, falhas, disco cheio e recuperação real pendentes. |
| R10 | Média | Acessibilidade funcional não é certificação WCAG; ampliar matrizes escalas, teclado, narrador e hardware. |
| R11/OCR | Alta | Corpus OCR limpo 300 dpi, layouts complexos, documentos reais somente após R02, precisão e hardware mínimo. WIA permanece diagnóstico, sem aquisição física; validar scanner real quando viável. |
| R11/CNV | Alta | Fidelidade Office/HTML/EPUB, tabelas, imagens, fontes, perda de layout/camada de texto; respeitar DRM, macros, conteúdo ativo, proteção. PDF/A-2b por arquivo com verificação independente; PDF/X permanece F9. |
 
Metas e requisitos originais inalterados. Relatório integral, PDF sintético, XML independente e termo incorporados; aceite não dispensa gates pré-release nem autoriza distribuição pública. Consolidação sem alteração de código funcional, dependências, runtime ou schema SQLite. Fase 7 não iniciada.
