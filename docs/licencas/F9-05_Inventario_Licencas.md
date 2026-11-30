# Inventário preliminar e obrigações — F9-05
O JSON de componentes reúne entradas do lock e evidência histórica F8-06 (113 entradas com licença declarada; auditoria npm histórica sem achados naquele momento). Não é SBOM completo, licença do produto ou parecer jurídico.

| Componente | Evidência / ação |
|---|---|
| Electron, Chromium, Node, React, PDF.js, epub.js e dependências npm | Licenças declaradas por pacote; conferir avisos compilados, ativos e dependências nativas reais do ZIP. |
| Python privado, PDFium e wheels editor/conversões | 2.298 arquivos, 81 avisos históricos; verificar licenças, dependências nativas, fontes/avisos de redistribuição. |
| Tesseract | 76 arquivos, zero avisos no inventário histórico: localizar licença exata, idiomas e bibliotecas; ausência de avisos bloqueia distribuição. |
| Runtime segurança | 4 wheels, 47 avisos históricos; revisar licenças de cada wheel e bibliotecas embarcadas. |
| IA semântica | 21 wheels, 2 arquivos modelo; conferir licença do modelo original, variante ONNX, runtime e tokenizer. |
| IA generativa | Qwen2.5-0.5B-Instruct GGUF Apache-2.0 declarado, llama.cpp MIT declarado; verificar proveniência, avisos, todos os binários e direitos de distribuição. |
| Logo e conteúdo | Logo fornecida pelo responsável preservada; confirmar titularidade e autorização de uso dos demais ativos e fontes. |

Licenças permissivas não significam ausência de condições: preservar textos e avisos aplicáveis. Verificar licenças copyleft, fontes exigidas e dependências transitivas; registrar exceções sem declarar compatibilidade universal. Não incluir documentos pessoais, bancos, chaves ou modelos não autorizados. Definir licença do MarcialReader separadamente, com revisão jurídica; nenhuma licença própria é atribuída por esta etapa.
