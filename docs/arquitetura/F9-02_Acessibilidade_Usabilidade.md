# F9-02 — Acessibilidade e usabilidade
29/11/2026 (Manaus) | versão 0.9.0 | revisão 1.15 homologada.

F9-01 e MR-041 homologadas pelo responsável: 535 testes unitários, 75 Python, 226 integrados e 36 inferências reais, sem observações. F9-02 incremental preserva os grupos responsivos e seus comandos.

## Implementação
- Primeiro controle de Tab: Ir para a área de leitura, visível quando focado; direciona ao PDF/EPUB ativo ou área principal. Não atravessa diálogo modal.
- Região principal nomeada e anúncio local da aba ativa ou Caderno de Estudos; status atômico e educado da página PDF e seção EPUB.
- PDF: botão Ir e submissão por Enter; entrada vazia, fracionária ou fora do intervalo não navega. Descrição acessível do intervalo. Não altera o documento.
- EPUB: controle de fonte agrupado, rótulo nativo associado ao seletor; botões independentes de aumento/redução.
- Retorno de foco a controles de origem válidos ou ajuda/área de leitura, sem atravessar diálogos; descrição de ajuda e de erro de senha (máscara e bloqueios preservados).
- Contraste de tokens essenciais, foco visível, suporte a cores forçadas. Menus e controles responsivos mantidos.

## Validação
10 testes unitários novos e seis cenários integrados novos, incluindo árvore de acessibilidade Chromium, teclado, PDF, EPUB, diálogo, origem desabilitada e cores forçadas. Esperados 545 unitários, 75 Python, 232 integrados, 36 inferências reais (888).
Teste manual Windows: Narrador, navegação por Tab/Shift+Tab, F6/F7/F8, Enter/Espaço/Esc, foco, alto contraste e escala 100/150/200%, tema claro/noturno, PDF e EPUB sintéticos, regressão integral.
A árvore Chromium e cores emuladas não substituem teste com Narrador e escala nativos. Não é certificação WCAG; PDF por imagem requer OCR, documentos sem estrutura podem ter leitura limitada, desenhos livres precisam de ponteiro. Não flexibiliza restrições de PDFs protegidos. Não há alteração de IPC, dependências, lock, modelos, runtime, schema SQLite, dados ou originais. Nenhum commit.

Homologação reportada pelo responsável em 29/11/2026: 545 unitários, 75 Python, 232 integrados e 36 inferências reais aprovados (888); Narrador, contraste, teclado, regressão e inventários aprovados. Observação: diminuir altura dos menus sem remover grupos. Refinamento F9-02 R1 na revisão 1.16, em reteste.
