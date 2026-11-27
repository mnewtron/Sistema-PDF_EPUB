# F2-05C — Qualidade, compatibilidade e desempenho
27/11/2026. F2-05B aprovada (33/33). Entrega de diagnóstico, não alteração dos leitores nem dos requisitos. Metas, limites de segurança, lockfile, SQLite e originais inalterados.

## Linha de base comparável
Preservar metodologia F1-05B: cinco processos novos, duração desde início do main até shell React; 20 aberturas em processo aquecido de 100, 500 e 1000 páginas (nearest-rank p95); mesmos cinco fixtures e cinco ciclos mistos, todas as abas visitadas, último marcador textual confirmado, fechamento total; três amostras de memória por estágio, repouso final de 30 s ANTES do cenário adicional. Startup usa máximo dos cinco processos novos, não o tempo de inicialização do processo de carga. Cache do SO não controlado. Working set agregado pode duplicar memória compartilhada; não é pico absoluto. Private bytes e delta de retenção são informativos; contador ausente = null. Comparação só classifica o p95 e a mediana de cinco ciclos com amostras completas. --quick não é teste de aceitação.
 
| Meta SAD | Limiar | Windows F1-05B (i3-9100T) |
|---|---:|---:|
| Inicialização (máximo) | 5.000 ms | 357,04 ms |
| PDF p95 | 3.000 ms | 310,37 ms |
| Working set vazio | 250 MiB | 440,15 MiB (acima) |
| Working set 1 PDF | 500 MiB | 495,40 MiB |
| Working set 5 abas (mediana dos cinco ciclos) | 1.000 MiB | 703,27 MiB |

Antigo PC: 4 threads, 8001,07 MiB RAM, Windows 10. Repouso final 514,39 MiB; retenção de 74,24 MiB não demonstra vazamento por si só. Novo PC Windows 11 Ryzen 5 5625U, 12 threads, 15,4 GiB. Comparar cada valor com metas, mas não atribuir diferenças entre máquinas a otimização do software. Repetir no i3 quando disponível antes de afirmar ganho causal. Não liberar riscos com base na mudança de hardware.

## Cenário adicional separado
1. Cinco abas: PDFs 100 e 500 páginas, PDF sintético sem texto de 2 páginas, EPUB 2 e EPUB 3. Rotacionar o PDF digitalizado; verificar ausência esperada de texto/OCR; navegar em ambos EPUBs.
2. Buscar MARCADOR FINAL DE TESTE nos PDFs (602 páginas examinadas; duas ocorrências confirmadas); navegar de uma ocorrência para outra, validar destaque.
3. PDF em duas páginas, contínuo (salto para p.50) e única. Marca-texto e texto livre; validar overlay em rotação.
4. Salvar cópia anotada em perfil temporário, validar bytes e anotação FreeText; fechar cinco abas.
5. Caderno lista duas marcações de PDF fechado; exportar TXT, Markdown, Word e PDF; checar conteúdo textual ou assinatura de arquivo.
6. Reabrir cópia; validar as 100 páginas e navegação ao marcador final.
7. Medir cinco abas do cenário adicional, após pesquisa/marcações e após fechamento. Essas métricas não substituem a linha de base. Checar integridade SQLite e SHA-256 de todos os originais.

## Procedimento real
Feche MarcialReader normal; executar check, test (119), build, smoke (72), depois quality. A coleta cria perfil Electron temporário isolado e SQLite em memória; janelas abrem/fecham automaticamente; não interagir; arquivos exclusivamente sintéticos; não imprimir fisicamente, não usar documentos pessoais; limpeza de melhor esforço. Abortos podem produzir relatório parcial; se houver falha, encaminhar JSON mesmo assim. Sem --audit não há consulta online; --audit consulta registro npm e não atualiza dependências. Não executar npm audit fix. Auditoria npm não substitui análise de CVEs nativos/ativos de distribuição/licenças. A coleta pode demorar alguns minutos. Relatório JSON inclui versão do SO/CPU/RAM, versões/hash de runtime/lock/build, métricas, checks, evidências de fixtures e saídas sintéticas, e auditoria se solicitada. Não inclui conteúdo de documentos particulares. 

## Gate
completed:true significa coleta funcional concluída, NÃO todas as metas atendidas. WITHIN_TARGET, ABOVE_TARGET e NOT_MEASURED são distintos. Em caso de meta acima, registrar risco explícito, avaliar necessidade de melhoria e manter limite original. Se não houver dados completos, não aprovar silenciosamente. Compatibilidade real: testar com PDFs confiáveis dos tipos texto, digitalização e grande, EPUB 2/3 confiáveis, sem enviar arquivos pessoais. Teste longo, OCR, documentos arbitrários, PDFium produtivo, licenças de distribuição e segurança seguem gates próprios. F2-06 consolidação/decisão após evidências; sem sétimo commit até lá.
