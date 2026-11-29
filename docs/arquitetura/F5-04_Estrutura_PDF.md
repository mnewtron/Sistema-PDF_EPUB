# F5-04 — Estrutura e recursos avançados de PDF
MarcialReader v0.5.0 · revisão 0.84 · em homologação · 28/11/2026 (Manaus).

## Escopo e interface
Ferramentas > Estrutura PDF · laboratório. Fixture sintética fixa de três páginas, geração determinística, verificada byte a byte contra o arquivo original. Não utiliza arquivos de uma aba. Não altera o laboratório nativo de textos e imagens.
- Cabeçalho, rodapé, marca-d'água textual (horizontal, cinza claro) e numeração real/total. Intervalo inclusivo de páginas 1 a 3; campos vazios desativam o elemento. Texto encaixado em regiões reservadas, sem obstruir o corpo original.
- Metadados Title, Author, Subject e Keywords, Unicode; sem edição de XMP arbitrário.
- Até um link por página, com texto visível e anotação Link real: destino interno ou HTTPS. Adicionar, alterar, remover; clicar no link interno da prévia navega. Externos são exibidos como informação e jamais abertos automaticamente ou pelo laboratório.
- Até seis marcadores de navegação, ordenados na lista, alvos de página reais e edição/remoção. Prévia permite navegar por marcadores.
- Um anexo TXT seguro de demonstração: nota-estudo.txt, texto UTF-8 inserido no formulário (máximo 2.000 caracteres e 4 KiB); conteúdo conferido após reabertura. Remoção por botão. Não importa arquivos arbitrários, não executa anexos, não abre anexos fora do aplicativo. A cópia salva contém anexo real que outro leitor compatível pode exibir/extrair.
- Aplicar alterações, descartar rascunho, restaurar, prévia de três páginas e salvar cópia exclusiva. Sem histórico reversível nesta janela; histórico anterior F5-03 preservado.

## Estratégia técnica e segurança
- Escritor PDF estrutural próprio em JavaScript, sem nova dependência e sem encaminhar bytes arbitrários ao PDFium. Usa fonte PDF Helvetica e texto visual WinAnsi (acentuação ocidental); metadados/títulos Unicode por UTF-16BE; strings em hexadecimal; anexo delimitado por comprimento, sem interpolar operadores ou caminhos.
- Novo catálogo, Info, Outlines, EmbeddedFiles e objetos de página/Link são escritos em revisão incremental com xref e Prev corretos. Mantém todos os bytes originais no prefixo, reutiliza os streams de conteúdo originais; acrescenta streams separados nos intervalos. Remove itens da nova versão regenerando plano a partir da fixture, não do último PDF. Alterar metadados incrementalmente NÃO é higienização ou rasura de informação preexistente.
- IPC estrutura específica, valida esquema e limites no main; renderer recebe apenas bytes sintéticos gerados pelo escritor, nunca caminhos nem bytes de outros documentos. Reabre com PDF.js sob demanda, confirma páginas, texto, metadados, destinos, marcadores e bytes do anexo; renderiza três prévias. Salvamento habilitado após validação visual pelo renderer; main preserva a cópia validada por esquema. Falha de validação do plano não substitui prévia/cópia; falha do renderizador desabilita salvamento e cancela a cópia. Nenhum acesso a rede habilitado. Não modifica SQLite/backup.
- Saída local escolhida por diálogo; caminho exclusivo e preservação do original. A fixture é verificada novamente ao salvar. Arquivos existentes não são sobrescritos. 
- Gate nativo de PDFs arbitrários continua aberto e sem redução de escopo de segurança; todos os recursos novos limitados ao laboratório. URLs externas só incorporadas, não executadas; anexos de outros tipos e importação de arquivos ficam pendentes.

## Evidências pré-entrega
238 unitários (11 novos, incluindo reabertura independente PDF.js), 3 recuperação, 22 editor Python, TypeScript e build aprovados. Teste gráfico focalizado Linux 12/12 (inclui três novos cenários estruturais, regressão dos laboratórios e isolamento/ativação sob demanda; launcher nativo Linux exclusivamente de teste). Conferência independente de PDF sintético por Poppler: PDF 1.7, três páginas, metadados, texto selecionável no intervalo e um anexo TXT. Suite Windows esperada: 120 integrados. Homologação Windows pendente.
