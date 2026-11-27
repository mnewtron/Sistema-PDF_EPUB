# F2-01 — Marcações PDF não destrutivas
**MarcialReader v0.2.0 · desenvolvimento · 27/11/2026**

## Planejamento incremental da Fase 2
| Etapa | Entrega |
|---|---|
| F2-01 | Marca-texto, sublinhado, cores, lista de marcações, navegação e exclusão local; persistência por revisão SHA-256 |
| F2-02 | Comentários, notas, etiquetas e gerenciamento de marcações |
| F2-03 | Caderno de Estudos, agrupamento e filtros, exportação TXT/Markdown com arquivo novo escolhido pelo usuário |
| F2-04 | Navegação avançada, modos de visualização, rotação, miniaturas e refinamento da busca |
| F2-05 | Impressão, acessibilidade, compatibilidade e desempenho |
| F2-06 | Regressão, avaliação de riscos e checkpoint |

Complementos CR-002/003 e refinamentos SRS: EST-01..06, EST-09/10. O escopo de avaliação é incremental; não altera o MVP nem adianta a edição real de objetos PDF arbitrários. Impressão e modos permanecem metas do SRS. Anotações incorporadas em uma cópia PDF interoperável, OCR, DOCX/PDF exportado, edição, layout avançado e busca em biblioteca permanecem futuros conforme requisitos/gates.

## Funcionalidade e operação
Abra PDF confiável com texto selecionável, escolha uma de cinco cores (amarelo, verde, azul, rosa, roxo), selecione o trecho na página e clique Marca-texto ou Sublinhar. A marcação aparece sobre o papel, sem bloquear seleção/cópia. Painel lateral direito abre após salvar. Botão Marcações alterna lista, clicar trecho navega para página e procura a posição marcada; Excluir remove somente o registro local. F7 esconde painel de marcações junto a Meu Espaço; F8 recolhe ferramentas de estudo junto às barras superiores (navegação PDF preservada). Os dados acompanham a revisão do conteúdo; dois PDFs com bytes idênticos compartilham marcações, revisões diferentes mantêm coleção separada.

## Segurança e persistência
Main calcula SHA-256 dos bytes lidos e associa identidade à lease opaca; somente a origem/frame autorizado pode listar/adicionar/remover marcas para uma lease PDF válida ainda aberta. Renderer não fornece caminho, ID do documento SQLite nem hash. Valida tipo, cor, payload exato, página inteira positiva, até 64 retângulos normalizados, trecho até 8.000 caracteres e 500 registros por identidade. O main não verifica independentemente a geometria real ou o total de páginas do PDF (renderer faz seleção explícita na página renderizada); limites/validação de entradas e gate de documentos não confiáveis continuam. SQLite usa schema v1 (sem migração); nenhum byte escrito no PDF. Texto do trecho é armazenado localmente após ação de marcar, como texto simples; não exporta nem envia a terceiros. Não é anotação PDF interoperável, não aparece em outros leitores. Backup e portabilidade do banco real permanecem etapas futuras. 
Retângulos de seleção são recortados no papel, convertidos pelas coordenadas PDF.js para página canônica não rotacionada, normalizados e convertidos de volta no viewport atual; preservam zoom. O uso de retângulos envolventes limita precisão de linhas inclinadas, colunas e escritas complexas; rotação interativa futura. Apenas seleção da camada textual da página atual; scanner precisa OCR. Marcações múltiplas podem se sobrepor. Não adiciona comentários, filtros, exportação ou undo nesta etapa. Excluir remove registro; não altera original. 
Carregamento de módulos sob demanda, cinco abas, CSP, temas, mecanismos de leitura, limites, dependências e SQLite preservados; versão de desenvolvimento 0.2.0 (apenas metadados no lock). A coleta de qualidade mantém fixtures/indicadores da F1-05B, identificando novos relatórios como F2-01; expansão do benchmark da fase 2 virá no gate F2-06. Não confundir benchmark histórico com homologação.

## Validação e regressão
Implementação Linux: TypeScript, compilação, 71/71 unitários (6 novos), 34/34 integrados (2 novos) no Electron real headless. Testes de coordenadas com offset, zoom, rotação 90° sintética, recorte e deduplicação, lease/formatos/origem/campos/limite, separação por identidade e persistência em SQLite real de teste; teste visual integrado seleciona texto no DOM do PDF, marca, zoom, sublinha em outra página, navega, reabre, alterna PDF, oculta painéis e remove. Não testa gesto físico Windows ou todos os PDFs. Gates de desempenho/licenças permanecem abertos. Testes de QA isolados, não tocam dados normais; npm lock sem alterações de dependências.

## Roteiro Windows
Aplicar F2-01 somente após verificação do sexto commit. Executar check, test (71), build, smoke (34 e approved=true), start. Use resources/fixtures/estudo_A.pdf e estudo_B.pdf.
- Selecione trecho em A e destaque amarelo. Escolha verde e sublinhe outro trecho, em outra página. Teste demais cores, seleção multilinear e Ctrl+C.
- Aumente/diminua zoom, mude página, clique marcação da lista e veja retorno. Alterne tema global e papel PDF escuro; marque texto legível.
- Feche/reabra, reinicie e reabra A; marcações persistem. B não recebe marcas de A. Feche e reabra o painel (F7/F8), alterne abas e formato sem perder dados. Excluir somente marca escolhida. Não marque quando seleção inexistente, sem travar.
- Confirme PDF original intacto (Get-FileHash antes/depois de marcar); offline, busca, sumário, EPUB e fechamento preservados. Reporte observações. Não realizar sétimo commit até checkpoint F2-06.
