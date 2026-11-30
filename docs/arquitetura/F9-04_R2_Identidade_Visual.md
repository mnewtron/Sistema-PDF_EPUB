# F9-04 R2 — Identidade visual e modernização
30/11/2026 (Manaus) | v0.9.0 | revisão 1.20 em validação.

- F9-04 R1 homologada; 13º checkpoint preservado. Logo do responsável em resources/branding/logo-original.png sem alteração de bytes; ícone derivado por recorte das margens transparentes e ajuste técnico de tamanho, sem redesenhar o símbolo. PNG local 256 px; ICO 16/24/32/48/64/128/256 px.
- Cabeçalho com logo de 28 px, tela inicial e janela Sobre acessível por logo ou botão. Sobre apresenta versão/revisão, escopo de laboratório e privacidade; Esc/Fechar retornam o foco.
- Categorias com acentos semânticos (azul, ciano, violeta, rosa, verde, laranja), rótulos preservados; estados selecionado/hover, bordas arredondadas, transições de 140 ms e entrada de grupo de 160 ms. Respeito a prefers-reduced-motion e forced-colors. Sem animação de documentos, alteração de tamanho dos comandos, fontes ou atalhos. Regressão dimensional F9-02 R1 em 1920/1366 e escala até 200% mantida.
- CSP intacta. Apenas URL exata local brand/marcialreader.png adicionada à lista de ativos; sem navegação externa, IPC ou dependências adicionais.
- No Windows, aplica recursos RT_ICON/RT_GROUP_ICON via Win32 somente na cópia staged MarcialReader.exe, preserva demais recursos, confere dados reabertos e hash do Electron original. A assinatura da cópia não é garantida; nenhuma assinatura comercial adicionada, nenhuma desativação de proteção do Windows. Atalhos e PDF usam o próprio executável como ícone. Cache do Explorer pode atrasar a atualização visual.
- Gerenciador reconhece revisões 1.18/1.19/1.20, atualiza para 1.20 e não altera perfil, localização, associação padrão, dependências ou runtimes. Administração global apenas pelo responsável autorizado.
- Esperado Windows: 576 unitários, 103 Python (75 + 14 + 8 + 6), 36 inferências, 245 integrados (960). Testes de Win32 reais e atualização do executável no Windows pendentes. Sem commit e sem publicação.
