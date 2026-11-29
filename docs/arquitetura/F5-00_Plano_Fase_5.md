# MarcialReader v0.5.0 — Plano de desenvolvimento da Fase 5
Data: 28/11/2026 (Manaus). Baseline: SRS-001 v1.0, SAD-001 v1.1, ADR-007; nono commit confirmado pelo responsável: 60b33161c66bb671358938b20f375412b6e379e5.

## Objetivo
Evoluir da manipulação de páginas e anotações não destrutivas para edição de objetos e conteúdo, mantendo leitura PDF/EPUB, preferências, biblioteca e dados locais. Não se trata de replicar interfaces proprietárias. Identidade e acessibilidade aprovadas permanecem.

| etapa | escopo | critérios de aceitação |
|---|---|---|
| F5-01 | Fundação do editor: subprocesso privado, protocolo v1, prévia, edição real de um objeto em fixture conhecida, validação, cancelamento, salvar como | edição e extração corretas, página 2 intacta, original preservado, IPC restrito e runtime identificado |
| F5-02 | Edição de texto existente: seleção visual, substituição, fonte, tamanho, cor, posição; limites de fontes, caixa e transformações | seleção e alteração corretas, reabertura e extração independentes, não suportados recusados |
| F5-03 | Inserção/substituição/movimento/redimensionamento/exclusão de imagens e objetos; desfazer/refazer | preservar recursos compartilhados e outras páginas, operações reversíveis, falha sem saída corrompida |
| F5-04 | Links, cabeçalhos, rodapés, numeração, marcas-d'água, metadados, marcadores e anexos | intervalos corretos, reabertura independente, anexos seguros e sem execução automática |
| F5-05 | Comparação visual e textual de PDFs; edição de metadados e conteúdo EPUB (sem DRM) | diferenças localizadas em relatório; exportação EPUB validada e reaberta |
| F5-06 | Regressão, segurança, licenças, integridade, qualidade/desempenho; consolidação e décimo commit | relatório completo, aceite explícito dos riscos, gates não reduzidos; checkpoint Git limpo |

Rastreabilidade SRS: RF-EDT-02 M (F5-01/02), RF-EDT-03 S (F5-03), RF-EDT-04 S (F5-04), RF-EDT-05 M (F5-02/03), RF-EDT-06 S (F5-04), RF-ORG-04 S, RF-EPUB-07 C (F5-05). A classificação C permanece desejável e depende da viabilidade. Acessibilidade estrutural PDF RF-EDT-07 permanece Fase 9. OCR, digitalização e conversões permanecem Fase 6.

## Gates obrigatórios
- Nenhum PDF arbitrário será enviado ao motor nativo até comprovar confinamento real no SO (identidade restrita, arquivos e rede limitados, árvore de processos/Job Object, limites de recursos, falhas e encerramento), corpus adversarial e demais condições do SAD/ADR.
- Subprocesso, Python -I, allowlist e timeout são defesa em camadas, não equivalem a sandbox de SO. Se o gate não estiver concluído, a interface nativa permanece experimental e exclusivamente para fixtures reconhecidas. Nenhuma promessa de edição irrestrita ou comercialização.
- Não sobrescrever originais; cópias exclusivas, operações não suportadas recusadas; comparar texto, estrutura e renderização nos casos elegíveis. Não confundir texto livre sobreposto (F2) com edição de objeto.
- Dependências fixadas, inventário/licenças e SBOM ainda exigidos; não atualizar motor aprovado silenciosamente. Metas originais e riscos residuais de memória mantidos.
- Preferir trabalho offline; operação de rede opcional não incluída aqui. Testar Windows x64 e regressões no perfil isolado antes de cada homologação.
