# Registro SEC-003B / SEC-003C
MarcialReader — 27/11/2026

## Aprovação técnica do candidato PDFium
Relatório Windows sec003b_20261127_125010_382303.json: aprovado=true, instalação código 0, pypdfium2 5.15.2, PDFium 159.0.8149.0, origem sourcebuild-toolchained. SHA-256 DLL 42d87f68957d745ce9377dfb1d8d63691e19082a7ec29ff421d22779d3142b29 confere; 45 testes com sucesso, sem aviso de fechamento de bitmap. Arquivos originais e candidato mantidos. Responsável relatou 8/8 verificações gráficas aprovadas, sem observações. A aprovação é limitada às fixtures da PoC 04A–D; não é autorização para processar arquivos não confiáveis, nem prova de ausência de CVEs.

Selecionar pypdfium2 5.15.2/PDFium 159.0.8149.0 como baseline candidata aceita para edição real. Manter a PoC antiga intacta até a validação completa do runtime Python. Preservar texto de licença dos componentes nativos e inventário na futura distribuição.

## SEC-003C
O Python 3.14.10 lançado em 25/10/2026 traz correções de segurança, inclusive na camada SSL, entre outras. Testar runtime completo Windows x64 privado por extração do ZIP oficial, sem alterar PATH ou registro. SHA-256 do ZIP confirmado a partir do manifesto oficial: cc28026a650970cc1570bb127312f1f9634eb67abfe157ae6ca1acbbc627d091. ZIP inclui Tcl/Tk 9 (bibliotecas embutidas nas DLLs), ensurepip e venv. Avaliar regressão gráfica e compatibilidade SQLite/SSL; versões efetivamente carregadas serão registradas pelo reteste Windows. A mudança do runtime não exige alteração de código de edição.

SEC-003B validação do motor aprovada; revisão de licenças final continua como requisito de distribuição. SEC-003C e POC-05C ainda pendentes. A decisão de usar uma cópia privada evita mudança global e mantém opção de retorno. Não promover runtime ou ampliar acesso a documentos até reteste.
