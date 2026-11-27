# F2-05B — Termo de validação funcional
MarcialReader v0.2.0 — 27/11/2026 — Windows 11 (ambiente migrado).
Fonte: resultado de validação enviado pelo responsável. Sem observações. **33/33 aprovados.**

## Navegação e acessibilidade — 12/12
- F1 abre ajuda, inclusive com barras recolhidas; Esc fecha e restaura foco.
- F6 e Shift+F6 percorrem regiões nos dois sentidos; Tab e Shift+Tab percorrem controles.
- Enter/Espaço acionam botões; Ctrl+Tab e Ctrl+Shift+Tab alternam abas nos dois sentidos.
- Shift+F10 abre opções da aba; foco visível no tema claro e no noturno.

## Leitura e interface — 10/10
- Page Up/Down navegam no PDF; Home/End acessam primeira/última página.
- Setas funcionam no EPUB; F7/F8 funcionam.
- Janela reduzida; escala Windows 150%; escala 200%.
- Narrador reconhece controles, lê PDF com texto selecionável e conteúdo EPUB.

## Regressão — 7/7
- Busca global, marcações/T, Caderno, exportação/impressão, originais preservados, offline, fechamento normal.

## Técnica — 4/4
- TypeScript, 115 testes unitários, 72 testes integrados, compilação.

## Decisão
F2-05B aprovada funcionalmente. F2-05C permanece etapa de desempenho/corpus/compatibilidade; não declarar certificação WCAG, suporte a todo PDF/EPUB, OCR ou homologação de distribuição. Os 33 itens não incluem demonstração formal de todos os critérios WCAG, teste NVDA ou avaliação com usuários assistivos independentes. Sem sétimo commit até F2-06.
