# F5-03 — Edição real de imagens e histórico
MarcialReader v0.5.0 · revisão 0.83 · em homologação · 28/11/2026 (Manaus).

## Interface e escopo
Ferramentas > Editar PDF · laboratório > Laboratório de imagens > Abrir demonstração / restaurar.
Fixture sintética de duas páginas proveniente da prova POC-04C. Uma imagem azul original na página 1. Selecionar pelo contorno ou pela lista. Alterar imagem de demonstração de azul para verde, posição X/Y em pontos (origem inferior esquerda), largura e altura. Aplicar edição. Inserir imagem cria um rascunho com uma posição sugerida; conferir e aplicar. Excluir imagem selecionada remove o objeto real. Até três objetos, inclusive zero após exclusão total; ativos JPEG predefinidos. Sem importação de imagens livres, sem drag-and-drop de edição e sem edição da página 2. A imagem pode ser redimensionada de forma independente nos dois eixos. Colisões com outros objetos são recusadas.

## Histórico
Desfazer/refazer nos laboratórios de texto e imagens, separados, até 30 passos; estados apenas durante a sessão do diálogo. Armazena planos, não pilhas de PDFs. Cada operação reaplica o plano desde o original e valida a saída antes de substituir a prévia/cópia preparada. Novas edições após desfazer descartam o caminho de refazer; rascunhos não aplicados não entram no histórico. Restaurar limpa o histórico; fechamento descarta alterações não salvas. Troca de laboratório exige estado original. Salvar cópia como permanece exclusivo e não altera a fixture.

## Motor e segurança
- Mesmo runtime privado F5-01 e mesmo protocolo JSON v1, com image-inspect e image-edit; somente lista de até três imagens com IDs 1–3, ativo azul/verde e coordenadas finitas. Dimensões de 24–300 pt, limites de página 595 × 842 pt e sem colisões. Não aceita bytes, caminhos, arquivos pessoais, URLs ou fontes externas.
- Main e Python verificam SHA-256 das três fixtures de imagem antes da execução, revalidando depois. Main responde apenas com PNGs/descritores; copia PDF retida no processo principal até salvamento. Nenhuma dependência adicional; sem migração SQLite.
- PDFium remove e recria os objetos de imagem no PDF sintético; não é anotação. Verifica propriedades dos objetos não-imagem, textos, geometria, quantidade de imagens e hashes de pixels após reabertura; confere prévia idêntica da página 2 e bytes originais. Limitações de geometria e não sobreposição tornam a mudança da ordem das imagens irrelevante nesta fixture, não em qualquer PDF.
- IPC restrito, timeout, verificação de esquema, cancelamento, preservação de última cópia válida e publicação exclusiva mantidos. Processo privado não é sandbox de SO. Gate nativo de arquivos arbitrários continua bloqueado, assim como edição de imagens próprias.
- Git: aplica regra /saida/editor-f501/ em .gitignore, preservando conteúdo anterior e runtime. Não remove a exclusão local já configurada, não adiciona arquivos ao staging. Atualizador verifica baseline, hashes anteriores e arquivos inesperados, mantém backup.

## Evidências pré-entrega
227 unitários, 3 recuperação, 22 editor Python, TypeScript e build aprovados. Smoke focalizado Linux 7/7 com launcher de desenvolvimento e motor 5.15.2; não equivale à execução Windows privada nem à suíte completa. Suite integral Windows esperada: 117 integrados. Homologação Windows pendente. 
