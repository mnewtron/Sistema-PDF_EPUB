# F7-06 — Qualidade, riscos e gates
29/11/2026 (Manaus) | MarcialReader v0.7.0 | Aceite exclusivamente para continuidade do desenvolvimento.

## Comparativo descritivo Windows x64
Mesmo perfil declarado Ryzen 5 5625U, 12 processadores lógicos, 15.774,54 MiB RAM. Electron 45.5.0, Node 24.22.3, Chromium 156.0.8078.109, SQLite 3.54.1.
| Indicador | F6-06 | F7-06 | Meta |
|---|---:|---:|---:|
| Máximo startup (ms) | 412,17 | 289,23 | 5000 |
| Mediana abertura PDF (ms) | 172,13 | 99,65 | — |
| PDF P95 (ms) | 190,45 | 140,44 | 3000 |
| Working set vazio (MiB) | 375,48 | 378,31 | 250 (acima) |
| Working set 1 PDF (MiB) | 418,82 | 420,02 | 500 |
| Working set cinco abas mediana (MiB) | 527,55 | 541,70 | 1000 |
4/5 metas atingidas. Vazio excede 128,31 MiB (51,32%). Repouso final do benchmark 442,80 MiB, retenção +64,49 MiB working set/+61,07 private; F6 +65,47/+65,70.
F7: antes 568,55 MiB, após 563,93, fechamento 526,54; delta -42,01; private 398,66/399,73/360,44 MiB; 32 cenários em 30,64 s. Três amostras por estágio, memória agregada Electron, não pico nem total dos subprocessos; não prova ausência de vazamento. Corpus sintético, cache SO não controlado, um perfil; não inferir causalidade.
OCR por/eng/por+eng: 100%, 204/212/272 ms. Não generalizável; PDF/A visual validado apenas na amostra, perdas de rasterização permanecem.
## Inventários
Runtime privado 2.298/2.298, 81 avisos; Electron 2; OCR 76 arquivos, zero avisos identificados no escopo; runtime segurança 1.289/1.289, 4 wheels e 47 avisos. npm audit COMPLETED zero achados; 113 entradas lock, 71 instaladas inventariadas, zero licenças declaradas ausentes. Não é SBOM integral, garantia de autenticidade ou análise de CVE nativas e Python.
## Riscos/gates
Preservam-se todos os riscos R01–R11 e gates F6-06. Adições:
| Risco | Prioridade | Tratamento/gate |
|---|---|---|
| R01/PERF | Alta | Vazio acima da meta; perfil por processo, ciclos longos, hardware mínimo. Não reduzir controles de segurança. |
| R02/SEC | Crítica | Motor nativo limitado ao corpus fixo; isolamento Windows real, limites, identidade restrita, rede, árvore de processos, corpus adversarial antes de entrada arbitrária. |
| RF-SEC-01/02 | Alta | Leitura conservadora e criptografia de cópias somente em escopo; permissões não são DRM absoluto; senhas não persistidas. |
| RF-SEC-03/07 | Alta | Redação/sanitização limitada; não declarar remoção universal; bloqueio de alterações em documentos com indicador de assinatura. |
| RF-SEC-04/05/06 | Alta | CMS e cadeia/LCR fictícios; sem PAdES demonstrado, ICP-Brasil, identidade confiável, carimbo de tempo confiável; revogação real offline inconclusiva; avaliação antes de uso real. |
| RF-AUT-01/02 | Alta | Formulários restritos, centavos inteiros, sem execução de scripts; total não recalcula em leitores externos. |
| RF-AUT-03/04 | Alta | Presets e corpus fixos, XFA/JS/portfólios bloqueados, saídas parciais possíveis em cancelamento; relatório e exclusividade mantidos. |
| R05/R06 | Alta | CVEs Python/nativos/SO, licenças transitivas, SBOM/avisos e procedência antes de distribuição. |
| R04/R07/R09/R10 | Alta | Preservação de originais no escopo, testes falhas/instalação/recuperação/acessibilidade, hardware representativo. |
Mantêm-se requisitos e gates pré-release: aceite não autoriza distribuição pública, ampliação do escopo nativo nem declaração de conformidade geral. Sem alteração funcional, runtime, dependências ou schema SQLite. Fase 8 não iniciada.
