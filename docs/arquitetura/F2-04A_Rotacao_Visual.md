# F2-04A — MR-026: Rotação visual de PDF
27/11/2026 — MarcialReader v0.2.0. F2-03 aprovada no Windows (34/34). Primeira entrega de F2-04. Não conclui os demais itens de F2-04: miniaturas, modos avançados e busca refinada seguem programados.

## Uso e contrato
Na barra de controles do PDF, junto ao zoom, use as setas circulares à esquerda e à direita (90° por clique); o indicador 0°, 90°, 180° ou 270° restaura a orientação original ao clicar. Para um documento digitalizado de lado, normalmente basta um giro. O deslocamento visual vale para todas as páginas da aba e é somado à orientação intrínseca de cada página. Retorna a zero ao reabrir o documento; abas abertas são independentes. Funciona com F7/F8 recolhidos e tema/papel escuro. Zoom percentual e número de página não mudam. Rolagem reposicionada no início da região de leitura após o giro.

## Implementação e segurança
Renderização PDF.js com viewport de orientação combinada; dimensões do canvas e TextLayer acompanham o giro, sem criar páginas adicionais. Limites de canvas anteriores preservados. Anotações mantêm coordenadas canônicas e são reprojetadas; destaque, desenho e seleção continuam disponíveis; sublinhado e tachado acompanham a orientação visual. Não grava rotação no PDF, não modifica SQLite ou lockfile e não muda o exportador PDF experimental. Rotação permanente, edição de objetos e OCR permanecem etapas próprias. Fixture sintética de duas páginas, imagem de teste com quadrantes coloridos e segunda página com /Rotate=90; sem informações pessoais. Riscos/gates anteriores preservados.

## Reteste Windows
- Abrir resources/fixtures/estudo_rotacao.pdf ou PDF de teste digitalizado. Girar à esquerda e à direita, verificar 90°, 180°, 270°, retorno a 0° clicando no indicador, proporção e leitura. Na segunda página, 0° respeita a orientação intrínseca do PDF.
- Abrir segundo PDF, girar um e conferir outro intacto; navegar entre páginas e abas, verificar zoom, F7/F8 e papel escuro. Reabrir o PDF confirma 0°.
- PDF com texto: selecionar texto em página girada, destacar/sublinhar/tachar, criar marcação gráfica, retornar a 0°; verificar posicionamento, seleção, lista e exportação. Preservar originais. Testar PDF/EPUB, Caderno e exportação.
- npm.cmd run check, npm.cmd test, npm.cmd run build, npm.cmd run smoke, npm.cmd start. Sem commit; validação Windows pendente.
