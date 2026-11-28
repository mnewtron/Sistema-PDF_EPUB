# F4-04 — Manipulação avançada de documentos PDF

MarcialReader v0.4.0 · revisão 0.77 · 28/11/2026 · em homologação

## Escopo

O organizador passa a aceitar um plano de páginas com identificador de origem,
página original (base 1) e rotação relativa. Exclui e duplica a página selecionada,
extrai posições na ordem indicada, divide em duas partes e insere ou une páginas
de outros PDFs abertos. Reordenação, arrastar, rotação e orientação anteriores
permanecem. O seletor de origem contém os demais PDFs já abertos (até quatro).
A extração e a divisão usam posições do plano atual. A inserção usa números de
página da origem escolhida. Ex.: 3,1-2 extrai na ordem 3,1,2. Intervalos
descendentes, sobrepostos, repetidos, vazios e fora do documento são rejeitados.

## Implementação e segurança

- Operações só modificam o plano temporário. Não excluem nem sobrescrevem os originais.
- Motor PDF.js nativo: o plano é agrupado por origem e nível de repetição, com índices
  densos de destino. O worker específico é gerado do PDF.js fixado e usa rotação relativa
  sem deformar o conteúdo. Nenhuma nova dependência, permissão IPC ou migração SQLite.
- Antes de salvar, reabre cada saída com o worker convencional e verifica quantidade,
  rotação, geometria, texto extraído, assinatura simplificada das anotações incorporadas,
  destinos do sumário preservados e renderização reduzida de todas as páginas. Divergência
  bloqueia o salvamento. A checagem não equivale a certificação estrutural de todos os PDFs.
- PDFs protegidos, assinados, com formulários, scripts ou anexos são bloqueados. Metadados
  gerais, links internos complexos, tags de acessibilidade, conformidade PDF/A e outros
  recursos avançados não são integralmente verificados nem garantidos nesta etapa.
- Marcações mantidas no banco local continuam vinculadas aos originais e não são
  automaticamente migradas para as cópias.
- Publicação exclusiva pelo seletor de salvamento existente. A divisão valida as duas
  partes antes de abrir dois seletores independentes; usar nomes distintos. Se cancelar
  o segundo, a primeira cópia permanece e é identificada na mensagem.
- Até 500 páginas por origem e plano; até cinco abas totais; 100 MiB no conjunto de
  arquivos de origem utilizados e 100 MiB no conjunto de saídas; teto adicional de
  100 MiB de material de outras origens repetido entre grupos e 20 grupos por operação.
  Prazo de 180 segundos por PDF gerado. Limites provisórios de segurança da etapa;
  metas originais não alteradas. Documentos complexos podem ser recusados por divergência.

## Gate

Homologação Windows: TypeScript, 199 testes unitários, 106 testes integrados,
3 testes Python e build; roteiro funcional em ROTEIRO.txt. F4-04 só estará concluída
após retorno do responsável. F4-05 trata recorte, otimização e compactação.
Não criar commit nesta etapa; consolidar apenas em F4-06.
