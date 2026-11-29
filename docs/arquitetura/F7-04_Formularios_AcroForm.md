# F7-04 — Formulários AcroForm e cálculos seguros
MarcialReader v0.7.0, revisão 1.02, 29/11/2026 (Manaus).
RF-AUT-01/02. Escopo de laboratório; mantém gates e políticas F7-01–03.

## Funcionalidade
Identifica sete campos da amostra AcroForm fixa e seus tipos: nome obrigatório, quantidade, preço, total somente leitura, confirmação, opção A/B e categoria. Interface permite preencher texto, marcar/desmarcar, selecionar uma opção e categoria, e criar um oitavo campo de texto na região reservada. Aceita 60 caracteres Latin-1 imprimíveis (incluindo acentos), quantidade inteira 1–999, preço 0–9999,99 com ponto ou vírgula e até duas casas. Total calculado em centavos inteiros no renderer, processo principal e Python; não avalia expressões do documento. O total é fixado ao exportar, não se recalcula quando outro leitor edita os operandos. Sem ações de formulário nem JavaScript no PDF de saída.
Cópia preenchível preserva AcroForm, valores, flags de nome obrigatório e total readonly, aparências explícitas, escolha e estados dos botões. O campo novo é um widget /Tx com nome fixo na área reservada. Cópia para impressão congela cada aparência em XObject exclusivo com coordenadas verificadas, remove os widgets e a entrada AcroForm; pode ser aberta e impressa no fluxo anterior. Não envia automaticamente ao spooler. Não é sanitização de segredos ou remoção forense de objetos não alcançáveis.
Amostras de ação JavaScript inerte e marcador XFA são diagnosticadas e bloqueadas sem executar código/interpretar XFA. Não abre as amostras de origem por outras ferramentas. Não processa formulários arbitrários, protegidos ou assinados. Sem seletor de caminhos de entrada; hash/tamanho fixos no main e worker. Usa o runtime F7-01B já instalado, pypdf 6.21.4, sem novos pacotes. Worker isolado -I -B, entrada/saída limitada, timeout, inventário do runtime, origem IPC autorizada. Saída exclusiva fora do projeto, cancelamento sem saída, hashes preservados. Dados ficam na memória e em cópia escolhida pelo operador; usar somente dados fictícios.

## Evidências
- 411 unitários, TypeScript e build; 3 recuperação, 4 proteção, 7 sanitização, 6 assinatura, 10 validação, 8 formulários Python. 28 cenários Electron focados (4 novos).
- Poppler pdfinfo identifica AcroForm na cópia preenchível e nenhum formulário na versão para impressão; pdftotext extrai campos, acentos, total 37.05 e texto adicional. Renderizações Poppler a 100 DPI das duas saídas foram idênticas pixel a pixel na amostra com checkbox marcada, rádio B e categoria Consulta.
- Windows: 411 unitários, 185 integrados, 3/22/4/7/6/10/8 Python esperados; total 656. Homologação Windows completa pendente. Sem commit, sem distribuição, sem ampliação de gate.
- Referência técnica: https://pypdf.readthedocs.io/en/stable/user/forms.html
