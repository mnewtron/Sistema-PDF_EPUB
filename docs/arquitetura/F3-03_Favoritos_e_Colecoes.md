# F3-03 — Favoritos e coleções
Versão 0.3.0 — em validação.

## Escopo
- Cartões PDF/EPUB: estrela para marcar/desmarcar favorito; área expandível Coleções para adicionar/remover de cada coleção.
- Filtro Todos, Favoritos e coleções individuais, contagens e paginação de 12 itens preservadas.
- Criar coleção, renomear e excluir com confirmação explícita; coleção vazia permitida; exclusão elimina apenas os vínculos da coleção, não referências nem favoritos.
- Um documento pode participar de várias coleções. Recadastrar a mesma revisão (mesmo ID) preserva organização. Excluir referência da biblioteca limpa seus vínculos/favorito/metadados, não arquivos, marcações, preferências nem as coleções existentes.
- Persistência SQLite offline; não movimenta, copia nem modifica PDF/EPUB. Não cria pastas físicas, não consulta rede, não introduz dependências.
- Escopo futuro: busca em biblioteca, histórico, progresso, anotações EPUB, recuperação e qualidade.

## Arquitetura e limites
Schema 4 mantido: chave única library.organization.v1 na tabela preferences, armazenada atomicamente em uma instrução SQL e validada a cada leitura. Operações síncronas no main, sem concorrência entre leitura e gravação dessa operação. Remoção do catálogo limpa organização e metadados dentro da transação existente. IDs UUID de coleções e referências; renderer não recebe caminhos nem fingerprints. IPC só pela origem autorizada e operações explicitamente validadas. Rejeita referência inexistente, tipo/payload divergente, coleções duplicadas e nomes vazios ou de controle; nomes normalizados NFC, espaços e caixa para comparação. Limites 100 coleções, 10 associações por documento, 80 caracteres por nome, 1.000 referências; filtros não carregam todos os arquivos nem todas as capas. Coleções ficam em ordem de criação; caixa e acentos do nome são mantidos. Nenhum novo schema, sem nova migração.
Testes: 143 unitários e 81 integrados previstos. Persistência em banco temporário reaberto, criação/renomeação/exclusão, limites, vínculos múltiplos, autorização IPC, integridade e preservação dos arquivos. Validação Windows pendente.
