# MR-015 — Menu contextual das abas PDF

Pré-requisito: MR-014 aplicada e validada. Sem dependências novas. Feche a aplicação e faça backup de alterações manuais antes de extrair o ZIP na raiz do projeto.

Na pasta `poc/f0-05-pdf`, execute, separadamente:

```powershell
npm.cmd run check
node --experimental-strip-types --test tests/pdf-tabs.test.mjs tests/directory-preference.test.cjs tests/open-dialog.test.cjs
npm.cmd run build
npm.cmd start
```

Esperado: 34 testes aprovados. Clique com o botão direito em qualquer aba. Fechar esta aba remove apenas a clicada; Fechar outras abas mantém a clicada e a ativa; Fechar todas as abas retorna à tela inicial. Com uma única aba, Fechar outras abas fica desabilitado. Esc ou clique fora fecha o menu sem alterar documentos. Shift+F10 na aba também abre o menu.

Teste com três PDFs e páginas/zooms diferentes, inclusive clicando numa aba inativa. Reabra documentos após fechar todas. Confirme temas e seleção múltipla. Limites anteriores mantidos.

Validação local: 34/34 testes Node, tipagem isolada do modelo e transpilação sintática TSX. Não houve execução integrada Electron/PDF.js nem compilação completa. A validação gráfica e de memória depende do Windows.
