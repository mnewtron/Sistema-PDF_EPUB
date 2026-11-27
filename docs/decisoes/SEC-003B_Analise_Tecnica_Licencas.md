# SEC-003B — Parecer técnico preliminar de licenciamento e dependências nativas
MarcialReader | 27/11/2026 | Fase 0 / F0-07 | Revisão 1.0
**Estado: inventário validado; adequação de distribuição e atualização nativa em andamento.**

## Evidência do Windows
Relatório: sec003_20261127_123858_933128.zip. ZIP íntegro; todos os 202 registros de arquivos coletados possuem SHA-256 conferido, zero falhas de coleta. Alguns arquivos internos do pip abrangidos pelo coletor são código auxiliar e não avisos legais; não contar os 202 como 202 licenças distintas. PDF: 80 entradas lock, 38 instaladas, 42 opcionais ausentes. EPUB: 100/68/32. Sem divergências de versão nem licenças declaradas ausentes nos pacotes instalados. 7 avisos de arquivo de licença na raiz não encontrado (6 pacotes distintos). O relatório não captura toda a SBOM nem comprova ausência de CVEs.

Python 3.14.2 x64; SQLite 3.50.4; OpenSSL 3.0.18; pip 25.3; pypdfium2 5.8.0. PDFium 149.0.7825.0, origin pdfium-binaries, DLL SHA-256 01be7a757183793f15eb35de9d9da424fc07d24b5560e8c3822f52812b2ad89a, igual ao wheel oficial Windows x64 de referência. Os 19 avisos do pypdfium2 foram encontrados, corrigindo a lacuna do coletor anterior.

## Matriz de decisões provisórias

| Componente/escopo | Evidência | Ação antes da distribuição |
|---|---|---|
| Electron 45.5.0 / Chromium 156.0.8078.109 | MIT e LICENSES.chromium.html em ambos | Manter nesta rodada; revisar todos os avisos de Chromium e binários do instalador; acompanhar atualizações. |
| React / React DOM | MIT | Manter copyright e licença. |
| PDF.js 6.5.438 | Apache 2.0; 13 avisos coletados no pacote, incluindo mapas, fontes, WASM e ICC; 12 no build | Preservar licença e avisos; garantir que o instalador inclua documentação do pacote e dos ativos utilizados. |
| EPUB.js 0.3.93 / yauzl 3.4.0 / xmldom 0.8.15 | BSD-2-Clause / MIT / MIT conforme inventário | Manter overrides e travas SEC-001; preservar avisos de dependências efetivamente embarcadas. |
| JSZip 3.10.2 | MIT OU GPL-3.0-or-later; arquivo confirma alternativa | Registrar escolha MIT; preservar avisos do JSZip e suas dependências. |
| pako 1.0.11 | MIT E Zlib declaradas | Preservar condições aplicáveis de ambas; conferir origem dos arquivos de licença. |
| Liberation | Arquivo LICENSE_LIBERATION da versão instalada contém GPLv2 com exceções de fonte | Confirmar fontes exatas, código-fonte correspondente e condições GPLv2 e de exceção para redistribuição; considerar substituição compatível licenciada adequadamente se necessária; não trocar ativos agora. |
| Fontes Foxit do PDF.js | Aviso BSD de PDFium Authors em LICENSE_FOXIT | Preservar aviso e validar cadeia de origem; não são o software Foxit Reader. |
| WASM e ICC | Avisos distintos no build PDF | Preservar cada aviso e revisar versões/origens dos binários incorporados. |
| Lightning CSS e binário nativo | MPL-2.0 | Desenvolvimento; se embarcado, avaliar obrigações de código-fonte dos arquivos cobertos. Não distribuir ferramentas de desenvolvimento sem necessidade. |
| graceful-fs | BlueOak-1.0.0 | Desenvolvimento; preservar aviso se redistribuído. |
| PDFium / pypdfium2 | BSD-3-Clause, Apache-2.0, CC-BY-4.0 (documentação) e avisos de componentes nativos | Atualização controlada, novos avisos e hashes; verificar componentes do wheel final. Importe documentos não confiáveis somente após estabelecer isolamento. |
| CPython / SQLite / OpenSSL / Tcl/Tk / pip | Runtime do ambiente de edição; avisos Python + Tcl/Tk coletados; SQLite domínio público | Atualizar separadamente Python, avaliar OpenSSL/SQLite incluídos; revisar avisos exatos do runtime que será distribuído. Não embarcar pip ou Tk se não necessários ao produto final. |

