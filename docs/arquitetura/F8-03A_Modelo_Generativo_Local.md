# F8-03A — Modelo generativo local (laboratório)
29/11/2026 (Manaus) | MarcialReader v0.8.0 | revisão 1.08.

F8-02 homologada pelo responsável: 458 unitários, 75 Python e 199 integrados (732). MR-041 permanece na Fase 9. F8-03 dividida em A (motor generativo) e B (funcionalidades fundamentadas); não encerrar F8-03 na presente entrega.

- Qwen2.5-0.5B-Instruct GGUF Q4_K_M, Apache-2.0, revisão 9217f5db79a29953eb74d5343926648285ec7e67. Modelo de 491.400.032 bytes.
- llama.cpp b9354 CPU x64 Windows, MIT. Distribuição oficial com DLLs necessárias, inclusive OpenMP; avisos upstream preservados. Microsoft VC++ runtime x64 pode ser necessário, não instalado automaticamente.
- Arquivo e pesos fixados por SHA-256; cada binário extraído também. Runtime isolado em LOCALAPPDATA/MarcialReader-AI/F8-03A, não no Git. Não altera F8-02.
- Três perguntas fixas da base sintética; texto efetivamente gerado pelo modelo, conferido por resposta esperada, sem substituir por resposta pronta. Fonte associada pela aplicação, não inventada pelo modelo. A referência não implica qualidade geral, nem se trata de RAG livre.
- Processo sem shell, com argumentos controlados, sem servidor, offline, 4 threads CPU, contexto 512, até 24 tokens, temperatura 0, seed 42. Limites de saída, 90 s, cancelamento, uma operação de IA nativa por vez; modelo carregado somente por demanda. Sem persistência de prompts/respostas; nenhum acesso deliberado a documentos pessoais ou SQLite. Não é sandbox de SO nem limite rígido de RAM; riscos de binário nativo, alterações concorrentes de arquivos, falhas e consumo de recursos permanecem.
- Ausência do runtime não impede pesquisa lexical/semântica. Erro ou saída inesperada não gera resposta substituta. A fase B dependerá de homologação e gates de segurança; nenhuma conversa livre, tradução, resumo ou extração arbitrária nesta etapa.
- Fontes: https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/9217f5db79a29953eb74d5343926648285ec7e67 ; https://github.com/ggml-org/llama.cpp/releases/tag/b9354 .
- Validação Windows prevista: 470 unitários, 75 Python, 203 integrados, 3 inferências reais adicionais. Sem commit até F8-06.
