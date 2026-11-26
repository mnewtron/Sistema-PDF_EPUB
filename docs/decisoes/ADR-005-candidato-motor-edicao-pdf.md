# ADR-005 — Motor candidato de edição PDF (POC-04A)

Data: 26/11/2026 | Estado: experimental, não aprovado para produção.

## Contexto
Objetivo: alterar conteúdo PDF real, sem cobrir o texto antigo com outro texto. Os leitores PDF/EPUB já foram validados no escopo funcional e versionados (`c5776da`, `d220b58`).

## Avaliação preliminar
- PDFium: API de objetos existente (`FPDFText_SetText`, `FPDFPage_GenerateContent`); licença de estilo BSD. Candidato prioritário para edição. `pypdfium2` expõe a API via ctypes; versões e dependências devem ser auditadas.
- Apache PDFBox: licença Apache 2.0; API Java de baixo nível, possível alternativa para streams, estrutura e ferramentas especializadas. Não testada nesta entrega.
- pdf-lib: licença MIT; adequado a criação, inserções, formulários e páginas; documentação informa ausência de API para editar texto existente fora de campos de formulário. Não testado nesta entrega.
- QPDF: Apache 2.0; candidato a operações estruturais e otimização, não solução completa de edição visual. Não testado nesta entrega.
- MuPDF/PyMuPDF: AGPL ou licença comercial, exige avaliação antes de distribuir; não incorporado.

## Decisão experimental
Usar pypdfium2 5.8.0 (versão instalada no ambiente local, wheel Windows x64 publicado) para provar substituição real de um objeto de texto. Python 3.13 no ambiente local; Python 3.14.2 Windows do responsável ainda não testado. Não se pretende congelar versão de produção nem pressupor paridade com Acrobat/Foxit.

## Evidências
11 testes unittest aprovados localmente com PDFium real. Extração confirma que objeto 4 da página 1 muda de `Status: EM REVISAO` para `Status: APROVADO`; original inalterado (SHA-256); objetos/textos de controle permanecem; página 2 idêntica pixel a pixel no mesmo motor; comparação visual da página 1 restringe diferenças à região do texto no corpus sintético. Acentos também testados. Rejeição de saída existente, mesmo caminho, objeto incorreto, excesso de largura e caracteres não suportados.

## Próximas verificações
Windows e corpus controlado mais amplo, fontes embutidas/subconjuntos, linhas fragmentadas, transformações, edição de imagem/objetos, layout, desfazer/refazer, segurança, licenças transitivas e desempenho. Não utilizar a PoC para documentos sensíveis ou desconhecidos. A investigação F0-06 continua aberta.

## Referências
- https://pdfium.googlesource.com/pdfium/+/refs/heads/main/public/fpdf_edit.h
- https://pypi.org/project/pypdfium2/5.8.0/
- https://pypdfium2.readthedocs.io/en/stable/readme.html
- https://pdfbox.apache.org/3.0/faq.html
- https://github.com/Hopding/pdf-lib#limitations
- https://github.com/qpdf/qpdf
