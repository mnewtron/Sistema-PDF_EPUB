# F3-01 — Biblioteca local por referência (v0.3.0)
Status: em validação no Windows. Pré-requisito: sétimo commit F2-06 confirmado.

## Escopo
- Minha biblioteca acessível em Meu Espaço e na barra de abas, inclusive com F7/F8 recolhidos.
- Cadastro explícito do PDF ou EPUB da aba ativa. Lista nome do arquivo, formato; reabertura e remoção de referências.
- Identidade SHA-256 da revisão; referência única por conteúdo. O mesmo conteúdo reaberto manualmente de outro caminho pode atualizar a referência.
- Não copia, modifica nem exclui os originais. Remoção do catálogo preserva as marcações e preferências de EPUB.
- Se arquivo mudou, sumiu ou excede os limites, não abrir pela referência antiga. Abra manualmente a versão correta. Conteúdo diferente é outra revisão, não transferência automática de marcações.
- Limite inicial 1.000 referências, 5 abas, limites de bytes dos leitores inalterados. Sem varredura de pastas, sync, capas, metadados de autor, busca global, coleções ou anotações EPUB nesta entrega.

## Arquitetura
SQLite schema 4: nova tabela STRICT library independente de documents/annotations; migração transacional; banco v3 íntegro cria backup automático pre-v4 por VACUUM INTO antes da migração. Migrações v1/v2 mantêm seus backups existentes. Novo cadastro só a partir de lease já autorizado. A API IPC retorna ID, título, formato, data; não retorna caminho nem fingerprint. A reabertura exige ID cadastrado e origem IPC autorizada, usa caminho armazenado pelo processo principal e valida o SHA-256 antes de criar novo lease. Caminhos não absolutos, UNC/dispositivo com prefixo de barra invertida e extensões incompatíveis são rejeitados no catálogo. Unidade de rede mapeada e links do sistema de arquivos não são classificados como discos locais pela aplicação; use disco local. Sem dependências novas, sem acesso online acrescentado. O backup é de migração do banco, não um sistema completo de recuperação.

## Validação
125 testes unitários previstos (119 anteriores + 6 novos); smoke 75 (72 anteriores + 3 novos). Testes de cadastro, deduplicação, reabertura PDF/EPUB, limite de abas, autorização IPC, v3→v4, integridade e preservação dos originais. Confirmar funcionalmente no Windows, inclusive reinício real com banco persistido e tema noturno. A aceitação de memória F2-05C permanece restrita ao desenvolvimento; nenhum limite/métrica rebaixado. Não homologação comercial.
