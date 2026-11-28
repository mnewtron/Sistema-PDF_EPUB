# F4-06 — Qualidade, segurança e consolidação do MarcialReader v0.4.0

## Estado e escopo

F4-01 a F4-05 homologadas pelo responsável. Oitavo commit ccf65107f4127f25bcbd85b87c4065f625bc3e9c. Revisão 0.79: 5/6, F4-06 em validação. O nono commit NÃO é criado pelo aplicador. Não há nova dependência, mudança de schema SQLite, alteração da UI ou de funcionalidades do leitor.

A coleta usa um perfil temporário, documentos sintéticos versionados e diálogos simulados. As cópias geradas ficam no perfil de teste e não são adicionadas ao repositório. O relatório não acessa a biblioteca pessoal. Além da carga já adotada nas fases anteriores, seis cenários exercitam criação em branco, criação de imagens JPG/PNG, duplicação e reabertura no organizador, recorte, otimização e compactação JPEG equilibrada de digitalização; verificam contagem de páginas, conteúdo/rotação quando pertinente, dimensões de arquivo e hashes dos originais. O conjunto de estudos utiliza explicitamente página única e zoom manual de 100% na pesquisa automatizada para verificar o marcador ativo; os ciclos comparáveis continuam usando a configuração padrão atual, incluindo rolagem contínua de F4-03. A homologação do comportamento de pesquisa nos três modos continua a cargo dos testes de regressão.

## Gate técnico

- TypeScript / check, 205 testes unitários, 3 testes Python, compilação, 111 integrados com approved: true.
- Coleta completa sem --quick, 5 inicializações e 20 aberturas PDF, 5 ciclos de 5 abas, 6 cenários de estudo e 6 de criação/manipulação; integridade SQLite, hashes fixture intactos e engines com carregamento sob demanda.
- Relatório JSON F4-06 completo. Auditoria npm concluída por opção --audit (necessita internet). Não executar npm audit fix nem atualizar bibliotecas sem analisar o impacto. Falha de acesso não equivale a zero vulnerabilidades. Vulnerabilidades devem ser avaliadas antes da consolidação; inventário de licenças preliminar não equivale à autorização comercial.
- Validação manual complementar e recuperação isolada de backup, sem restaurar sobre banco real; nenhum PDF original alterado, nenhuma sobrescrita, cancelamentos e proteção mantidos.
- Confirmar os limites e restrições já documentados para PDFs protegidos, documentos complexos e digitalizações; recorte não é rasura; compactação com perdas depende de aceite explícito e é restrita aos casos elegíveis. Anotações locais não são transferidas automaticamente às cópias com páginas reordenadas.

## Métricas e limites originais (SAD)

| Indicador | Meta |
|---|---:|
| Inicialização (máxima de 5, desde entrada no main à interface) | 5000 ms |
| Abertura de PDF (P95 de 20) | 3000 ms |
| Memória vazio (mediana de 3 amostras agregadas) | 250 MiB |
| Memória 1 PDF | 500 MiB |
| Memória 5 abas (mediana dos 5 ciclos) | 1000 MiB |

Medidas indicativas, cache não controlado e conjunto sintético. Working set agregado pode contar páginas compartilhadas mais de uma vez; amostras não são picos absolutos. Memória pós-fechamento e bytes privados registrados, sem inventar meta adicional. A F3-06 registrou 360,34 MiB vazia e retenção pós-fechamento 181,75 MiB; riscos residuais permanecem até nova análise. Não inferir que diferenças entre sistemas representam otimizações. Resultados fora das metas não são aprovação automática nem rebaixam os alvos; registrar e deliberar. Cenários F4 são adicionais, após a medição comparável de repouso, e não possuem metas numéricas novas.

## Consolidação

Com a evidência recebida, revisar a integridade e os riscos, produzir termo final e atualizar PROJECT_STATE; somente após aceite explícito preparar o nono commit com arquivos esperados e evidência técnica sanitizada. Não incluir PDFs gerados, backups pessoais, node_modules, dist, históricos de leitura ou banco SQLite pessoal. Sem git add . indiscriminado. Não iniciar Fase 5 antes do checkpoint. Não é certificação de comercialização: segurança/licenças, corpus de documentos, desempenho, acessibilidade e demais gates de distribuição continuam aplicáveis.
