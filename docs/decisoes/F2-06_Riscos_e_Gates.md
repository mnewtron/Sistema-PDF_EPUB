# F2-06 — Atualização do registro de riscos e gates
27/11/2026 | MarcialReader 0.2.0 | Complemento à F0-08 e ao registro PERF da F1-05; preserva decisões SAD-001 v1.1, ADR-007, SRS v1.0, CR-001–005 e DS-001. Nenhum risco de produção dispensado. Responsável técnico: equipe de desenvolvimento; aceite de transição: responsável pelo produto.

| Risco | Prioridade | Estado e ação verificável | Gate mantido |
|---|---|---|---|
| R01 / PERF-001 | Alta | Vazio 358,80 MiB > 250 no Ryzen; medir perfil normal/QA por processo, mesmo hardware, sem trim forçado ou remoção de sandbox | F3 e pré-release; confirmar meta ou decisão formal de alteração antes da release |
| R01 / PERF-002 | Alta | +130,94 MiB working set e +177,58 MiB private após repouso; GPU private 112,78 -> 241,22 MiB; ainda sem prova de vazamento. Avaliar heap, buffers, caches, ciclo prolongado, EPUB maior e repousos em ambas máquinas | F3 e pré-release |
| R01 / PERF-003 | Alta | Corpus sintético bom (4/5), não cobre frio, 100 MB reais, picos, pressão de RAM/disco. Repetir metodologia no i3 e ampliar corpus confiável, CPU e responsividade | Pré-release; metas originais inalteradas |
| R02 | Crítica | PDFium segue restrito ao laboratório/fixtures. Isolamento Windows de arquivos/rede, identidade, Job Object/limite de CPU/RAM/árvore; processo separado não equivale a sandbox | Antes de editar arquivos arbitrários |
| R03 | Alta | EPUB2/3 confiáveis e controles existentes validados; falta cobertura ampla de origem, conteúdo e ZIP/XML. Não liberar documentos não confiáveis com base apenas no smoke | Antes de documentos não confiáveis |
| R04 | Alta | Salvar PDF como gera cópia e bloqueia sobrescrita; demonstrar staging transacional, disco cheio, interrupção, links/junctions, recuperação, proteção/assinatura | Antes de edição real de documentos do usuário; manter proteção nas exportações |
| R05 | Alta | npm audit zero no relatório; inventário não cobre todo componente nativo, Chromium, PDFium e ativos; revisar CVEs/versões/hashes e regressão | Antes de documentos não confiáveis e a cada release |
| R06 | Alta | Avisos/ativos/fontes e licenças transitivas ainda pendentes; SBOM e THIRD_PARTY_NOTICES do instalador, marca e obrigações | Antes de distribuição |
| R07 | Alta | Fundação integrada, PoCs preservadas independentemente, checkout e provisioning em máquina limpa ainda precisam prova; não versionar dependências/caches | Antes de instalador/release |
| R08 | Alta | Anotações e texto livre local/exportado não são editor geral; fontes, layout, assinaturas, edição cumulativa, importação de marcações externas e undo/redo não comprovados | Antes das funcionalidades correspondentes |
| R09 | Média | SQLite schema 3, persistência/migração e backup sintético validados; recuperação produtiva, backup/restauração para usuário, biblioteca/locators evoluídos ficam pendentes | F3 e antes de liberar funções de dados/recuperação |
| R10 | Média | F2-05B 33/33, teclado, Narrador e escalas 150/200% aprovadas no Windows 11. Não certifica WCAG. Marca, fontes, contraste abrangente, instalação limpa/hardware/Windows e acessibilidade ampliada | Antes de distribuição |
| R11 | Média | Demais requisitos do SRS preservados: EPUB avançado, biblioteca, operações PDF, OCR, conversão, proteção, assinatura, edição, IA etc. Não confundir estudo e leitura com paridade Adobe/Foxit | Fases correspondentes e release |

## Política de qualidade
Aprovação explícita da F2-05C limitada ao desenvolvimento, documentada em docs/validacao/F2-05C_Termo_Validacao.md. Metas: startup 5 s, abertura PDF p95 3 s, working set 250/500/1000 MiB no vazio/1 PDF/5 abas. Não reinterpretar private bytes como working set, não forçar GC/limpeza de working set, desativar GPU ou reduzir isolamento para aparentar atendimento. Registrar plataforma, corpus, condições e amostras ausentes. O PC antigo (i3, 7,81 GiB) continua referência mínima experimental, não requisito mínimo homologado. A migração Windows 11 não demonstra superioridade causal do código.
