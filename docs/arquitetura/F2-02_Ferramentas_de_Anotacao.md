# F2-02 — Ferramentas de anotação e abertura por arrastar e soltar

**MarcialReader v0.2.0 · 27/11/2026 · desenvolvimento, validação Windows pendente**

## Escopo
- MR-020: soltar arquivos PDF/EPUB individuais ou múltiplos do Explorador em qualquer área da janela. A mesma fila e validador do seletor, até cinco abas incluindo áreas vazias, limite de memória preexistente e último diretório. Arquivos inválidos são informados sem fechar documentos existentes. Sem associação de arquivo do Windows nesta etapa.
- MR-021: paleta superior com cursor de seleção, marca-texto, sublinhado, tachado, lápis livre, seta, retângulo, círculo/elipse e anotação. A ferramenta permanece ativa até trocar de ferramenta, pressionar Esc, recolher ferramentas (F8) ou trocar de documento. Seleção prévia seguida do botão também funciona para ferramentas de texto. Cinco cores.
- MR-022: nota posicionada por clique, texto até 4.000 caracteres; editar nota, etiqueta (100 caracteres) e cor pelo painel de marcações. Navegação e exclusão continuam. Anotações permanecem somente locais; não gravam ou exportam o PDF. O limite de 500 por conteúdo continua.
- F2-03 permanece responsável por Caderno de Estudos, agrupamento, filtros e exportação. EPUB continua leitor, sem anotações neste momento.

## Implementação
- Preload captura apenas evento confiável de drop, usa webUtils.getPathForFile, guarda seleção por até três segundos e consome uma única vez. Renderer não envia caminho. Arquivos são validados pelo main autorizado. Evento sintético de renderer sem concessão não abre arquivos. Navegação externa permanece bloqueada.
- Âncoras canônicas normalizadas: texto e formas usam retângulos, lápis/seta usam pontos (2 a 256; seta 2) e retângulo de abrangência; camada SVG/HTML não destrutiva. Traçado livre é reamostrado se passar de 255 pontos; linhas e ícones têm espessura visual fixa. Zoom preserva posição. Desenho em andamento cancelado ao navegar ou alterar zoom.
- SQLite schema 2: CHECK de tipos ampliado por migração transacional v1→v2. Em banco existente cria previamente um backup SQLite consistente via VACUUM INTO no mesmo diretório, preservando preferências, documentos, IDs e anotações. Nome marcialreader.sqlite.pre-v2-<uuid>.sqlite. Se a migração falhar, abre com erro sem substituir o banco original. Não trocar por versão anterior sem restaurar backup e considerar novas marcações. Backup automático não equivale a sincronização/backup externo.
- Nenhuma dependência nova; lockfile preservado. Sem novos recursos online. Gatilhos de desempenho, licenças e segurança continuam abertos. Não se trata da edição de objetos PDF nem de anotação exportável interoperável.

## Checklist funcional Windows
Use PowerShell normal (sem administrador) para iniciar o aplicativo; o Windows pode bloquear drag/drop de processos com elevação diferente.
1. Arraste um PDF do Explorador na tela inicial. Verifique nome, página e seleção.
2. Arraste simultaneamente PDF + EPUB para a interface com PDF já aberto; abas independentes. Feche/reabra, sete arquivos ou excesso devem respeitar limite de cinco abas. Solte um TXT e um arquivo válido, originais e abas existentes intactos.
3. Selecione Marca-texto **antes** de selecionar texto, faça dois destaques sem apertar a ferramenta novamente; testar sublinhado e tachado do mesmo modo. Seleção/cópia sem anotação no cursor neutro.
4. Teste todas as cinco cores. Lápis livre com curvas; seta clique/arrasto, retângulo e círculo/elipse. Solte para salvar: prévia durante arrasto, figura aparece na lista.
5. Selecione Anotação, clique perto de um trecho e escreva texto acentuado; salvar, editar texto/cor/etiqueta e cancelar. Adicionar nota em uma marcação de texto via Editar.
6. Clique cada item da lista; navegue entre páginas, amplie/reduza; marcas acompanham posição. Exclua uma individualmente, as demais permanecem. Esc retorna cursor neutro; F8 oculta barra e desativa ferramenta; F7 recolhe lista.
7. Abra PDF que já tinha marcações F2-01; devem permanecer visíveis. Reinicie, reabra e confira novas notas e desenhos. Abra outro PDF, marcas independentes. Preferências EPUB, busca, temas, offline e fechamento normal.
8. Confirme que original não mudou. Verifique backup .pre-v2 no perfil ao abrir pela primeira vez (se banco v1 existia). Não apague.
9. npm check/test/build/smoke: 75 testes unitários, 38 integrados esperados, approved=true.

Validação local: migração/backup, testes de serviço, seleção e desenhos em Chromium, evento de drop com arquivos via DevTools Protocol, persistência e regressões. A ação física via Explorador, aparência em Windows e banco real são validadas pelo responsável. Nenhuma publicação ou novo commit neste passo.
