# Validação conjunta D/E/F
Use somente amostras de teste, salve fora do repositório e com nome novo.

## D
1. Ferramentas > Editar PDF laboratório > Abrir demonstração. Selecione objeto 4,
   mude texto sem aplicar, tente selecionar outro: edição deve permanecer.
2. Fechar/Esc: confirmar deve oferecer continuar e descartar; continuar mantém
   texto. Aplicar, salvar cópia, reabrir em leitor independente; conferir original.
3. Editor EPUB: abrir demonstração, mover Introdução após Estudo, conferir ordem
   proposta. Aplicar; sumário deve mostrar Estudo, Introdução, Conclusão.
4. Fechar antes de salvar: continuar preserva. Salvar cópia e reabrir no leitor.
   Testar restauração, cancelamento, nome existente; original preservado.

## E
1. Abrir estudo_A.pdf, Organizar páginas: intervalo 1-2, girar +90; miniaturas
   mostram +90. Girar -90; volta a 0. Intervalo 1,1 deve ser rejeitado.
   Girar de novo, salvar nova cópia segura; conferir dois giros e texto.
2. Converter PDF: selecionar 2,1,2, a prévia deve exibir 1,2 sem duplicatas.
   Intervalo fora do arquivo bloqueia exportação. Exportar TXT de amostra válida.
3. OCR em lote: aplicar português + inglês a fila; conferir todos os selects.
   Restaurar padrão, incluindo auto do PDF. Testar lote real e cancelamento.
   WIA é apenas diagnóstico, não aquisição física.

## F
1. Ferramentas > Formulários PDF: identificar AcroForm normal.
   Importar JSON abaixo, conferir total 37.05 e campos. Preparar JSON e copiar.
   Tentar adicionar total, path ou script: erro e dados anteriores preservados.
   Salvar preenchível e cópia para impressão, conferir em leitor independente.
2. Automação em lote: terceiro pipeline, preparar prévia e confirmar.
   Selecionar pasta de teste vazia fora do projeto. Esperadas 2 cópias PDF,
   2 TXT e relatório JSON; 3 incompatibilidades bloqueadas.
   Conferir rotação, texto, metadados de relatório, cancelamento e colisões.

JSON de teste:
{"version":1,"name":"Ação fictícia","quantity":"3","price":"12,35","checked":true,"radio":"B","choice":"Consulta","extra":true,"extraText":"Revisão"}

Regressão: biblioteca/Caderno, leitura, compatibilidade, segurança, IA, temas,
atalhos, offline e fechamento. Não crie commit. Registre falhas sem contornar.
