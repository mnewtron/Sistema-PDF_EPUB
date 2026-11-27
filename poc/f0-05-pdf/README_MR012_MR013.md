# MR-012 e MR-013 — Leitor PDF experimental

Atualização cumulativa da PoC 0.0.1 (inclui MR-001). Não altera o package.json, lockfile, dependências, leitor EPUB, editor PDF nem corpus POC-05A.

- Abrir PDF, botão + nas abas ou Ctrl+O abre um PDF por seleção em nova aba. Cada aba guarda página e zoom durante a sessão. Clique no título para alternar; × fecha somente aquela aba. Ao fechar a ativa, seleciona a próxima ou a anterior. A última aba fechada volta à tela inicial. Cancelar/erro de abertura não elimina abas anteriores.
- Renderiza somente a aba ativa; cancela a renderização anterior e destrói a tarefa PDF.js ao fechar a aba. Limites experimentais: cinco abas, 100 MiB por arquivo e 150 MiB agregados dos arquivos já abertos (não é limite de RAM; a próxima leitura pode alocar temporariamente mais). Zoom 50–200%, passo 25%. Não restaura abas entre sessões nem a posição de rolagem dentro da página ao alternar. Não há seleção múltipla em um único diálogo.
- MR-013 reutiliza o módulo MR-003 com arquivo local last-pdf-directory.json no perfil Electron do leitor PDF. Registra o diretório de um PDF selecionado, inclusive se a leitura posterior falhar. Cancelar não altera a preferência; pasta inexistente usa Documentos ou padrão do sistema. Preferência independente do EPUB. Não armazena conteúdo nem nome do documento nessa preferência.
- Preserva controles de segurança do código anterior; bloqueia abertura IPC concorrente. Não é uma auditoria de segurança.

## Validação

No diretório `poc/f0-05-pdf`, com as dependências anteriores instaladas:

```powershell
npm.cmd run check
node --experimental-strip-types --test tests/pdf-tabs.test.mjs tests/directory-preference.test.cjs tests/open-dialog.test.cjs
npm.cmd run build
npm.cmd start
```

20 testes de Node: 10 de estado das abas, 7 de preferência do diretório e 3 do processo principal com Electron simulado. Todos passaram localmente (Node 22); tipagem isolada do modelo TS e transpilação sintática do TSX passaram. Não houve compilação completa com dependências reais nem execução gráfica Electron local. Validação Windows pendente.

Use PDFs sintéticos: abra 100, 500 e 1000 páginas, ajuste página/zoom independentemente e alterne. Feche aba inativa/ativa/última. Cancele abertura, abra arquivo inválido, confira que as outras abas permanecem. Teste Ctrl+O, Ctrl+Scroll, tema, leitura offline, limite de cinco abas. Abra PDFs de duas pastas, reabra o seletor após cancelar e reiniciar. Teste apenas cópias e arquivos confiáveis.
