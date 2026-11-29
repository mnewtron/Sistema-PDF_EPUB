# F7-05 — Automação em lote e diagnóstico
Versão 0.7.0, revisão 1.03. RF-AUT-03/04; laboratório offline.
F7-04 homologada pelo responsável; nenhum novo checkpoint.

## Escopo
Cinco amostras sintéticas fixas identificadas por ID e SHA-256. Estudo (2 páginas), consulta (1 página), ação JavaScript, XFA, portfólio (/Collection). O portfólio é uma amostra estrutural mínima, sem anexos. Não é um leitor de portfólios.
Presets: rotação 90° seguida de compactação lossless dos fluxos; compactação lossless e extração de texto UTF-8, com separadores de páginas. Não promete redução de tamanho. Não há comandos personalizados ou entrada arbitrária.
A prévia mostra a sequência, amostras compatíveis, nomes de saídas e incompatibilidades conhecidas; a confirmação é obrigatória. A classificação no motor inspeciona as estruturas reais do corpus; não é detector geral de conteúdo malicioso. XFA, JavaScript/ações ativas e /Collection são diagnosticados e bloqueados, sem execução.
Cada documento compatível gera um PDF, opcionalmente TXT; os bloqueados não geram cópias. Relatório JSON v1: status individual, expectativa, saídas publicadas (nome, tamanho e SHA-256), hash da fonte, status geral e verificação dos originais. Sem caminho pessoal, credenciais ou texto do documento no relatório.
O destino é escolhido pelo diálogo nativo, fora do projeto, com preflight de todos os nomes e publicação exclusiva por hard link. Sem substituição, sem transação multi-arquivo: cancelamento preserva saídas existentes, incluindo eventual saída parcial de um item. Um arquivo em publicação pode concluir; itens pendentes são cancelados. Se o próprio relatório falhar, a interface informa erro e não promete relatório salvo.
## Isolamento
Runtime de segurança F7-01B, versões fixadas, IPC origem autorizada, sem shell, stdin JSON limitado, processo isolado -I -B, timeout 30 s por amostra, saída limitada, cancelamento via AbortController. Fonte verificada antes/depois. Não altera SQLite nem runtimes.
## Aceite
422 unitários e 190 integrados esperados no Windows, 67 testes Python incluindo 7 novos. Validar dois presets, prévia e confirmação, relatórios, cancelamento e exclusividade, diagnóstico e regressões. Cancelamento em processamento e falha individual cobertos por testes determinísticos. F7-06 consolida qualidade e riscos, sem commit nesta entrega.
