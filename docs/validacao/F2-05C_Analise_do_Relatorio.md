# F2-05C — Análise da coleta de qualidade no Windows
27/11/2026. MarcialReader v0.2.0, revisão 0.62. Relatório recebido do responsável, não homologação integral. SHA-256 do JSON: c6a5b0306cdf9d0217e3b8146e0d2e755d316a2815ea6f749ae6e91b47bfd603.
Host: Windows 11 build 26200 x64, Ryzen 5 5625U (12 CPUs lógicas), 15774,54 MiB. Electron 45.5.0, Node 24.22.3, Chromium 156.0.8078.109, SQLite 3.54.1.
Coleta completa, sem modo quick, sem erros; 5 inicializações, 20 aberturas, 5 ciclos de 5 abas, hashes do lock e build iguais à preparação local F2-05C, corpus baseline idêntico ao Windows F1-05B, inventário declarado idêntico.

| Métrica | Meta SAD | F1-05B Windows 10 i3-9100T | F2-05C Windows 11 Ryzen | Estado |
| --- | ---: | ---: | ---: | --- |
| Inicialização máxima (ms) | 5000 | 357,04 | 304,01 | WITHIN_TARGET |
| PDF p95 (ms) | 3000 | 310,37 | 95,28 | WITHIN_TARGET |
| Working set vazio (MiB) | 250 | 440,15 | 358,80 | ABOVE_TARGET |
| Working set um PDF (MiB) | 500 | 495,40 | 404,97 | WITHIN_TARGET |
| Working set cinco abas, mediana (MiB) | 1000 | 703,27 | 557,65 | WITHIN_TARGET |

4/5 metas, sem alteração de limites. Vazio: +108,80 MiB (+43,52%). Máxima mediana de ciclo com cinco abas 584,98 MiB. Cenário estudo: 545,93 MiB antes da pesquisa; 588,19 MiB após pesquisa+marcações; 518,10 MiB depois de fechar. 
Após repouso final do baseline (30 s adicionais), working set 489,74 MiB, delta sobre vazio +130,94 MiB; private bytes de 225,78 a 403,36 MiB, delta +177,58 MiB. Anterior: WS delta +74,24 MiB, private +58,53 MiB. Por tipo, private GPU 112,78 -> 241,22 MiB; renderer ("Tab") 27,56 -> 70,23 MiB. Sem série crescente monotônica nos ciclos; não prova vazamento nem ausência dele. Recomendar teste prolongado e repetição equivalente no i3, com observação de processos, sem desabilitar GPU, reduzir sandbox ou forçar limpeza para atingir meta. Diferença de SO/CPU/GPU e drivers impede inferência causal sobre otimização.
7/7 checks de coleta: lazy startup, motores carregados na abertura, SQLite, originais, cinco ciclos, cenário estudo e originais de compatibilidade. 6/6 cenários: compatibilidade (PDF escaneado e EPUB 2/3), busca de 602 páginas/2 ocorrências (545,64 ms, incluindo navegação), modos+2 marcações, cópia anotada, exportação TXT/MD/DOCX/PDF, reabertura cópia. 
npm audit COMPLETED exit 0, 0 vulnerabilidades reportadas; 113 entradas no lock sem licença declarada faltante, 71 instalações detectadas, nenhuma divergência de versão; não certifica segurança nem resolve SBOM/licenças de distribuição. 
**Decisão pendente:** validação automática F2-05C aprovada funcionalmente. Aguardam relato de regressão manual e check/test/build/smoke Windows (119/72 esperados), decisão expressa do responsável sobre conservar risco de memória em vazio e retenção até gates de qualidade, ou otimizar antes de F2-06. Fase 2 4/6 enquanto F2-05C não encerrada. Sem alteração de código, metas, perfil, Git ou atualização oficial do PROJECT_STATE nesta análise.
