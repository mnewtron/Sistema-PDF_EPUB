# MR-018B — diagnóstico complementar e recuperação da interface

O log de 26/11/2026 registra leitura de 3 e depois 5 PDFs (876376 bytes), seguida por cinco eventos console_aviso de nível 3, sem mensagem classificada. Não há evento renderer_gone/child_gone/unresponsive. Causa ainda não demonstrada.

Substitui apenas main.tsx, diagnostico-mr018.cjs e seus testes. Requer MR-018A instalada. Corrige coleta do evento console-message (assinaturas moderna e legada) e adiciona Error Boundary React. Não corrige falha de processo nativo nem promete prevenir a causa original. Reiniciar leitor perde abas.

MR018_DIAGNOSTICO=1 habilita log; MR018_DETALHES=1 habilita texto de mensagens, localmente, até 2000 caracteres por evento. Pode conter nomes, caminhos ou outros dados privados; utilizar somente documentos de teste e revisar antes de compartilhar. Não há transmissão de dados. Sem a variável, mensagens livres não são registradas.

Executar check, testes, build e iniciar Electron diretamente como na MR-018A.
