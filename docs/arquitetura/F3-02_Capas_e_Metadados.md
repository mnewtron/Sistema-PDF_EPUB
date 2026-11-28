# F3-02 — Capas e metadados locais
Versão de desenvolvimento 0.3.0 — em validação.

## Escopo
Minha biblioteca apresenta cartões responsivos com miniatura, título incorporado (ou nome do arquivo), autor (ou indicação não informado), extensão, nome original e metadados disponíveis em seção expansível. PDF: primeira página, Title, Author, Subject e CreationDate do dicionário de informações. EPUB 2/3: título, criador principal, editora, data, idioma e capa declarada no pacote. Arquivos sem metadados ou com capa ausente/incompatível exibem substituto visual; não inventar títulos, autores ou datas. Data no arquivo é apresentada como metadado, não necessariamente data de publicação.

Cadastro explícito do documento aberto. Para enriquecer registros da F3-01, abra o documento e clique Adicionar / atualizar documento atual. A identidade SHA-256 mantém uma referência, com capa e metadados atualizados quando disponíveis. Reabertura, remoção de referência e limite de abas preservados. Nenhuma alteração em originais, marcações, preferências, modos de ajuste ou histórico. Sem varredura de arquivos, acesso à rede, busca de capas na Internet, edição de metadados dos arquivos ou dependências novas. Favoritos, coleções e pesquisa global são fases posteriores.

## Limites e segurança
- PDF: miniatura da primeira página, canvas até 160 × 220, renderização com limites e cancelamento em timeout; não retém canvas após geração. EPUB: lê somente capa raster PNG/JPEG declarada localmente, entrada até 2 MiB e dimensões máximas 4096 por lado e 4.194.304 pixels; outros tipos/capas excessivas recebem substituto.
- Capa PNG gerada no renderer, data URI limitada a 96 KiB (inclui base64). Serviço valida prefixo, base64 canônico, assinatura e dimensões/IHDR/IEND; não aceita URL externa, SVG ou HTML como capa. Exibição de texto por React, sem HTML executável. Limites são mitigação, não prova de segurança contra todos os arquivos hostis.
- Metadados opcionais em preferences (`library.meta.<id>`); schema 4 mantido. Cadastro e metadados em transação, campos vazios em atualização não apagam informações válidas anteriores. Remover referência apaga apenas metadados desta referência, sem mexer em estudo ou preferências de leitura.
- Serviço retorna dados leves em lote separado, máximo 12 registros por solicitação; listagem de referências sem imagens. Paginação visual de 12 cartões; teto 1.000 referências mantido. Sem carregar todos os arquivos ao abrir biblioteca. Capa armazenada no SQLite, no máximo ~96 KiB por item, sem imagem em arquivo externo.
- IPC só em origem autorizada; cadastro por lease válido; nenhuma API expõe fingerprint ou caminho original dos arquivos. Livro já aberto mantém capa reduzida em memória até fechar aba. Metadados são dados fornecidos pelo documento, não verificação independente de autoria.
- Não há nova migração de schema nem dependências; riscos de memória registrados continuam, medição posterior F3-06.

## Testes
136 unitários (130 anteriores + 6). 78 integrados previstos (76 anteriores + 2), incluindo PDF com metadados, EPUB 2 e 3 com capas declaradas, fallback, reabertura e originais preservados. Fixtures sintéticas incluídas; não contêm documentos pessoais. Windows real pendente.
