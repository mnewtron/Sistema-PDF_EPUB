# F5-02 — Edição visual de objetos de texto
MarcialReader v0.5.0 · revisão 0.82 · em homologação. 28/11/2026 (Manaus).
 
## Escopo e interface
Ferramentas > Editar PDF · laboratório > Abrir demonstração. Na página 1, quatro objetos de texto seguros (IDs 3, 4, 5, 8) têm contornos clicáveis e seleção por teclado/lista. Os objetos do cabeçalho e os contidos no elemento gráfico de controle não são editáveis; a página 2 inteira é de controle e permanece somente leitura. O painel apresenta o texto atual, doze fontes PDF padrão (três famílias e variantes), tamanho 6–48 pt, cor RGB, e deslocamento -200 a +200 pt por eixo, relativo à fixture (positivo: direita/cima).
 
Ao aplicar, a edição do objeto é real, não anotação. As alterações de múltiplos objetos acumulam-se no plano. Descartar ajustes não aplicados recupera o último estado validado; restaurar demonstração elimina todas as alterações ainda não salvas. Salvar cópia como publica exclusivamente a última edição preparada, após aplicação dos ajustes. Histórico completo/desfazer/refazer ficam para F5-03 (não entregue).
 
## Implementação e segurança
- Reutiliza runtime privado e hashes da F5-01, sem novas dependências, download nativo ou migração SQLite.
- JSON v1 mantém preview/replace para compatibilidade do protocolo, acrescenta inspect (sem argumentos) e format (lista de 1–4 objetos autorizados). Campos estritos, limites de comprimento, propriedade e tipo; sem caminhos, fontes externas, PDF arbitrário ou comandos. ID de objeto corresponde exclusivamente à fixture definida pelo motor.
- PDFium cria/substitui objeto de texto no mesmo índice (não sobreposição); transformações simples, fontes padrão sem arquivo externo. Recusa colisão, limites da página, fonte não suportada, alteração visual nula, matriz ou objeto fora do escopo. Antes de publicar: reabre, verifica tipo/texto, fonte/cor/tamanho/matriz/caixa do editado; conserva a ordem, texto, geometria e propriedades dos demais objetos, compara renderização da página 2 e hash original. Validação não é prova geral de fidelidade de PDFs arbitrários.
- Cada requisição recomeça da mesma fixture aprovada (não carrega PDF fornecido pelo renderer), produz cópia em memória, preserva última prévia/cópia válida em falha; cancelamento e fechamento descartam resultado. Não permite editar documentos pessoais, até homologação de confinamento de SO/corpus. Processo privado e timeout não constituem sandbox de SO.
- Testes locais: 220 unitários, 3 recuperação, 14 editor Python no Linux (motor 5.15.2), TypeScript, build e smoke focado 5/5 (Janela e 4 cenários do laboratório, launcher de teste Linux não entregue). Suite completa Windows esperada: 115 integrados. A validação funcional Windows está pendente.
 
## Casos de homologação
1. Abrir fixture e clicar em Status: EM REVISAO. Trocar por Status: revisão, Times-Roman, 20 pt, cor #008800, horizontal +12, vertical +10; aplicar.
2. Selecionar Relatório experimental, alterar para Relatório revisto e aplicar. As alterações coexistem.
3. Selecionar Status novamente; propriedades aplicadas são recuperadas. Testar fonte Courier, tamanho e cor, mantendo o texto dentro da página e sem colisões.
4. Tentar horizontal -200; recusar, conservar a prévia válida. Descartar ajustes não aplicados. Página 2 sem edição e idêntica ao controle. Salvar como novo PDF fora da raiz Git; reabrir e selecionar o texto. Cancelamento e sobrescrita bloqueada. Restaurar demonstração volta ao original.
