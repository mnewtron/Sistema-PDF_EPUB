# MarcialReader — F1-05: validação e riscos residuais
**27/11/2026 | v0.1.0 | F1-05 aprovada para desenvolvimento; checkpoint F1-06 pendente de confirmação Git.**

## Evidências Windows
- F1-05A: docs/validacao/evidencias/MarcialReader_F1-05A_2026-11-27T15-22-48-857Z.json (coleta completa).
- F1-05B: docs/validacao/evidencias/MarcialReader_F1-05B_2026-11-27T16-02-46-357Z.json (coleta completa, 5/5 checks, 5 inicializações, 20 aberturas PDF, 5 ciclos de 5 abas mistas, 0 erros). Hash do lock coincide com baseline. Ambos npm audit COMPLETED, exit 0, total 0; inventário 113 entradas, 71 instaladas detectadas, sem divergência nas detectadas. Sem declaração de segurança absoluta/licenças de distribuição.
- F1-05B manual: 12/12 validado pelo responsável: primeira abertura PDF e EPUB, PDF/EPUB simultâneos, pesquisa multidocumento PDF, zoom e seleção de texto, navegação e sumário EPUB, fontes e papéis, fechamento/reabertura de abas, persistência, F7/F8, offline, fechamento normal. Nenhum defeito funcional reportado. Observação: preocupação com espaço em Downloads.
- Check/build, 65/65 unitários e 32/32 integrados passaram no ambiente Linux de implementação. Saídas check/test/build/smoke locais Windows F1-05B não foram anexadas; verificar no checkpoint. Não inferir aprovação local além da evidência.

## Comparação do corpus sintético no mesmo computador
| Medida | F1-05A Windows | F1-05B Windows | Meta SAD | Resultado |
|---|---:|---:|---:|---|
| Inicialização (máx.) | 456,21 ms | 357,04 ms | ≤5000 ms | dentro |
| Abertura PDF p95 | 310,03 ms | 310,37 ms | ≤3000 ms | dentro |
| Abertura PDF mediana | 276,38 ms | 235,27 ms | — | -14,87% |
| Primeira abertura PDF | 190,34 ms | 248,21 ms | — | custo de carga inicial |
| Working set vazio | 457,18 MiB | 440,15 MiB | ≤250 MiB | acima (-3,73%) |
| Working set 1 PDF | 504,54 MiB | 495,40 MiB | ≤500 MiB | dentro (-1,81%) |
| Working set 5 abas | 704,23 MiB | 703,27 MiB | ≤1000 MiB | dentro (-0,14%) |
| Working set 1 EPUB | 585,86 MiB | 644,73 MiB | — | aumento |
| Working set após fechar (mediana) | 653,37 MiB | 667,26 MiB | — | aumento |
| Working set repouso final | 496,72 MiB | 514,39 MiB | — | aumento |
| Private bytes vazio | 170,73 MiB | 166,40 MiB | — | queda |
| Private bytes repouso final | 198,53 MiB | 224,93 MiB | — | aumento |

F1-05B 4/5 metas preliminares dentro do limite no corpus sintético; vazio 190,15 MiB acima da meta (+76,06%). Maior mediana de ciclo 715,53 MiB, quinto ciclo 664,59 MiB (não crescimento monotônico). Uma amostra sem documentos: Browser 125,48 + GPU 129,79 + Utility 77,30 + Tab 107,67 MiB; agregados podem duplicar páginas compartilhadas. Os três processos não renderer somam 332,57 MiB nessa amostra. Portanto a redução de código inicial não basta para demonstrar 250 MiB agregado. Não remover sandbox/isolamento, desativar GPU ou forçar trim/GC para aparentar aprovação. Retenção final 74,24 MiB WS e 58,53 MiB private a mais que o repouso inicial; maior que F1-05A. Não prova nem exclui vazamento. Nenhum gate de produção homologado.

## Aceitação limitada registrada
F1-05 encerrada no escopo de medição, regressão e primeira otimização da fundação, mediante aceitação explícita do responsável em 27/11/2026. F1-06 autorizado, checkpoint pendente de confirmação. Não alterar metas originais nem registrar conformidade de desempenho final. Não liberar documentos arbitrários, edição produtiva ou distribuição. Preservar riscos:
- PERF-001: working set vazio >250 MiB. Medição por tipo de processo, comparar perfil normal e QA, versões do SO, renderizador e parâmetros padrão. Acompanhar nos checkpoints F2/F3 e gate de release.
- PERF-002: retenção e aumento EPUB. Investigar heap, buffers, caches e duração de coleta após fechamento; avaliar ciclos prolongados com corpus representativo de PDF textual/gráfico e EPUB grande. Medir antes de concluir vazamento ou otimização. Acompanhar no encerramento F2/F3.
- PERF-003: custo do primeiro acesso e corpus frio/real. Repetir testes com carga real, CPU, responsividade, picos de RAM, frio/quente, documentos grandes e pressão de armazenamento, no hardware alvo. Gate final permanece pendente.
- SEC/Licenças: zero achados npm não é certificação; manter regras do SAD e ADR-007, isolamento, validação de conteúdo, limites, revisão dos avisos e SBOM antes de distribuição. 
- F1-06 requer revisão do diff/staged, check/test/build/smoke e verificação do sexto commit efetivo. Não registrar commit inexistente.

## Política de entregas local
Extrair futuros kits em %USERPROFILE%\Projetos\MarcialReader-Entregas\<nome-da-etapa>, fora da raiz Git. Downloads apenas para receber ZIPs. Depois de aplicação confirmada e checkpoint efetivo, ZIPs, relatórios temporários já arquivados e pastas extraídas redundantes podem ser eliminados individualmente, após verificar os backups e os arquivos de evidência. Preservar pelo menos backup recente de código, evidências, dados de usuário e PoCs; Git local não protege dados fora do repositório nem substitui cópia externa em outra mídia. Não usar comandos de exclusão em massa, não apagar raiz do projeto, SQLite de usuário, Git, fontes ou PoCs. Antes de remover backup antigo, confirmar que não contém arquivo único não rastreado.

## Manifestação do responsável — 27/11/2026

> Aprovo a validação funcional da F1-05B e aceito manter os riscos residuais de desempenho registrados, sem alterar as metas originais. Autorizo a consolidação da Fase 1, a preparação do sexto commit e o início da Fase 2.
