# MarcialReader — SEC-003C.1: reteste de codificação
27/11/2026

## Diagnóstico
O relatório SEC-003C-1 confirmou Python 3.14.10 x64, Tcl/Tk 9.0.4, OpenSSL 3.5.9, SQLite 3.50.4, PDFium 159.0.8149.0/pypdfium2 5.15.2 e hashes esperados. Todos os 45 testes do editor e as oito verificações gráficas relatadas foram aprovados. Preservação do candidato e do ambiente anterior confirmada.

Porém o teste de qualidade test_copy_and_preserve falhou: leu um arquivo UTF-8 com a codificação padrão, não explicitamente UTF-8. Caracteres acentuados foram interpretados incorretamente. Portanto o resultado automatizado global permaneceu aprovado=false (40/41 de qualidade). Não é falha de edição ou de bibliotecas nativas. Corrigido somente o teste: leitura/escrita explícita UTF-8, e ASCII para requirements fixado. Nenhuma alteração no código de edição, runtime, dependências, configurações ou fixtures.

## Executar no PowerShell
Feche a interface gráfica candidata. Baixe o pacote MarcialReader_SEC-003C1_Reteste.zip para Downloads, e execute:

```powershell
$Projeto = Join-Path $env:USERPROFILE "Projetos\Sistema-PDF-EPUB"
$Zip = Join-Path $env:USERPROFILE "Downloads\MarcialReader_SEC-003C1_Reteste.zip"
Expand-Archive -LiteralPath $Zip -DestinationPath $Projeto -Force
Set-Location "$Projeto\poc\f0-07-quality"
$Python = "$Projeto\poc\f0-06-pdf-edit\.venv\Scripts\python.exe"
& $Python sec003c_reteste.py
```

O reteste utiliza a pasta candidata já existente identificada no relatório sec003c_20261127_125947_641968.json. Verifica origem e hashes dos códigos e fixtures, correspondência dos runtimes, SQLite/SSL/Tk, mesma DLL, 41 testes de qualidade e 45 do editor, preservação. Não reinstala pacotes, não precisa de Internet, não recria o ambiente e não exige repetir o checklist gráfico anterior. Se o relatório original estiver em outro nome/pasta, informe antes de alterar arquivos; o script aceita `--relatorio nome.json` de um relatório SEC-003C válido na pasta saida.

Envie o arquivo novo `sec003c_reteste_*.json` em `poc\f0-07-quality\saida`. Esperado: 41 testes de qualidade e 45 do editor sem falhas, SEC-003C.1: APROVADA. Se houver pendência, envie o relatório e mensagens de erro.

## Verificações locais
O defeito original foi reproduzido em Python 3.12 Linux com codificação padrão ASCII (exceção de decodificação); após leitura explícita UTF-8, os três testes SEC-003B passam. Os 41 testes de qualidade passaram em execução normal e com ASCII padrão; 45 testes do editor passaram com PDFium 5.15.2 (Linux). Checagem de relatório e fluxo de aprovação/rejeição simulados com o JSON recebido. Windows 3.14.10 depende do reteste real.
