# MarcialReader v0.7.0 — Plano da Fase 7
29/11/2026 (Manaus). SRS-001 v1.0, seção 06 e roadmap; SAD-001 v1.1.
Baseline: 451936024674bfcac755c819e1d033d95c646ab7 (11º checkpoint confirmado).

Segurança, formulários e automação, operação offline e cópias exclusivas.
Decomposição proposta para entregas incrementais (não altera o SRS).
| Tarefa | Requisitos e escopo | Aceite |
|---|---|---|
| F7-01A | RF-SEC-01/02 parcial: abrir PDF protegido com credencial autorizada; respeitar permissões de leitura/cópia/anotação | senha correta/errada, cancelamento, sem persistência de senha, bloqueios e original intacto |
| F7-01B | RF-SEC-01/02: proteção criptográfica por senha e criação de permissões em cópia | criptografia e permissões verificadas por leitor independente; não remover proteção; motor auxiliar sujeito a gate |
| F7-02 | RF-SEC-03/07: sanitização, redação definitiva e advertências para PDFs assinados | corpus e verificador independente; comprovar remoção, não simples sobreposição; não invalidar silenciosamente assinatura |
| F7-03A/B | RF-SEC-04/05/06/07: assinatura visual distinguida de criptográfica; certificado e verificação PAdES; avaliar ICP-Brasil A1/A3, revogação e tempo | certificado sintético controlado; validação independente, adulteração detectada, inconclusivo quando necessário |
| F7-04 | RF-AUT-01/02: preencher, salvar, imprimir AcroForm; criar campos e dados, cálculos seguros | round-trip em leitor independente; scripts não confiáveis bloqueados |
| F7-05 | RF-AUT-03/04: automação em lote/pipelines, diagnóstico XFA/JS/portfólios | prévia, relatório, cancelamento, sem sobrescrita; incompatibilidades explicitadas |
| F7-06 | qualidade, segurança, homologação e 12º checkpoint | coleta completa, riscos, metas, aceite e árvore limpa |

F7-01A usa apenas PDF.js já fixado; proteção de saída pendente F7-01B, candidato QPDF somente após prova em laboratório e gates. Assinaturas: candidato pyHanko, sem adoção nesta entrega. Nenhum segredo no Git/SQLite/logs; senhas de teste fictícias. Permissões PDF não são DRM absoluto. Não ampliar acesso nativo a documentos arbitrários; gates R02/R05/R06, corpus, licenças, isolamento, hardware mínimo, memória e distribuição permanecem. Não iniciar IA (F8) nem PDF/X (F9).
