# F5-06 — Qualidade, segurança e consolidação
MarcialReader v0.5.0 · revisão 0.86 · 28/11/2026.
F5-01 a F5-05 homologadas; nono checkpoint Git 60b33161c66bb671358938b20f375412b6e379e5. F5-06 em validação, sem décimo commit.

## Coleta
Reutiliza a carga comparável F4-06: cinco inicializações, 20 PDFs (100, 500, 1000 páginas), uma abertura EPUB, cinco ciclos de cinco abas, seis cenários de estudo e seis de criação/manipulação. Registra hashes de originais, integridade SQLite em memória, versão dos motores, métricas de memória e tempos. Adiciona 13 cenários F5 após o repouso e cargas anteriores, sem contaminar métricas SAD: os 12 testes UI/IPC de F5-01 a F5-05 (extraídos sem alteração para um módulo compartilhado com smoke), mais verificação de reabertura dos três PDFs gerados, texto editado e contagem de páginas. Relatório registra os cinco arquivos de saída sintéticos e hashes, e duas amostragens agregadas de memória do Electron antes/depois da reabertura; não inclui pico do subprocesso Python nem garante ausência de vazamento. A coleta usa perfil temporário com SQLite em memória; nenhum arquivo pessoal é aberto. Os testes de recuperação Python usam dados sintéticos.

## Integridade e inventário
O manifesto referencia os arquivos exatos dos dois artefatos privados aprovados na F5-01, com suas SHA-256 originais e 2.298 arquivos (81 avisos/licenças identificados). A ferramenta calcula hashes e verifica presença, tamanho, conteúdo e arquivos extras; não segue links simbólicos. Não reinstala nem altera o runtime. Divergência ou aviso Electron ausente interrompe a coleta funcional antes de acionar o editor; preserve o runtime e envie o relatório para análise. Inventário npm compara versões locais à versão do lock e registra licenças declaradas e avisos; Electron inclui LICENSE e LICENSES.chromium.html. Build hash abrange todos arquivos regulares de dist (escopo ampliado; não comparar hash de builds das fases anteriores). 
Auditoria npm opcional por --audit consulta registry e exige internet, não altera dependências. Erro ou ausência não equivale a zero vulnerabilidades; resultado de auditoria separado de completed. Não cobre vulnerabilidades do Python, PDFium, componentes nativos ou todas as transitivas embarcadas. O inventário não é SBOM completo, análise jurídica ou autorização comercial; revisão completa de licenças, avisos de distribuição, CVEs, SBOM e dependências embarcadas continuam gates pré-release.

## Restrições de segurança
Não há alteração de funcionalidades, motor, dependências, schema SQLite ou gate de edição nativa. O editor nativo é restrito às fixtures conhecidas; sandbox do renderer, IPC limitado, hashes, subprocesso, timeout e validação não substituem confinamento OS real. EPUB editável somente demonstração sem DRM; comparação por posição das páginas, amostragem visual e texto normalizado, sem OCR ou garantia forense. 
Não liberar entrada arbitrária ao PDFium sem identidade restrita, acesso mínimo a arquivos/rede, árvore de processos, limites de recursos, corpus adversarial e condições SAD/ADR. Gate permanece ABERTO. Testes no Linux com adaptador de laboratório não são evidência de confinamento Windows.

## Metas originais (inalteradas)
Inicialização máximo de cinco <= 5000 ms; PDF abertura p95 de vinte <= 3000 ms; mediana working set agregada vazio <= 250 MiB, um PDF <= 500 MiB, cinco abas <= 1000 MiB. Dados sintéticos; amostras não são picos e podem contar páginas compartilhadas mais de uma vez. Memória após repouso/edição registrada sem meta nova. Compare com F4-06, que ficou acima da meta vazia; preservar riscos residuais, não reduzir alvos. --quick serve apenas diagnóstico, não homologação final. 

## Gate F5-06
- TypeScript, 256 unitários, 3 Python recuperação, 22 Python editor, build, 123 integrados com approved: true.
- Relatório F5-06 completo (completed: true, quick: false), 11 checks, 13 cenários F5, 8 originais F5 intactos, 5 saídas, inventário runtime MATCH, avisos, audit COMPLETED; revisar contagens de vulnerabilidades e metas, não confundir sucesso da coleta com conformidade.
- Homologação complementar manual, incluindo reabrir cópias em leitor, anotações/biblioteca, backup e recuperação isolada, offline e regressões.
- Enviar JSON completo, não banco pessoal. Somente depois da análise e aceite explícito dos riscos preparar consolidação F5-06, termo de qualidade e décimo commit. Sem git add . indiscriminado; não incluir artefatos gerados, runtime privado, dependências, dist ou dados pessoais. Fase 6 após checkpoint e comando do responsável.
