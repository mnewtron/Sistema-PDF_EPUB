# MarcialReader — PoC v0.0.3a / POC-04A

Experimento isolado de substituição real de um objeto de texto PDF usando a API nativa do PDFium, por meio de pypdfium2 5.8.0. Não é o editor definitivo e não altera as PoCs de leitura.

## Windows (PowerShell)
Na pasta `poc/f0-06-pdf-edit`:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r requirements.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe editor.py demo
```

Esperado: 11 testes OK; `saida/MarcialReader_editado.pdf` criado, sem tocar no original em `fixtures/MarcialReader_edicao_teste.pdf`. A instalação requer internet; o motor e os testes funcionam offline depois. Não requer ativação de ambiente virtual nem alteração da política de execução.

Para um segundo teste, sem sobrescrever a saída anterior:

```powershell
.\.venv\Scripts\python.exe editor.py demo --texto "Status: Revisão" --saida saida/MarcialReader_editado_2.pdf
.\.venv\Scripts\python.exe editor.py listar saida/MarcialReader_editado_2.pdf
```

O script recusa saída já existente. Se necessário, escolha um nome de saída novo. Não usar PDFs pessoais ou não confiáveis nesta fase.

## Limitações
- Edição de objeto de texto horizontal de primeiro nível, com fonte padrão PDF não embutida e caracteres Windows-1252; não é edição de parágrafos, OCR ou substituição global. O texto deve caber na caixa original (tolerância geométrica definida no código).
- Limites experimentais de 10 MiB e 20 páginas. Recusa documentos protegidos e assinaturas detectadas. A validação não é uma auditoria de segurança; não abre arquivos desconhecidos. Não garante preservar todos os recursos interativos, metadados ou recursos complexos. Não é ferramenta de anonimização/redação segura.
- FPDFText_SetText altera o objeto existente; FPDFPage_GenerateContent regenera o conteúdo; gravação não incremental e conferência dos objetos/textos ao reabrir, antes de criar a saída exclusiva. Sem sobreposição.
- A versão 5.8.0 foi fixada para reproduzir os testes locais. Há versões mais recentes, que deverão ser avaliadas antes da distribuição. O Windows ainda não foi testado.
- A futura interface React/Electron se comunicará com um serviço isolado, não diretamente com a biblioteca nativa; formato IPC, sandbox e distribuição pendentes.
