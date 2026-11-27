# CR-002 — Refinamento de requisitos de leitura e estudo PDF

**27/11/2026 | Proposta de refinamento registrada após validação F1-02.**
Origem: observações transmitidas pelo responsável, de um leitor que estuda com PDFs. Complementa SRS-001 v1.0, CR-001 rev0.3 e DS-001; não revoga requisitos nem altera a prioridade formal do MVP. As sugestões de implementação abaixo ficam registradas para avaliação e execução progressiva. Não são funcionalidades já entregues.

| ID | Necessidade | Critério de aceitação proposto | Planejamento |
|---|---|---|---|
| EST-01 | Texto selecionável | seleção/cópia real por camada de texto, com acentos, correspondência visual após zoom/rotação, sem selecionar documento de outra aba | leitura PDF F2 |
| EST-02 | Boa busca | Ctrl+F; palavra/frase, contagem, ocorrências destacadas, anterior/próxima, consulta sem travar; acentos e opções de caixa a testar | leitura PDF F2 |
| EST-03 | Sumário clicável | árvore de outlines existentes, expansão e navegação para destino interno válido; informar quando ausente; links externos não acionados automaticamente | leitura PDF F2 |
| EST-04 | Marca-texto e sublinhado não destrutivos | cores, notas, âncoras canônicas página/retângulos, desfazer/excluir; reabertura preserva marcação; SHA-256 do original não se altera | fase anotações; base F1-03 |
| EST-05 | Caderno de Estudos | agrupar exclusivamente trechos selecionados; filtro documento, página, cor, tipo, etiqueta; ordem de leitura; clicar trecho retorna ao ponto original; distinguir documentos homônimos/revisões | fase anotações; base F1-03 |
| EST-06 | Exportação de marcações | exportar apenas itens selecionados/filtrados com título e página, texto e nota; novo arquivo escolhido pelo usuário sem sobrescrever silenciosamente; TXT/Markdown iniciais, PDF/DOCX evolução | fase anotações |
| EST-07 | Cópia anotada interoperável | opcional: gerar nova cópia PDF com anotações compatíveis, preservar original, validar em outro leitor, detectar assinatura/proteção | fase anotações/edição, após gates |
| EST-08 | PDF digitalizado | indicar ausência de texto pesquisável; OCR offline futuro, seleção/busca sobre camada resultante e validação do texto reconhecido | fase OCR |

## Regras e decisões de projeto
- O conteúdo do Caderno é privado e offline por padrão. NÃO armazenar o PDF inteiro no banco, enviar citações a serviços externos ou indexar textos sem política clara. Anotações locais não são visíveis em outros leitores até exportar/incorporar em nova cópia.
- Identificar a revisão por SHA-256; não associar silenciosamente anotações de um arquivo modificado. Documentos idênticos podem compartilhar a identidade; arquivo com mesmo nome e conteúdo diferente não. Reassociação futura deve ser explícita.
- Trilhas com página 1-based e retângulos normalizados por página fora da escala do viewport. Texto de PDFs com camada de texto limitado à seleção; leitura de scanners depende do OCR. Ordem em página multicolar pode exigir informações de leitura além da geometria; não prometer ordem sem teste.
- Exportação começa no serviço interno com TXT, lista por documento, cor, tipo e etiqueta. UI, escolha arbitrária de itens, filtro por página, navegação para origem, exportação em arquivo e formatos adicionais continuam pendentes.
- Rever com o responsável antes de formalizar mudanças de escopo/prioridade no MVP. Não reduzir outros RFs do SRS nem confundir os testes de base com entrega funcional.
