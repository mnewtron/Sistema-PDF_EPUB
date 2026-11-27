# SEC-003B — Candidato PDFium 5.15.2
**Estado:** teste Windows pendente. Não substitui a PoC de edição atual.

## Executar
Feche os leitores e a janela do editor. Salve MarcialReader_SEC-003B_PDFium.zip na pasta Downloads. No PowerShell:

```powershell
$Projeto = Join-Path $env:USERPROFILE "Projetos\Sistema-PDF-EPUB"
$Zip = Join-Path $env:USERPROFILE "Downloads\MarcialReader_SEC-003B_PDFium.zip"
Expand-Archive -LiteralPath $Zip -DestinationPath $Projeto -Force
Set-Location "$Projeto\poc\f0-07-quality"
$Python = "$Projeto\poc\f0-06-pdf-edit\.venv\Scripts\python.exe"
& $Python -m unittest discover -s tests -v
if ($LASTEXITCODE -ne 0) { throw "Testes dos coletores falharam." }
& $Python sec003b_validacao.py
```

Requer Internet durante a instalação do wheel oficial. O script cria uma pasta candidata independente em saida e ambiente virtual temporário, copia somente código/testes e quatro fixtures sintéticas verificadas por SHA-256. Instala exatamente pypdfium2 5.15.2 com hash do wheel verificado, sem dependências adicionais. Confere a versão e hash da DLL, roda os 45 testes da PoC e confere os arquivos originais. A alteração de tratamento de bitmap fica só na cópia candidata. Não altera o requirements.txt anterior, a .venv original, o Python do sistema nem os leitores.

Ao terminar o script mostra o relatório JSON e, se os testes passaram, uma linha PowerShell para abrir a GUI candidata. Copie **essa linha** e execute. Use apenas o documento de teste de texto e o documento de teste de imagens incluídos.

## Validação da interface candidata
- [ ] Interface gráfica abre (POC-04D).
- [ ] Substituição de texto (incluindo acentuação).
- [ ] Formatação de cor, tamanho e posição.
- [ ] Inserção, substituição, movimentação, redimensionamento e exclusão de imagem.
- [ ] Prévia, segunda página, voltar ao original.
- [ ] Salvar como novos arquivos (na pasta da candidata), sem sobrescrever originais.
- [ ] Fechamento normal da janela.

Envie o relatório **sec003b_*.json** gerado em saida mesmo se houver falha, e indique quais verificações gráficas foram aprovadas. Se a instalação falhar, não desabilite proteções ou hashes; informe o erro. Não faça commit do ambiente virtual ou de relatórios/saídas locais.

## Limites
A nova versão está em validação, não promovida. 45 testes locais de edição e 35 de qualidade passaram em Linux; Windows x64, instalação real e GUI ainda dependem do reteste. Nenhuma alteração das proteções dos leitores. PDFium segue restrito às fixtures confiáveis; não usar PDFs arbitrários ou documentos pessoais. Python 3.14.2 permanece nesta rodada para isolar a mudança do motor. Revisão técnica em docs/decisoes/SEC-003B_Analise_Tecnica_Licencas.md.
