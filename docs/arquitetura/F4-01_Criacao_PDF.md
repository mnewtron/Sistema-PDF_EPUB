# MarcialReader v0.4.0 — F4-01: criação de PDF em branco

Data 28/11/2026. Requisitos SRS-001: RF-EDT-01 (parte 1, criação de páginas em branco). A criação a partir de imagens é F4-02. RF-ORG-01/02/03 serão tratados pela sequência F4-03–F4-05. Edição de conteúdo existente RF-EDT-02/03/05 permanece Fase 5 e condicionada ao gate de isolamento previsto no SAD v1.1.

## Escopo da Fase 4
- F4-01: criação de PDF de 1–200 páginas vazias, A4/A5/Carta/Legal, retrato/paisagem.
- F4-02: criação de PDF de imagens, seleção e ordenação, limites e conversão controlada.
- F4-03: miniaturas, reordenação e rotação permanente em cópia.
- F4-04: unir, dividir, extrair, inserir, excluir e duplicar páginas em cópias.
- F4-05: recorte e investigação/implementação de otimização/compactação; preservar fidelidade e tratar limitações de estruturas protegidas/assinadas.
- F4-06: qualidade, segurança, regressão, compatibilidade e checkpoint.

## Implementação
O renderer envia DTO fechado de papel, orientação e número inteiro de páginas. O preload adiciona somente createBlankPdf; o main valida origem, quantidade e allowlist, solicita destino exclusivamente pelo diálogo nativo e gera PDF 1.4 com árvore Pages, MediaBox, stream vazio, xref, trailer e ID aleatório (evita colisão de identidade para anotações). Não há leitura de arquivo externo, motor nativo, serviço online, mudança no schema SQLite ou dependência nova. O PDF salvo é arquivo novo e pode ser reaberto com o fluxo existente.

Salvamento por staging local sincronizado e publicação exclusiva (hard link). Bloqueio de sobrescrita, caminhos relativos/redes e links/junctions detectáveis; sistema de arquivos sem suporte à publicação exclusiva falha fechado. Cancelamento não publica arquivo. Não constitui garantia contra todo TOCTOU em host comprometido. Sem criação de imagens/organização de páginas nesta entrega; sem permissão para processar PDFs arbitrários em motor nativo. O documento criado não cadastra automaticamente referência na biblioteca.

## Critérios
- Todos os formatos e orientações abrem em leitor independente; 1, 3 e 200 páginas verificáveis; 0, 201, frações e DTOs inválidos recusados.
- Arquivo novo, nomes existentes e originais preservados, cancelamento e validação da origem IPC.
- Cada criação tem identidade independente, mesmo formato e quantidade.
- Acessível por Arquivo e tela Início, tema claro/noturno e uso por teclado.
- Regressão integral F3-06, funções SQLite/backup e leitores PDF/EPUB preservados; 166 unitários, 91 integrados esperados e 3 Python.
- Gates de memória, licenças e corpus continuam abertos. Não declarar distribuição comercial.
