# MarcialReader — Design System

**DS-001 | v1.0 | 26/11/2026 | Aprovado pelo responsável em 26/11/2026 | Fase 0 / F0-02**

## 1. Referências e limites
Quatro imagens fornecidas pelo responsável: portal Ambiente Marcial em modo escuro, painel Biblioteca Leitura Marcial em Azul Claro, logotipo Leitura Marcial, e Minha Estante em Azul Claro. As cores abaixo foram obtidas por frequência de pixels nas imagens; não são uma extração do CSS original. Não incluir nas fontes ou nos dados de teste as informações pessoais, cadastros e empréstimos visíveis nas capturas. Usar dados fictícios.

## 2. Marca
Nome do produto: **MarcialReader**. Identidade vinculada a Leitura Marcial. Preservar o símbolo existente (livro, mãos e estrelas) como referência para futuro ícone; não redesenhar ou substituir sem aprovação. Usar o nome em texto na interface; versão final do ícone, preferencialmente a partir de SVG/PNG transparente autorizado, ainda pendente. A imagem original com fundo branco e texto manuscrito não é um ícone de aplicativo pronto. Não presumir licença de fontes ou disponibilidade jurídica do nome.

## 3. Paletas
| Papel | Claro | Escuro |
|---|---|---|
| Fundo | #EEF5FC | #020617 |
| Cartão | #FFFFFF | #0D1527 |
| Superfície secundária | #E2EDF8 | #0F172A |
| Navegação lateral | #0F2942 | #0D1527 |
| Borda decorativa | #CBD5E1 | #1E293B |
| Texto | #0F172A | #FFFFFF |
| Texto secundário (proposto) | #475569 | #CBD5E1 |
| Ação primária | #0A5CB0 | #93C5FD (proposto) |
| Texto sobre ação primária | #FFFFFF | #0F172A |

Azul da marca: #0A5CB0 (amostra do logotipo). Acentos de referência: #4F46E5 biblioteca, #DC2626 edição/alertas, #D97706 anotações, #059669 ações positivas, #9333EA IA; OCR #0891B2 e segurança #475569 são escolhas complementares. Não usar cor como único indicador de estado. Acentos ilustrativos não são automaticamente apropriados para texto pequeno: usar tokens semânticos ajustados ao contraste. Bordas decorativas não substituem contraste de controles ou foco.

## 4. Componentes e tipografia
- Tema Azul Claro padrão; modo noturno alternativo. Alternância imediata e preferência persistente. Não alterar cores originais de PDF; EPUB tem tema de leitura independente (claro, sépia, escuro).
- Início/biblioteca: menu lateral azul-marinho, pesquisa, abrir arquivo, recentes, continuar lendo, cartões de capa quando o módulo de biblioteca for implementado. Biblioteca avançada permanece meta S conforme MVP.
- Leitor/editor: Ribbon compacta contextual, abas, painel de miniaturas/sumário recolhível, área central de leitura e barra de status com página e zoom. Ocultar ou desabilitar com explicação ferramentas ainda não implementadas.
- Tipografia provisória Segoe UI / Arial (fontes do sistema, sem download obrigatório); não foi possível identificar família tipográfica original por captura. Tamanho base sugerido 14 px; títulos 18–24 px; controles e foco visíveis; navegação por teclado.
- Espaçamento base 4 px; raios 8 px para controles, 14 px para cartões; sombras discretas. Esses valores são decisões propostas, não medições exatas.
- Tokens CSS de referência: `MarcialReader_theme_tokens.css`; ainda não integrados ao produto. Ícones consistentes e licenciados, com rótulos e tooltips.

## 5. Validação (não executada no aplicativo)
| ID | Critério |
|---|---|
| DS-01 | Nome MarcialReader visível nas telas de início e leitura; símbolo aprovado e adequado a tamanhos pequenos antes da distribuição. |
| DS-02 | Tema claro inicial; escuro alternável e persistente após reabrir. |
| DS-03 | Menus, Ribbon, abas, diálogos próprios e painéis respeitam tokens. Contraste mínimo pretendido 4,5:1 para texto normal, 3:1 para texto grande e indicadores visuais essenciais; validar estados interativos e teclado. |
| DS-04 | Alternar tema não altera conteúdo, cores ou bytes do PDF; preferências EPUB independentes e localização preservada. |
| DS-05 | Recursos visuais carregam offline; não incluir dados reais visíveis nas referências. |
| DS-06 | Avaliar em 1366×768 e 1920×1080 e escalas Windows 100%/125%; sem sobreposição ou perda de controles essenciais. |

## 6. Controle de mudança
Complementa CR-001 (MVP) e SRS-001 v1.0, não substitui a baseline. F0-02 concluída mediante aprovação global em 26/11/2026. Nenhum código executável, teste visual real ou integração com o portal foi realizado. A referência visual não implica integração de contas, catálogo ou empréstimos. Nome do diretório Git permanece Sistema-PDF-EPUB.
