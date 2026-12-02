# Checklist de Gates de Release (v1.0) e Melhorias — MarcialReader

> **Referência:** Fase 10 (Revisão `1.32` | Núcleo `0.9.0` | Candidato `1.0.0 RC1`)  
> **Status de Distribuição Pública:** `BLOCKED` até o encerramento formal dos gates `G1–G6` e homologação da etapa `F10-06`.

---

## 1. Gates Obrigatórios de Release (`G1–G6`)

Baseado em [F9-05_Gates_Distribuicao.md](../decisoes/F9-05_Gates_Distribuicao.md) e [F10-00_Plano_Fase_10.md](../arquitetura/F10-00_Plano_Fase_10.md).

### Gate G1 — Requisitos e Escopo
- [ ] Revisar e encerrar (ou reclassificar com evidência) as **22 lacunas bloqueantes** de requisitos obrigatórios (`M`) e não funcionais (`RNF`) mapeadas na `F10-01`.
- [ ] Registrar decisão explícita de escopo ou evidência de teste para os **24 requisitos `S/C`** pendentes.
- [ ] Atualizar a matriz oficial de requisitos (`26/41/5` → status final v1.0) sem promoções automáticas.

### Gate G2 — Licenças, SBOM e Terceiros
- [x] Consolidar **SBOM completo** (`docs/licencas/SBOM_v1.0.json`) e arquivo `THIRD_PARTY_NOTICES.md` cobrindo dependências de produção (`49` pacotes npm), Electron/Chromium, `pypdfium2`/PDFium e Tesseract opcional.
- [ ] Validar permissão de redistribuição comercial/pública de cada runtime e componente empacotado (incluindo licença comercial do **Inno Setup 6.7+** caso haja distribuição comercial).
- [ ] Definir formalmente a licença do produto **MarcialReader**.

### Gate G3 — Segurança de Dependências e Vulnerabilidades
- [x] Executar nova auditoria `npm audit` na versão candidata final e registrar evidências completas em `docs/validacao/AUDITORIA_SEGURANCA_V1.md` (**0 vulnerabilidades** em `113` pacotes).
- [x] Registrar escopo de segurança de componentes **não npm** (Electron 45.5.0 sandbox/CSP, PDFium 159.0.8149.0 isolado, `MarcialReaderThumbnails.dll` em `dllhost.exe` isolado, Tesseract sem shell).
- [ ] Aplicar correções controladas em revisão dedicada, caso novos CVEs surjam antes da publicação.

### Gate G4 — Segurança, Privacidade, Instalação Limpa e Assinatura
- [ ] Concluir revisão independente de segurança e privacidade (IPC, CSP, isolamento de subprocessos, bloqueios de documentos ativos/protegidos).
- [ ] Testar o instalador `MarcialReader_Setup_1.0.0_x64.exe` em **Windows limpo** (sem Node, npm ou Python pré-instalados).
- [ ] Validar instalação individual e global (com UAC), associação opcional de PDF (sem forçar padrão), atualização e desinstalação preservando dados do usuário.
- [ ] Decidir e implementar **assinatura digital de código (Authenticode)** e proveniência (SHA-256 + manifesto verificável).

### Gate G5 — Validação Integral e Checkpoint Final (`F10-06`)
- [x] Compilar o instalador gráfico `MarcialReader_Setup_1.0.0_RC1_x64.exe` via Inno Setup (com `MarcialReaderThumbnails.dll`, manifesto verificado e SHA-256 gerado).
- [ ] Executar testes de instalação/atualização/desinstalação do novo `.exe` no Windows e regressão integral da etapa **F10-06**.
- [ ] Produzir entregas finais: manual do usuário, hashes SHA-256, SBOM/notices e backup verificado do código.
- [ ] Aprovar formalmente o **15º checkpoint** e a decisão separada de publicação v1.0.

### Gate G6 — Revisão Jurídica e Comercial
- [ ] Submeter licenciamento, política de privacidade, termos de suporte e eventual uso comercial à revisão jurídica habilitada.

---

## 2. Metas Técnicas e Desempenho Pendentes

Baseado nas medições de benchmark (`F9-06` e `F10-03`):

- [ ] **Otimizar consumo de memória RAM sem documentos:** reduzir de `~478–638 MiB` para a meta indicativa de `<= 250 MiB` (ou recalibrar meta com justificativa técnica documentada).
- [ ] **Otimizar consumo de memória RAM com PDF aberto:** reduzir de `~518–649 MiB` para a meta indicativa de `<= 500 MiB`.
- [ ] **Revalidar métricas quantitativas F10-03 no Windows:** confirmar tempo frio/quente, p95, delta de memória e liberação de recursos após otimizações.
- [ ] **Validar compatibilidade adicional de leitura (quando aplicável):** avaliar suporte real a EPUB de layout fixo e leitura em voz alta (TTS), hoje fora do escopo comprovado.
- [ ] **IA Generativa em documentos reais:** decidir se permanece restrita ao laboratório offline na v1.0 ou se terá fluxo homologado para documentos autorizados.

