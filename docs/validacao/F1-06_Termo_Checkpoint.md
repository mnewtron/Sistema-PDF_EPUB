# F1-06 — Termo de checkpoint da fundação
**27/11/2026 | MarcialReader v0.1.0**

A Fase 1 foi aprovada para prosseguir no desenvolvimento, não para distribuição. F1-01–05 concluídas no escopo validado, mantendo o gate de 250 MiB vazio e os demais riscos pendentes. A autorização expressa de 27/11/2026 consta de F1-05_Resultado_Consolidado.md. SRS-001 v1.0, CR-001, DS-001, SAD v1.1 e ADR-007 permanecem. Não há dispensa de gate de segurança/edição arbitrária, desempenho final ou licenças.

## Evidências e procedimento
F1-01–04 validadas no Windows pelo responsável (ver histórico). F1-05B: 12/12 funcionais, coleta 5 inicializações, 20 aberturas, 5 ciclos, 5/5 checks, audit npm 0 achados. 4/5 metas preliminares atendidas no corpus sintético; vazio 440,15 MiB vs 250. Retenção e custo EPUB permanecem riscos. Preservar os dois JSON completos.

Antes de preparar o sexto commit, o script verifica a baseline, executa check/test/build/smoke (65 unitários e 32 integrados) e somente então arquiva resumo da execução local em evidencias/F1-06_Verificacao.json. Mantém a árvore de laboratórios intacta, staged apenas arquivos com hashes conhecidos e documentos de encerramento. Não inclui node_modules, dist, arquivos pessoais, dados SQLite ou backups. Nenhum commit automático.

Mensagem aprovada: `chore: consolida fase 1 e valida fundacao`.
Após o commit, o modo --fase2 verifica pai, mensagem, integridade, conjunto de arquivos e árvore limpa; registra o hash real no PROJECT_STATE.md. Assim F1-06 será concluída e a Fase 2 iniciada no working tree sem misturar seu código ao sexto commit. Se falhar, não forçar, apagar, resetar ou limpar o Git; enviar o erro.
