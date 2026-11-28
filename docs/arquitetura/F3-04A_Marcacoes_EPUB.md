# F3-04A — Marcações locais EPUB (MarcialReader v0.3.0)

## Escopo
Primeira parte da F3-04. Marca-texto, sublinhado e tachado em EPUB refluível 2/3, cinco cores, seleção por texto, comentários e etiquetas associados, filtro no livro, navegação ao trecho e exclusão individual confirmada. O botão Marcações no rodapé abre o painel mesmo com F7/F8 recolhidos; F7 recolhe/restaura painéis, F8 recolhe/restaura ferramentas. As marcações PDF e o Caderno existente permanecem inalterados. F3-04B dará continuidade à integração no Caderno e às exportações de estudo (não altera EPUB original). F3-04 continua pendente até validação de ambas.

## Dados e proteção
- EPUB carregado pelo pipeline já validado: DOM reconstruído e sem conteúdo ativo. Nenhuma escrita no arquivo do livro.
- Identidade por SHA-256 dos bytes, concedida pelo processo principal após abertura de arquivo. Localizador contém índice do capítulo (zero-based), início/fim em UTF-16 no texto do DOM reconstruído, e citação literal. Não depende da página virtual, nem de coordenadas da tela; não é CFI interoperável.
- CSS Custom Highlight API e Range: não introduz elementos no texto, preserva seleção e refluxo, resolve apenas quando a citação é idêntica; grupos por tipo/cor e limpeza na troca de aba/capítulo. Uma marca incompatível é conservada, não deslocada silenciosamente.
- Persistência no SQLite local schema 4 (chave epub.marks.v1.SHA256, mutação síncrona e atômica); sem migração, nova dependência, cópia do livro ou acesso a rede. Validação estrita do payload e escopo de concessão EPUB ativa no IPC. A proteção anterior de PDF é mantida.
- Limites: 500 marcações por revisão de EPUB, 8.000 caracteres UTF-16 por trecho, 4.000 por comentário e 120 por etiqueta; seleção dentro de um capítulo; capítulo até 999; não há sincronização ou transferência automática quando os bytes do livro mudam. A exatidão depende da reconstrução determinística do texto pelo pipeline atual.
- A interface exibe o total de marcações de cada livro e permite filtrar por trecho, comentário, etiqueta e capítulo. Os comentários são associados a destaques existentes; notas sem seleção e marcadores de página não fazem parte desta subentrega.
- Riscos anteriores de memória e compatibilidade permanecem; validar livros reais e a legibilidade visual no Windows. Nenhuma certificação de conformidade ou homologação comercial.

## Gate
Check, testes unitários e integrados e build, seguida de validação Windows. Testar três ferramentas, cinco cores, acentuação e seleção entre elementos, alteração de fonte/papel/margens/entrelinhas, múltiplos capítulos e livros, reabrir o mesmo arquivo, edição/exclusão, F7/F8, referências e PDF preservados, offline. Não criar commit até consolidar Fase 3.
