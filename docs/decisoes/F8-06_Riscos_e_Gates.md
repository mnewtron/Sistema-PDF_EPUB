# F8-06 — Riscos e gates
29/11/2026 (Manaus) | v0.8.0 | revisão 1.13 | Aceite exclusivamente para continuidade do desenvolvimento.

## Medições na máquina homologada
Windows x64, Ryzen 5 5625U, 15.774,54 MiB RAM, Electron 45.5.0, Node 24.22.3, Chromium 156.0.8078.109, SQLite 3.54.1.
| Indicador | F7-06 | F8-06 | Meta |
|---|---:|---:|---:|
| Startup máximo (ms) | 289,23 | 303,85 | 5000 |
| PDF P95 (ms) | 140,44 | 124,71 | 3000 |
| Vazio (MiB) | 378,31 | 384,36 | 250 |
| Um PDF (MiB) | 420,02 | 426,59 | 500 |
| Cinco abas mediana (MiB) | 541,70 | 562,91 | 1000 |
4/5 metas; memória vazia excede 134,36 MiB (53,74%). Retenção após repouso +57,34 MiB working set/+54,23 private. F8 antes/apos UI/após inferência/fechado: 565,84/613,05/548,95/538,93 MiB; delta -26,91 MiB. Não prova ausência de vazamentos; amostragem Electron, não picos nativos. Cache SO não controlado, corpus sintético.
IA: F8-03A 3, mediana/P95/máximo 2084,78/2093,19/2093,19 ms; F8-03B 21, 2267,31/2496,63/2651,67 ms; F8-04 12, 2266,48/2468,52/2468,52 ms. Inclui inicialização e conferência. OCR 100% nas três amostras (201/208/273 ms). PDF/A-2b conformidade da amostra apenas.

## Riscos aceitos pelo responsável
| Código | Prioridade proposta | Gate/tratamento |
|---|---|---|
| R01 | Média | Otimizar memória vazia; manter isolamento; perfil por processo e ciclos longos. |
| R02 | Alta | Sem ampliação de entrada nativa além do corpus; isolamento real, limites CPU/RAM/árvore de processos e corpus adversarial antes de liberação. |
| R03 | Média | Medir picos dos motores nativos e hardware representativo. |
| R04 | Alta | Respostas não universalmente exatas; referências, recusa sem evidência, revisão humana, avaliação representativa. |
| R05 | Média | Auditoria Python/nativos/SO, SBOM, procedência e licenças antes de distribuição; npm zero achados não garante segurança. |
| R06 | Média | Índice em memória com revogação e exclusão lógica, não forense; consentimento individual, sem envio externo. |
| R07 | Alta | CMS fictício sem PAdES/ICP-Brasil demonstrados, sanitização e ferramentas avançadas restritas ao laboratório; preservar gates F7. |
| R08 | Média | Ampliar corpus representativo, recuperação, acessibilidade e ensaios longos antes de disponibilização. |
Os gates acumulados F6/F7 permanecem; prioridades acima não rebaixam gates anteriores. Índice real apenas lexical temporário; modelos semântico/generativo apenas amostras fixas; nenhuma rede externa de IA. Questões e mapas estruturados, edições não reconferidas. PDF/A de amostra não equivale a certificação geral. Aceite não autoriza produção ou distribuição irrestrita. MR-041 (menus responsivos sem rolagem horizontal) permanece na Fase 9, não iniciada.
