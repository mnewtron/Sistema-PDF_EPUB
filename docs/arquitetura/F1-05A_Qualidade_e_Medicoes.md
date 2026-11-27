# F1-05A — Baseline de qualidade e desempenho
**MarcialReader v0.1.0 | 27/11/2026 | F1-04 aprovada. F1-05 em andamento.**

Responsável validou F1-04B: 31/31 itens, 58 testes unitários, 30 integrados, sem observações. Fase 1: 4/6 tarefas (66,7%). Este incremento mede a fundação unificada; não altera a experiência de leitura, libera edição, altera dependências ou redefine metas. F1-05B tratará achados e repetirá as medições antes do checkpoint F1-06.

## Procedimento
Fechar instâncias normais, salvar outros trabalhos e usar o PowerShell sem elevação. Aplicar o kit sobre F1-04B rev0.46 verificada. Não reinstalar dependências se já disponíveis (lockfile permanece idêntico). Executar check, test (65 testes), build, smoke (30 verificações) e quality.
```powershell
npm.cmd run quality -- --output "$Kit" --audit
```
A coleta abrirá e fechará janelas de diagnóstico automaticamente. Aguardar retorno do prompt, sem interagir com as janelas. Se a máquina ficar sem responder, interromper com Ctrl+C e informar; não insistir. A coleta trabalha apenas com fixtures sintéticas identificadas e perfil temporário separado, SQLite em memória; não abre documentos particulares, não modifica preferências normais, não atualiza dependências. A limpeza do perfil temporário é de melhor esforço. Arquivos de teste permanecem fora dos documentos pessoais. O JSON salvo no diretório indicado é atualizado após as medições de inicialização e ao término; se houver erro, pode conter apenas resultados parciais. A opção --audit consulta o registry oficial de npm com a árvore de dependências; é o único passo online da coleta. Sem essa opção, o diagnóstico não exige rede (dependências já instaladas). Nunca rodar npm audit fix automaticamente.

## Metodologia
- 5 inicializações em processos novos, cada uma com perfil temporário; tempo desde a primeira instrução do main até o shell React pronto. Não inclui lançamento pelo SO ou instalador; cache do SO não controlado. Mediana, máximo, p95.
- 20 aberturas quentes alternando PDFs textuais sintéticos de 100, 500 e 1.000 páginas, via fluxo real do renderer e serviço IPC, mas seletor simulado. Tempo do clique até página renderizada, camada textual disponível e conclusão da abertura. Mediana, p95 por nearest-rank (19ª menor de 20 amostras); inclui atualização de abas. Não mede documentos gráficos reais, PDFs frios ou o custo de interação com diálogo Windows.
- EPUB sintético refluível de 48 capítulos e uma fixture EPUB 2 pré-existente. Medição isolada de abertura de EPUB maior. Cinco ciclos de cinco abas mistas: três PDFs e dois EPUBs; cada aba é visitada, PDFs chegam à última página com marcador textual e recuam uma página; EPUBs recebem comando de avanço. Cinco abas fechadas a cada ciclo e repouso adicional de 30 s ao final.
- Working set agregado (MiB) dos processos Electron, private bytes quando exposto pela plataforma, CPU aproximada, contagem de processos. Três amostras por estágio (intervalos de 1 s), mediana; repouso inicial 3 s, após fechamento 5 s. O primeiro PDF é medido logo após abertura. Não são picos absolutos; memória compartilhada pode contar mais de uma vez. Ausência de contador significa null, não zero. Perfis e background throttling de teste diferem do modo normal; interpretar em conjunto com testes de uso normal. Retenção após fechar não basta para diagnosticar vazamento.
- Integridade SQLite e hashes SHA-256 das cinco fixtures antes/depois. Inventário preliminar: versões fixadas e instaladas, licenças declaradas, hashes de avisos de raiz, hash do lock e do index/JS/CSS compilado (não do instalador). Auditoria online: concluída, não executada ou erro; erro não é zero vulnerabilidades. Verificar avisos e ativos/runtime em distribuição posteriormente.
- --quick coleta apenas 4 aberturas, um ciclo, uma inicialização externa, esperas reduzidas e não julga p95 de 20 amostras. Não usar --quick para validar no Windows.

## Metas preliminares do SAD v1.1 (inalteradas)
| Indicador | Meta |
|---|---:|
| Inicialização | ≤ 5 s |
| p95 de abertura PDF | ≤ 3 s |
| Working set vazio | ≤ 250 MiB |
| Working set 1 PDF | ≤ 500 MiB |
| Working set 5 abas | ≤ 1.000 MiB |
Os estados WITHIN_TARGET / ABOVE_TARGET / NOT_MEASURED são comparações indicativas do corpus sintético; não aprovação do gate. A mediana dos ciclos não substitui investigação por ciclo ou pico. Relatório deve ser analisado por plataforma, cargas, cache e versões. A retenção prévia da PoC MR-016/POC-05B permanece risco.

## Segurança, regressão e persistência
65 testes unitários (58 anteriores + 7): validação estatística e de contadores, backup SQLite online e abertura da cópia em banco exclusivamente sintético, leases de arquivo limitadas, IPC e protocolo local restrito, leitura das fixtures sem alteração. 30 verificações integradas anteriores continuam obrigatórias. O backup é prova técnica, não função produtiva de restauração nem autorização para tocar no banco real. Validação EPUB e CSP existentes permanecem; nenhuma garantia para conteúdo não confiável. Auditoria de licenças e CVEs, exercício de carga representativa, revisão de proteção, estabilidade prolongada, compatibilidade Windows, gates de segurança para documentos arbitrários e edição isolada continuam pendentes. Originais não serão alterados.

## Retorno Windows
Enviar o arquivo MarcialReader_F1-05A_*.json gerado, resultados de check/test/build/smoke e qualquer observação (travamento, demora, uso de CPU/memória, erros). O relatório não contém nomes/paths de documentos pessoais nem conteúdo; contém plataforma, versão do SO, CPU, RAM, métricas e metadados de dependências/fixtures. Não enviar documentos pessoais. Se a auditoria falhar, enviar o relatório ainda assim. Não fazer commit até F1-06.

## Evidência de implementação (Linux headless, não homologação Windows)
TypeScript, build, 65/65 unitários, 30/30 integrados e coleta completa aprovados tecnicamente. 5 inicializações: mediana 106,60 ms, máximo 180,51 ms; 20 aberturas PDF p95 109,28 ms. Working set mediano: vazio 371,39 MiB (ACIMA), 1 PDF 414,41 MiB, 1 EPUB 481,32 MiB, cinco abas 536,78 MiB (máxima mediana por ciclo 563,04 MiB), após fechamento 432,80 MiB e repouso final 409,26 MiB. Cinco ciclos completos e integridade/originais aprovados. Ambiente Linux com CPU e armazenamento distintos e corpus pequeno; tempos não transferíveis para o Windows. private bytes indisponíveis no ambiente de teste. Inventário do lock: 113 entradas, 71 instaladas detectadas, sem divergência de versão nas detectadas; 0 licenças declaradas ausentes no lock; isso não resolve avisos ausentes nem ativos de distribuição. Auditoria online não executada nesta coleta local; pendente. Resultado acima do alvo vazio e retenção demandam análise no Windows antes de F1-05B.
