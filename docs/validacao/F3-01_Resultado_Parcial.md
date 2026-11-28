# F3-01 — Resultado parcial do responsável
Data: 27/11/2026. Relato funcional do responsável, não reinterpretação dos testes.

- VALIDADO: Interface MarcialReader v0.3.0
- VALIDADO: Abertura de Minha biblioteca
- VALIDADO: Cadastro de PDF
- VALIDADO: Cadastro de EPUB
- VALIDADO: Prevenção de cadastros duplicados
- VALIDADO: Reabertura sem seletor de arquivos
- PENDENTE: Persistência após reiniciar
- VALIDADO: Remoção de referência sem excluir o original
- VALIDADO: Marcações anteriores preservadas
- VALIDADO: F7 e F8 continuam funcionando
- VALIDADO: Temas claro e noturno funcionam
- VALIDADO: Funcionalidades PDF e EPUB preservadas
- VALIDADO: Caderno de Estudos preservado
- VALIDADO: Funcionamento offline
- VALIDADO: TypeScript, 125 testes unitários e 75 integrados aprovados
- VALIDADO: Compilação concluída

Observação: após reiniciar, o PDF volta para a visualização de página inteira, mesmo quando a última opção foi Ajustar à largura.

Decisão: 15/16; manter F3-01 em validação. Registrar MR-036 (ajuste visual individual do PDF) e retestar a persistência real da biblioteca e da preferência de ajuste no Windows. Nenhuma nova fase ou commit autorizado nesta rodada.
