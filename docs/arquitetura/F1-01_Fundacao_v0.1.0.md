# F1-01 — Fundação MarcialReader v0.1.0

**Estado:** código preparado, validação Windows pendente. SAD v1.1 e ADR-007 aprovados em 27/11/2026.

## Escopo
- Workspace raiz independente de poc/, mantendo histórico Git.
- Electron, React, TS, Vite e respectivas versões de referência. Lock com 67 pacotes e integridades, incluindo opcionais por plataforma. Leitores e editor não são dependências ainda.
- Pastas definitivas para main, preload, renderer, core, shared e adaptadores.
- Janela mínima de desenvolvimento com marca textual e paleta clara DS-001. Não é a interface final; não possui botões fictícios nem acesso a documentos.
- Nenhuma ponte privilegiada nesta etapa; protocolo local de ativos compilados, CSP, sessão em memória isolada, bloqueio de recursos externos, permissões negadas, popups/navegação/webviews bloqueados. Sem servidor web de desenvolvimento, modo de entrega utiliza build Vite local.
- Não modifica PoCs, versões históricas, SRS, sistema, arquivos pessoais, runtime Python ou configurações Git globais.

## Comandos na raiz do projeto

```powershell
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw "Falha na instalacao." }
npm.cmd run check
if ($LASTEXITCODE -ne 0) { throw "Falha na verificacao." }
npm.cmd test
if ($LASTEXITCODE -ne 0) { throw "Falha nos testes." }
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Falha no build." }
npm.cmd run smoke
if ($LASTEXITCODE -ne 0) { throw "Falha no smoke." }
npm.cmd start
```

Internet necessária para instalar dependências e obter Electron para Windows se ausentes do cache. Depois da instalação, build, testes e execução não exigem internet. O teste de rede usa apenas servidor local em loopback com controle positivo. Não usar npm audit fix, npm install sem versões ou flags para desabilitar o sandbox.

## Resultados esperados
- [ ] npm ci concluído (sem atualizar o lock).
- [ ] TypeScript e sintaxe aprovados.
- [ ] 6 testes unitários aprovados.
- [ ] Build Vite concluído.
- [ ] Smoke Electron: 5 PASS (janela React, renderer isolado sem API, arquivos restritos, popup negado, rede local bloqueada), approved=true.
- [ ] Janela MarcialReader — Fundação 0.1.0 abre e fecha normalmente.
- [ ] PoCs anteriores preservadas; Git status mostra a nova fundação, não node_modules, dist ou saídas.

## Evidência de preparação
Instalação Linux offline via cache com scripts desativados, 67 entradas de lock com resolved/integrity e 35 pacotes instalados na plataforma. TypeScript/sintaxe, 6/6 Node, build e 5/5 Electron 45.5.0 real / Chromium 156.0.8078.109 em modo headless com GPU desativada nesse ambiente específico. Não testado npm ci com a instalação do binário Windows, janela gráfica Windows, corpus de documentos, RAM ou startup final.

## Próxima tarefa após validação
F1-02: implementar shell integrado fiel ao DS-001 e aos atalhos/padrões MR aprovados. F1-03: contratos e serviços. Não antecipar edição arbitrária ou distribuição.
