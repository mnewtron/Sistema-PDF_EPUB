# F7-01B — Proteção PDF AES-256
MarcialReader 0.7.0, revisão 0.98, 29/11/2026 (Manaus).

## Escopo e arquitetura
RF-SEC: criação de cópia criptografada da amostra conhecida estudo_busca.pdf (2 páginas), hash SHA-256 fixo, sem fornecer caminho ou bytes pelo renderer. Não processa documentos pessoais, PDFs abertos, assinados ou arbitrários. A autorização F7-01A continua conservadora: PDFs com senha são visualização somente leitura, mesmo quando as permissões registradas autorizam operações.

A abertura e a senha de proprietário (distintas, confirmadas, 12 a 64 caracteres ASCII) são transmitidas ao subprocesso apenas por JSON no stdin, não por argumentos ou arquivos. Não são persistidas no SQLite nem nas preferências. Campos são mascarados e limpos após envio. Não há alegação de apagamento seguro da memória, proteção contra malware local ou recuperação de senha.

pypdf 6.21.4 usa AES-256 R6 via cryptography 50.0.0, cffi 2.1.1 e pycparser 3.0. PDF 2.0, V=5, R=6, AESV3, 256 bits. Sem implementação criptográfica própria. As quatro opções controlam impressão (baixa e alta resolução), cópia, edição de conteúdo e anotações; preenchimento de formulários e montagem permanecem negados. Acessibilidade é mantida. Permissões dependem do leitor e não são barreira absoluta.
A verificação antes de publicar inclui R/V/Length/CFM, P, Perms, senhas de abertura/proprietário, rejeição de senha vazia, páginas e texto iguais e hash da fonte preservado. Publicação exclusiva, fora do projeto, com arquivo temporário criptografado e hard link; nenhum PDF em claro é produzido.

## Runtime e licenças
Instalação separada em %LOCALAPPDATA%/MarcialReader-Security/F7-01B, wheels exclusivamente do índice oficial, versões fixas, pip check, hashes dos wheels e inventário por arquivo com licenças instaladas. Não altera Python privado de edição, Tesseract, lock npm, dependências existentes, .gitignore ou SQLite. O worker usa -I -B, tempo e tamanho limitados e ambiente mínimo. Runtime ausente ou divergente falha fechado. O manifesto local detecta alterações acidentais, não é raiz de confiança resistente a invasor local. Base CPython do venv permanece dependência do sistema.
pypdf BSD-3-Clause; cryptography Apache-2.0 OR BSD-3-Clause; cffi MIT-0; pycparser BSD-3-Clause conforme metadados das versões. Avisos de terceiros permanecem nos wheels instalados; inventário e revisão de distribuição/licenças/auditoria completa pendentes F7-06. Nenhuma distribuição de wheel neste kit. Instalação inicial requer internet; execução não usa rede.

## Evidências e gates
Desenvolvimento Linux: 373 testes unitários, quatro novos testes Python (16 combinações), três recuperação, TypeScript e build, nove cenários focados Electron (incluindo quatro novos F7-01B). Poppler pdfinfo reconheceu AES-256 e flags totalmente negadas/permitidas; Electron PDF.js abriu saída com senha. Smoke Windows completo esperado: 166 cenários, editor privado 22; homologação Windows pendente. Nenhum commit até F7-06. Não amplia gate de entrada de documentos arbitrários e não libera distribuição.
