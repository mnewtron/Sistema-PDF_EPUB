# MR-019 — Área de leitura ampliada (PDF)

Requer MR-018C instalada. Pacote incremental, sem dependências novas nem alteração de package.json/lock; EPUB e editor não são afetados.

## Recursos
- F7 ou botão F7 na faixa de abas: recolhe/mostra Meu Espaço.
- F8 ou botão F8 na faixa de abas: oculta/mostra cabeçalho e ferramentas juntos. Abas, botão +, rodapé e área de leitura permanecem.
- Expandir/Compactar no cabeçalho: tamanho normal/compacto. Começa compacto, salvo se houver preferência persistida. F8 conserva tamanho anterior.
- Quando as barras estão ocultas, os botões ‹ e › no rodapé permitem navegar. Ctrl+O e Ctrl+roda continuam disponíveis. Os três controles de layout são independentes e persistem entre sessões. A alteração de layout não reinicia o render nem muda o zoom.
- Usa as mesmas cores dos temas claro/noturno. Não altera PDFs.

## Instalação
Feche o leitor PDF e extraia este ZIP na raiz Sistema-PDF-EPUB, permitindo substituição dos arquivos incluídos. No PowerShell, em poc/f0-05-pdf:
```powershell
npm.cmd run check
node --experimental-strip-types --test tests/pdf-tabs.test.mjs tests/directory-preference.test.cjs tests/open-dialog.test.cjs tests/diagnostico-mr018.test.cjs tests/pdf-render.test.mjs tests/pdf-layout.test.mjs
npm.cmd run build
```
Esperados 59 testes. Inicie com diagnóstico MR018 ativo como em MR-018C; rodapé MR-019.

## Validação Windows
- Ao abrir, cabeçalho e ferramentas compactos. Expandir e Compactar mudam a altura; os botões continuam acessíveis.
- F7 e botão alternam Meu Espaço, F8 e botão alternam barras superiores; independentes. Manter tecla pressionada não alterna continuamente. Ctrl+O e Ctrl+roda mantidos.
- Com as barras ocultas, abas e botão + acessíveis; usar ‹/› no rodapé; alternar e fechar abas sem alterar página/zoom das demais.
- Preferências sobrevivem ao reiniciar; F8 retorna ao último tamanho da barra. Claro/noturno e menu contextual funcionam.
- Repita abertura de cinco PDFs, fechamento total e reabertura; confirme ausência de tela em branco. Envie novo log e relatório. Não fazer commit até completar validações.

## Evidência local
59 testes automatizados, TypeScript e build Vite aprovados. Regressão MR-018C e MR-019 com React real e DOM simulado aprovadas. Teste opcional tests/mr019-browser-smoke.py aprovado com Chromium 158 e build real, PDF.js e fixture reais, IPC simulado. Requer Python Playwright e Chromium separados, não é dependência do aplicativo. Electron/Windows real ainda precisa do reteste. Log Windows anterior registrou 16 PDFs lidos e zero erros de console, mas os cinco ciclos completos não foram confirmados.
