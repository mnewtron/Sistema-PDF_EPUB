# F9-06 — Qualidade, segurança e validação final
30/11/2026 (Manaus) | versão 0.9.0 | revisão documental 1.22 | F9-05 homologada pelo responsável (35/35, 972 verificações, SHA-256 R2 confirmado em reteste). Auditoria npm registrada, contagens não informadas: repetir coleta integral.

## Escopo
O executável R2 permanece revisão 1.20. Não gerar novo binário, alterar runtimes, dependências, SQLite, associação PDF ou identidade visual. A F9-06 combina o benchmark integral F8-06 (motor e formato originais, sem quick) com smoke F9-04 R2 (245 cenários, incluindo seis controles F9-03), revisão F9-05 e validação independente PDF/A-2b. Evidência nova em sessão externa, com hashes de bancos e sidecars antes/depois, sem ler conteúdo pessoal. Benchmark e smoke usam perfis isolados.

## Critérios
- 576 unitários, 126 Python (115 anteriores + 11 novos), 36 inferências reais separadas, 245 integrados: 983 verificações. Benchmark adicional: 5 startups, 20 PDFs, 5 ciclos de cinco abas; 6 estudo, 6 criação/manipulação, 13 F5, 35 F6, 32 F7, 31 F8, 36 inferências e 20 controles. F9-03: três ciclos adicionais, 1.000 páginas, seis controles, leases/bytes zero.
- Integridade SQLite isolada, hashes bancos instalados/desenvolvimento, originais, OCR ≥95% no corpus, inventários inicial/final com migração homologada, build/lock estáveis, ZIP R2 hash externo e interno, PDF/A e XML referenciados.
- Auditoria npm atual COMPLETED; registrar todos os achados e severidades, não presumir zero. Metas de desempenho indicativas, resultados acima da meta registrados. Não executar audit fix, npm install ou atualizar automaticamente.
- Matriz 72 requisitos, inventário 113 entradas npm, riscos e gates de distribuição mantidos. A coleta concluída não autoriza lançamento, não comprova conformidade universal e não representa aceitação de riscos.
- Após homologação manual, enviar relatório final e evidências sintéticas (JSON benchmark, PDF/A e XML). Preparação do 14º checkpoint somente após análise e autorização separada; nenhum commit nesta etapa.
