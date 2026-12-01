# F10-01 — Plano de tratamento dos 72 requisitos

Baseline F9: 26 atendidos no escopo, 41 parciais e 5 pendentes. Nenhum requisito é promovido por este planejamento.

22 lacunas obrigatórias/não funcionais; 24 lacunas S/C exigem evidência ou decisão explícita de escopo, sem renunciar a requisitos de segurança.

| ID | Prioridade | Estado F9 | Etapa | Ação |
|---|---|---|---|---|
| RF-CORE-01 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-CORE-02 | M | PARCIAL | F10-02 | Testar salvar cópia e salvar como em documentos próprios, inclusive colisão, reabertura e cancelamento. |
| RF-CORE-03 | M | PARCIAL | F10-02 | Exercitar fechamento com alterações pendentes, recuperação isolada e erros de entrada. |
| RF-CORE-04 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-CORE-05 | M | PARCIAL | F10-05 | Gerar Setup x64 e testar instalação, atualização, desinstalação e reinstalação em Windows limpo autorizado, com perfis isolados. |
| RF-PDF-01 | M | PARCIAL | F10-02 | Montar corpus PDF 1.7/2.0 com fontes, imagens e páginas variadas; comparar renderização e registrar incompatibilidades. |
| RF-PDF-02 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-PDF-03 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-PDF-04 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-PDF-05 | S | PARCIAL | F10-02 | Validar intervalos, escala, orientação e prévia em corpus ampliado e impressão independente. |
| RF-PDF-06 | S | PARCIAL | F10-02 | Testar tela cheia, páginas duplas, retomada e modo escuro com PDF real. |
| RF-PDF-07 | C | PARCIAL | F10-02 | Avaliar TTS offline e anexos passivos; bloquear conteúdo ativo; manter extração de imagens. |
| RF-EPUB-01 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-EPUB-02 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-EPUB-03 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-EPUB-04 | S | PARCIAL | F10-02 | Validar capas, autores, tags e coleções, incluindo metadados ausentes. |
| RF-EPUB-05 | S | PARCIAL | F10-02 | Construir corpus de layout fixo, texto bidirecional, imagens e tabelas. |
| RF-EPUB-06 | C | PENDENTE | F10-02 | Investigar TTS e dicionário offline e mídia segura; registrar limites e alternativas. |
| RF-EPUB-07 | C | PARCIAL | F10-02 | Ampliar corpus de edição EPUB e usar validador independente EPUBCheck. |
| RF-ANN-01 | M | PARCIAL | F10-02 | Validar interoperabilidade de realce, sublinhado, tachado e notas em cópia PDF. |
| RF-ANN-02 | S | PARCIAL | F10-02 | Validar geometria e tipos de anotação; medir com unidades explícitas. |
| RF-ANN-03 | M | PARCIAL | F10-02 | Testar filtros, edição, exclusão e exportação com referências estáveis. |
| RF-ANN-04 | S | PARCIAL | F10-02 | Testar âncoras EPUB após reflow, mudança de fonte e reabertura. |
| RF-ANN-05 | S | PENDENTE | F10-02 | Avaliar ida e volta de anotações e respostas em leitor independente. |
| RF-EDT-01 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-EDT-02 | M | PARCIAL | F10-02 | Definir subconjunto seguro de edição de texto, corpus de fontes, coordenadas e reabertura. |
| RF-EDT-03 | S | PARCIAL | F10-02 | Validar operações de objetos/imagens em amostras ampliadas e rejeição de objetos não suportados. |
| RF-EDT-04 | S | PARCIAL | F10-02 | Validar links passivos, cabeçalhos, rodapés, marcas e intervalos. |
| RF-EDT-05 | M | PARCIAL | F10-02 | Testar desfazer/refazer, estado pendente e fontes ausentes sem perda do original. |
| RF-EDT-06 | S | PARCIAL | F10-02 | Validar metadados e marcadores; avaliar anexos passivos sem execução. |
| RF-EDT-07 | C | PENDENTE | F10-02 | Avaliar tags, ordem de leitura e texto alternativo com verificador independente. |
| RF-ORG-01 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-ORG-02 | M | PARCIAL | F10-02 | Validar arraste, recorte e rotação em geometria variada. |
| RF-ORG-03 | S | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-ORG-04 | S | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-ORG-05 | C | PARCIAL | F10-02 | Avaliar inventário de fontes, imagens, caixas e objetos com limites de recursos. |
| RF-OCR-01 | M | PARCIAL | F10-02 | Ampliar corpus controlado pt-BR/inglês e medir acurácia por tipo de digitalização. |
| RF-OCR-02 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-OCR-03 | S | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-OCR-04 | S | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-OCR-05 | C | PARCIAL | F10-02 | Avaliar tabelas, colunas e ordem com referência manual. |
| RF-OCR-06 | C | PARCIAL | F10-02 | Validar aquisição WIA apenas com dispositivo autorizado disponível; se ausente, manter pendência. |
| RF-CNV-01 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-CNV-02 | S | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-CNV-03 | S | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-CNV-04 | S | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-CNV-05 | S | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-CNV-06 | C | PENDENTE | F10-02 | Avaliar perfis PDF/X e verificação externa; sem alegar conformidade sem prova. |
| RF-SEC-01 | M | PARCIAL | F10-04 | Revalidar credenciais e AES-256 em documentos autorizados; ampliar somente após análise de isolamento. |
| RF-SEC-02 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-SEC-03 | M | PARCIAL | F10-04 | Verificar redação e sanitização com inspeção independente de objetos e texto, incluindo rejeição de casos inseguros. |
| RF-SEC-04 | S | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-SEC-05 | M | PARCIAL | F10-04 | Avaliar assinaturas PAdES e cadeia real com verificador independente; distinguir CMS fictício. |
| RF-SEC-06 | S | PENDENTE | F10-04 | Avaliar certificados A1/A3, tempo confiável e revogação com ambiente autorizado; sem chaves pessoais no corpus. |
| RF-SEC-07 | M | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-AUT-01 | M | PARCIAL | F10-02 | Validar AcroForm em corpus variado, recusar XFA e ações ativas. |
| RF-AUT-02 | S | PARCIAL | F10-02 | Testar importação/exportação de valores, criação de campos e cálculo sem scripts. |
| RF-AUT-03 | S | PARCIAL | F10-02 | Ampliar pipelines de documentos autorizados com isolamento, limites, cancelamento e relatório. |
| RF-AUT-04 | C | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RF-AI-01 | M | PARCIAL | F10-04 | Validar pesquisa semântica e respostas com evidências em corpus autorizado controlado; recusar ausência de evidência. |
| RF-AI-02 | S | PARCIAL | F10-04 | Medir fidelidade de resumo, tradução, explicação e extração em corpus ampliado com revisão humana. |
| RF-AI-03 | S | PARCIAL | F10-04 | Validar materiais em corpus ampliado, referências e revisão antes da exportação. |
| RF-AI-04 | M | PARCIAL | F10-04 | Avaliar arquitetura de provedores separados e consentimento; não ativar rede sem decisão explícita. |
| RF-AI-05 | S | PARCIAL | F10-04 | Validar consulta a múltiplos documentos, limites, revogação, escopo e descarte. |
| RNF-01 | RNF | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RNF-02 | RNF | PARCIAL | F10-04 | Revisar IPC, sandbox, parsers, permissões e vulnerabilidades dos runtimes; auditoria independente. |
| RNF-03 | RNF | PARCIAL | F10-03 | Injetar falhas em gravação temporária, falta de espaço e cancelamento em perfil isolado; verificar hashes. |
| RNF-04 | RNF | PARCIAL | F10-03 | Repetir benchmark com ambiente e corpus de referência; medir início, p95 e RAM nos 5 cenários. |
| RNF-05 | RNF | ATENDIDO_NO_ESCOPO | F10-06 | Repetir critério original no escopo homologado, sem ampliar alegação. |
| RNF-06 | RNF | PARCIAL | F10-04 | Verificar logs, tráfego e descarte de conteúdo em perfil isolado; revisão de privacidade. |
| RNF-07 | RNF | PARCIAL | F10-05 | Completar SBOM, licenças, proveniência, inventários, build reproduzível e testes de manutenção. |
| RNF-08 | RNF | PARCIAL | F10-03 | Stress de mil páginas e EPUB grande, cinco abas, cancelamento, memória e contadores zerados. |
