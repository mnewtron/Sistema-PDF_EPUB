# F6-01 — OCR local (laboratório)
Versão 0.6.0 · revisão 0.88 · em validação no Windows

## Implementação
Menu Ferramentas → OCR · laboratório. Duas amostras sintéticas sem dados pessoais (PNG RGB 1500×720, 300 dpi), portuguesa e inglesa. Selecione idioma por, eng ou por+eng, prévia, reconhecer, texto selecionável/copiar, referência e acurácia percentual. A comparação usa distância de edição em Unicode NFC com espaços normalizados, sem ignorar acentos ou caixa. A imagem original é conferida antes e depois. Tempo exibido mede somente execução OCR.
 
Tesseract OCR 5 x64 é uma instalação externa no local padrão %ProgramFiles%\Tesseract-OCR; modelos por/eng em tessdata. O aplicativo não instala/descarrega executáveis, não pesquisa PATH, não usa shell e não permite que renderer envie caminho, comando, bytes arbitrários ou opção livre. IPC limita origem principal e entradas; PNG verificado por SHA-256, transmitido via stdin; saída UTF-8 em stdout, timeout de 30 s (probes 8 s), diagnóstico/saída limitados, máximo 2 threads, uma operação, cancelamento e rejeição de resultado tardio. Não grava dados em SQLite nem escreve no original. A abertura normal não inicia o OCR; motor ausente não bloqueia o leitor.

## Restrições
Apenas PNGs de demonstração verificadas. Ainda não processa PDFs/imagens pessoais, não gera camada PDF, não rasteriza páginas de terceiros, não reconstrói tabelas, nem inclui digitalização ou conversão nesta etapa. Instalação externa não é runtime ainda versionado/hash-pinado ou sandbox do SO: registrar versão, hashes dos binários/modelos, licenças e dependências antes da ampliação. A reprodução de OCR dependerá dos modelos utilizados. Não é gate final. O relatório de qualidade F6-01-preliminar preserva cenários antigos; a coleta completa com OCR só na F6-06.
 
## Fontes primárias consultadas
- Tesseract Installation: https://tesseract-ocr.github.io/tessdoc/Installation.html (instalação Windows de terceiro indicada pelo projeto).
- Instaladores UB Mannheim: https://github.com/UB-Mannheim/tesseract/wiki
- CLI: https://github.com/tesseract-ocr/tesseract/blob/main/doc/tesseract.1.asc
- Modelos: https://github.com/tesseract-ocr/tessdata_fast (Apache-2.0; verificar avisos na distribuição).

## Validação
- Desenvolvimento Linux: 268 unitários (12 novos), TypeScript e build, 3 recuperação, 22 editor com runtime Linux de testes previamente aprovado; smoke focalizado real inglês 100%, restrição IPC e idioma ausente verificados. Testes locais usam somente a cópia de desenvolvimento, não homologação Windows.
- Esperados no Windows: 268 unitários, 127+1 integrados (128, 5 novos), 3 recuperação, 22 editor, TypeScript e build; Tesseract real com ambos modelos, >=95% nos dois exemplos e combinado. Português real pendente porque modelo indisponível no Linux. Nenhuma dependência npm adicional; versões no lock mantidas.
