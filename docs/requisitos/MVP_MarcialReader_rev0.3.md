# MarcialReader — Complemento de requisitos do MVP

**ID:** CR-001 / F0-02 | **Revisão:** 0.3 | **Data:** 26/11/2026  
**Baseline:** SRS-001 v1.0 | **Versão-alvo do produto:** 0.3  
**Estado:** aprovado pelo responsável em 26/11/2026.

## 1. Alteração solicitada

- Nome do aplicativo: **MarcialReader**.
- Referência de identidade visual: portal Leitura Marcial, https://leituramarcial.com/.
- Tons mais claros, com possibilidade de modo noturno.
- Mantêm-se as diretrizes de funcionamento offline, plataforma Windows x64, ferramentas de código aberto preferenciais e cobertura funcional de longo prazo.

## 2. Escopo preservado

A proposta de MVP continua composta pelos requisitos M RF-CORE-01 a 04, RF-PDF-01 a 04 e RF-EPUB-01 a 03 e pelos RNF aplicáveis do SRS. Metas S adicionais: RF-PDF-05/06 e RF-EPUB-04/05. Não há remoção de recursos previstos no SRS. A referência ao portal é visual e organizacional: autenticação, empréstimos, sincronização e integração com seus serviços não são requisitos desta alteração.

## 3. Refinamentos propostos (rastreabilidade e aceitação)

| ID complementar | Referência SRS | Fase / prioridade | Requisito e critério de aceitação |
|---|---|---|---|
| UI-01 | RF-CORE-04 | 1/M | Exibir MarcialReader na janela principal, tela inicial e Sobre; nenhuma dessas áreas deve apresentar o nome provisório anterior. Na distribuição (RF-CORE-05), usar o nome também nos metadados e atalhos do instalador. |
| UI-02 | RF-CORE-02, RF-CORE-04 | 1/M | Tema claro padrão em primeira execução; seletor claro/escuro; mudança sem reiniciar o aplicativo e preferência restaurada ao reabrir. |
| UI-03 | RF-CORE-04, RNF-05 | 1/M | Aplicar temas consistentemente a menus, Ribbon, abas, painéis e diálogos próprios; foco visível e contraste legível nos dois temas. Meta proposta: 4,5:1 para texto normal e 3:1 para texto grande; validar com ferramentas de contraste e teste de teclado. |
| UI-04 | RF-EPUB-02 | 3/M | Separar tema da interface do tema de leitura EPUB (claro, escuro e sépia); mudança de leitura preserva a localização no livro. |
| UI-05 | RF-PDF-01, RNF-03 | 2/M | Tema escuro da interface não modifica o PDF nem inverte automaticamente suas cores; abrir e alternar tema mantém a aparência original e não grava no documento. Um modo de leitura escura PDF independente é proposta futura. |
| UI-06 | RF-CORE-04, RNF-07 | 1/M | Centralizar cores, tipografia, espaçamento e estados em tokens de tema; validar a identidade em comparação visual com o portal ou material de marca fornecido pelo responsável antes de congelar a paleta. |

## 4. Direção visual proposta

Superfícies claras, área de leitura com baixa distração visual, tipografia legível, cor de destaque derivada da marca após validação, painéis organizados, Ribbon contextual e abas de documentos. Modo escuro com superfícies azul-marinho e contraste adequado. Biblioteca digital com capas e pesquisa por título/autor é referência de organização (RF-EPUB-04, prioridade S); não altera a prioridade desse requisito. Modo automático do sistema pode ser avaliado como melhoria adicional. Sem dependência de internet para carregar temas, ícones ou fontes.

## 5. Evidências e pendências

Quatro capturas e logotipo fornecidos pelo responsável permitiram identificar cores predominantes e elementos visuais. A proposta DS-001 v1.0 e os tokens CSS detalham a paleta Azul Claro e Ambiente Marcial Noturno. A tipografia do portal não foi confirmada; Segoe UI é proposta provisória. O símbolo existente é referência para o ícone final, ainda não produzido. Validar a disponibilidade jurídica do nome em etapa posterior. Não há implementação nem testes executados. Não incorporar capturas com dados pessoais ao repositório.

## 6. Controle de mudança

Preservar SRS-001 v1.0 e seu histórico; incorporar este complemento à próxima revisão do SRS após aprovação global do MVP. Manter o diretório local Sistema-PDF-EPUB e o histórico Git; o nome de produto e o nome da pasta são independentes. O arquivo PROJECT_STATE rev0.6 registra o estado atualizado. F0-02 concluída mediante aprovação do responsável em 26/11/2026. A análise visual detalhada pode ocorrer em paralelo às provas de conceito.
