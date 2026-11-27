# MarcialReader — SEC-003A: inventário técnico para licenciamento e segurança
**Data:** 27/11/2026 | **Fase 0 / F0-07** | **Entrega:** SEC-003A-1

## Objetivo
Registrar exatamente as versões e avisos dos componentes usados nas provas de conceito. A etapa não aprova comercialização nem substitui a preparação de um inventário final do instalador, revisão de obrigações de distribuição ou auditoria de vulnerabilidades nativas.

## O que muda
- Adição de inventario_sec003.py, oito testes unitários e este manual.
- Atualização de PROJECT_STATE.md (rev0.35).
- Nenhum código dos leitores/editor, versão de dependência, lock ou configuração é alterado.

## Executar no Windows (PowerShell)
Feche os leitores. Baixe o ZIP para Downloads. Execute:

```powershell
$Projeto = Join-Path $env:USERPROFILE "Projetos\Sistema-PDF-EPUB"
$Zip = Join-Path $env:USERPROFILE "Downloads\MarcialReader_SEC-003A_Inventario.zip"
Expand-Archive -LiteralPath $Zip -DestinationPath $Projeto -Force
Set-Location "$Projeto\poc\f0-07-quality"
$Python = "$Projeto\poc\f0-06-pdf-edit\.venv\Scripts\python.exe"
if (-not (Test-Path -LiteralPath $Python)) {
    throw "Ambiente virtual do editor PDF nao localizado."
}
& $Python -m unittest discover -s tests -v
if ($LASTEXITCODE -ne 0) { throw "Testes nao aprovados. Envie a saida." }
& $Python inventario_sec003.py
```

Esperado: 32 testes aprovados (24 anteriores + 8 novos; o teste de link simbólico pode ser pulado no Windows sem permissão). O script pode levar algum tempo porque calcula hashes de binários grandes. Ao final mostra o nome de um ZIP em `poc\f0-07-quality\saida`. Envie esse ZIP mesmo se a coleta estiver incompleta. Não instale nada nem execute npm audit fix nesta etapa.

## Conteúdo do relatório
- Locks e manifestos: hashes, versões declaradas e instaladas, dependências diretas, overrides, pacotes de desenvolvimento e opcionais. O pacote opcional ausente pode ser normal quando pertence a outra plataforma.
- Electron: avisos de distribuição, arquivo de versão quando disponível e hashes de binários.
- PDF.js: avisos do pacote, fontes padrão, cmaps, WASM e perfis ICC.
- Builds: hashes de arquivos web, fontes, mapas e outros ativos selecionados.
- Python: versão, arquitetura, SQLite e OpenSSL, avisos e binários de runtime, metadados do ambiente virtual.
- PDFium: versão nativa do arquivo version.json, hashes de DLLs e avisos de terceiros.
- Cópias dos avisos em avisos/ e sua lista com tamanho e SHA-256. Sem incluir PDFs, EPUBs, documentos pessoais ou binários originais.

O indicador coleta_completa significa que as fontes principais do inventário puderam ser lidas. Não significa que todos os alertas foram resolvidos. Licença de pacote declarada não basta para redistribuição; licenças de fontes, dependências de terceiros e avisos dos binários também exigem revisão. O inventário se restringe a pacotes referenciados pelos locks e arquivos selecionados; não é uma SBOM final. Não se pode inferir ausência de vulnerabilidades nativas a partir de npm audit.

## Referências oficiais para SEC-003B
- Electron: https://releases.electronjs.org/ e https://www.electronjs.org/docs/latest/tutorial/security ; https://github.com/electron/electron/blob/main/LICENSE
- PDF.js: https://github.com/mozilla/pdf.js/blob/master/LICENSE
- EPUB.js: https://github.com/futurepress/epub.js
- PDFium e pypdfium2: https://github.com/pypdfium2-team/pypdfium2 , https://pypi.org/project/pypdfium2/ e https://pdfium.googlesource.com/pdfium/
- SQLite: https://sqlite.org/copyright.html
- Python: https://www.python.org/downloads/release/python-31410/ e https://docs.python.org/3/license.html

Somente depois da análise da instalação real serão indicadas as atualizações e verificações de regressão da SEC-003B. O motor PDFium Python segue limitado a arquivos de teste confiáveis; o próximo passo de integração deve considerar isolamento.
