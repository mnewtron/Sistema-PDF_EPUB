# F2-02A — Correção MR-022A: painel de marcações acessível

27/11/2026 — revisão incremental do MarcialReader v0.2.0, reteste Windows pendente.

## Diagnóstico
No report de F2-02, os recursos de criação, persistência e cor foram validados, porém editar, etiquetar, adicionar comentário a trecho e navegar/excluir não estavam acessíveis. A interface condicionava a exibição do painel à preferência global Meu Espaço: `panel && study.open`. Com F7 recolhido, clicar em Marcações não podia tornar o painel visível. O contador seguia indicando os elementos existentes. O bug foi reproduzido no código e coberto pelos novos testes.

## Correção
- Botão Marcações abre/recolhe explicitamente o painel da direita mesmo com Meu Espaço recolhido; não força a abertura do painel esquerdo. Estado expandido acompanha a visibilidade efetiva.
- F7 continua operando a preferência global, e o painel pode ser aberto manualmente mesmo quando a preferência está fechada. A mudança global cancela a abertura excepcional. F8 mantém as ferramentas de desenho recolhidas, com acesso a Marcações pelo controle compacto.
- Painel dimensionado para janela menor, lista rolável, instruções de uso, botões Editar e Excluir, campo Comentário / nota, Etiqueta, Cor e Salvar alterações. O feedback de gravação é visível no painel.
- Navegação usa geometria canônica e rolagem do leitor, após confirmar que a página de destino foi renderizada; contorno de foco indica o item localizado. Seleção e ferramentas de desenho permanecem disponíveis.
- Nenhuma dependência nova, nenhuma migração SQLite, nenhum acesso novo a arquivos, nenhuma exclusão ou alteração de PDF original. Apenas nota/etiqueta/cor e exclusão individual explicitamente acionada no painel; banco existente schema v2 intacto. Exportação/Salvar PDF continua planejada para próxima etapa, não incluída neste hotfix.

## Reteste
1. Abra PDF com marcações existentes. Recolha Meu Espaço com F7, clique Marcações (N) na barra superior. A lista direita deve aparecer sem abrir o painel esquerdo.
2. Escolha uma nota existente, clique Editar, altere texto, etiqueta e cor, clique Salvar alterações. Reabra e confirme persistência. Para marca-texto/tachado, clique Editar e adicione comentário e etiqueta; confirme trecho original.
3. Clique em Ir à marcação de página diferente; confirme página atual, rolagem e contorno de foco. Clique Excluir em uma marcação de teste, confirme contador diminui e demais itens intactos.
4. Recolha/restaure a lista e F7/F8. Acesso compacto a Marcações quando F8 ocultar ferramentas. Temas claro/noturno, PDF/EPUB e originais preservados.
5. check/test/build/smoke: 75 testes unitários, 41 integrados esperados. Não criar sétimo commit nesta etapa.
