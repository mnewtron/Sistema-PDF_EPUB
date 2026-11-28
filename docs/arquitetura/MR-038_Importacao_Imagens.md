# MR-038 — Ampliação de limites e diagnóstico de imagens
28/11/2026 — MarcialReader v0.4.0

## Motivo
F4-02 homologada 35/35, mas uma JPEG do usuário foi rejeitada com mensagem
genérica e os limites iniciais de 20 páginas, 10 MiB/arquivo e 40 MiB/seleção
foram considerados insuficientes. Sem acesso à imagem específica, não afirmar
a causa exata. JPEG com dados após EOI e CMYK são casos antes recusados.

## Implementação
- 200 páginas, 100 MiB por imagem original, 64 milhões de pixels e 16.384 px por lado.
- Sem limite agregado de arquivos originais por seleção; processamento sequencial.
- 90 MiB total de JPEGs convertidos (anteriormente 40 MiB) para respeitar a abertura
  de 100 MiB por PDF e 150 MiB no conjunto de documentos. Mantém saída com até 2400
  px no maior lado, JPEG 90%, fundo branco, 10 MiB por JPEG reencodado.
- Seleção nativa concede referência temporária de uso sequencial, vinculada ao
  frame principal. Retorna somente nomes e um identificador aleatório. Apenas
  arquivos concedidos podem ser lidos, um por vez, com índice monotônico.
  Revogação em erro, fim, cancelamento ou nova seleção; expiração de 30 min por
  inatividade. Não recebe caminhos do renderer.
- Reconhece conteúdo JPEG/PNG independentemente da extensão dentre as admitidas;
  aceita origem JPEG com dados posteriores ao EOI e JPEG 8 bits de 4 componentes,
  inclusive progressivo CMYK. Decodificação e reencodificação no renderer isolado.
  PDF de saída continua RGB baseline, estrutura fixa, sem alteração de originais.
- Mensagens específicas distinguem extensão, assinatura/cabeçalho, dimensões,
  tamanho, acesso, decodificação e limite de saída. Lista anterior preservada.
- Nenhuma dependência ou migração de SQLite. Native PDFium segue bloqueado na
  integração geral. Metas originais de qualidade inalteradas; risco de memória
  permanece em acompanhamento. Limites não equivalem à garantia de desempenho.
- Não há suporte a formatos adicionais nesta correção; sem OCR.

## Validação
183 unitários e 95 integrados esperados, check/build, 3 Python. Testes incluem
20 MP, JPEG CMYK progressivo, um JPEG com bytes após marcador final, importação
acima de 10 MiB por arquivo / 40 MiB por lote e 25 páginas, proteção de IPC e
reabertura. A imagem específica do usuário requer reteste Windows.
