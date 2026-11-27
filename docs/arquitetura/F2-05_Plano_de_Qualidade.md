# F2-05 — Preparação da impressão, acessibilidade, compatibilidade e desempenho
27/11/2026. F2-04 aprovada funcionalmente; MR-033 reteste específico pendente. Divisão incremental proposta para isolar riscos, sem alterar SRS/MVP, SAD ou gates aprovados.

| Subentrega | Escopo de trabalho | Gate prático |
| --- | --- | --- |
| F2-05A | Impressão PDF: diálogo do sistema, documento e intervalo de páginas, escala/orientação e avaliação de marcações opcionais. Preservação de originais e respeito às restrições de impressão do PDF. | Testar prévia/saída PDF sintética, cancelamento, impressora virtual Microsoft Print to PDF quando disponível, e comparação de páginas; impressão física depende de impressora. Nenhuma impressão automática. |
| F2-05B | Acessibilidade e usabilidade: navegação por teclado, foco, rótulos acessíveis, contraste, alto DPI, tamanhos de janela e leitores de tela. | Verificar no Windows, com evidências e limitações documentadas; não declarar conformidade integral apenas por testes automatizados. |
| F2-05C | Compatibilidade, memória e desempenho: corpus confiável PDF/EPUB, PDFs extensos/digitalizados, documentos mistos, busca, modos de leitura, anotações e exportação. | Medir conforme metodologia do SAD e F1-05B; 5 inicializações, 20 aberturas, 5 ciclos de cinco abas mistas, integridade de originais, reportar RAM e tempos. Comparação de plataforma equivalente. Registrar limites e riscos não resolvidos. |

Manter metas originais: startup máximo 5 s; abertura PDF p95 3 s; working set agregado vazio 250 MiB, 1 PDF 500 MiB, cinco abas mediana 1000 MiB (conforme baseline de qualidade). Risco residual F1-05B de consumo em vazio não é automaticamente resolvido pela F2-04; não reduzir isolamento ou manipular medições. OCR permanece em fase própria; nenhuma alegação de homologação final. F2-05 inicia pela preparação, implementação e testes nas subentregas após reteste MR-033. F2-06 consolidará regressão e tratamento de riscos antes do sétimo commit.
