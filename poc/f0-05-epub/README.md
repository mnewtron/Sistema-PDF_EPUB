# MarcialReader — POC-03 EPUB 0.0.2

Experimento isolado para EPUB 2/3 reflowable sem DRM, não produto final. Não modifica a PoC PDF.

## Executar no Windows (PowerShell)
Na raiz do repositório, entre em `poc\f0-05-epub` e execute individualmente:

```powershell
npm.cmd install
npm.cmd run check
npm.cmd test
npm.cmd run build
npm.cmd start
```

Interrompa se qualquer comando falhar. O aviso de chunk do Vite não é falha se o build terminar com sucesso. Não use `npm audit fix --force` nem desative políticas de segurança.

## Roteiro funcional
1. Abra `fixtures/MarcialReader_teste_epub3.epub`. Confira título, imagem azul e texto. Navegue pelos três capítulos usando o sumário, Anterior e Próxima.
2. Repita com `MarcialReader_teste_epub2.epub` (sumário NCX).
3. Alterne fonte, margens e entrelinhas. Papel Claro, Sépia, Noturno independentes do tema da janela. Verifique se o conteúdo continua legível.
4. Vá ao capítulo 2, avance uma página, feche a janela, execute `npm.cmd start` e reabra o mesmo EPUB. Confira a posição retomada (CFI). Preferências também devem persistir.
5. Abra `invalido.epub` e `caminho_invalido.epub` (fixtures inofensivas). Deve mostrar erro, sem encerrar a janela. Reabra o livro válido.
6. Desconecte a internet depois da instalação. Abra novamente um EPUB local. Confira que o original não foi alterado. Se desejar, compare SHA256 com `Get-FileHash` antes e depois.
7. Teste um EPUB próprio confiável sem DRM, evitando documentos privados no repositório.

## Decisão candidata e limitações
EPUB.js 0.3.93 (BSD-2-Clause) foi escolhido para esta experiência local por integração direta de bytes. Readium Web permanece candidato para a arquitetura definitiva (streamer + navigator); não foi descartado. Ver https://github.com/futurepress/epub.js e https://readium.org/web/ .

Pré-validação usa yauzl 3.2.0 com leitura sequencial, limites e rejeição de caminhos inseguros, entradas duplicadas e criptografia/ofuscação. Não extrai arquivos para o disco. Rejeita inclusive fontes ofuscadas em encryption.xml. Limites experimentais: 50 MiB compactado, 100 MiB expandido, 20 MiB por entrada, 4.000 entradas. O motor usa seu próprio parser ZIP também. Não constitui validação EPUB integral nem prova de resistência a arquivos hostis.

Electron com sandbox, contextIsolation, IPC limitado ao frame principal, sem Node no renderer, CSP e rede HTTP(S)/WS bloqueada. EPUB.js com allowScriptedContent false e remoção experimental de conteúdo ativo; o iframe pode compartilhar origem para o motor funcionar. Não atende ainda à meta de isolamento de origem dedicado do SAD; F0-07 precisa comparar alternativas, auditar dependências e testar segurança. Use apenas fixtures e EPUBs de confiança. Sem DRM, sem scripts ativos, sem garantia de layout fixo ou de fidelidade em todos os livros. Busca, marcadores, escolha da família tipográfica, biblioteca, acessibilidade completa e EPUBCheck não implementados. O MVP não foi reduzido.

Persistência local separada da PoC PDF; chave de localização baseada no hash SHA-256 do livro, não caminho. Reabrir livro explicitamente para retomar. Margens são a área externa de leitura; fonte e entrelinhas podem sofrer interferência do CSS editorial. Sem edição ou gravação no livro.

## Verificação da entrega
Sintaxe CJS e TSX verificada; fixtures com CRC ZIP e XML bem-formado conferidos via Python. npm indisponível no ambiente de preparação, logo instalação, checagem de tipos, testes Node dependentes de yauzl, compilação e execução no Windows ainda não realizadas. `package-lock.json` será produzido pela instalação local; revisar antes de versionar. Auditoria de licenças e vulnerabilidades ainda pendente.
