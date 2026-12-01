# F10-02D/E/F — entrega conjunta
Versão 0.9.0, revisão documental 1.28. Baseline oficial 14:
74d9868dea25388adc2d52200862153cc8f01142. F10-02C homologada pelo responsável.

## D — Editores
- Editor de texto PDF: rascunho não aplicado não é perdido em seleção de outro
  objeto; desfazer/refazer indisponível até aplicar ou descartar o rascunho.
  Fechar com edição não salva exige confirmação no próprio diálogo.
  Cópia salva marca o estado como salvo; falha/cancelamento não.
- EPUB: mover capítulo inteiro no rascunho (três capítulos), exibir ordem proposta,
  aplicar e reabrir no leitor para conferir capítulos, sumário e metadados;
  mesma confirmação de fechamento e indicação de alterações pendentes.
- Abrir demonstração/restaurar permanece ação explícita de restauração.
- Editores avançados permanecem no corpus sintético verificado, sem habilitar
  PDFs/EPUBs pessoais, fontes arbitrárias, execução de scripts ou DRM.
  EPUBCheck independente, PDF tags/ordem de leitura e edição universal pendentes.

## E — Organização, OCR e conversões
- Rotação de múltiplas posições atuais, inclusive páginas duplicadas/inseridas,
  de 90 graus em ambos sentidos. Valida intervalos e não modifica o plano em
  caso de erro. A cópia é criada pelo salvamento existente F10-02A.
- Prévia da lista de posições resultantes na conversão antes de exportar;
  lista limitada visualmente às primeiras 20, mais contagem total.
- Idioma em toda a fila OCR; opção padrão restaura idioma por amostra, incluindo
  auto por página no PDF. A fila não ganha amostras novas.
  Enquanto executa ou salva, fechamento bloqueado; cancelar explicitamente.
- Limites de OCR, captura WIA, PDF/X, qualidade fora de corpus e reconstrução
  de layout Office continuam claramente limitados. Nenhuma nova dependência.

## F — Formulários e automação
- Troca de dados fictícios via JSON v1 em área de texto, copia/cola manual,
  sem gravar automaticamente ou ler arquivos. Campos fixos e tipos estritos,
  sem total informado, modo, caminho ou scripts. Calcular centavos inteiros
  de novo. Importação inválida não modifica campos. Motor existente revalida.
- Terceiro pipeline rotação 90 + compactação sem perdas + extração UTF-8.
  Fixos cinco arquivos e hashes, diagnóstico XFA/JavaScript/portfólio,
  confirmação e destino exclusivo, relatório com hashes, cancelamento e
  preservação dos originais conforme F7-05. Mesmas bibliotecas nativas fixadas.
- Não habilita documentos arbitrários; não implica AcroForm universal ou scripts.

## Evidências e gates
620 unitários (15 novos), 8 Python formulários, 7 Python pipelines anteriores,
3 Python pipeline novo, 12 Python F10-01 em fixture; build e TypeScript locais
aprovados. 265 integrados previstos (7 novos), pendentes Windows e manual.
Não altera SQLite, lock npm, runtimes ou modelos. Matriz de 72 requisitos
preservada, sem promover itens M/RNF ou S/C sem evidência. Distribuição pública
bloqueada; próximo F10-03 após homologação conjunta. Sem commit.
