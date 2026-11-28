# F4-03 — Organização visual e rotação permanente
28/11/2026 | MarcialReader v0.4.0 | RF-ORG-01/02/03 (parcial)

## Funcionalidades
- Abre via Arquivo > Organizar páginas ou controle rápido Organizar, com PDF ativo.
- Miniaturas renderizadas sequencialmente por grupos de 20; indicação de posição,
  número original e giro adicional; seleção, setas, destino numérico e arrastar/soltar.
- Giro relativo individual ±90 graus, restauração integral do plano antes de salvar.
- Plano é apenas estado local da janela até a publicação de nova cópia.
- Mantém todas as páginas exatamente uma vez nesta etapa; não exclui ou duplica
  (F4-04). Não altera a rotação visual independente do leitor.
- 1–500 páginas e até 100 MiB de entrada/saída, tempo limite da operação de 180 s.
  Limites experimentais; não equivalem a garantias de desempenho no hardware mínimo.

## Arquitetura
PDF.js 6.5.438 já dispõe de extractPages e pageIndices. O plano usa mapeamento
inverso dos índices originais com destino 0-based. Para rotação permanente, o
script scripts/pdf-organizer-worker.cjs deriva uma variante separada do worker
oficial instalado, com hash SHA-256 fixado e pontos de substituição exclusivos.
Adiciona apenas offsets por posição de destino, validados (0,90,180,270), e
combina-os com o Rotate original no momento de copiar o dicionário da página.
Mantém cabeçalho de copyright/licença, registra a derivação e gera o ativo
somente no build; o worker de leitura original não é modificado.
A variante é carregada sob demanda em worker separado do renderer sandboxed,
com cópia dos bytes do documento. Sem novo parser nativo, dependência, alteração
de SQLite, CSP ou permissões Node. Não rasteriza as páginas na saída. A cópia
contém texto e imagens incorporados, e /Rotate é persistido no arquivo novo.

## Proteções e validações
- Operação de reescrita, não promessa de preservação de todos os recursos PDF.
  Bloqueia documentos com proteção, formulário, assinatura, scripts ou anexos
  detectados pelo PDF.js. Revalida a cópia via worker normal.
- Confere contagem, giro, geometria, unidade, texto extraível, anotações
  incorporadas visíveis (subtipo/autor/conteúdo/retângulo), destinos do sumário
  acessíveis ao leitor e comparação visual de miniaturas de 120 px com tolerância.
  Isso não constitui prova visual pixel a pixel em resolução plena nem verificação
  completa de todos os recursos, metadados, acessibilidade, conformidade ou links.
- Marcações locais SQLite continuam vinculadas ao arquivo original e não são
  transportadas automaticamente à cópia, explicitado na interface. Não modifica
  anotações locais, biblioteca e preferências.
- Canal IPC save-organized recebe apenas bytes limitados de sessão PDF aberta,
  em origem principal. O main verifica envelope PDF, não interpreta conteúdo,
  usa seletor nativo de destino local, recusa links/pastas não regulares,
  sincroniza arquivo temporário e publica por hard link exclusivo; não sobrescreve.
- Falha fechada em divergência no build, documento inelegível, verificação de
  conteúdo ou tempo limite. Gate R02 (PDFium arbitrário) permanece bloqueado.
  Gate R04 e qualidade/licenciamento permanecem abertos antes da produção.
  A derivação de PDF.js deverá integrar inventário e avisos na distribuição.

## Evidência
Fixture sintética estudo_organizador.pdf contém ALFA/BRAVO/CHARLIE, uma imagem
por página, rotação intrínseca 90 graus na segunda, comentário na primeira
e três capítulos no sumário. Ordem 2,1,3 com giro -90 na segunda preserva texto,
imagens e anotação e remapeia capítulos 2,1,3. Verificado também com leitor
independente (pypdf local de QA, não dependência do aplicativo).
Esperados 190 testes unitários, 100 integrados, 3 Python e check/build.
