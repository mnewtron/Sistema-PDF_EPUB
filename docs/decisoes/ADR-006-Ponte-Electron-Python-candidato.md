# ADR-006 — Ponte entre Electron e motor PDFium (candidato)
**Estado:** proposta em validação POC-05C; não aprovada para produção.
**Data:** 27/11/2026.

## Contexto
As provas PDF.js, EPUB.js e PDFium foram validadas separadamente. SEC-003C.1 aprovou runtime de edição Python 3.14.10 x64, pypdfium2 5.15.2/PDFium 159.0.8149.0. O produto deverá atuar offline em Windows e operar com arquivos locais diversos. PDFium não deve executar entradas não confiáveis sem isolamento adequado.

## Decisão candidata
Interface Electron → contextBridge com três métodos → IPC validado no processo principal → broker → subprocesso Python local por operação (sem shell), JSON versionado e resposta de tamanho limitado. Motor local privado com versões e hashes aprovados, sem dependência de Python instalado globalmente para o produto futuro. Renderer recebe prévias, não recebe paths ou bytes PDF editados; processo principal autoriza cada salvamento via diálogo nativo e criação exclusiva.

Alternativas: servidor HTTP local (porta, autenticação, ciclo de vida e superfície extras), subprocesso persistente (melhor amortização de startup, mas exige isolamento de documentos, concorrência e recuperação mais complexos), addon nativo direto no Electron (acoplamento ABI, risco de falha no processo principal). A prova usa subprocesso efêmero por ser simples e recuperável; medir overhead na Fase 1.

## Limites e requisitos futuros
Somente duas fixtures de hash conhecido, sem edição acumulativa, operações de texto/imagem já validadas. Abertura mainstream continua PDF.js/EPUB.js. Processo Python separado e -I limitam acoplamento/importação, mas **não equivalem a sandbox de SO**. Antes de editar entradas arbitrárias: política de confinamento Windows (identidade/restrições de acesso e rede), Job Object/controle memória CPU e árvore de processos, limites de tamanho e complexidade, tratamento de crash, staging privado, escrita transacional, revisão de integridade e testes específicos. Renderer não pode fornecer caminhos ou comandos de shell. Avaliar handles de documento emitidos pelo main, revisão de assinatura e proteção PDF, mecanismo de saída/rollback, licenciamento do instalador. Pendências são gates de produção, não demonstradas pela PoC.

## Evidência
17 verificações integradas locais Electron Linux reais, 12 testes unitários (8 Node, 4 Python). Windows e validação manual pendentes. Referências: https://www.electronjs.org/docs/latest/tutorial/security/ e https://nodejs.org/docs/latest-v24.x/api/child_process.html.
