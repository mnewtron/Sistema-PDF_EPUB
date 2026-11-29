# F6-04 — OCR em lote e diagnóstico de scanner WIA
Entrega 28/11/2026 (Manaus) · v0.6.0 · revisão 0.91.
RF-OCR-04 (laboratório); RF-OCR-06 (diagnóstico, aquisição pendente).

## Interface e fluxo
Ferramentas > OCR em lote · laboratório. Sete amostras existentes verificadas
(PNG por/eng, PDF de duas páginas, cadastro fictício, orientação, colunas e
tabela). Oitava entrada opcional, rotulada Falha simulada, para testar
continuidade após erro; não enviada ao OCR. Seleção, remoção, ordenação,
idiomas por item e idioma por página do PDF. Uma fila de cada vez, sequencial:
16 etapas OCR nas sete amostras (cada página, região ou célula é uma etapa).
Estado individual e geral, etapas OCR efetivamente concluídas, quantidades
de itens encerrados, tempo e acurácia por item, resultado de texto copiável.
Falha isolada não impede próximos itens. Cancelamento preserva resultados
concluídos, cancela item atual e restantes; não publica PDF incompleto.
Progresso de OCR pode ficar abaixo de 100% em lotes com falhas/cancelados;
contador de encerrados representa todos os estados terminais.
Resultados em memória enquanto diálogo permanecer aberto; novo lote substitui
o anterior. Sem persistência em SQLite. Fechamento cancela e descarta estado.

## Saídas e segurança
Relatório TXT UTF-8 com BOM: data, motor, status, contagens, tempos, textos,
acurácia e falhas. Se o PDF de duas páginas for aprovado, cópia pesquisável
incremental com imagem e todos bytes originais preservados. Nenhuma saída
gravada automaticamente. Diálogo nativo, destino exclusivo, publicação via
arquivo temporário e link exclusivo, sem sobrescrita; bloqueio de destinos
dentro da raiz do projeto para evitar resíduos nas homologações. Salvar em
Documentos ou MarcialReader-Testes fora da árvore Git. Cancelamento não perde
resultados; fechar durante diálogo invalida a gravação.
Catálogo e solicitações por enumeração estrita (sem caminhos ou bytes vindos
do renderer). Tesseract por stdin/stdout, hashes das fixtures originais,
limites/timeout por chamada, sem dependência npm nova. Reconhecimento usa
algoritmos aprovados F6-01/02/03, incluindo layouts conhecidos. Não é sandbox
do SO; entrada arbitrária permanece bloqueada.

## WIA (Windows Image Acquisition)
Consulta sob comando explícito Verificar scanners. Via Windows PowerShell
do SystemRoot, sem perfil, sem shell intermediário e comando fixo usando
WIA.DeviceManager.DeviceInfos, filtra Type=1 (scanner), retorna apenas
contagem de dispositivos; nenhum nome/ID, nenhuma captura ou abertura de
dispositivo. Distingue detectado/ausente/indisponível; consulta limitada a
15 s; cancela ao fechar. Referências Microsoft:
https://learn.microsoft.com/en-us/previous-versions/windows/desktop/wiaaut/-wiaaut-devicemanager
https://learn.microsoft.com/en-us/previous-versions/windows/desktop/wiaaut/-wiaaut-idevicemanager-deviceinfos
https://learn.microsoft.com/en-us/previous-versions/windows/desktop/wiaaut/-wiaaut-wiadevicetype

Captura física por WIA e validação de driver/scanner real não implementadas:
dependem de hardware, concessão explícita do dispositivo e do gate de
isolamento/limites. Diagnóstico não comprova que um scanner consegue capturar.
Nenhum scanner/câmera é acionado. Requisito de aquisição e OCR de PDF ativo
continua registrado, sem declarar RF-OCR-06 entregue. F6-04 pode ser
homologada no escopo de lote e diagnóstico; aquisição deverá ser tratada
como pendência condicionada à viabilidade, não funcionalidade pronta.

## Qualidade
Local Linux: 308 unitários (16 novos), TypeScript, build, 3 recuperação e
22 editor; cinco smoke focalizados aprovados, com modelo eng inclusive nas
amostras por (modo local de teste apenas). Diagnóstico WIA indisponível
previsto no Linux, caminhos detectado/ausente/indisponível cobertos por
testes simulados. Teste adicional do serviço com todas as sete amostras,
16/16 etapas, sete concluídas; não representa acurácia em português, pois
modelo por não instalado no ambiente Linux. No Windows, 141 integrados
esperados e validação funcional: todas as sete amostras, por/eng, falha
simulada, cancelamento, relatório, PDF, WIA real (ou ausência/indisponível).
Não homologado de forma independente no Windows nesta entrega.
