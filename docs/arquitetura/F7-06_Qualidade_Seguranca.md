# F7-06 — Qualidade, segurança e avaliação de riscos
MarcialReader v0.7.0, revisão 1.04 em validação.
Base: F7-05 homologada, revisão 1.03, 11º checkpoint.

## Coleta
O comando existente npm run quality agora produz relatório F7-06. A coleta integral conserva 5 inicializações novas, 20 aberturas PDF, 5 ciclos de cinco abas, 6 cenários de estudo, 6 de criação/manipulação, 13 F5 e 35 F6. F7 acrescenta 32 cenários (4 F7-01A, 4 F7-01B, 5 F7-02, 4 F7-03A, 6 F7-03B, 4 F7-04, 5 F7-05), três estágios de memória, verificação de 18 originais e 16 saídas, com revalidação dos hashes/tamanhos de ambos os relatórios de lote e ausência de arquivos extras nos lotes. 16 controles no benchmark; integridade SQLite no perfil isolado.
Contagem de memória em três amostras por estágio; não equivale a pico nem prova de ausência de vazamento. Métricas indicativas, corpus sintético, sem controle do cache do SO. Não se executa o motor se o inventário privado, OCR ou segurança inicial não for aceito. A coleta integral requer auditoria npm concluída, não necessariamente sem achados; --quick serve diagnóstico e não substitui homologação.
O inventário de segurança F7-01B é lido do runtime externo: nomes relativos, SHA-256, versões fixadas, quatro wheels, avisos de licenças, hash do próprio manifesto e dos arquivos. Comparação inicial/final. Não valida autenticidade de fornecedores, proveniência de wheels ou vulnerabilidades Python. Inventário F5/Tesseract preservado. Build e lock npm conferidos no início/fim. Relatório JSON fora do projeto, PDF/A sintético separado e validação veraPDF independente pendente.
## Limitações e riscos residuais
| Risco/limitação | Controle | Pendência |
|---|---|---|
| Dependências npm vulneráveis ou versão desatualizada | npm audit, lock e inventários | Avaliar achados reais; não atualizar automaticamente. |
| Dependências Python/privadas, SO e Tesseract | Manifestos, versões, avisos e hashes | Sem auditoria abrangente CVE, autenticidade, SBOM ou parecer de licença. |
| Documentos não previstos | Corpus fixo, hash, IPC autorizado, motor isolado, limites | Gate de expansão nativa permanece fechado. |
| PDFs protegidos | Modo conservador, AES-256, permissão e senha | Permissões não são DRM absoluto; não persistir senhas. |
| Sanitização e redação | Reconstrução apenas da amostra, verificação de objetos, bloqueio de assinatura | Não prova sanitização universal. |
| Assinaturas digitais | CMS e cadeia/LCR fictícios, teste de adulteração | Sem confiança real, PAdES/ICP-Brasil demonstrados ou carimbo de tempo confiável; revogação offline desconhecida. |
| Formulários e automação | AcroForm, centavos, presets, bloqueio XFA/JS/portfólio | Sem XFA, scripts externos, portfólios completos ou recalcular dados em leitores externos. |
| Cancelamento de lote | Publicação exclusiva e relatório | Cópias já publicadas permanecem; item parcial possível. |
| Memória/desempenho | Medições comparáveis com F6 | Analisar limites e hardware real; metas indicativas; sem extrapolar. |
| Validação externa | veraPDF para PDF/A; leitores independentes utilizados na homologação | Sem declaração de conformidade geral do produto. |
## Gate da consolidação
Aprovação do relatório integral no Windows, 434 unitários, 67 Python e 190 integrados, revisão de indicadores e auditoria, verificação independente PDF/A, homologação manual e aceite explícito dos riscos remanescentes. Só depois gerar kit de consolidação 1.05, comparar evidências, preparar 12º commit seletivamente e verificar árvore limpa. Nenhum commit criado nesta entrega; Fase 8 não iniciada.
