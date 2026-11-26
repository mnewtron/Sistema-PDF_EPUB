# PoC 01/02 — MarcialReader
**Experimental, não é MVP nem instalador.** Apenas um PDF de teste aberto por vez. Não há EPUB, edição, pesquisa, anotações, impressão, zoom ajustado à janela, nem abas múltiplas.

No PowerShell, nesta pasta: `npm.cmd install`, `npm.cmd run check`, `npm.cmd run build`, `npm.cmd start`. Use apenas arquivos de teste confiáveis. A instalação exige rede; depois do build a leitura deve funcionar offline. Sem necessidade de administrador. Não execute `npm audit fix --force` nem desative políticas de segurança para contornar erros. Preserve package-lock.json gerado.

Roteiro: abrir `fixtures/MarcialReader_teste.pdf` pelo botão Abrir PDF; confirmar 3 páginas; navegar 1→2→3→2; zoom 50–200%; alternar tema e verificar papel branco e faixa azul; fechar/reabrir e verificar preferência; abrir `fixtures/invalido.pdf` e verificar mensagem sem travamento; testar novamente com rede desconectada, se autorizado. Comparar SHA256 antes/depois. Registrar tempo indicativo de primeira página, RAM e erros. Não testar documentos particulares nem maliciosos nesta rodada.

Limitação da entrega: npm inacessível no ambiente de preparação; versões de dependências diretas candidatas, lockfile não gerado, build e testes Windows pendentes. A tipagem e a API PDF.js devem ser confirmadas com as dependências reais. O ícone MR é provisório. O PoC não usa banco de dados.
