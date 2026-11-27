# ADR-008 — SQLite integrado e dados de estudo locais
27/11/2026 | Decisão candidata validada em Linux; reteste Windows pendente.

## Decisão
Usar DatabaseSync de node:sqlite, disponível no Node 24.22.3 do Electron 45.5.0 observado no ambiente de teste (SQLite 3.54.1). Elimina dependência de addon externo, compilação ABI e Python global para preferências. A versão do SQLite privado do editor permanece independente.

Serviço único no main, queries parametrizadas, migração schema v1 em transação, foreign keys ON, trusted_schema OFF, sem carregamento de extensões, timeout de lock 3 s e quick_check, WAL e synchronous FULL em banco local. O banco normal fica em userData/marcialreader.sqlite; smoke usa :memory: e partição temporária. A criação inicial importa preferências de F1-02 uma única vez; localStorage antigo não é apagado. Preferências via somente loadPreferences e savePreferences, origem/frame/remetente exatos, schema estrito, sem paths, SQL genérico ou API de anotação no renderer. Não iniciar duas instâncias normais sobre o mesmo perfil.

## Alternativas
SQLite por addon nativo de terceiros (ABI, compilação, pacote adicional), Python/SQLite (acoplamento a runtime auxiliar), somente JSON/localStorage (limitado para relações e consultas). Seleção condicionada ao suporte Windows e medição; operações grandes, indexação/busca, backup/restore e exportações extensas deverão migrar para execução não bloqueante adequada antes da produção.

## Modelo
preferences(key,value); documents(id,fingerprint,title,format,created_at); annotations(id,doc_id,type,color,page,anchor,quote,note,tag,y,x,created_at). Relação documento -> anotações e índice doc/page/y/x/id. Fingerprint único por revisão; ID local opaco. Retângulos normalizados limitados a uma página, 64 retângulos por item, quote até 8000 caracteres, 500 resultados por consulta nesta prova, erro em excesso em vez de truncamento. Não são limites de produto.

Serviço de estudo registra documentos sintéticos por conteúdo, cria/lista/filtra/exclui marcações e gera texto simples agrupado por documento em memória. Somente main/testes. Nenhum PDF real é aberto, modificado ou persistido, nem arquivo de exportação gravado. Falha ao carregar banco rejeita inicialização; impedir reset silencioso. Futura rotina de backup, restauração/corrupção, desempenho/quotas, criptografia opcional e política de dados ainda pendentes; banco e notas não criptografados nesta prova.

## Evidência e gate
33 testes Node e 15 controles Electron real no ambiente Linux, SQLite 3.54.1 observado, migração de preferências em três execuções isoladas com bypass de instância única somente na instrumentação (sandbox Linux impediu socket de singleton; código entregue mantém a proteção). A proteção de instância única e persistência em Windows precisam de validação. Inventário/avisos do pacote final continuam gates SAD R05/R06.
