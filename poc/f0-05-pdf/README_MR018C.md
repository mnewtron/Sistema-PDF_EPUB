# MarcialReader — MR-018C, correção da reabertura de abas

Requer os patches MR-018A e MR-018B já aplicados ao leitor PDF. Em 27/11/2026 o log do Windows registrou cinco NotFoundError de removeChild após nova abertura. A versão anterior foi reproduzida em React 19.3.1/DOM jsdom com IPC/PDF.js simulados: ao fechar a última aba, o cleanup de renderização apagava os cinco filhos do cartão inicial. A atualização usa chaves distintas para leitor/início e canvas gerenciado pelo React; não apaga filhos do DOM manualmente. O cancelamento de render antigo não modifica outros canvas. Não altera dependências, lock, segurança, documentos originais ou os outros leitores.

## Instalação
1. Encerrar o leitor PDF. Extrair o ZIP na raiz Sistema-PDF-EPUB, substituindo os arquivos correspondentes. Não apagar node_modules ou package-lock.json.
2. No PowerShell, na pasta poc/f0-05-pdf, executar:
   - npm.cmd run check
   - node --experimental-strip-types --test tests/pdf-tabs.test.mjs tests/directory-preference.test.cjs tests/open-dialog.test.cjs tests/diagnostico-mr018.test.cjs tests/pdf-render.test.mjs
   - npm.cmd run build
3. Esperados 47 testes aprovados. O rodapé deve indicar MR-018C.
4. Habilitar diagnóstico com $env:MR018_DIAGNOSTICO = "1" e $env:MR018_DETALHES = "1"; iniciar Electron diretamente com Start-Process -FilePath ".\node_modules\electron\dist\electron.exe" -ArgumentList "." -WorkingDirectory (Get-Location).Path
5. Abrir 3 PDFs de teste, fechar todas as abas via menu contextual. Confirmar a tela inicial COMPLETA. Abrir simultaneamente 5 PDFs (de outra pasta), alternar abas e zoom; repetir fechamento/reabertura cinco vezes. Confirmar ausência de travamento e NotFoundError. Enviar o novo log (poc/f0-07-quality/saida/mr018_*.jsonl), após revisar possíveis detalhes privados. Não fazer commit ainda.
6. Para desabilitar o diagnóstico após teste, fechar leitor e executar Remove-Item Env:MR018_DIAGNOSTICO,Env:MR018_DETALHES -ErrorAction SilentlyContinue.

## Evidência local
47 testes Node passaram (38 anteriores + 9 novos). TypeScript e build Vite completos aprovados, com aviso de chunk grande (não erro). A prova React real + DOM jsdom reproduziu a falha MR-018B e confirmou cinco ciclos com 28 documentos simulados, 28 destruições simuladas, zero erros. Não mede memória, não executa o motor PDF.js real nem o IPC Electron. Teste integrado real pendente no Windows; Chromium local não pôde ser iniciado.

O teste opcional tests/mr018-react-dom.smoke.cjs requer jsdom fornecido separadamente no NODE_PATH; não faz parte dos 47 testes de rotina. Para reprodução histórica opcional, passar como argumento uma cópia de main.tsx MR-018B situada em src, depois retirar essa cópia. Não instalar jsdom nas dependências do leitor e não alterar seu lock. O usuário não precisa executar o teste opcional.
