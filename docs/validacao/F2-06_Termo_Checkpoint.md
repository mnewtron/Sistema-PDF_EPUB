# F2-06 — Termo de checkpoint de desenvolvimento v0.2.0
27/11/2026 | Fase 2 — leitura avançada PDF e estudo | Consolidação autorizada, conclusão condicionada à confirmação do sétimo commit.

## Escopo aprovado
| Entrega | Evidência funcional Windows |
|---|---|
| F2-01 | 20/20: marca-texto, sublinhado, persistência e navegação |
| F2-02 | 31/31 + reteste MR-022A 12/12: arrastar e soltar, ferramentas, desenhos, comentários e etiquetas |
| F2-03 | 34/34: Caderno, filtros, agrupamento, TXT/MD/DOCX/PDF, PDF anotado como nova cópia |
| F2-04 | 18/18 (rotação), 29/29 (miniaturas/ajustes), 27/27 (contínuo/duplas), 29/29 (busca avançada), 13/13 (Esc) |
| F2-05A e MR-035 | 31/31 (impressão), 28/28 (texto livre com acentuação, exportação e impressão) |
| Migração | 14/14 no Windows 11, SQLite intacto |
| F2-05B | 33/33: teclado/foco/escala/Narrador e regressão |
| F2-05C | Validação funcional integral; 119 unitários, 72 integrados, TypeScript e build; 7 checks e 6 cenários na coleta; 4/5 metas, risco aceito |

Evidências específicas e histórico preservados. Aprovação da F2-05C registrada em F2-05C_Termo_Validacao.md. A análise dos riscos em docs/decisoes/F2-06_Riscos_e_Gates.md complementa e não substitui F0-08, ADR-007 e SAD. Não liberar distribuição, edição real genérica, OCR, assinatura ou entrada não confiável. EPUB F1 e melhorias anteriores preservados; próxima Fase 3 conforme RF-EPUB-01..03, UI-04 e objetivos S do SAD/SRS, com biblioteca e recursos EPUB avançados a detalhar. Nenhuma implementação F3 nesta entrega.

## Checkpoint
Antes de preparar, verificar sexto commit 75b593e, branch main, pai 34be833, hashes da baseline e arquivos alterados previstos. Reexecutar check, test (119), build, smoke (72); arquivar resumo em evidencias/F2-06_Verificacao.json (gerado no computador do responsável), relatório F2-05C e decisões. Registrar backup de arquivos modificados em pasta externa e preparar somente caminhos conhecidos. Preservar originais, SQLite normal e demais PoCs. Não versionar node_modules, dist, arquivos pessoais ou caches. Não executar git add ., reset, clean ou commit automático.
Mensagem do sétimo commit: `chore: consolida fase 2 e valida leitura avancada`.
Após o commit, executar --confirmar: verifica pai, mensagem, conteúdo, evidência e árvore limpa; retorna hash efetivo. O estado consolidado identifica a confirmação como pendente até essa verificação. Atualizar PROJECT_STATE com o hash efetivo no início autorizado da Fase 3, sem criar commit administrativo extra.
