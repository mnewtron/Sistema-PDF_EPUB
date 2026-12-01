# F10-02A — cópias PDF seguras e mensagens de gravação
30/11/2026 (Manaus) | v0.9.0 | revisão documental 1.25 | checkpoint 14 preservado.
O responsável autorizou avanço da F10-01. Sua validação integral não foi enviada; antes de atualizar, o kit exige integridade da F10-01 e seus 12 testes. A homologação funcional da F10-02A depende do reteste Windows.

## Escopo entregue
RF-CORE-02, RF-CORE-03 e apoio a RF-ANN-01/RF-ORG-02/RNF-03: cópia anotada e organizada passam a usar a mesma política de destino novo local, fora do projeto, sem links simbólicos ou junctions identificados, sem sobrescrita. O estágio temporário é sincronizado e publicado exclusivamente por hard link; autorização, lease e destino são reconferidos imediatamente antes da publicação. Se o disco não suporta hard links, falha conservadora. A gravação permanece cancelável antes do ponto de publicação; após publicação, a cópia existe. Mensagens distinguem colisão, falta de espaço, permissão, pasta ausente e incompatibilidade de publicação, sem expor caminho interno. Não há promessas de atomicidade absoluta contra processos concorrentes privilegiados.

Nenhuma alteração do formato PDF, sandbox, permissões existentes, IPC, versões, modelos, dependências ou SQLite. Não amplia acesso a motores nativos ou a documentos protegidos. Não modifica salvamento geral do EPUB. Os demais requisitos da F10-02 serão tratados em incrementos seguintes. Nenhuma promoção automática da matriz F9-05/F10-01. F10-02 permanece em validação, 1/6 após confirmação da F10-01. Distribuição bloqueada.

## Validação
9 novos testes Node: saída acentuada, projeto, colisões, cancelamento, fechamento durante seletor, limpeza de estágio, extensão/caminho, mensagens, redirecionamento. Total esperado 585 unitários. Reexecutar 12 testes F10-01, TypeScript, build e 245 integrados; revisar manualmente cópias anotadas e organizadas com PDFs próprios de teste e comparar SHA-256 original.
