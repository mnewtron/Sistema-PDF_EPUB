# F9-02 R1 — Refinamento da altura dos menus
29/11/2026 | revisão 1.16 | v0.9.0 | homologada.

Ajuste visual solicitado após homologação da F9-02. Apenas densidade das barras: menor espaçamento vertical, cabeçalho em uma linha quando há espaço, títulos de grupos mais enxutos, distribuição de largura proporcional ao número de comandos, ícones de 16 px, rótulos de 12 px e alvos de 28 px (32 px no modo expandido). Mantém os 35 comandos e 5 grupos de Ferramentas, sem truncar rótulos, foco e cores forçadas, layout responsivo e atalhos. Não altera fonte ou zoom de leitura. Janela muito estreita pode exigir rolagem vertical das barras, não horizontal.

## Evidência comparativa Electron/Linux em escala 100%
Ferramentas, px lógicos; compacto:
- 1920x1080: faixa 137→113; barras superiores 226→178; região de trabalho 782→840.
- 1366x768: faixa 165→113; barras superiores 254→178; região de trabalho 442→528.
- 900x600: faixa 285→190; barras superiores 288→255; região de trabalho 198→252.
Expandido 1366x768: faixa 183→117; região de trabalho 409→520. Medidas de desenvolvimento, não garantias de DPI Windows.

## Testes
547 unitários (2 novos), 234 integrados esperados (2 novos). Testes de densidade medem os limites de altura, área livre, rótulos inteiros, tamanho de controle e ausência de rolagem horizontal em 1920/1366. Regressão de todas as categorias, modos, escalas, teclado, acessibilidade, 75 Python e 36 inferências. 892 verificações esperadas. Teste visual Windows e Narrador aprovados pelo responsável em 29/11/2026; 28/28 critérios e 892 verificações, sem observações. Nenhum commit.