---

## 3. Backlog de Novas Melhorias a Implementar

Espaço reservado para registrar as novas melhorias planejadas antes ou em paralelo ao fechamento dos gates v1.0.

| ID | Melhoria / Funcionalidade | Área | Prioridade | Gate / Etapa Relacionada | Status |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `MEL-01` | Disposição tipográfica discreta e amigável no leitor EPUB (fonte leve, recuo de parágrafo, margens equilibradas e hierarquia visual inspirada no Aquile Reader) | EPUB / UI | Alta | F10-02B / F10-06 | Implementado (validar no app) |
| `MEL-02` | Adicionar opção **Papel Escuro (Preto)** (`#000000` com texto cinza suave `#b8bcc2`) no leitor EPUB com persistência no SQLite | EPUB / UI | Alta | F10-02B / F10-06 | Implementado (validar no app) |
| `MEL-03` | Reformular conversor **PDF → EPUB**: remover limite de 200 páginas (suporte a livros inteiros até 4.000 páginas / > 5.000 linhas), extrair e embutir imagens do PDF, reconstruir parágrafos/títulos e preservar itálico/cursiva (`<em>`) e negrito (`<strong>`) | PDF → EPUB | Crítica | F10-02E / F10-06 | Implementado (validar no app) |
| `MEL-04` | Botão discreto de 3 barrinhas (`☰`) apenas no leitor EPUB para expandir/recolher a navegação pelos capítulos | EPUB / UI | Alta | F10-02B / F10-06 | Implementado (validar no app) |
| `MEL-05` | Modo Tela Cheia sem menus em todo o app com `F11`, saindo com `Esc` ou `F11` novamente | UI / Atalhos | Alta | F10-06 | Implementado (validar no app) |
| `MEL-06` | Atalho `Ctrl+W` para fechar aba ativa com diálogo de confirmação quando houver alteração/marcação no PDF na sessão | PDF / UI | Alta | F10-06 | Implementado (validar no app) |
| `MEL-07` | Ajustes de experiência EPUB: botão `☰` abre apenas o Sumário (sem `Meu Espaço`), remoção do contorno azul de foco durante leitura com setas, margens maiores e persistência global das preferências visuais ao reabrir | EPUB / UI | Alta | F10-02B / F10-06 | Implementado (validar no app) |
| `MEL-08` | Ampliar Zoom do leitor PDF até **500%** com renderização nítida em alta resolução (`devicePixelRatio` / limite de 20M px) | PDF / UI | Alta | F10-02B / F10-06 | Implementado (validar no app) |
| `MEL-09` | Corrigir conversão **EPUB → PDF**: aceitar DOCTYPEs padrão W3C/NISO (sem entidades/DTDs arbitrárias), fallback HTML para entidades nomeadas, suporte a livros longos (até 1.000 capítulos / 16 MiB) e impressão via arquivo HTML temporário isolado | EPUB → PDF | Crítica | F10-02E / F10-06 | Implementado (validar no app) |
| `MEL-10` | Botão **Ler como EPUB** no leitor PDF para abrir visualização refluível em memória (com papel escuro preto, tipografia ajustável e imagens) sem alterar o PDF | PDF / EPUB | Média | F10-06 | Implementado (validar no app) |
| `MEL-11` | Agrupamento por capítulos reais no PDF→EPUB/Ler como EPUB, texto justificado no EPUB, detecção de glifos não mapeados (CMap) com OCR local automático e barra de progresso em segundo plano | PDF → EPUB | Crítica | F10-02E / F10-06 | Implementado (validar no app) |
| `MEL-12` | Sumário hierárquico com menu/submenu expansível (`▸`/`▾`) agrupando divisores de parte em caixa alta | EPUB / UI | Alta | F10-02B / F10-06 | Implementado (validar no app) |
| `MEL-13` | Windows Shell Thumbnail Provider (`MarcialReaderThumbnails.dll`) para miniaturas reais de `.pdf` e `.epub` no Explorador com ícone do app no canto (`TypeOverlay`), integrado ao instalador `.exe` | Windows / Instalador | Alta | F10-05 / G4 | Implementado e empacotado |

### Como adicionar novas melhorias
Ao incluir um item na tabela acima, recomenda-se especificar:
1. **Objetivo claro** (o que muda para o usuário ou para o sistema).
2. **Área afetada** (`PDF`, `EPUB`, `UI/UX`, `Biblioteca`, `OCR`, `IA`, `Desempenho`, `Instalador`).
3. **Critério de aceite** (como validar que a melhoria está pronta sem quebrar regressões).
