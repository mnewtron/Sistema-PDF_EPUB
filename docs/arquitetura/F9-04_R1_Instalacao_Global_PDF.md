# F9-04 R1 — Instalação global e associação PDF
30/11/2026 (Manaus) | v0.9.0 | revisão 1.19 em validação.
F9-04 e migração homologadas pelo responsável; checkpoint 13 preservado.

- Escopo individual: LocalAppData/Programs, HKCU, atalho individual. Escopo global: Program Files, HKLM (visão x64), menu Iniciar comum; manutenção somente por administrador autorizado com CPython x64 instalado para todos em Program Files. Nenhuma elevação automática. Executar o leitor com conta normal.
- Perfil SQLite e Electron continua individual em AppData/Roaming/MarcialReader-F9-Laboratorio, separado do desenvolvimento. Instalar globalmente não significa copiar perfis, documentos, runtimes privados de outra conta, consentimentos ou modelos. Tesseract global e editor incorporado; segurança e IA externas exigem provisionamento validado por conta. A disponibilidade de todos os motores em uma nova conta não é garantida nesta etapa.
- Registros próprios ProgID, Capabilities, RegisteredApplications, OpenWithProgids. Não escreve UserChoice nem valor padrão de .pdf. Seleção explícita por cada usuário nas Configurações do Windows. Não associa EPUB. Registro e remoção limitados a valores próprios conferidos. Preferência de PDF deve ser revista no Windows antes de remover o leitor.
- O comando de associação transporta caminho PDF absoluto local e citado. Main valida formato e caminho, limita fila a cinco; segunda instância encaminha para a janela existente. IPC de leitura só aceita número de vagas, não caminho vindo da interface. Fluxo de leitura, senha, limites, memória e liberação anteriores preservados. Fila aguarda disponibilidade de abas e ausência de diálogo. UNC, caminhos relativos, ADS e links são rejeitados. Não altera originais.
- Atualização e desinstalação preservam perfis. Recomenda-se desinstalar a variante individual após testá-la, antes de instalar a variante global para evitar entradas duplicadas. Não há migração de perfil nem alteração automática de associação.
- Mantidos manifesto, hashes, confirmação, rollback de falha controlada, verificações de integridade, dependências e inventários migrados. Sem publicação, assinatura comercial, logotipo ou mudanças visuais nesta R1. R2 prevista para logo, menus interativos e identidade visual próprios.
- 570 unitários, 75 Python anteriores + 14 manutenção + 8 registro simulado, 36 inferências e 240 integrados esperados (943). Testes Windows reais e duas contas pendentes.

## Homologação
30/11/2026: F9-04 R1 homologada pelo responsável, 45 critérios, 943 verificações, sem observações. R2 visual autorizada; nenhuma mudança de associação ou perfil.
