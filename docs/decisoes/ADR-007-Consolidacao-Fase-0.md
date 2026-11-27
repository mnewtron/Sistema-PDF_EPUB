# ADR-007 — Consolidação das decisões técnicas da Fase 0

**Data:** 27/11/2026 | **Estado:** baseline de desenvolvimento aprovada pelo responsável em 27/11/2026; checkpoint Git pendente.
**Referência:** SAD-001 v1.1. Preserva ADR-001 a 006 como histórico.

| Decisão anterior | Escolha consolidada | Motivo e evidência | Condição |
|---|---|---|---|
| ADR-001 — shell | Electron 45.5.0, React 19.3.1, TS 5.9.3, Vite 8.3.8 | Funcionamento e build no Windows, 59 testes PDF / 49 EPUB, 17 integração | Reavaliar RAM e startup do produto; não congelar patches de segurança |
| ADR-002 — leitura e edição | PDF.js 6.5.438 para leitura, adaptador separado de edição | PDF real e 100–1000 páginas; PDFium opera objetos reais | Não tratar PDF.js como editor geral |
| ADR-003 — segurança | Offline padrão, API mínima via preload, validação IPC, originais protegidos | SEC-002 38/38, POC-05C 17/17 | Não equivale a certificação; isolamento e recursos devem evoluir |
| ADR-004 — promoção | Manter PoCs em poc/, promover incrementalmente a src/ | MR-018 demonstrou importância de regressão e ciclo de vida | Commit limpo e testes antes de promover |
| ADR-005 — edição | PDFium 159.0.8149.0 / pypdfium2 5.15.2, runtime privado CPython 3.14.10 | SEC-003B/C.1, 45 editor, 41 qualidade, GUI, hashes e POC-05C | Somente fixtures até confinamento do SO; preservar candidato e versão original |
| ADR-006 — conexão | Processo efêmero por operação, JSON versionado, sem shell, um job, main autoriza salvar | POC-05C relatório 17/17 e 18/18 manuais | Limites OS, staging/rollback e handles futuros; medir overhead |
| SAD v1.0 — EPUB/Readium | EPUB.js 0.3.93 com overrides xmldom 0.8.15, yauzl 3.4.0 | POC-03 EPUB2/3 e MR-002–011/017, SEC-001/002 | Readium alternativa se requisito não atendido; layout fixo/DRM não comprovados |
| SAD v1.0 — persistência | SQLite como tecnologia candidata, serviço único no main | 8 verificações SQLite POC-05A | Binding, migrações, modelo e integração não selecionados ainda |

## Alternativas e trade-offs
- Qt/.NET/Tauri: não descartados em definitivo; trocar agora descartaria provas de integração e UI, sem medição comparativa. Reavaliar se metas críticas forem impraticáveis.
- Readium: ecossistema alternativo; EPUB.js atualmente possui evidência funcional local e controles de leitura já aprovados.
- PDFBox/QPDF ou SDK comercial: avaliar para capacidades não atendidas; QPDF não substitui editor visual. PDFium demonstrado no escopo sintético, sem alegação de cobertura universal.
- Serviço HTTP local, addon nativo no main e processo persistente: maior superfície, acoplamento ABI ou complexidade de ciclo de vida. Processo efêmero simples para baseline; medir latência e custo antes de alterar.
- Tkinter: mantém papel de laboratório, não será interface final.
- JSON/localStorage: adequados para protótipos pequenos, SQLite candidato a catálogo e estado transacional. Não acoplar domínio ao binding antes da prova.

## Consequências
A Fase 1 começa com shell e contratos, não com reescrita integral ou liberação de editor arbitrário. Versões acima são referência comprovada, não compromisso de permanência. Atualizações seguem revisão, hashes/locks e regressão. Sem uso de runtime ignorado em saida como dependência de produção; reconstruir a candidata com fontes versionadas. Exigir gates de risco e distribuição do SAD. Manter CR-001 rev0.3 e DS-001 intactos. Decisão aprovada em 27/11/2026, sem dispensar os gates de risco. Checkpoint Git ainda pendente.
