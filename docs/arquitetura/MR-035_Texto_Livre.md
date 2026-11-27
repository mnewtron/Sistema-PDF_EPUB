# MR-035 — Inserir texto livre em PDF
Data: 27/11/2026. MarcialReader 0.2.0, atualização adicional após F2-05A.

## Requisito
Ferramenta T na barra Anotar PDF. Selecionar a ferramenta, a cor e o tamanho (8–48 pt), clicar sobre uma página e digitar texto multilinha. Salvar o texto como anotação local visível, em vez de ícone de comentário. Editar texto, tamanho, cor, comentário e etiqueta no painel Marcações; navegar até o item e excluir individualmente. Esc retorna à seleção normal. Mantém a ferramenta ativa após salvar. A posição acompanha zoom, rotação e demais modos de leitura. No papel escuro, cores recebem contraste visual alternativo; as cores salvas não mudam.

## Arquitetura e limites
- Sem alterações nas dependências, nas provas de conceito ou no PDF original. Compatível com as cinco abas atuais, offline.
- SQLite schema 3: novo tipo freetext; âncora canônica normalizada com tamanho em pontos e dimensões da página. Preto e vermelho acrescentados exclusivamente para texto livre; cinco cores das demais ferramentas preservadas. Migração transacional e backup do SQLite anterior antes da migração. Não usar versão antiga do aplicativo contra banco schema 3.
- Fonte padrão Arial/Helvetica, até 1.000 caracteres, 20 linhas e caracteres latinos WinAnsi, incluindo acentuação portuguesa. Texto grande que não cabe na página é rejeitado com mensagem; inserção próxima da borda é ajustada para dentro. Não há edição por arraste ou troca de família tipográfica nesta entrega.
- Texto livre fica pesquisável/filtrável no Caderno de Estudos, exportável nos relatórios TXT, Markdown, Word e PDF. Pesquisa Ctrl+F permanece restrita ao texto nativo do documento. Comentários e etiquetas associados permanecem no banco/Caderno; a cópia PDF anexa o texto visível como anotação FreeText nativa com aparência. O texto integra a impressão quando a opção de incluir marcações locais está marcada. Continuam os limites e restrições de impressão/exportação anteriores.
- Não modifica o conteúdo original da página. A edição de texto e imagens já provada no POC-04 será integrada em fase própria. Sem alterações de metas de desempenho ou riscos residuais.

## Critérios de aceitação Windows
Inserir texto de uma e múltiplas linhas com acentos, testar cores e tamanhos, editar/excluir/navegar, testar persistência, dois PDFs e três modos de página, zoom, rotação, papel escuro, impressão com e sem marcações e cópia PDF em leitor externo. Confirmar original intacto e marcações anteriores preservadas. Retestar EPUB, F7/F8, busca/ESC e offline.
