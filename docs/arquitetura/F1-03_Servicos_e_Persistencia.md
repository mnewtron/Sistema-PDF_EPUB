# F1-03 — Serviços centrais e persistência v0.1.0
**Estado:** atualização preparada para validação Windows. F1-02 19/19 aprovada pelo responsável.

## Entrega
- SQLite embarcado no Electron, banco local em %APPDATA%\MarcialReader-Development\marcialreader.sqlite, sem nova dependência npm e sem Python para a leitura. A localização final de dados é experimental.
- Migração de tema, Meu Espaço, barras e compactação: usa localStorage F1-02 apenas na primeira inicialização; depois SQLite é fonte oficial. Não apagar o armazenamento antigo. Não alterar documentos ou PoCs. O rodapé informa SQLite local · Offline, ou alerta se preferências não forem salvas.
- Contratos TypeScript e bridge mínima para preferências. Nenhum acesso a documento pelo renderer, caminhos, APIs de SQL, shell ou edição; abertura de PDF/EPUB continua bloqueada até F1-04.
- Serviço interno de identidade de documento e anotações, filtros e geração TXT, testado com dados sintéticos e sem acionar UI/arquivo de destino. CR-002 registra necessidades EST-01 a EST-08, sem mudança formal de baseline. Caderno de Estudos marcado como planejado.
- ADR-008 registra decisão, schema, limites, licenças e gates; usuário poderá navegar pelas marcações e salvar/exportar em etapa apropriada.
- Instância única normal; smoke separado usa banco em memória que não cria ou altera o banco real. Não importar anotações de arquivos do usuário.
- Backup de fontes/documentação na aplicação da atualização; rotina de backup/restore do DB real ainda pendente. Dados experimentais não criptografados, não compartilhar banco (pode conter dados de estudo quando integrado). Não apagar arquivos sqlite, -wal ou -shm.

## Evidências locais
- 33/33 testes Node (18 anteriores + 15 novos), TypeScript/aprovação de sintaxe, build Vite.
- 15/15 controles Electron 45.5.0/Chromium 156.0.8078.109, SQLite 3.54.1, Linux headless, GPU desativada somente no ambiente de preparação. 11 regressões de shell e segurança (contrato IPC mínimo atualizado), mais schema/migração, payload rejeitado, outro renderer negado, Caderno sintético.
- Teste separado em três processos com perfil temporário valida migração localStorage F1-02 -> banco, reabertura e precedência do banco mesmo se preferência antiga mudar. Instrumentação contorna singleton apenas no sandbox de teste devido à impossibilidade de criar seu socket. Proteção mantida na entrega. Reteste Windows necessário.
- Unidade demonstra hash de revisão, geometria, integridade, parametrização, persistência, segregação por documento, filtros, exportação de trecho sintético e bytes de fixture preservados. Não constitui prova de anotações visuais reais, OCR ou exportação em arquivo.

## Executar após aplicar atualização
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

## Validação Windows
- [ ] Rev0.44 atualizada; nenhum pacote npm novo instalado.
- [ ] TypeScript e 33 testes aprovados.
- [ ] Build e 15 controles smoke aprovados (approved=true; informar sqlite).
- [ ] Aplicação abre, mostra SQLite local · Offline no rodapé; Caderno de Estudos planejado.
- [ ] Preferências F1-02 preservadas após migração (comparar com estado anterior).
- [ ] Tema, F7, F8, compacto, abas e menu continuam funcionando.
- [ ] Após alterar tema e layout, fechar e reabrir: novas preferências persistem.
- [ ] Abrir segunda instância enquanto a primeira está aberta não cria outra janela de aplicação.
- [ ] Offline/fechamento normal e PoCs intactas.

Não realizar commit até a validação. F1-04: integrar leitores de forma incremental; preservar seleção/busca/sumário e preparar dados do Caderno conforme CR-002, sem liberar arbitrariamente o editor PDFium.