## Sete registros sem aviso na raiz (não equivalem a sete violações)
1. PDF: @napi-rs/canvas-win32-x64-msvc 1.2.1 (MIT, opcional nativo); aviso do pacote pai @napi-rs/canvas localizado; confirmar cobertura e avisos de componentes nativos.
2. PDF e EPUB: @rolldown/binding-win32-x64-msvc 1.2.19 (MIT, desenvolvimento); aviso do pacote pai rolldown localizado; confirmar cobertura, excluir tooling do instalador se não necessário.
3. EPUB: @types/localforage 0.0.34 (MIT); classificação efetiva e aviso a completar.
4. EPUB: isarray 1.0.0 (MIT); aviso a completar.
5. EPUB: marks-pane 1.0.9 (MIT); aviso a completar.
6. EPUB: path-webpack 0.0.3 (MIT); aviso a completar.

A licença declarada não substitui o aviso completo. Resolver os seis itens distintos no inventário final por versão e origem. Não copiar licença de versão desconhecida e não presumir que o pacote pai resolve automaticamente os binários.

## Segurança e atualização proposta

- Electron 45.5.0 consta como estável na consulta de 27/11/2026; manter versões dos leitores validadas. SEC-001 e SEC-002 não certificam bibliotecas nativas.
- PDFium: testar pypdfium2 5.15.2, wheel Windows x64 de 09/11/2026. SHA-256 oficial do wheel: 74d1bace34fb01c660d0b64344d5a4b7d276942b7c6623c88ab59ea21c5acfbd. DLL: 42d87f68957d745ce9377dfb1d8d63691e19082a7ec29ff421d22779d3142b29; versão 159.0.8149.0, origem sourcebuild-toolchained.
- Changelog da série 5.15 documenta correções de CVEs em componentes do stack; não permite concluir que toda versão anterior é explorável nem que a nova está livre de CVEs. O projeto recomenda não expor PDFium a entradas não confiáveis sem sandbox.
- A versão 5.15.2 passa 45 testes locais do editor, mas 5.14+ alerta ao fechar explicitamente bitmap cujo buffer pertence à biblioteca. Ajuste candidato: copiar bytes, retornar apenas escalares e hash, deixar o finalizador do buffer liberar a memória. Preserva comportamento; não silencia log. Reteste 45/45 sem o aviso. Não expandir escopo desta PoC.
- Python 3.14.10 é release de segurança posterior. Planejar rodadas independentes; nesta rodada manter Python 3.14.2 e comparar o novo PDFium sem alterar o ambiente anterior. Validar versões, regressão e possíveis CVEs antes de promoção. Não efetuar atualização global automaticamente.

## Requisitos de saída para futura comercialização
- [ ] Gerar SBOM do instalador real com versões e hashes, não apenas lock de desenvolvimento.
- [ ] Identificar ativos incorporados aos bundles (JS, fontes, mapas, WASM, ICC) e binários nativos.
- [ ] Gerar THIRD_PARTY_NOTICES e incluir licenças e fontes correspondentes conforme as obrigações aplicáveis.
- [ ] Resolver avisos faltantes, fonte Liberation e licenças transitivas; confirmar direitos de identidade visual e marca.
- [ ] Verificar segurança dos runtimes, dependências, atualizações e isolamento do editor.
- [ ] Revisar condições da distribuição comercial final; este parecer é técnico preliminar, não autorização jurídica ou certificação.
 
## Fontes oficiais consultadas
- https://releases.electronjs.org/release/v45.5.0
- https://pypi.org/project/pypdfium2/5.15.2/
- https://pypdfium2.readthedocs.io/en/stable/changelog.html
- https://www.python.org/downloads/release/python-31410/
- https://github.com/Stuk/jszip/blob/main/LICENSE.markdown
- Evidência primária específica da instalação: avisos copiados no ZIP do inventário, em especial LICENSE_LIBERATION e LICENSE_FOXIT; não substituir automaticamente pelo conteúdo atual de repositórios upstream.
