# F8-03B — Estudo com inteligência artificial local
29/11/2026 (Manaus) | MarcialReader v0.8.0 | revisão 1.09 em validação.

Pré-requisito: F8-03A homologada no Windows; autorização de avanço recebida. A comprovação é declarada pelo responsável na aplicação do pacote, não inventada a partir da autorização. F8-03 permanece em validação até homologação B.

## Escopo
Usa Qwen2.5-0.5B-Instruct Q4_K_M/llama.cpp b9354 instalado em F8-03A; sem novos pesos, dependências, schema SQLite ou provedor externo. O modelo pequeno apresentou erros em experimentos livres; o estudo é deliberadamente restrito a quatro trechos sintéticos e 21 atividades validadas (17 combinações de fonte/operação). Não é RAG livre, nem tradução geral ou processamento pessoal.

- Conversa fundamentada: seleção explícita de um trecho, duas perguntas distintas por trecho (incluindo exemplos de completar frase), variantes textuais reconhecidas, até seis interações voláteis. A pergunta é roteada por comparação normalizada para tarefa canônica; texto digitado nunca entra no processo nativo. Não há memória semântica de conversa nem inferência de contexto além do trecho selecionado.
- Resumo: três trechos; tradução PT-EN da primeira frase: três trechos; explicação: três trechos; extração: quatro trechos, campo rotulado com valor gerado. Combinações não testadas ficam indisponíveis.
- Cada resposta é efetivamente gerada, comparada a um padrão específico conferido e rejeitada se incompleta, divergente ou fora do escopo. Nenhuma substituição de resposta. Fonte associada pela aplicação; tradução cita a frase realmente traduzida. Não é prova generalizável de qualidade.
- Perguntas desconhecidas não iniciam inferência e apresentam ausência de evidência. Histórico até seis turnos, limpo ao mudar de trecho ou fechar. Sem persistência automática, consultas pessoais, logs de conteúdo ou envio de dados. Não digitar dados pessoais.
- Revisão explícita da última resposta antes de cópia/exportação TXT (UTF-8, fonte e texto original). Cópia é ação consciente para área de transferência; exportação é ação consciente para novo arquivo fora do projeto, sem sobrescrita, cancelável. Não salva histórico inteiro.
- IPC de frame autorizado, enumeração de operações, limite 180 caracteres, sem caminhos/controladores arbitrários. Motor compartilhado com F8-03A, concorrência com motor semântico bloqueada, mesmos hashes e 90 s, CPU 4 threads/contexto 512/64 tokens (A permanece 24). Não é sandbox do SO nem limite rígido de memória. Riscos nativos anteriores permanecem.
- MR-041 menus responsivos continua Fase 9. Nenhum commit. Próxima etapa após homologação: F8-04 (questões, flashcards, mapas mentais). F8-05 tratará indexação consentida, privacidade e exclusão; processamento arbitrário exige gates adicionais.

Esperado Windows: 485 unitários, 75 Python, 209 integrados, 3 inferências anteriores e 21 novas. TypeScript/build/inventários preservados.

### Correção R3 — explicação da fotossíntese
Diagnóstico Windows: 20/21 atividades, UTF-8 íntegro; explain-0 divergiu, dizendo que plantas transformam luz em açúcar. Rejeição correta. A instrução agora orienta completar uma frase curta sobre a finalidade da luz. Somente três formulações curtas revisadas são aceitas para esta atividade fixa, mantendo a resposta real, a referência, os demais critérios, o corpus e a exigência de finalização do motor. As outras 20 atividades permanecem inalteradas. Teste real percorre o conjunto inteiro e falha se houver qualquer rejeição. Revisão 1.09, sem commit. Esperados 493 unitários, 75 Python, 209 integrados e 24 inferências reais.
