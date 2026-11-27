# POC-05B.2 / SEC-002 — isolamento e segurança comportamental

Requer leitor PDF MR-019 e EPUB MR-017 com SEC-001 validados e seus builds existentes. MR-016A está concluída. Esta entrega inclui apenas coletor de testes e documentação; não altera aplicativos, package.json, package-lock.json ou dependências.

## Execução Windows
Feche ambos os leitores. Extraia o ZIP na raiz Sistema-PDF-EPUB. Abra Windows PowerShell normal e execute:

```powershell
$Projeto = Join-Path $env:USERPROFILE "Projetos\Sistema-PDF-EPUB"
Set-Location "$Projeto\poc\f0-07-quality"
$Python = "$Projeto\poc\f0-06-pdf-edit\.venv\Scripts\python.exe"
& $Python -m unittest discover -s tests -v
& $Python seguranca_05b2.py
```

23 testes Python esperados (18 anteriores + 5 novos). O coletor iniciará e fechará automaticamente janelas dos leitores. Não interaja com as janelas durante a coleta. Não precisa desconectar a internet: todos os testes de rede usam somente servidor HTTP temporário em 127.0.0.1. Não consulta serviços externos nem instala pacotes. Se preferir, pode desconectar a internet antes de iniciar. Não execute npm audit ou npm install para este teste.

O coletor cria perfis temporários separados e fixtures sintéticas (aproximadamente 151 MiB máximos de tamanho lógico em disco), testa os limites antes que o arquivo seja lido e encerra os processos. O diálogo nativo é simulado com caminhos de fixtures conhecidos; código real do main, preload, Electron, PDF.js, EPUB.js e build permanece inalterado. É um executável de teste, não deve ser incluído no instalador comercial. Não utiliza malware e não abre livros/documentos pessoais. O EPUB de teste tem apenas marcadores de execução inofensivos; não executar ou extrair o ZIP de traversal manualmente.

## Resultado esperado
- PDF: 19 controles
- EPUB: 17 controles
- 36 controles no total
- completo e aprovado true no JSON
- arquivo saida/seguranca_05b2_*.json

Se um teste falhar, não execute correções ou reinstalações por conta própria. Envie o JSON mesmo se incompleto. Revise mensagens de erro antes de compartilhar, pois podem conter caminhos locais. Não fazer commit ainda.

## Escopo e limitações
Validação local em Electron 45.5.0/Chromium 156.0.8078.109 Linux headless: 36/36 controles; Python 23/23. Os testes usam o main real e um seletor simulado, e o controle positivo verifica se HTTP loopback funciona fora da política do leitor. O teste de IPC utiliza outra janela não autorizada, não tenta falsificar IPC de subframe da mesma janela. Permissões testadas: notificações. Rede: HTTP loopback. Conteúdo ativo EPUB: fixture sintética com scripts/eventos/forms/frame e javascript: href. Não prova proteção contra documentos arbitrários ou vulnerabilidades de dependências. Licenças, camadas nativas, execução Python isolada, teste de todos os tipos de permissão, outros protocolos de rede e auditoria integral permanecem pendentes. Não é certificação de segurança.

O coletor permite repetir só um leitor com --leitor pdf ou --leitor epub. A aprovação geral exige ambos na execução padrão. Cada processo tem timeout de 240 segundos, e o relatório é escrito ao final de cada leitor.
