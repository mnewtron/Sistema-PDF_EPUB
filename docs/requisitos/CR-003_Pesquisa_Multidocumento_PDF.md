# CR-003 — Pesquisa multidocumento e leitura noturna

27/11/2026 · refinamentos registrados após confirmação F1-03 pelo responsável. Complementa CR-002 e SRS-001; não remove requisitos nem altera formalmente a baseline aprovada.

| ID | Requisito | Critério de aceitação |
|---|---|---|
| EST-09 | Busca textual em todos os PDFs nas abas | Escolher documento atual ou todos abertos; termo/frase literal, caixa ignorada, resultado por documento/página com trecho e contagem; clicar ativa aba e página. Cancelar sem fechar documentos. Não indexar permanentemente nesta etapa. |
| EST-10 | Papel escuro PDF | Controle independente do tema claro/noturno do aplicativo; alterna a aparência da página sem gravação ou alteração de bytes. Inversão de cores da página (também afeta imagens), opcional por aba. |
| EST-11 | Pesquisa em biblioteca local | Proposta futura: seleção explícita de escopo/pasta, indexação local consentida, atualização de índice, exclusão/privacidade, abertura do resultado. Não pesquisar arquivos fechados automaticamente. |

EST-09/10: primeira implementação F1-04A, validação Windows pendente. Busca literal mantém distinção de acentos; ocorrências entre fragmentos de texto, ligaduras, hifenização, colunas e PDFs sem texto podem exigir refinamento. Busca limitada por tamanho, páginas, resultados e tempo aproximado; quando incompleta, informar limites. Destaque temporário de fragmentos individuais correspondentes; não é anotação. OCR, busca na biblioteca, exportação e caderno completo ficam em etapas futuras. Preservar marcações não destrutivas e exportação do CR-002.
