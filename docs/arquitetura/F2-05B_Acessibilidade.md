# F2-05B — Acessibilidade e usabilidade
27/11/2026. Base MR-035 aprovada e migração Windows 11 aprovada. Sem alterações de Node, dependências, lockfile, SQLite, segurança, metas de qualidade ou layout de leitura persistido.

## Requisitos e implementação
- F1 e botão de ajuda de teclado sempre disponível, inclusive com F8 recolhido. Diálogo modal nativo com foco inicial, Esc/F1 para fechar e restauração de foco. Impede atalhos globais enquanto aberto.
- F6/Shift+F6 percorrem regiões visíveis da interface: cabeçalho, categorias e ferramentas, abas, controles rápidos, Meu Espaço, painéis de busca/anotações, controles e área de leitura, Caderno; regiões recolhidas ficam fora do ciclo.
- Ctrl+Tab/Ctrl+Shift+Tab alternam abas incluindo Início. Shift+F10 abre menu da aba; setas percorrem opções e Esc retorna ao foco da aba. Tab/Shift+Tab continuam nativos.
- PDF: Page Up/Down e Home/End quando área de leitura focada nos modos de página única/dupla; rolagem nativa mantida no contínuo. EPUB: setas continuam virando páginas na área de leitura, não em botões, seletores, campos ou diálogos.
- Rótulos explícitos de botões icônicos, regiões e páginas, indicação de estado atual, texto extraível apresentado à árvore de acessibilidade, avisos/status de busca e Caderno. Foco visível em ambos os temas, estilos de cores forçadas, contraste dos tokens essenciais e limites de controles. Restauração de foco em painéis recolhidos, aba fechada, Caderno e diálogo.
- Layout adaptativo com rolagem nas barras e controles em área pequena; ajuste de impressão em uma coluna no viewport estreito. Não aumenta a escala nativa do Windows nem altera zoom de documento. F7/F8 continuam disponíveis.

## Evidência e limites
Critérios de contraste e foco inspirados nas orientações WCAG 2.2 (W3C https://www.w3.org/WAI/WCAG22/). Teste automatizado dos tokens e árvore de acessibilidade Chromium; não certifica conformidade WCAG. Ordem de leitura de PDFs complexos depende do texto extraído e de suas estruturas; PDF digitalizado sem texto precisa de OCR em fase própria. Desenhos e posicionamento de texto livre ainda usam mouse. Apoio a Narrador/NVDA, ajustes OS de DPI e contraste, teclado e tamanho reduzido dependem de reteste Windows. Ampliação simulada Chromium não equivale a DPI físico de Windows. 
