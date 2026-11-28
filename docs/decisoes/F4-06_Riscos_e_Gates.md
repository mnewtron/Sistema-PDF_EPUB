# F4-06 — Avaliação de qualidade, riscos e gates
28/11/2026 | MarcialReader v0.4.0 | Complemento aos registros anteriores e ao SAD-001 v1.1. O aceite explícito do responsável é limitado ao desenvolvimento, preserva as metas e não cancela os gates de distribuição.

## Dados da coleta Windows 11
Coleta completa (5 inicializações, 20 PDFs, 5 ciclos de cinco abas, 9 verificações, 6 cenários de estudo, 6 de criação/manipulação). Windows x64 build 26200, Ryzen 5 5625U, 12 processadores lógicos, RAM 15774,54 MiB. Electron 45.5.0, Node 24.22.3, Chromium 156.0.8078.109 e SQLite 3.54.1. Relatório original integral preservado em docs/validacao/evidencias.

| Meta original | Medição | Limite | Resultado |
|---|---:|---:|---|
| Inicialização máxima | 249,73 ms | 5000 ms | Atingida |
| Abertura PDF p95 | 96,90 ms | 3000 ms | Atingida |
| Working set vazio | 366,36 MiB | 250 MiB | Acima (116,36 MiB; 46,54%) |
| Working set 1 PDF | 419,33 MiB | 500 MiB | Atingida |
| Working set 5 abas (mediana ciclos) | 545,94 MiB | 1000 MiB | Atingida |

Mediana de abertura PDF 94,29 ms. Maior mediana dos cinco ciclos: 586,70 MiB. Working set pós-repouso de 30 s: 429,61 MiB, retenção +63,25 MiB; bytes privados +63,23 MiB. F3: vazio 360,34 MiB e retenção +181,75 MiB (diferença descritiva -118,50 MiB, 65,20%, sem prova causal nem diagnóstico de vazamento). Após estudo: 498,02 MiB; após cenários F4 e repouso de 5 s: 543,80 MiB, +177,44 MiB versus vazio; não comparar esse último diretamente com repouso de 30 s.

Cenários F4: PDF em branco 499,85 ms; imagens 528,63 ms; organizador 1364,68 ms; recorte 1137,83 ms; otimização 1156,81 ms; compactação de digitalização 1110,95 ms. Redução do PDF sintético digitalizado 93,68%; não representa todos os documentos. A coleta não mede cache frio controlado, picos absolutos, toda a cadeia de inicialização, corpus amplo ou hardware mínimo. 
Auditoria npm COMPLETED, total 0 na coleta; 113 entradas de lock, nenhuma sem licença declarada; 71 instaladas inventariadas, sem divergência de versão. Hashes dos fixtures e lock conferidos. Inventário preliminar, não SBOM completo ou certificação de segurança/licenciamento.

## Riscos e critérios remanescentes
| Risco | Prioridade | Ação e gate |
|---|---|---|
| R01/PERF-001 | Alta | Vazio 366,36 MiB > 250. Medir por processo e em perfil normal; manter meta, sandbox e GPU; validar antes de lançamento. |
| R01/PERF-002 | Alta | Retenção menor no benchmark comparável, mas memória após carga adicional elevada; repetir ciclos longos, repouso comparável, avaliar heap/caches/buffers/GPU e EPUB maior. Não declarar vazamento resolvido. |
| R01/PERF-003 | Alta | Ampliar corpus confiável, PDFs grandes e complexos, RAM/disco sob pressão e PC i3/Windows 10. Gate pré-release. |
| R02 | Crítica | Motor de edição nativa PDFium continua restrito ao laboratório. Isolamento Windows e limites por processo antes de editar arbitrários. |
| R03 | Alta | Controles EPUB/arquivos ativos, ZIP/XML e cobertura de entradas não confiáveis; validar antes da liberação correspondente. |
| R04 | Alta | Salvar cópia, bloqueio de sobrescrita e proteção validados no escopo; testar PDFs complexos/assinados, transação interrompida, links/junctions, disco cheio e recuperação. Recorte não é rasura. Compactação de scans com perdas exige aceite; limites documentados. Marcações locais não migram automaticamente após organização. |
| R05 | Alta | Revisar CVEs e versões também de componentes nativos e ativos não cobertos pelo npm audit; gate de documentos não confiáveis e cada release. |
| R06 | Alta | SBOM, avisos THIRD_PARTY_NOTICES, licenças transitivas, fontes, marca e ativos no instalador; antes de distribuir. |
| R07 | Alta | Checkout/provisionamento em máquina limpa, instalador e reprodução verificável; gate pré-release. |
| R08 | Alta | Edição geral de conteúdo, edição cumulativa, fontes, assinaturas, undo/redo e interoperabilidade de anotações continuam não homologadas como editor geral. |
| R09 | Média | Backup/recuperação isolada e schema 4 aprovados; exercitar migrações, recuperação produtiva, interrupções, disco cheio e dados reais com consentimento e cópias independentes antes de liberar. |
| R10 | Média | Acessibilidade funcional validada anteriormente, não certificação WCAG; ampliar matriz escalas, teclado, narrador, plataformas e hardware antes de distribuição. |
| R11 | Média | OCR, conversão, proteção, assinatura, edição real e outros requisitos SRS seguem no roadmap; não alegar paridade integral Adobe/Foxit. |

Metas originais mantidas. O aceite não é dispensa de testes; as cinco metas permanecem as mesmas e riscos devem ser reavaliados nos gates respectivos. Sem atualização de dependências, mudança de SQLite ou funcionalidade nova nesta consolidação.
