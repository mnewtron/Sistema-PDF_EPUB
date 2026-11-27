# MR-016A — Linha de base de memória do leitor PDF

Objetivo: distinguir retenção após a primeira carga de crescimento repetido. A revisão do código MR-015 confirma cancelamento de RenderTask e chamada a loadingTask.destroy() para abas removidas. Não comprova liberação efetiva de memória. Nesta entrega não alteramos o leitor, IPC ou dependências.

## Execução Windows

Feche o leitor PDF antes de iniciar. No PowerShell, na raiz do projeto:

```powershell
Set-Location "$env:USERPROFILE\Projetos\Sistema-PDF-EPUB\poc\f0-05-pdf"
npm.cmd run build
Set-Location ..\f0-07-quality
& ..\f0-06-pdf-edit\.venv\Scripts\python.exe -m unittest discover -s tests -v
& ..\f0-06-pdf-edit\.venv\Scripts\python.exe memoria_mr016.py --rotulo antes
```

18 testes esperados (9 anteriores + 9 novos). O coletor abre o leitor, verifica a identidade do processo, pede confirmação manual das abas e salva o relatório após cada etapa. Em cada ciclo abra os mesmos cinco documentos sintéticos, mesma ordem, zoom 100%, visite todas as abas, avance uma página e retorne à primeira de cada PDF. Volte à primeira aba e confirme OK. Feche todas as abas sem encerrar o aplicativo e confirme OK. São cinco ciclos, com repouso de 30 s após cada fechamento e uma medida adicional após 60 s de repouso final. Não use outros aplicativos Electron durante o teste se possível. Não abra arquivos pessoais. S cancela e mantém relatório parcial; feche o leitor manualmente ao terminar ou interromper.

Arquivos de teste: benchmark_100.pdf, benchmark_500.pdf, benchmark_1000.pdf (fixtures desta pasta); MarcialReader_edicao_teste.pdf e MarcialReader_imagens_teste.pdf (../f0-06-pdf-edit/fixtures).

Saída: saida/memoria_mr016_antes_<data>.json. 12 etapas, 36 amostras; campo completo true se concluído. SHA-256 do build (arquivos HTML/JS/MJS/CSS), main.tsx e documentos para comparação posterior. As etapas não são picos absolutos; working set pode duplicar páginas compartilhadas, private bytes não é memória residente. Não mede GPU nem outros processos não Electron; a confirmação do estado das abas é manual. Não usa coleta forçada de lixo nem altera flags de segurança.

## Avaliação

Comparar medianas privadas após fechar em cada ciclo, especialmente do ciclo 2 ao 5, e após repouso final. Crescimento repetido indica necessidade de investigação, não prova vazamento; estabilidade sugere reutilização. Comparar com a versão otimizada em nova sessão, mesmas condições e arquivos. Manter metas de desempenho anteriores como referência, sem garantir redução específica. Testes simulados locais não substituem a coleta Windows.
