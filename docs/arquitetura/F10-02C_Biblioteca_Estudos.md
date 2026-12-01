# F10-02C — Biblioteca, histórico e Caderno de Estudos

Versão do aplicativo 0.9.0; revisão documental 1.27; 14º checkpoint
74d9868dea25388adc2d52200862153cc8f01142. Em validação Windows.

## Incremento
- A biblioteca combina coleção/favoritos, pesquisa por todos os termos (sem exigir
  ordem ou acentos), formato PDF/EPUB e existência de posição no histórico.
- Ordenação por nome natural do arquivo crescente/decrescente, cadastro recente e
  última leitura. A ordem anterior permanece padrão. Posição não equivale a
  leitura concluída: a última página pode ter sido acessada diretamente.
- Limpar filtros volta a todos os documentos e à ordem original; não apaga dados.
  Catálogo indisponível desativa filtros que dependem dele e não classifica
  documentos como sem posição indevidamente. Paginação de 12 e metadados preservados.
- Histórico: texto e formato, contagem dos resultados, cinco itens inicialmente,
  retomada original. Limpeza efetiva exige confirmação e afeta todos os recentes.
- Caderno: filtro de fonte, somente marcações com comentário, ordenação por posição
  e rótulos PDF/página ou EPUB/seção. A ordenação é aplicada antes do agrupamento.
  A exportação utiliza o mesmo conjunto filtrado no processo principal e a ordem
  selecionada, independentemente da apresentação por grupos ou do limite visual.
- Campos opcionais novos em NotebookFilter validados por lista de valores e tipos;
  chamadas antigas continuam aceitas; mesma autorização IPC, sem novas permissões.
- Nenhuma alteração de esquema, runtime, lock, arquivo original, ou armazenamento
  extra. Limites anteriores: 100 recentes, 12 capas por consulta e 2.000 marcações
  por consulta; sem indexação externa ou IA sobre documentos pessoais.
- Caderno de documentos fechados permanece consultável e exportável; para ir à
  marcação é necessário reabrir a revisão original. Não são implementados nesta
  entrega sincronização, edição global de marcas fechadas, etiquetas de documentos
  ou nova estrutura permanente de materiais IA.
- Matriz F10-01/F9-05 preservada: não promove requisitos totais sem evidência.
  Distribuição pública bloqueada. Sem commit até consolidação autorizada.

## Evidência
Local: TypeScript, 605 testes unitários (12 novos), build.
Windows pendente: 258 integrados esperados (6 novos), teste manual e integridade.
