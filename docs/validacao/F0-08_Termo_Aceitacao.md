# MarcialReader — Termo de aceitação da Fase 0

**F0-08 | 27/11/2026 | Aprovado pelo responsável; checkpoint Git pendente**
**Baseline:** SRS-001 v1.0 + CR-001 rev0.3 + DS-001 v1.0 + SAD-001 v1.1 + ADR-007.

## 1. Escopo da decisão

Aceitação das provas de viabilidade e da arquitetura para iniciar desenvolvimento, não aceitação de um produto final nem dispensa dos critérios do SRS. F0-01–06 concluídas. F0-07 concluída como consolidação técnica com riscos registrados. F0-08: manifestação expressa recebida em 27/11/2026; quinto commit pendente. A aprovação preserva todos os riscos e gates.

## 2. Evidência POC-05C

Relatório Windows POC-05C-1, Electron 45.5.0, Chromium 156.0.8078.109, runtime Python 3.14.10 / pypdfium2 5.15.2 / PDFium 159.0.8149.0, SQLite 3.50.4, OpenSSL 3.5.9; approved=true, candidato_preservado=true. A cópia do relatório em evidencias/poc05c_20261127_132031_275124.json não contém conteúdo dos documentos ou caminhos pessoais; preservar sem alteração. 

SHA-256 do relatório recebido: `1ef3ce4459f0b9a3d544a895cb88f8f3c9a9c6b84cb7376c779b22dcd9d6f836`.

### Controles automatizados integrados (17/17 PASS)

| ID | Resultado |
|---|---|
| renderer_isolado | PASS |
| rede_bloqueada | PASS |
| rejeita_campo_path | PASS |
| rejeita_protocolo | PASS |
| abrir_texto | PASS |
| abrir_imagem | PASS |
| substituir_texto | PASS |
| formatar | PASS |
| inserir | PASS |
| substituir | PASS |
| mover | PASS |
| excluir | PASS |
| salvar_exclusivo | PASS |
| outro_renderer_negado | PASS |
| cancelar_e_retomar | PASS |
| sem_resultado_apos_abrir | PASS |
| interface_previa_navegacao_tema | PASS |

### Checklist funcional relatado pelo responsável (18/18)

- [x] Interface Electron abre normalmente
- [x] Documento de texto abre corretamente
- [x] Substituição de texto funciona
- [x] Substituição com acentuação funciona
- [x] Formatação de texto funciona
- [x] Documento de imagens abre corretamente
- [x] Inserção de imagem funciona
- [x] Substituição de imagem funciona
- [x] Movimentação e redimensionamento funcionam
- [x] Exclusão de imagem funciona
- [x] Navegação e prévia funcionam
- [x] Salvar como PDF funciona
- [x] PDF editado abre normalmente
- [x] Sobrescrita de arquivo existente é bloqueada
- [x] Documentos originais permanecem intactos
- [x] Temas claro e noturno funcionam
- [x] Funcionamento offline
- [x] Fechamento normal da interface

Observações: campo em branco. Relatório não inclui resultados separados dos 8 testes Node e 4 Python no Windows; esses passaram no ambiente de preparação e são mantidos como regressão.

## 3. Registro de riscos residuais

Nenhum risco abaixo é dispensado pela aprovação da arquitetura. Prioridade indica tratamento, não probabilidade mensurada. Responsável técnico: equipe de desenvolvimento do projeto; aceitação de transição: responsável pelo produto.

