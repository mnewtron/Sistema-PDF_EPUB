# MarcialReader — POC-05C v0.0.4c
**Laboratório de integração Electron–Python/PDFium | 27/11/2026**

## Objetivo e escopo
Provar a comunicação real entre renderer Electron, processo principal e subprocesso Python, com PDFium aprovado na SEC-003B/C. Não é o aplicativo unificado final. Os leitores PDF/EPUB existentes e a PoC Tkinter não sofrem alterações. Somente as duas fixtures sintéticas conhecidas; cada operação parte do original. Não abre PDFs arbitrários nem promete edição acumulativa.

## Executar
Feche os leitores e o editor. Baixe MarcialReader_F0_POC05C_Integracao.zip para Downloads. Execute em PowerShell:

```powershell
$Projeto = Join-Path $env:USERPROFILE "Projetos\Sistema-PDF-EPUB"
$Zip = Join-Path $env:USERPROFILE "Downloads\MarcialReader_F0_POC05C_Integracao.zip"
Expand-Archive -LiteralPath $Zip -DestinationPath $Projeto -Force
Set-Location "$Projeto\poc\f0-08-bridge"

$Python = "$Projeto\poc\f0-06-pdf-edit\.venv\Scripts\python.exe"
node --test tests/broker.test.cjs
if ($LASTEXITCODE -ne 0) { throw "Falha nos testes Node." }
& $Python -m unittest discover -s tests -v
if ($LASTEXITCODE -ne 0) { throw "Falha nos testes Python." }

& $Python launch_05c.py --testar
```

Esperado: 8 testes Node, 4 Python e 17 verificações integradas Electron. Launcher consulta relatório local SEC-003C.1 aprovado, confere 13 hashes do editor candidato, versões/DLL PDFium e Electron 45.5.0. Reutiliza os executáveis existentes. Nenhuma instalação nova, nenhuma conexão à Internet (teste de rede usa servidor de loopback local controlado).

Relatório poc05c_*.json na pasta poc/f0-08-bridge/saida. Se falhar, envie a saída e o relatório, se gerado. Não remova ou renomeie pastas privadas de SEC-003C.

## Interface
Após aprovar os testes, abra:

```powershell
& $Python launch_05c.py
```

1. Abra documento de texto e navegue página 1/2.
2. Substitua status por "Status: APROVADO"; repita com texto acentuado curto, por exemplo "Status: ANÁLISE".
3. Formate texto (preset verde/tamanho/posição).
4. Abra documento de imagens; teste inserir, substituir, mover/redimensionar e excluir (presets independentes).
5. Confira segunda página, prévia e retorno ao original pelo botão de abrir.
6. Salve como PDF em um nome novo na pasta saida, abra-o em um leitor confiável. Tente salvar novamente no mesmo nome: deve rejeitar sem sobrescrever. Se o Explorer solicitar confirmação de substituição, a aplicação ainda recusa a colisão.
7. Alterne modo claro/noturno. Feche a janela normalmente. Cancelamento automatizado testado; manualmente, operações rápidas podem terminar antes do clique.
8. Opcional: desconecte a Internet e repita uma edição e salvamento; reative depois.

Envie relatório e checklist funcional, incluindo observações. Não realizar commit de ambientes/saídas.

## Segurança e limites
- contextIsolation, sandbox, Node desabilitado, API preload mínima, validação de remetente/frame/origem; protocolo local com 3 ativos permitidos, CSP e bloqueios de rede/navegação/permissões.
- Subprocesso por operação, sem shell, comando fixo, Python -I, mensagens JSON v1, comandos e campos permitidos, tamanho da entrada limitado, texto curto, concorrência unitária, timeout 15 s, cancelamento por encerramento do filho, limite stdout 5 MiB e stderr 64 KiB.
- Fixtures com SHA-256 fixo antes/depois. PDF original nunca sobrescrito; saída até 1 MiB, prévias PNG limitadas; resultante reaberto, segunda página comparada por renderização. PDF permanece no processo principal e é gravado em nome novo escolhido pelo usuário. Se a escrita falhar por disco/energia, uma saída parcial recém-criada pode permanecer; não é gravação transacional. Sem paths recebidos do renderer.
- **Processo separado não significa sandbox do sistema operacional.** Python executa com as permissões do usuário; limite de CPU/RAM por Job Object e confinamento do sistema de arquivos/rede do subprocesso não estão implementados. Não usar PDFs não confiáveis, pessoais ou arbitrários. Aceitação apenas de viabilidade. O produto final exige isolamento adicional do motor, testes de corpus e revisão de distribuição/licenças.
- Local: 8/8 Node e 4/4 Python; Electron 45.5.0/Chromium 156.0.8078.109 em Linux headless com subprocesso Python 3.12.14/PDFium 5.15.2 e fixtures reais: 17/17 integrados, inclusive interface/PNG e diálogo de salvamento substituído por destino determinístico no teste. A interação com o diálogo nativo e o runtime Windows 3.14.10 dependem do reteste.
