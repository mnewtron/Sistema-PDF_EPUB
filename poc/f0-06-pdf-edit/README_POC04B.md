# MarcialReader — POC-04B v0.0.3b

Atualização incremental sobre POC-04A. Não reinstalar dependências se pypdfium2 5.8.0 já instalado. Na pasta `poc/f0-06-pdf-edit`, executar:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe style_editor.py --cor "#059669" --tamanho 22 --dx 30 --dy -10 --saida saida/MarcialReader_estilo_verde.pdf
explorer.exe .\saida
```

Esperado: 21 testes OK, texto verde de 22 pt, deslocado 30 pt para a direita e 10 pt para baixo. Saída existente não é sobrescrita: escolha outro nome se necessário. Testes opcionais independentes: `--cor "#DC2626"`, `--tamanho 12`, `--dx 20 --dy 10`, cada qual com nome de saída distinto.

Escopo: apenas fixture sintética original, objeto 4 da página 1, texto horizontal e fonte padrão. Tamanho efetivo via escala da matriz; não altera o valor interno Tf necessariamente. Sem ajuste automático de parágrafos. Limites: 6–48 pt, deslocamento máximo de 200 pt por eixo; rejeição de caixa fora da página, colisões por caixas delimitadoras, cor inválida, operações nulas e saída existente. Não é uma auditoria de segurança nem garantia de fidelidade de PDFs arbitrários. Não usar documentos reais.

Testes locais Linux: 21/21 aprovados. Windows ainda precisa validar.
