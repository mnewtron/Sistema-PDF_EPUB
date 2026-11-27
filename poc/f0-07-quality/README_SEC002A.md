# SEC-002A — reteste direcionado do EPUB (coletor 05B2-2)

O relatório Windows anterior confirmou 19/19 PDF e 16/17 EPUB. O único controle EPUB que não passou foi uma expiração ao aguardar o texto do capítulo. Ainda não se conhece a causa. Este pacote altera somente os arquivos do coletor de qualidade, seus testes e PROJECT_STATE. Não altera arquivos de produção, preload, IPC, dependências, CSP, sandbox ou preferências.

O coletor reinicia a janela de teste antes de cada leitura, usa o EPUB3 conhecido como controle e tenta dois EPUBs sintéticos com marcadores inofensivos: mínimo original e cópia adaptada do livro EPUB3 conhecido. Registra versão das dependências, hashes disponíveis, chamada do seletor, alerta, dimensões, situação do documento do capítulo e avisos/erros de console. Todos os casos exigem leitura observável e proteção; ausência de resultado não é aprovação. Avisos de CSP decorrentes das sondagens bloqueadas são esperados. A janela usa perfil temporário e o servidor de rede é apenas loopback local.

## Windows
Feche PDF e EPUB; extraia o ZIP na raiz do projeto, substituindo arquivos incluídos. Execute em Windows PowerShell normal:

```powershell
$Projeto = Join-Path $env:USERPROFILE "Projetos\Sistema-PDF-EPUB"
Set-Location "$Projeto\poc\f0-07-quality"
$Python = "$Projeto\poc\f0-06-pdf-edit\.venv\Scripts\python.exe"
& $Python -m unittest discover -s tests -v
& $Python seguranca_05b2.py --leitor epub
```

Esperados 24 testes Python e 19 controles EPUB. Deixe a janela de teste visível, não minimize e não interaja. O coletor abre, recarrega e fecha a janela automaticamente. Caso haja falha ou espera, aguarde a finalização; o limite externo do processo é 360 s. Envie o JSON mais recente em saida/seguranca_05b2_*.json, mesmo com falha, revisando as mensagens diagnósticas antes de compartilhar. O leitor PDF já foi aprovado na coleta anterior e não precisa ser repetido agora. Não faça alterações manuais para contornar a falha.

## Evidências locais
24/24 testes Python, 19/19 controles EPUB em Electron real Linux (controle comum e ambos os probes), 19/19 PDF na rodada local revisada. Não reproduziu a expiração Windows; validação integrada Windows e causa original pendentes. Não houve enfraquecimento de segurança. Não é certificação.
