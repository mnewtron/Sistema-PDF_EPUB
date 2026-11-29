# F7-06 — Termo de homologação técnica e aceite de checkpoint
29/11/2026 (Manaus) | MarcialReader v0.7.0 | revisão alvo 1.05.
11º checkpoint: 451936024674bfcac755c819e1d033d95c646ab7.

## Aceite expresso do responsável
> Aceito os riscos remanescentes para fins de continuidade do desenvolvimento e autorizo a consolidação da Fase 7 e a preparação do 12º checkpoint oficial.

Checklist Windows declarado 57/57 critérios, sem observações adicionais. Aceite restrito ao desenvolvimento; não altera requisitos, metas, restrições, controles ou gates pré-release. Não equivale a homologação comercial.

## Homologação
- F7-01A/B, F7-02, F7-03A/B, F7-04, F7-05 e F7-06 homologadas; 434 unitários, 190 integrados (approved: true), 67 Python (3 recuperação, 22 editor, 4 proteção, 7 sanitização, 6 assinatura, 10 validação, 8 formulários, 7 pipelines): total 691; check/build aprovados.
- Coleta Windows x64 integral e sem erros: 5 inicializações, 20 PDFs e 1 EPUB, 5 ciclos de cinco abas, 6 estudo, 6 criação/manipulação, 13 F5, 35 F6, 32 F7, 16 controles.
- 17 originais/18 saídas F6; 18 originais/16 saídas F7; dois relatórios de lote e hashes verificados. OCR por/eng/por+eng: 100% nas amostras. SQLite íntegro.
- Runtime privado MATCH 2.298/2.298 (81 avisos), Electron (2 avisos), Tesseract 76 arquivos inalterados, segurança MATCH 1.289/1.289 (4 wheels, 47 avisos), lock e build inalterados. Auditoria npm concluída, zero achados.
- PDF/A-2b: amostra 59.595 bytes e SHA-256 conferido; veraPDF 1.30.4 local (144 regras e 247 verificações, zero falhas).
- Regressões e validações complementares declaradas aprovadas; offline confirmado salvo auditoria npm.
- Quatro de cinco metas indicativas atingidas; riscos remanescentes aceitos exclusivamente para desenvolvimento.

## Evidências originais recebidas
- JSON: evidencias/MarcialReader_F7-06_2026-11-29T20-28-30-242Z.json; SHA-256 bruto 7210e5f9302ed0f72ee45457bc7c3d3947cdd71bee513805b6cca7354d707be5.
- PDF: evidencias/MarcialReader_F7-06_PDFA_2026-11-29T20-28-30-242Z.pdf; SHA-256 0bb8a687fcec8d26da133b33a6508710a04600524211611fea562f64667d354e.
- XML: evidencias/MarcialReader_F7-06_PDFA_2026-11-29T20-28-30-242Z.pdf.verapdf.xml; SHA-256 bruto 28870c217a45a70588ee062f3aaefa1c46cd0ab699e5577e5f7269e09f0042bc; Git pode normalizar CRLF, manifesto mantém hash normalizado e bruto.
- Build SHA-256 e7c3c8dc5ccc8fd2360f23787706297378fbba77abc6d3875c1126cfc0fc1bbd; lock SHA-256 3875cb6bfcd9a37b14d18a905c6086288e78368e4417d940c72885ae8c0197fb.
O JSON de coleta mantém independentValidation=PENDING por desenho; a validação independente aprovada é posterior e comprovada pelo XML. A aprovação limita-se à amostra. Riscos: docs/decisoes/F7-06_Riscos_e_Gates.md.
A regressão de consolidação será registrada em F7-06_Verificacao.json no Windows. O script prepara seletivamente e não cria commit automaticamente; confirmação por hash real e árvore limpa. Fase 8 não iniciada.
