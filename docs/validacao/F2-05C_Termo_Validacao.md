# F2-05C — Termo de validação e aceitação
27/11/2026 — MarcialReader v0.2.0 — Windows 11 Ryzen 5 5625U, 15,4 GiB RAM.

## Evidências
- Relatório integral: evidencias/MarcialReader_F2-05C_2026-11-27T22-35-44-125Z.json; análise: F2-05C_Analise_do_Relatorio.md (registro da análise anterior à decisão).
- completed=true, quick=false, nenhum erro; cinco inicializações, 20 aberturas, cinco ciclos mistos, sete checks e seis cenários adicionais aprovados; integridade SQLite e originais. Inventário: 113 entradas, 71 instalações, nenhuma versão divergente; npm audit COMPLETED, zero achados reportados.
- TypeScript, 119 unitários, 72 integrados e compilação aprovados segundo confirmação do responsável.
- Validação funcional complementar integralmente aprovada: PDF extenso e digitalizado, rotação, EPUB 2/3, cinco abas, pesquisa global, modos de leitura, marcações/T, Caderno, exportação, Salvar PDF como, originais, offline, fechamento normal.
- 4/5 metas preliminares: máximo startup 304,01 ms, p95 PDF 95,28 ms, vazio 358,80 MiB (meta 250), um PDF 404,97 MiB, mediana cinco abas 557,65 MiB. Retenção após 30 s adicionais: +130,94 MiB working set e +177,58 MiB private bytes. Hardware mudou: não atribuir diferenças ao código.

## Manifestação do responsável
> Confirmo a validação técnica da F2-05C: 119 testes unitários, 72 integrados, TypeScript e build aprovados. Validação funcional complementar integralmente aprovada. Aceito os riscos residuais de memória registrados, sem alterar as metas originais. Autorizo encerrar F2-05C e avançar para F2-06.
>
> Observações: Nenhuma

## Decisão
F2-05C e F2-05 concluídas no escopo de desenvolvimento. A aceitação refere-se à transição de fase, não ao cumprimento das cinco metas nem à distribuição. Manter PERF-001–003 e R01–R11 do SAD/F0-08; não alterar limites, reduzir isolamento ou esconder medições. F2-06: regressão e checkpoint Git pendentes de execução e confirmação.
