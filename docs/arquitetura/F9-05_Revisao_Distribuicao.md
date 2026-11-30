# F9-05 — Revisão de requisitos, licenças, segurança e preparação de distribuição
30/11/2026 (Manaus) | v0.9.0 | revisão documental 1.21 | checkpoint 13 preservado.

F9-04 R2 homologada pelo responsável: 576 unitários, 103 Python, 36 inferências e 245 integrados; logo, identidade visual, instalação global e associação PDF aprovadas. F9-05 é revisão de evidências e controles, não ampliação do produto, não release. O binário R2 e janela Sobre permanecem em 1.20; a documentação do projeto passa a 1.21.

## Matriz SRS-001
A matriz JSON inclui 72 requisitos originais, com aceitação, evidência e lacuna. 26 atendidos no escopo, 41 parciais e 5 pendentes. Estes estados não são percentuais de conclusão comercial. Requisitos M parciais exigem decisão e evidência antes do release. Requisitos C específicos da F9: EDT-07 pendente; ORG-05 parcial; CNV-06 pendente. Não implementar novas funcionalidades sem escopo autorizado.

## Revisão de segurança
- Preservar sandbox, contextIsolation, IPC validado e ausência de Node no renderer; revisar exemplos de conteúdo hostil sem usar dados pessoais. Ferramentas de laboratório não devem ser abertas para arquivos arbitrários.
- Proteção AES-256 e permissões não equivalem a DRM; sanitização e assinatura CMS são provas de laboratório. Não afirmar PAdES ou ICP-Brasil, PDF/X ou conformidade além de PDF/A-2b validado.
- Manter índice IA volátil, consentimento individual e provedor externo desabilitado. Sem upload de documentos nem alterações a modelos.
- F9-03: stress de mil páginas e cinco abas validado; F8-06: amostras de tempo/memória e OCR, não desempenho universal. Meta SRS de corpus 100 MB e EPUB grande exige novo corpus.
- Auditoria npm histórica de F8-06 não é prova atual nem abrange Electron/Chromium, Python, nativos ou modelos. Repetir apenas auditoria passiva, sem audit fix, npm install ou atualização automática. Verificar boletins e suporte de versões antes de distribuir.
- R2 ZIP: verificar SHA-256 externo, manifesto interno, cada entrada e ausência de caminhos inválidos. Relatório de nomes suspeitos é triagem, não DLP. Não executar nem extrair o instalador nesta fase.
- Revalidação em Windows limpo independente, revisão de tráfego/logs, corpus ampliado, análise independente de segurança e processo de atualização assinado permanecem pendentes.

## Distribuição
A decisão permanece BLOCKED: somente ambiente de desenvolvimento/laboratório autorizado. Revisar documentação de instalação, requisitos de runtimes por usuário, avisos de limites, privacidade, licenças e instruções de suporte. Não publicar ZIP, não assinar nem prometer distribuição comercial. Não desativar segurança do Windows. Eventual validação global deve ser feita por administrador autorizado. Revisão jurídica por responsável habilitado antes de distribuição.

Fontes técnicas para revisão (consultadas em 30/11/2026):
- https://www.electronjs.org/docs/latest/tutorial/security
- https://www.electronjs.org/docs/latest/tutorial/electron-timelines
- https://docs.npmjs.com/cli/commands/npm-audit
- https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct
- https://www.mozilla.org/en-US/MPL/2.0/
