# MarcialReader — POC-05A v0.0.4a

Diagnóstico preliminar offline, não auditoria de segurança nem benchmark da interface Electron. Reutiliza o Python do editor (`../f0-06-pdf-edit/.venv`), sem instalar dependências. Não altera leitores ou dados reais. Executar a partir desta pasta:

```powershell
& ..\f0-06-pdf-edit\.venv\Scripts\python.exe .\diagnostico.py
```

O relatório `saida/diagnostico.json` é substituído a cada execução e ignorado pelo Git. Não coleta documentos pessoais, nomes de usuário, caminhos absolutos, URLs de pacotes nem variáveis de ambiente; inclui versões e nomes de dependências. Revise antes de compartilhar. Não realiza chamadas de rede. O SQLite usa banco temporário sintético, removido no final.

## Protocolo

- Corpus de 100, 500 e 1000 páginas A4 aproximadas, textos e vetores simples. Não representa PDFs digitalizados, grandes imagens, fontes complexas ou arquivos hostis.
- Três processos Python novos por tamanho. Mede leitura em bytes, construção do documento PDFium, renderização da primeira, central e última página a escala 1,5, e tempo de CPU da sequência. A soma leitura + abertura + primeira renderização exclui importação do motor, interface e outras etapas. Cache do SO não é limpo. Pico de memória residente é do processo Python, incluindo seu runtime; não é soma dos processos Electron. SHA-256 antes e depois. Timeout de 60 s por execução; não há teste de segurança de limites de memória.
- SQLite: 8 verificações de integridade, WAL, FK, parâmetros Unicode, rollback, persistência de preferências e progresso. Não define ainda esquema final nem migração de dados reais.
- Revisão estática: 12 marcadores textuais por leitor; presença de padrão não comprova comportamento, nem ausência de vulnerabilidades.
- Inventário: dependências diretas declaradas/instaladas e entradas de package-lock.json, incluindo transitivas, opcionais e dev; entradas do lock não equivalem a pacotes efetivamente instalados ou distribuídos. Licenças ausentes no lock exigem investigação. Python: metadados e nomes de avisos de licença registrados na distribuição. Nenhuma liberação jurídica automática.

## Teste manual preliminar do leitor PDF.js

Abra o leitor PDF já validado, carregue os três PDFs da pasta fixtures e confira primeira página, quantidade total, navegação sequencial e a última página se viável com os controles existentes. Não é necessário pressionar Próxima 999 vezes. Registre o tempo exibido na barra de status e qualquer travamento. Esse tempo não é o tempo total de abertura. Testes completos de navegação aleatória, memória agregada e medição de abertura da GUI pertencem à POC-05B.

## Critério de entrega

Nove execuções PDFium bem-sucedidas; oito checks SQLite aprovados; relatório local gerado; inventário local disponível; marcadores estáticos revisados. Pendências explicitadas. Não conclui F0-07. Não use arquivos desconhecidos nos protótipos.
