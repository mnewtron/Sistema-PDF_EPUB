# Auditoria de Segurança — MarcialReader (Gate G3)

- **Data:** 2026-12-02
- **Total de pacotes auditados:** 113
- **Vulnerabilidades (
pm audit):**
  - Críticas: 0
  - Altas: 0
  - Moderadas: 0
  - Baixas: 0
  - **Total:** 0

## Escopo Não-npm
- **Electron / Chromium:** 45.5.0 (sandbox ativo, contextIsolation=true, nodeIntegration=false, CSP restritiva).
- **PDFium (pdfium.dll):** 159.0.8149.0 (subprocesso isolado para edição; dllhost.exe isolado com DisableProcessIsolation=0 para miniaturas).
- **Tesseract OCR:** execução local opcional sem shell (shell: false), sem rede e com timeout/limite de saída.
