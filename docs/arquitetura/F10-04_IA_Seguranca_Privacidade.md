# F10-04 — Inteligência artificial, segurança e privacidade
MarcialReader 0.9.0, revisão documental 1.30. F10-03 homologada conforme retorno do responsável: 631 unitários, 269 integrados e critérios funcionais. Métricas Windows não informadas; metas de RAM e tempos continuam sem comprovação quantitativa.

## Consulta fundamentada de documentos reais
Dentro de Ferramentas > IA local > Indexação e privacidade, o usuário autoriza individualmente PDFs e EPUBs abertos, indexa, seleciona o escopo, informa termos e concede autorização adicional de consulta. A resposta é estritamente extrativa: cita até três trechos do índice normalizado (máximo mil caracteres por trecho) que contenham todos os termos úteis, com título e página/seção. Não combina fatos, não gera texto livre, não confirma veracidade nem implica que uma pergunta foi respondida. Sem evidência suficiente, nenhum trecho é exibido. Indica cobertura parcial inclusive quando não há resultados. A pesquisa lexical F8-05 permanece disponível. Não é RAG generativo universal nem verificação semântica de fatos.

## Modelo de ameaça e privacidade
- Textos são dados não confiáveis, renderizados como texto React, nunca HTML ativo, instruções de sistema, comandos, argumentos de processo ou ferramentas. Até instruções hostis podem aparecer como citações; o usuário deve verificar a fonte. Não há garantia de detectar toda instrução maliciosa.
- Não há novo IPC, rede, persistência de consultas ou envio de conteúdo real a motores nativos; a inferência semântica/generativa anterior permanece restrita a corpus fixo. Testes de IPC verificam rejeição de campos arbitrários. Isso não substitui auditoria independente.
- Autorização de indexação por documento e escopo explícito; confirmação de consulta de uso único. Mudança de consulta/escopo, revogação, exclusão ou encerramento descartam evidência e consentimento. Mudança de documentos cancela operação e impede lote obsoleto de continuar. Cache em memória não é limpeza forense de RAM.
- Documentos protegidos ou não verificados inelegíveis; limites anteriores de 5 documentos, 40 seções, 60 mil caracteres/documento, 6 mil/seção, 20 segundos de indexação. Nenhum acesso arbitrário ao sistema de arquivos.

## Evidências e gates
13 novos unitários e 5 novos integrados (644 e 274 previstos). Roteiro exige regressão IA semântica e 36 inferências sintéticas reais no Windows. Nenhuma alteração de runtime, modelo, lock, SQLite, permissões ou provedor externo. Gates de F9-05 e distribuição pública permanecem bloqueados. Não cria commit. Riscos: extração e cobertura incompletas; correspondência lexical não é comprovação de verdade; teste de controles não prova segurança universal; geração sobre documentos reais adiada até revisão própria.
