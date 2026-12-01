# MarcialReader — Sistema Leitor e Editor de PDF e EPUB

Aplicativo desktop para **Windows x64** voltado à leitura avançada, estudo, organização, edição, OCR, segurança, automação e inteligência artificial local para documentos **PDF** e **EPUB**. Projetado para operação **100% offline por padrão**, sem telemetria e com preservação rigorosa dos arquivos originais.

---

## Estado Atual

- **Versão do núcleo:** `0.9.0` | **Candidato atual:** `1.0.0 RC1` (Revisão documental `1.32`)
- **Roadmap:**
  - **Fases 0 a 9:** Concluídas e homologadas no escopo de desenvolvimento.
  - **Fase 10 (maturidade v1.0):** `4/6` etapas homologadas (`F10-01` a `F10-04` concluídas; `F10-05` em validação; `F10-06` pendente).
- **Testes automatizados:** `644` testes unitários + `274` verificações integradas homologadas na `F10-04 R1` (além de suítes Python).
- **Distribuição pública:** **Bloqueada** até o encerramento dos gates de release (`G1–G6`). Consulte o [Checklist de Gates de Release v1.0](docs/validacao/CHECKLIST_RELEASE_GATES_V1.md).

---

## Funcionalidades Implementadas

- **Leitura Avançada (PDF & EPUB):** Suporte a PDF 1.7/2.0 e EPUB 2/3 refluível (com diagnóstico explícito para layout fixo), múltiplas abas mistas, miniaturas, busca com cache lexical volátil, controle tipográfico, atalhos de teclado, tema claro/noturno e persistência de progresso.
- **Biblioteca e Ferramentas de Estudo:** Catálogo SQLite com capas locais, metadados, favoritos, coleções, filtros/ordenação, histórico de leitura, marca-texto, sublinhado, texto livre em PDF, marcações em EPUB e **Caderno unificado** com exportação.
- **Manipulação e Edição Avançada:** Criação de PDFs (páginas em branco e a partir de imagens), organizador visual (reordenar, rotacionar, unir, dividir, extrair, inserir, duplicar, excluir, recortar e compactar), comparação de documentos, editor laboratorial de texto/imagens em PDF (PDFium) e editor estrutural de EPUB (reordenação de capítulos e conferência de sumário).
- **OCR e Conversões:** Motor OCR local (português/inglês) com pré-processamento, PDF pesquisável, processamento em lote e detecção de scanner WIA; conversões PDF ↔ TXT/PNG/JPEG, importação Office/HTML, EPUB ↔ PDF e geração PDF/A-2b.
- **Segurança, Formulários e Automação:** Abertura e proteção com senha/permissões (AES-256), sanitização e redação definitiva, assinatura visual/digital CMS (laboratório), formulários AcroForm e pipelines de automação em lote.
- **Inteligência Artificial Local e Privacidade:** Busca semântica local, consulta extrativa com citações literais e consentimento por consulta, geração de materiais de estudo e índice local (modelos generativos mantidos restritos ao laboratório offline).
- **Acessibilidade e Qualidade:** Menus responsivos e agrupados, suporte a movimento reduzido e relatórios automatizados de qualidade.

---

## Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Shell Desktop** | Electron `45.5.0` (Chromium `156`) |
| **Interface (Renderer)** | React `19.3.1`, TypeScript `5.9.3`, Vite `8.3.8` |
| **Motor PDF** | `pdfjs-dist` `6.5.438` |
| **Motor EPUB** | `epubjs` `0.3.93`, `yauzl` `3.4.0` (com overrides de segurança `@xmldom/xmldom` `0.8.15`) |
| **Subprocessos / Processamento** | Python privado (`pypdfium2`/PDFium, segurança, pipelines e laboratório de IA local) |
| **Persistência** | SQLite local |
| **Empacotamento Windows** | Inno Setup (`scripts/installer/MarcialReader_F10.iss`) |

---

## Estrutura do Repositório

```text
├── docs/           # SRS v1.0, SAD-001, ADRs, Design System, licenças e roteiros de validação
├── poc/            # Provas de conceito iniciais (Fase 0)
├── public/         # Recursos públicos estáticos
├── resources/      # Fixtures de teste, ícones e recursos da aplicação
├── scripts/        # Scripts de build, assets PDF, qualidade, revisão e instalador
├── src/
│   ├── main/       # Processo principal Electron (.cjs) e workers Python (editor, segurança, IA)
│   ├── modules/    # Módulos especializados de PDF e EPUB
│   ├── preload/    # Ponte IPC segura (preload.cjs)
│   ├── renderer/   # Interface React, diálogos, temas e índice local de IA
│   └── shared/     # Contratos TypeScript compartilhados
└── tests/          # Suítes de testes unitários, integrados e Python
```

---

## Requisitos e Comandos de Desenvolvimento

**Pré-requisitos:** Windows x64, Node.js `>=24.22.3 <25`, npm `>=11.19.1 <12` (e Python para os subprocessos de laboratório/instalador).

```powershell
# Instalar dependências
npm install

# Verificação de tipos TypeScript e sintaxe dos módulos Node
npm run check

# Executar suíte de testes unitários
npm test

# Gerar build de produção (renderer + assets PDF)
npm run build

# Iniciar o aplicativo Electron
npm start

# Executar teste rápido de fumaça (smoke test)
npm run smoke

# Gerar relatório completo de qualidade
npm run quality
```

---

## Documentação Principal

- [Estado do Projeto e Histórico de Revisões](PROJECT_STATE.md)
- [Checklist de Gates de Release v1.0 e Backlog de Melhorias](docs/validacao/CHECKLIST_RELEASE_GATES_V1.md)
- [Plano da Fase 10 — Maturidade e Versão 1.0](docs/arquitetura/F10-00_Plano_Fase_10.md)
- [Decisão F9-05 — Gates de Distribuição](docs/decisoes/F9-05_Gates_Distribuicao.md)
- [Documento Mestre de Requisitos (SRS v1.0)](docs/requisitos/SRS_001_Sistema_PDF_EPUB_v1.0.docx)

---

## Licenciamento e Privacidade

- **Privacidade:** Operação offline por padrão, sem coleta de telemetria. Não versionar chaves de API, credenciais, documentos pessoais ou dados confidenciais.
- **Licenciamento:** Licença final do produto e revisão jurídica de redistribuição de componentes de terceiros ainda pendentes (Gate `G2` e `G6`).
