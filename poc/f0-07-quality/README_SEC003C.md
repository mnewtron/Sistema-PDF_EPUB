# MarcialReader — SEC-003C: Python 3.14.10 privado
**Data:** 27/11/2026 | **Estado:** validação Windows pendente.

## Objetivo
Manter o PDFium 159.0.8149.0/pypdfium2 5.15.2 aprovado em SEC-003B. Testar Python 3.14.10 sem substituir a versão 3.14.2 previamente instalada ou a .venv original. O código original e a cópia candidata da SEC-003B são preservados; a nova cópia usa exatamente o mesmo patch de bitmap aprovado.

Usa o ZIP **completo** oficial de PythonCore Windows AMD64, não o pacote embeddable nem um instalador EXE. A documentação oficial admite a extração local de runtimes ZIP sem registro global. O ZIP foi obtido a partir do manifesto oficial da versão e verificado por SHA-256. Inclui venv, ensurepip com pip 26.2.2, Tkinter e Tcl/Tk 9 com bibliotecas de scripts e avisos incorporados às DLLs.

## Passo 1 — Downloads
- Atualização do projeto: MarcialReader_SEC-003C_Python.zip.
- Runtime oficial: https://www.python.org/ftp/python/3.14.10/python-3.14.10-amd64.zip (31,5 MiB).
- Mantenha os arquivos ZIP fechados em Downloads. Não execute o instalador EXE, não modifique o PATH.
- SHA-256 oficial do runtime: cc28026a650970cc1570bb127312f1f9634eb67abfe157ae6ca1acbbc627d091. O script confere automaticamente antes de extrair.

## Passo 2 — Extrair a atualização e validar
Feche os leitores e o editor. Execute no PowerShell:

```powershell
$Projeto = Join-Path $env:USERPROFILE "Projetos\Sistema-PDF-EPUB"
$Zip = Join-Path $env:USERPROFILE "Downloads\MarcialReader_SEC-003C_Python.zip"
$Runtime = Join-Path $env:USERPROFILE "Downloads\python-3.14.10-amd64.zip"

Expand-Archive -LiteralPath $Zip -DestinationPath $Projeto -Force
Set-Location "$Projeto\poc\f0-07-quality"

$Python = "$Projeto\poc\f0-06-pdf-edit\.venv\Scripts\python.exe"
& $Python -m unittest discover -s tests -v
if ($LASTEXITCODE -ne 0) { throw "Falha nos testes de qualidade." }

& $Python sec003c_validacao.py --runtime-zip $Runtime
```

O primeiro comando de testes deve executar 41 testes (35 anteriores + 6 novos; ausência de permissão para link simbólico pode gerar skip no teste correspondente). O script usa pasta única em saida, verifica hashes dos arquivos originais e do ZIP oficial, recria a PoC aprovada, extrai o Python, verifica que o runtime e a .venv privada usam Python 3.14.10 x64 da pasta candidata, testa SQLite, SSL, Tcl e criação de uma janela Tk/ttk básica, instala PDFium com hash fixado e executa os 45 testes de edição e 41 testes de qualidade no Python novo. Precisa de Internet para o pip; reserva estimada de 1 GB livre para cópia/runtime/venv/cache. Nenhuma instalação global. Não altera o Python anterior, dependências dos leitores ou requirements.txt. Registra versões e verifica preservação dos hashes/versões da instalação anterior.

## Passo 3 — Validação gráfica
Se a execução for aprovada, copie o comando exibido para abrir a nova GUI. Teste com as duas fixtures e salve apenas saídas novas na pasta candidata. Verifique abertura, acentuação, texto/formatação, inserção/substituição/movimentação/redimensionamento/exclusão de imagens, prévia, página 2, salvar como, voltar ao original e fechamento. O reteste é importante porque a distribuição atual usa Tcl/Tk 9.

## Passo 4 — Relatório
Envie o arquivo sec003c_*.json em poc/f0-07-quality/saida e as observações da GUI. Envie o relatório mesmo se houver pendência. Não execute comandos de atualização global ou tente contornar verificação de hash. Não faça novo commit de pastas de runtime, .venv, saida ou arquivos gerados.

## Validação local e limites
41/41 testes da infraestrutura e 45/45 da PoC em Linux com pypdfium2 5.15.2 e Python 3.12.14; ZIP Windows oficial de 2.208 entradas conferido, extração local e hashes aprovados, arquivos de Tcl/Tk e venv presentes. Não foi possível executar Python Windows 3.14.10 nesta máquina Linux. O reteste no Windows é a validação real da mudança. O resultado não é certificação de segurança. Usar apenas fixtures confiáveis; isolamento para entradas não confiáveis será tratado na POC-05C.

## Referências primárias
- https://www.python.org/downloads/release/python-31410/
- https://www.python.org/ftp/python/3.14.10/windows-3.14.10.json
- https://docs.python.org/3.14/using/windows.html (seções sobre --target e offline installs)
- https://pypi.org/project/pypdfium2/5.15.2/
