# MR-036 — Persistência de ajuste visual PDF
Versão de desenvolvimento 0.3.0, reteste F3-01.

## Problema
Relato do responsável: após reiniciar o aplicativo, o PDF volta à apresentação de página inteira, embora a última escolha tenha sido Ajustar à largura. A versão anterior mantinha fit e zoom somente no modelo da aba; ao abrir um PDF o modelo reinicializava fit=manual e zoom=100, sem consultar o SQLite. A persistência da biblioteca após reinício foi marcada pendente separadamente.

## Correção
- Persistir `fit` (manual, width, page) e `zoom` (inteiro 50–200) por revisão SHA-256 do PDF na tabela preferences já existente, chave pdf.view.<hash>. Nenhuma alteração de versão de schema ou dependência.
- Recuperar a preferência antes de criar a aba, tanto por seletor nativo, arrastar/soltar, quanto reabrir pela biblioteca.
- Salvar somente alterações intencionais do usuário nos controles de ajuste e zoom. Abertura, troca de abas e redimensionamento automático não sobrescrevem a preferência. Se várias abas exibirem a mesma revisão, suas visualizações ainda são independentes enquanto abertas, e o último ajuste intencional salvo dessa revisão será usado ao reabrir.
- Na ausência de preferência manter o padrão anterior, zoom manual 100%. Em falha de leitura/gravação notificar o usuário.
- Manter zoom manual, rotação, modo de layout, paginação, papel e demais recursos com o comportamento anterior, exceto a persistência de fit/zoom. Posição PDF e demais preferências por documento são escopo posterior, não cobertos por MR-036.
- IPC exige lease PDF válido e origem autorizada; não recebe caminho nem fingerprint do renderer. Não escreve no PDF. Remover referência de biblioteca não elimina a preferência.
- Persistência do catálogo verificada com banco temporário em disco fechado e reaberto e novo serviço; resultado Windows real ainda pendente. Não limpar o banco, não alterar perfil, não apagar backups.
