# F1-02 — Interface principal MarcialReader v0.1.0
**27/11/2026 | Estado: implementação preparada para validação Windows.**

## Escopo
Shell integrado próprio em React, conforme DS-001 v1.0: marca textual (ícone final pendente), azul claro por padrão, tema noturno, Ribbon com categorias Arquivo, Leitura, Exibir e Ferramentas, painel Meu Espaço, área central, faixa de abas e rodapé. Os tokens são centralizados. Não reproduz interface proprietária ou conteúdo do portal.

- F7 recolhe/restaura Meu Espaço. F8 recolhe/restaura cabeçalho e Ribbon. Faixa de abas e controles continuam acessíveis. Compactar/Expandir é independente, restaura o último modo.
- Tema e três preferências de layout salvas em localStorage da sessão dedicada persistente; valores validados, fallback padrão. A sessão smoke é separada, em memória; não muda preferências do usuário. Não importa preferências dos laboratórios. F1-03 tratará esquema de persistência definitivo; sem SQLite ou metadados de documentos nesta entrega.
- Até cinco **áreas de trabalho vazias**, apenas para validar ciclo da interface. Início permanentemente acessível. Seleção, fechar individual, menu contextual Fechar esta aba/outras/todas, Escape, clique externo, Shift+F10 e setas no menu. Não são abas de PDF/EPUB, não persistem na reinicialização, não representam limite final.
- Abertura, leitura e edição ainda desabilitadas com explicação. Sem acesso a arquivos, IPC ou serviço Python. Ferramentas futuras desabilitadas. Manter controles de segurança F1-01: CSP, sessão restrita a ativos locais, permissões/rede/popup/navegação bloqueados, isolamento do renderer. Não criar integração do portal.
- Não altera dependências, lockfile, PoCs, SRS, SAD ou ADRs. Alteração no script de teste do package.json apenas. Não repetir instalação; aplicar sobre a F1-01 aprovada.
- Layout responsivo com rolagem na área de conteúdo para janelas menores. Navegação por teclado, foco destacável, controles nomeados. Avaliação WCAG/Narrador e escalas Windows ainda pendentes.

## Testes na preparação
- 6 testes de fundação + 12 de modelo UI = 18 aprovados; TypeScript e build Vite aprovados.
- 11/11 controles Electron 45.5.0/Chromium 156.0.8078.109 no Linux headless (GPU desativada somente na preparação). Inclui 5 controles F1-01 e 6 verificações de layout/temas/abas/persistência.
- Prova adicional com perfil temporário persistente: duas execuções Electron independentes, gravação e retomada de tema/painel/barras/compactação aprovadas. Instrumentação de teste não integra o aplicativo.
- Capturas reais Electron claro/noturno 1366×768 e noturno 900×600 inspecionadas; sem avaliação conclusiva de Windows DPI, SO ou acessibilidade. Sem benchmarks nem certificação de segurança. Windows manual pendente.

## Reteste Windows
Executar na raiz:
```powershell
npm.cmd run check
if ($LASTEXITCODE -ne 0) { throw "Falha no check." }
npm.cmd test
if ($LASTEXITCODE -ne 0) { throw "Falha nos testes." }
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Falha no build." }
npm.cmd run smoke
if ($LASTEXITCODE -ne 0) { throw "Falha no smoke." }
npm.cmd start
```

## Checklist funcional
- [ ] Janela abre com a identidade clara MarcialReader; ribbon e Meu Espaço visíveis.
- [ ] Tema claro/noturno alterna sem reiniciar.
- [ ] F7 por tecla e botão recolhe/restaura Meu Espaço.
- [ ] F8 por tecla e botão recolhe/restaura cabeçalho e ribbon; abas permanecem visíveis.
- [ ] F7/F8 independentes; manter tecla pressionada não alterna repetidamente.
- [ ] Compactar/Expandir funciona; F8 restaura modo anterior.
- [ ] Botão + cria até cinco áreas vazias e alterna entre áreas e Início.
- [ ] Fechar uma aba, outras e todas; menu da aba inativa funciona.
- [ ] Esc e clique fora fecham menu sem fechar abas.
- [ ] Tema, painel, barras e compactação persistem depois de fechar e reabrir.
- [ ] Categorias da ribbon navegam; ferramentas não integradas claramente desabilitadas.
- [ ] Janela menor/maximizada continua utilizável; conteúdo acessível por rolagem.
- [ ] Abre offline sem exigir conexão; fechamento normal.
- [ ] TypeScript, 18 testes, build, smoke 11/11 e PoCs preservadas.

Nenhum novo commit ainda. Após aprovação desta etapa, F1-03 contratos, serviços centrais e persistência.
