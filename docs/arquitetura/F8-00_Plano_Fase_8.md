# F8-00 — Plano de desenvolvimento da Fase 8
29/11/2026 (Manaus) | MarcialReader v0.8.0 | Base: 12º checkpoint 8df5455787d9cb3f5209b3f30e67690da042f29a.
Fonte: SRS-001 v1.0, seção 07, RF-AI-01–05, e seção 09 (IA opcional, referências e privacidade). SHA-256 do DOCX de referência: 4d04d95729650c34dd5211ebf844d15cf15e7928b1612435e74ef5fe5955b626.
Plano granular proposto, não altera o SRS nem equivale à homologação de requisitos.

| Etapa | Entrega incremental | Requisitos |
|---|---|---|
| F8-01 | Contrato de provedor, diagnóstico de recursos, escopo explícito e recuperação lexical em corpus textual sintético, sem modelo instalado | RF-AI-01/04/05 parcial |
| F8-02 | Prova de motor local, modelos fixados e inventário de procedência/licenças; embeddings e pesquisa semântica, referências, rejeição de entrada inadequada | RF-AI-01/05 |
| F8-03 | Conversa com documentos e respostas fundamentadas, resumo, tradução, explicação e extração estruturada; revisão/cópia/exportação | RF-AI-01/02 |
| F8-04 | Questões, flashcards e mapas mentais editáveis/exportáveis com referências | RF-AI-03 |
| F8-05 | Índice de múltiplos documentos, exclusão, isolamento e consentimento granular para eventual provedor externo separado (sem conexão automática); gates de privacidade | RF-AI-04/05 |
| F8-06 | Qualidade, citações, ausência de resposta, privacidade, desempenho, regressão, riscos e 13º checkpoint | Todos |

Não liberar motor nativo/processamento arbitrário sem isolamento, limitação de processos/RAM/CPU, revisão de licenças e corpus adversarial. Seleção e aquisição de modelo serão avaliação separada; nenhum modelo ou provedor externo é instalado ou ativado nesta entrega. Sem envio, telemetria, armazenamento de prompts nem integração externa automática. Documentos protegidos não podem ser extraídos sob nova funcionalidade. A meta de memória vazia de 250 MiB continua não atingida (378,31 MiB F7-06); não carregar modelo em startup. Confirmar recursos e tempos no Windows; não inferir capacidade de inferência apenas da RAM total. Fases 0–7 preservadas. Sem commit administrativo; 13º checkpoint somente após homologação e aceite de riscos.
