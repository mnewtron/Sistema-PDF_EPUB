# F6-06 — Qualidade, segurança, desempenho e homologação

MarcialReader v0.6.0 · revisão 0.95 proposta · baseline Git 86319c56203113d4e649da4a6c2290ca4e19fcfa.
F6-01 a F6-05C homologadas; F6-06 em validação. Não criar o 11º commit até análise do relatório, aceite explícito dos riscos e pacote de consolidação.

## Coleta comparável

Mantém a carga e metas do SAD e F5-06: cinco inicializações, vinte aberturas PDFs sintéticos de 100/500/1000 páginas, uma EPUB, cinco ciclos com cinco abas, repouso de 30 s, seis casos de estudo, seis de criação/manipulação, treze de edição/comparação, cinco saídas e oito originais F5. Mantém medições agregadas de memória e retenção. Depois das medições comparáveis, acrescenta os 35 cenários F6 já usados pelo smoke: F6-01 (5), F6-02 (4), F6-03 (4), F6-04 (5), F6-05A (5), F6-05B (8), F6-05C (4). Tempo por cenário, acurácia e duração da OCR por/eng/combinada em três execuções adicionais, 17 originais F6 com SHA-256, 18 saídas sintéticas com tamanho/hash, 13 controles no relatório, memória antes/depois OCR, após conversão e fechamento/repouso curto.
A execução usa perfil temporário e SQLite em memória. Não usa livros pessoais, não é teste exaustivo de segurança nem compara desempenho OCR entre modelos diferentes. WIA apenas diagnóstico, sem aquisição. Amostras agregadas do Electron excluem os subprocessos OCR/Python e não são picos, não demonstram ausência de vazamento.
Metas originais mantidas, inclusive memória vazia de 250 MiB que ficou acima na F5-06 (373,21 MiB). Inicialização máximo de cinco <= 5000 ms; PDF p95 de vinte <= 3000 ms; working set mediano vazio <= 250, um PDF <= 500, cinco abas <= 1000 MiB. Retenção registrada sem novo limite. --quick é diagnóstico, nunca homologação.

## Inventário e validação independente

Inventário privado F5-01 antes/depois: MATCH, 2.298 arquivos, 81 avisos, dois avisos Electron. Inventário Tesseract externo: arquivos exe/dll no topo de Program Files/Tesseract-OCR, por.traineddata, eng.traineddata e configs/tsv (OCR geométrico), avisos de licença no topo/tessdata, tamanho/hash antes/depois, versão e idiomas consultados via IPC. Não instala/executa binários pelo inventário. Ausência, alteração ou link interrompe homologação; avisos ausentes exigem revisão de licenças. Não cobre toda a árvore, dependências do SO, procedência/assinatura, SBOM ou CVEs nativos. npm audit --audit consulta somente registry npm, sem atualizar dependências. COMPLETED significa consulta concluída, não zero vulnerabilidades ou segurança absoluta.
Extrai apenas a amostra PDF/A sintética do perfil temporário, verifica SHA-256, publica cópia exclusiva fora do projeto, e registra nome/hash no JSON. Valide essa exata amostra no veraPDF perfil 2b, gere relatório XML e confirme hash; a coleta não executa o validador nem declara conformidade automaticamente. O resultado de conformidade depende de cada arquivo. Nenhum arquivo pessoal é incluído.

## Gates de continuidade

- OCR arbitrário em documentos pessoais, motores nativos PDFium/Tesseract, isolamento real Windows, árvore de processos, limites e corpus adversarial continuam pendentes. Tesseract externo não está hash-pinado em produção; laboratório não equivale a sandbox OS.
- OCR de tabelas/colunas e idiomas: exemplos sintéticos não equivalem a corpus amplo, hardware mínimo, documentos complexos ou qualidade geral >=95%. Captura física WIA depende de dispositivo e gate; não habilitada.
- Conversão estrutural não mantém layout/imagens/fórmulas. PDF/A raster perde texto, links, formulários, assinaturas e metadados; conservar originais e validar cada arquivo. PDF/X permanece Fase 9.
- Segurança, origem/licenças/CVEs, SBOM, avisos de terceiros, instalador limpo, backup/recovery, hardware mínimo, desempenho vazio/retenção e acessibilidade mantêm gates do SAD e F5-06.
- Nenhuma mudança de funcionalidade do leitor, dependência, schema SQLite, runtime privado, gate de produção, distribuição comercial ou meta original nesta entrega. Nenhuma execução de arquivo pessoal no motor nativo.

## Homologação F6-06

356 unitários (348 anteriores + 8 testes de qualidade), 3 Python recuperação, 22 editor, TypeScript/build, 158 integrados approved:true. Relatório completo não rápido (completed:true, quick:false; 13 checks, 35 F6, 17 originais intactos e 18 saídas; 3 medições OCR >=95%), inventários antes/depois estáveis, audit COMPLETED; analisar valores/riscos em vez de inferir que todos os limites foram cumpridos. Enviar JSON, XML veraPDF e resultado do checklist. Não enviar banco pessoal nem livros. Somente após análise e aceite explícito, gerar segundo pacote de consolidação com validação dos hashes, registro do relatório e 11º commit.

## Evidência de desenvolvimento
Linux com Tesseract 5.5.0 em adaptador de teste não distribuído: 35/35 cenários F6 aprovados, 17 originais intactos, 18 saídas, três medições OCR >=95%, SQLite íntegro; 356 unitários, 3 recuperação, 22 editor com PDFium Linux aprovado, TypeScript e build. veraPDF 1.30.4 aprovou a amostra PDF/A gerada (144 regras, 0 falhas). npm audit local COMPLETED, 0 reportadas na data da coleta. O primeiro ensaio Linux bloqueou a geração TSV por ausência da configuração TSV no tessdata temporário, corrigida apenas no ambiente de teste; o ensaio focal final foi aprovado. Preflight oficial Linux bloqueado conforme esperado por ausência de runtime Windows. Não é coleta Windows, medição SAD comparável, nem garantia de segurança. Consulte docs/validacao/evidencias/F6-06_Desenvolvimento.json e F6-06_veraPDF_desenvolvimento.xml.
