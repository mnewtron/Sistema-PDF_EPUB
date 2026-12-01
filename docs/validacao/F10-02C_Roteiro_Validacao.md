# F10-02C — validação manual

Use exclusivamente o perfil de desenvolvimento e amostras sintéticas. Feche o
aplicativo antes da atualização. Execute o roteiro PowerShell do pacote.
Depois, npm.cmd start e abra resources/fixtures/estudo_metadados.pdf, estudo_A.pdf
e f1002b_epub3.epub. Adicione os três à biblioteca se ainda não cadastrados.

## Biblioteca
1. Pesquise por termos do título/autor em ordem invertida e sem acentos.
2. Selecione PDF e EPUB e combine com busca, favorito e coleção.
3. Teste Com posição / Sem posição. São posições registradas, não conclusão.
4. Ordene por nome A–Z e Z–A, cadastro recente, última leitura.
5. Limpe filtros; todos os registros reaparecem sem alterações.
6. Verifique abertura, remoção de referência (somente se desejar em cadastro de teste),
   capas e metadados, coleções e favoritos; não exclua documentos pessoais.

## Histórico
1. Volte ao Início; busque pelo nome do arquivo e combine com formato.
2. Abra um resultado; posição preservada. Fecha e volte ao Início.
3. Limpe filtros; históricos permanecem. Verifique lista vazia com busca inexistente.
4. Não confirme a limpeza de seu histórico real; o teste isolado valida a limpeza.

## Caderno
1. Faça dois destaques PDF em páginas diferentes; acrescente comentário e etiqueta
   a um deles. Faça uma marcação EPUB com comentário e etiqueta.
2. Abra Caderno de Estudos. Filtre por PDF/EPUB, comentário, etiqueta, cor e texto.
3. Confira referências e rótulos Página/Seção; ordenar crescente/decrescente.
4. Exporte os resultados filtrados em TXT para pasta externa ao projeto, com nome
   novo. Confira apenas os registros selecionados e suas referências.
5. Tente repetir exportação com mesmo nome (bloqueada), cancele o salvamento.
6. Limpe filtros; outras marcações reaparecem. Navegue para uma marcação com
   documento aberto. Feche a aba e confira que a anotação ainda consta no Caderno.
7. Teste temas e teclado; feche e reabra o aplicativo e confira dados.
8. Registre qualquer anomalia. Nenhum commit nesta etapa.
