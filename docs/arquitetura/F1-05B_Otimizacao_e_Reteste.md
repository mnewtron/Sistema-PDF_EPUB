# F1-05B — Otimização e reteste da fundação
**27/11/2026 | MarcialReader 0.1.0 | Fase 1: 4/6, em validação.**

## Evidência Windows F1-05A
Relatório completo em docs/validacao/evidencias/MarcialReader_F1-05A_2026-11-27T15-22-48-857Z.json, recebido do responsável. Intel i3-9100T, 4 CPUs lógicas, 8001,07 MiB RAM, Electron 45.5.0, SQLite 3.54.1. Hash do lock coincide com baseline. 5 inicializações, 20 aberturas PDF, cinco ciclos de cinco abas mistas, integridade SQLite e SHA-256 dos originais concluídos. Não houve erro no coletor; resultados de check/test/build/smoke locais não foram anexados neste retorno.

| Indicador | Alvo SAD | F1-05A Windows |
|---|---:|---:|
| Inicialização (máx.) | 5000 ms | 456,21 ms |
| PDF p95 (20 aberturas) | 3000 ms | 310,03 ms |
| Working set vazio | 250 MiB | 457,18 MiB — acima |
| Working set 1 PDF | 500 MiB | 504,54 MiB — acima |
| Working set 5 abas (mediana) | 1000 MiB | 704,23 MiB |
| Maior mediana por ciclo com 5 abas | — | 732,67 MiB |
| Working set 1 EPUB | — | 585,86 MiB |
| Após fechar (mediana) | — | 653,37 MiB |
| Após 30 s adicionais | — | 496,72 MiB |

Private bytes: 170,73 MiB vazio; 214,36 MiB 1 PDF; 412,51 MiB no terceiro ciclo aberto; 198,53 MiB no repouso final. Indicadores não são intercambiáveis: working set agregado pode contar páginas compartilhadas várias vezes. Retenção final de 39,54 MiB WS e 27,80 MiB private em relação ao vazio. A queda após repouso é compatível com coleta de lixo e recuperação do cache, não confirma nem exclui vazamento. A elevação ao longo de cinco ciclos deve ser retestada. Não alterar metas nem forçar limpeza de working set para aparentar aprovação. Auditoria npm COMPLETED (exit 0, total 0); 113 entradas no lock, 71 instalações encontradas, 0 divergências. Não substitui inventário de distribuição, análise de ativos/avisos, ou testes de segurança de entradas arbitrárias.

## Mudanças da F1-05B
- Carregamento sob demanda: import() local de módulos PDF/EPUB, apenas após seleção do formato respectivo. Shell, preferências, pesquisa e temas não precisam inicializar os motores ao abrir a janela. A divisão reduz o JS inicial de 1.058.853 para aproximadamente 251.287 bytes (~76,3%); o restante permanece disponível localmente, sem rede. O primeiro acesso ao formato pode ficar mais lento; o custo aparece na primeira abertura registrada.
- Validador ZIP carrega yauzl somente quando um EPUB for validado. Bytes lidos por Buffer.alloc passam como Uint8Array de intervalo exato, eliminando cópias internas redundantes; o IPC continua transferindo bytes, sem abrir acesso a caminhos arbitrários. EPUB usa ArrayBuffer diretamente somente se a visão cobrir todo o buffer; caso contrário faz cópia delimitada. Limites, IPC, CSP, isolamento, originais, risco residual e dependências inalterados.
- Dispose EPUB independente do parser já destruído, revoga URLs blob e libera referências a capítulos/sumário quando a aba é fechada. Dispose PDF cancela timer de contingência após destruição; canvas deixa de reter o backing buffer quando leitor desmonta (depois de cancelar tarefas). Mudanças não garantem GC imediato ou descarregamento de módulos ES já importados.
- Mantém a mesma metodologia de coleta, fixtures e limites; acrescenta amostras por tipo de processo sem PID. Dois checks integrados: nenhum motor solicitado no início e ambos solicitados ao usar os leitores. 65 unitários e 32 integrados. Relatório F1-05B novo, não sobrescreve F1-05A.
- Não desabilitar GPU, reduzir isolamento, desativar validação, usar flags de GC forçado, alterar metas ou registrar sucesso apesar de violações. Electron tem custo fixo multiprocesso significativo; otimização inicial não garante 250 MiB. Se acima, investigar composição por processo, cache e tradeoffs; decisão sobre risco residual exige registro e aceitação explícitos no checkpoint, sem declarar gate de desempenho final aprovado.

## Reteste Windows
Aplicar kit sobre F1-05A rev0.47. Fechar MarcialReader e usar PowerShell normal. Não reinstalar dependências se já instaladas, não fazer npm audit fix e não criar commit.
1. npm.cmd run check; npm.cmd test (65); npm.cmd run build; npm.cmd run smoke (32 e approved=true).
2. npm.cmd run quality -- --output "$Kit" --audit. Aguardar coleta completa, sem interagir. Enviar JSON F1-05B mais recente da pasta Kit, mesmo acima de metas. Audit online; se erro, informar, não equivale a zero.
3. npm.cmd start; validar abertura de PDF e EPUB após iniciar vazio, Ctrl+O e diálogo misto, pesquisa PDF, zoom, sumário, fontes, papéis, alternância de abas, fechar/reabrir ambos formatos, preferências, F7/F8, offline. Fechar normalmente.
4. Retorno: check/test/build/smoke, JSON e observações. Só fechar F1-05 após analisar valores e tratar riscos residuais.

## Evidência local F1-05B
Check, build, 65/65 unitários e 32/32 integrados (Electron Linux headless) aprovados. Coleta completa 20 aberturas e 5 ciclos, 5 checks aprovados. Comparação **indicativa, Linux contra Linux**, não resultado Windows:

| Medida | F1-05A Linux | F1-05B Linux |
|---|---:|---:|
| Startup máximo (ms) | 180,51 | 81,63 |
| PDF p95 (ms) | 109,28 | 85,74 |
| WS vazio (MiB) | 371,39 | 366,15 |
| WS 1 PDF (MiB) | 414,41 | 414,33 |
| WS 5 abas (MiB) | 536,78 | 536,30 |
| WS após fechar (MiB) | 432,80 | 436,41 |
| WS repouso final (MiB) | 409,26 | 413,88 |

Ganho de working set pequeno; retenção final ligeiramente maior nessa rodada. Não concluir que houve eliminação de vazamento ou atendimento do alvo vazio. Uma amostra da janela vazia mostra Browser 139,29 MiB / GPU 55,63 / Utility 71,97 / Tab 99,39; a maior parte é fora do renderer. Indica que a otimização de JS isolada pode não alcançar 250 MiB agregado. Não reduzir isolamento nem desativar GPU para aparentar atendimento. Auditoria online anterior Windows zero, nesta coleta Linux não repetida. O reteste Windows e avaliação do risco são indispensáveis.
