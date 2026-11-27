# POC-05 — Plano de validação técnica (candidato)

## 05A — diagnóstico preliminar
- Baseline PDFium em corpus sintético, 3 amostras por tamanho, SHA-256 e verificação de texto e bitmap em 3 páginas.
- SQLite temporário: integridade, WAL, relacionamentos, persistência, transações e parâmetros.
- Inventário dos locks e metadados locais. Revisão de marcadores de segurança no código distribuído. Não modifica aplicações.

## 05B — qualidade dos leitores e revisão de segurança
- Medir startup e tempo completo de abertura em PDF.js/EPUB.js, RAM agregada (processos Electron), CPU e responsividade. Medir mais de um documento e casos de fontes/imagens complexas. Definir corpus e método antes de aprovar metas de 5 s, 3 s, 250/500 MB; não comparar diretamente com benchmark PDFium.
- Testar permissões, navegação, negação de IPC de frames não autorizados, conteúdo EPUB inerte e isolamento de origem, rede bloqueada e limites de arquivos/recursos. Somente fixtures inofensivas e ambiente controlado. Não usar malware real.
- Inventariar e auditar vulnerabilidades das dependências npm e Python, inclusive Electron/Chromium/PDFium nativos; audit de npm não cobre todas as camadas. Auditar avisos e licenças de componentes distribuídos, inclusive binários e fontes. Não fazer atualizações automáticas; revisar impacto e repetir regressões. Se autorizado, `npm.cmd audit --json` em cada leitor consulta o registro npm e transmite metadados da árvore; não é necessário para etapa offline 05A. Não executar audit fix.

## 05C — integração e arquitetura
- Validar Electron -> serviço Python via subprocesso sem shell, argumentos fixos/validados, protocolo JSON versionado, timeout/cancelamento, limitação de recursos, controle de handles de documentos, saídas novas e validação do PDF reaberto. Evitar expor paths arbitrários ao renderer. Analisar isolamento do processo Python e política de execução.
- Selecionar arquitetura candidata para v0.1.0, ADRs e SAD revisados. Tkinter continua experimental; não substituir Electron. Não aceitar edição arbitrária com base nas fixtures POC-04.
- Definir riscos residuais, critérios de aceitação e bloqueios de distribuição. Encerrar F0-07/F0-08 somente com evidências documentadas e pendências explicitamente aceitas.

## Revisão estática inicial do código entregue
A reconstrução a partir dos ZIPs distribuídos mostra `contextIsolation:true`, `sandbox:true`, `nodeIntegration:false`, `webSecurity:true`, `webviewTag:false`, CSP restritiva, preload com contextBridge, verificações de remetente/frame IPC e handlers de navegação, rede e permissões. Não inspecionamos o repositório Windows nem executamos Electron nesta etapa. A presença de marcadores não substitui testes comportamentais. O isolamento de origem dedicado para EPUB, controle de recursos PDF, atualizações, vulnerabilidades transitivas e licenças de distribuição seguem pendentes. O código de edição Python não constitui sandbox.

Referências oficiais consultadas 26/11/2026:
- https://www.electronjs.org/docs/latest/tutorial/security/
- https://docs.npmjs.com/cli/commands/npm-audit/
- https://pypdfium2.readthedocs.io/en/stable/readme.html
