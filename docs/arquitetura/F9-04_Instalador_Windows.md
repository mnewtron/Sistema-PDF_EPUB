# F9-04 — Instalador Windows e ciclo de manutenção
29/11/2026 (Manaus) | v0.9.0 | revisão 1.18 em validação.
F9-03: homologada pelo responsável, 41 critérios, 909 verificações, sem observações. RF-CORE-05 em validação de laboratório; nenhuma distribuição pública autorizada.

## Escopo
Instalador local por usuário, via Python 3.11+ já utilizado no desenvolvimento, sem administrador, download, mudança de PATH, associação de PDF/EPUB, serviço, atualização automática ou alterações HKLM. Não é MSI/NSIS nem executável de setup assinado. O aplicativo instalado executa pelo próprio Electron empacotado, sem npm/Node no PATH. Para instalar/atualizar/desinstalar, permanece necessário Python.
O ZIP Windows x64 é gerado na máquina Windows a partir do build verificado e Electron 45.5.0 já instalado (PE x64). Não se usa o binário Linux. Copia dist, módulos main/preload, fixtures sintéticas/benchmarks, dependências CJS yauzl/pend fixadas, avisos disponíveis e runtime privado editor somente com inventário MATCH. Nenhum repositório Git, histórico pessoal, SQLite, node_modules completo, modelo, chave ou documento pessoal é empacotado. Segurança e IA homologadas em LOCALAPPDATA e Tesseract em ProgramFiles continuam externos e não são copiados/reinstalados. WIA permanece diagnóstico. O pacote não promete funcionar com todos os laboratórios opcionais em máquina limpa sem esses pré-requisitos.

## Ciclo de vida
- Binários: %LOCALAPPDATA%\Programs\MarcialReader-F9-Laboratorio. Atalho no menu Iniciar, registro de desinstalação em HKCU. O nome deixa explícito o escopo laboratorial.
- Dados: %APPDATA%\MarcialReader-F9-Laboratorio (SQLite e perfil Electron). Desenvolvimento continua em %APPDATA%\MarcialReader-Development. Não há migração nem cópia automática. Marcador ausente/inválido em pacote recusa abertura; manutenção bloqueia lançamento. Testes integrados continuam com perfil temporário.
- SHA-256 externo do ZIP e manifesto interno de bytes/hashes; paths Windows sem travessia, nomes reservados, duplicidades case-insensitive, links/reparse points, arquivos extras e tamanho total limitado. Hash de integridade não equivale a assinatura/autenticidade de fornecedor; executar apenas pacote local de origem conhecida.
- Operações requerem confirmação explícita. Verificação de app fechado sem matar processos. Lock exclusivo de manutenção; instalação/atualização em pasta temporária irmã, verificação antes da troca, rollback da árvore anterior se ativação falhar. Se houver falha de limpeza, cópia anterior pode ficar preservada para inspeção; não apagar manualmente. Se houver queda do processo/SO, lock e backup podem exigir recuperação orientada (não prometer rollback após falha de energia).
- Desinstalação retira somente árvore instalada íntegra, atalho próprio e registro próprio. Arquivo divergente ou extra bloqueia manutenção. Não apaga perfil, documentos, originais, projeto, runtimes externos nem dados de desenvolvimento. Reinstalação reutiliza perfil. Teste de atualização nesta fase é reaplicação do mesmo pacote (não migração entre versões distintas).
- Sem redução dos controles de isolamento Electron/CSP/IPC, sem mudança de menus, permissões ou versões de dependências. Gates de licença, assinatura, segurança, inventários e publicação continuam F9-05/F9-06.

## Evidências
5 novos testes unitários do perfil; 14 testes Python da manutenção com integração Windows simulada. 563 unitários, 89 Python (75 anteriores +14), 36 inferências reais e 240 integrados esperados no Windows (928). Inicialização empacotada adicional, teste manual de atalho, registro, manutenção e persistência. Desenvolvimento Linux: empacotamento de teste com Electron Linux e startup isolado completo, sem comprovar PE/Windows, COM, HKCU, cópia de runtime privado nem instalação real. Validação Windows permanece pendente.

## Homologação e R1 (30/11/2026)
F9-04 e migração homologadas pelo responsável. A instalação individual original permanece suportada; a revisão 1.19 acrescenta escopo global e associação PDF voluntária conforme F9-04_R1_Instalacao_Global_PDF.md.
