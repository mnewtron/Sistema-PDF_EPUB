# MR-014 — Seleção múltipla de PDFs

Atualização incremental sobre MR-012/013. Substitui a abertura individual descrita no README anterior. Sem novas dependências. O seletor nativo utiliza `openFile` e `multiSelections` (https://www.electronjs.org/docs/latest/api/dialog).

- Ctrl+clique seleciona arquivos não contíguos; Shift+clique seleciona intervalo; Ctrl+A seleciona todos no seletor. Cada PDF válido abre em sua própria aba, na ordem retornada pelo diálogo; o último aberto fica ativo.
- Preserva documentos anteriores, páginas e zoom. Cancelamento não muda o diretório. Registra a pasta do primeiro caminho selecionado, mesmo se a leitura for rejeitada posteriormente. Não armazena nome do arquivo nessa preferência.
- Limites experimentais mantidos: 5 abas, 100 MiB/arquivo, 150 MiB agregados de arquivos. Se selecionar mais arquivos que vagas disponíveis, rejeita o lote inteiro antes de carregar os arquivos. Se um arquivo for inválido, exceder o orçamento de bytes ou falhar ao carregar no PDF.js, apresenta mensagem e tenta os demais dentro dos limites. O orçamento de bytes do lote é conservador: um arquivo que passe a validação de cabeçalho mas falhe no PDF.js ainda consome orçamento nesse lote. Não é limite de RAM. O processo principal limita cada lote; o modelo do renderer controla o total das abas. Não constitui auditoria de segurança.
- Apenas a aba ativa é renderizada. Arquivos são lidos no processo principal e carregados sequencialmente no PDF.js. Nenhum arquivo é gravado. Não há deduplicação entre lotes nem restauração de abas após reiniciar.

## Validação Windows

No diretório `poc/f0-05-pdf`, com as dependências já instaladas:

```powershell
npm.cmd run check
node --experimental-strip-types --test tests/pdf-tabs.test.mjs tests/directory-preference.test.cjs tests/open-dialog.test.cjs
npm.cmd run build
npm.cmd start
```

Esperado: 26 testes (10 modelo de abas + 7 preferência + 9 IPC/seletor simulado). Testar seleção de três PDFs no corpus POC-05A e abrir mais dois PDFs sintéticos de outras pastas, por exemplo os dois documentos de teste do editor. Confirmar cinco abas, troca de página e zoom, cancelamento, diretório após reiniciar e rejeição de seleção acima do número de vagas. Testar também um PDF inválido junto a um válido. Evitar documentos pessoais ou desconhecidos. Teste de RAM fica em POC-05B.

## Evidência local

26 testes Node 22 passaram. Sintaxe JS/TSX e tipagem isolada do modelo verificadas. Os testes de seletor utilizam Electron simulado, não uma janela nativa. Não houve instalação das dependências nem compilação ou execução integrada Electron/PDF.js neste ambiente. Validação Windows pendente.