| ID | Prioridade | Risco / evidência | Ação verificável | Gate |
|---|---|---|---|---|
| R01 | Alta | Startup/RAM acima de metas preliminares; retenção após fechamento | medir shell unificado, p95, 20 execuções, ciclo prolongado e corpus misto; manter RNFs e metas registradas | F1 medir; antes da release validar metas ou decisão formal de mudança |
| R02 | Crítica | Python/PDFium com privilégios do usuário; processo separado não é sandbox | confinamento Windows de acesso/rede, limites CPU/RAM e árvore; negar inputs fora da política, testes de falha | antes de editar arquivos arbitrários |
| R03 | Alta | EPUB sanitizado, mas origem/publicação e corpus completo pendentes | validar origem separada sem IPC, controle ZIP/XML/recursos, testes de navegação/ativos | antes de liberar documentos não confiáveis |
| R04 | Alta | Escrita exclusiva não é transacional; falha pode deixar saída parcial | staging, validação, promoção exclusiva, recuperação; teste disco cheio, colisão, permissão e assinatura | antes de edição de documentos do usuário |
| R05 | Alta | Dependências nativas e Electron podem ter vulnerabilidades não cobertas por npm audit | inventário/SBOM, revisão de CVEs, versões, hashes, atualizações e regressões | antes de liberar documentos não confiáveis e a cada release |
| R06 | Alta | Sete avisos faltantes; fontes Liberation/ativos/runtime e licenças transitivas | resolver seis itens distintos, revisar componentes finais e obrigações; gerar notices e SBOM | antes de distribuição |
| R07 | Alta | Laboratórios separados; candidato em saída ignorada | baseline único, fontes/patch versionados, provisioning reprodutível, validação em máquina limpa | F1 fundação; antes de instalador |
| R08 | Alta | Cobertura de edição limitada: fontes, layout, objetos complexos, assinaturas e edição cumulativa | detectar capacidades e proteção, fixtures diversificadas, comparação independente, undo/redo | antes de funcionalidades correspondentes |
| R09 | Média | SQLite isolado; estado e migrações do produto ausentes | provas de binding, esquema/migração, backup e recuperação, preferências e locators | F1 e fases 2/3 |
| R10 | Média | Marca, acessibilidade, hardware/Windows e disco | revisar marca e licenças, teste de contraste/teclado/Narrador/escala, instalação em ambiente suportado | antes de distribuição |
| R11 | Média | Funcionalidades futuras ainda não provadas | preservar todos RFs; QPDF/OCR/conversão/assinaturas/biblioteca por fases | conforme SRS |

## 4. Gates de saída

- [x] Provas de leitura PDF e EPUB aceitas no escopo experimental.
- [x] Viabilidade de edição real demonstrada com fixtures.
- [x] Diagnóstico de memória e estabilidade realizado; riscos registrados, sem falsa aprovação de metas.
- [x] Auditoria de dependências, inventário e controles comportamentais documentados; pendências mantidas.
- [x] Integração Electron–Python aprovada no ambiente de referência.
- [x] SAD v1.1 e ADR-007 elaborados.
- [x] Responsável aprova arquitetura e tratamento de riscos residuais como condições de desenvolvimento.
- [ ] Quinto commit confirmado no Git após revisão das alterações e exclusão de saídas/ambientes.

Ao aprovar, o responsável aceita iniciar Fase 1 **sem considerar resolvidos os riscos residuais**. Antes do próximo commit, conferir Git, nomes e diffs; não adicionar .venv, node_modules, runtime privado, dist, saida, logs, documentos pessoais, credenciais ou binários baixados. A cópia verificada do relatório POC-05C sob docs/validacao/evidencias é evidência deliberada, não cópia da pasta de saída. Não executar git add . sem revisão. Preservar histórico e commits anteriores.

## 5. Manifestação do responsável

**Recebida em 27/11/2026:**

> Aprovo o SAD v1.1 e o ADR-007 como baseline de desenvolvimento do MarcialReader. Aceito o encerramento da Fase 0 e o tratamento dos riscos residuais nos gates definidos. Autorizo preparar o quinto commit e iniciar a Fase 1.

Estado da manifestação: **APROVADO**. Checkpoint Git: **PENDENTE**. A autorização é para desenvolvimento; não equivale à aprovação de segurança, performance, edição arbitrária ou distribuição. O próximo commit deve conter exclusivamente a consolidação da Fase 0. F1-01 será aplicada somente após a confirmação local do commit, como nova alteração ainda não versionada. O hash real será registrado no PROJECT_STATE.md da Fase 1.
