# F6-06 — Termo de homologação técnica e aceite do checkpoint
Data: 28/11/2026 (Manaus). MarcialReader v0.6.0, revisão alvo 0.96.
Décimo checkpoint: 86319c56203113d4e649da4a6c2290ca4e19fcfa.

## Aceite expresso do responsável
> Aceito os riscos remanescentes para fins de continuidade do desenvolvimento e autorizo a consolidação da Fase 6 e a preparação do 11º checkpoint oficial.

Validação Windows declarada em 44/44 critérios, sem observações adicionais. Aceite não altera metas originais, restrições de uso nem gates pré-release. O commit ainda não foi realizado.

## Validação técnica e funcional
- [x] F6-05C concluída, F6-06 aplicada, revisão 0.95, runtime privado e .gitignore preservados.
- [x] TypeScript, build, 356 testes unitários, 3 recuperação Python, 22 editor Python, 158 integrados (approved: true); total 539 testes.
- [x] OCR por/eng, PDF pesquisável, pré-processamento, layout, lote, diagnóstico WIA sem captura; conversões anteriores preservadas.
- [x] Leitura PDF/EPUB, editores, anotações, Caderno, biblioteca, favoritos, histórico, backup/recuperação isolada, originais e sobrescrita, temas, F7/F8, offline e fechamento.

## Evidência conferida
- [x] Coleta integral Windows x64, completed true, quick false, benchmark complete, sem erros.
- [x] 5 inicializações, 20 PDFs e 1 EPUB, 5 ciclos de 5 abas.
- [x] 6 estudo, 6 criação/manipulação, 13 F5, 35 F6, 13 controles.
- [x] 17 originais F6 preservados, 18 saídas registradas, hashes dos 30 registros de fixtures F4/F5/F6 conferidos contra a baseline.
- [x] OCR por/eng/por+eng: 100% nas três amostras (323/333/446 ms).
- [x] Integridade SQLite, memória por etapa e retenção registradas.
- [x] Runtime privado inicial/final MATCH 2.298/2.298, 81 avisos e 2 Electron; 76 arquivos OCR registrados e inalterados, zero avisos localizados no escopo OCR.
- [x] npm audit COMPLETED, zero achados; 113 entradas lock com licença declarada, 71 instaladas inventariadas.
- [x] PDF/A-2b amostra da coleta: SHA-256 confirmado; veraPDF 1.30.4 em reexecução independente, 144 regras e 247 verificações aprovadas, zero falhas.
- [x] 4/5 metas de desempenho atingidas. Riscos residuais aceitos expressamente para continuidade de desenvolvimento.

## Evidências preservadas
Relatório integral: evidencias/MarcialReader_F6-06_2026-11-29T03-30-26-594Z.json (28/11/2026 23:30 Manaus).
SHA-256 bruto: efce7d2a45fd6a2c64508694dd47bdfd7ae9584c4cb323b9d5ad3d59c56bd0cd.
Lock SHA-256: 6c5c039e496c2c2e570773c5c68ff8bab1f7c79b9deb2929d0d19eb373a90074.
Build SHA-256: 426fa0c821016a4760e39d255a22c56899f113e90861f57718ae07c2f47e7329.
PDF sintético: evidencias/MarcialReader_F6-06_PDFA_2026-11-29T03-30-26-594Z.pdf — 59.595 bytes; SHA-256 a13d557d114ac0df483ad4e3cdb06ff9ac5470bb451efd6750384aa34ba7ae91.
XML: evidencias/F6-06_veraPDF_amostra_Windows.xml — SHA-256 4551e569693439f3329d0f78fc41064802a4891ee47794e7ec0e352dec3a8f89. O XML é da execução independente no ambiente de análise sobre o PDF Windows enviado, não da execução local do responsável (não anexada). O JSON original mantém independentValidation=PENDING, por projeto; o resultado separado está no XML e neste termo.

Registro de riscos: docs/decisoes/F6-06_Riscos_e_Gates.md.
A regressão de consolidação deverá ser executada no Windows, com evidência F6-06_Verificacao.json gerada pelo script somente após aprovação. O 11º commit será manual, confirmado por hash real e árvore limpa; nenhuma fase posterior iniciada.
