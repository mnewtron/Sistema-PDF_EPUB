# F7-03A — Assinatura visual e assinatura digital CMS
MarcialReader v0.7.0 | revisão 1.00 | 29/11/2026 (Manaus).
RF-SEC-04/05 parcial. F7-02 homologada; F7-03 dividida conforme plano F7-00.

## Escopo
Amostra sintética imutável estudo_busca.pdf (duas páginas), hash SHA-256 c408bf65f66ad6067d20214eff0961faf2295d3d05dbb653622e33dd2df3b12a.
A ferramenta não recebe PDF arbitrário, identidade, nome, imagem de assinatura, chave privada ou certificado pessoal. Marca visual é texto fixo, explicitamente fictício e sem significado criptográfico; não imita assinatura real. Digital usa a mesma amostra, uma marca fictícia e um campo /Sig independente. O original não é modificado. A confirmação é obrigatória. Nenhum certificado confiável ou validade jurídica é alegado.

## Motor
Reutiliza o runtime separado F7-01B e os pins já homologados: pypdf 6.21.4, cryptography 50.0.0, cffi 2.1.1, pycparser 3.0. Sem novas dependências; inventário conferido antes do worker. Assinatura criptográfica via PKCS7SignatureBuilder da cryptography, assinatura RSA-2048 / SHA-256, CMS destacado (adbe.pkcs7.detached), certificado X.509 autossinado efêmero, validade de um dia, nome fixo de laboratório. A chave gerada permanece no processo, não é escrita/serializada e não há importação de certificados no sistema. Não se promete apagamento seguro de memória.
Arquivo PDF 1.7 digital construído em memória a partir da única fonte por hash e com reserva de tamanho fixo para /Contents e /ByteRange. A cobertura de bytes exclui somente a reserva de CMS, preservando offsets. Confere a posição da reserva, relê o campo e verifica as faixas, o certificado e conteúdo; não implementa primitivas criptográficas. O certificado é autossinado, não confiável por padrão; horário local não é carimbo de tempo confiável. A confirmação de integridade criptográfica foi realizada por verificador independente no desenvolvimento; o app nesta entrega não valida assinaturas externas e não afirma PAdES.
Saída exclusiva fora do projeto; cancelamento não inicia geração da chave, hash conferido novamente, sem persistência de dados de usuário. Execução offline. Nenhuma ampliação de gate. Alterações posteriores podem invalidar assinatura; não editar a cópia assinada como parte do teste.

## Evidência
- 392 unitários, TypeScript e build; 3 Python recuperação, 4 proteção, 7 sanitização, 6 assinatura. 18 cenários Electron focados (4 novos).
- Poppler pdfsig: cópia visual sem assinatura; cópia digital com SHA-256, adbe.pkcs7.detached, cobertura integral e Signature is Valid; Certificate issuer is unknown. Uma alteração de caractere de mesmo comprimento na cópia digital produziu Digest Mismatch. O teste usa somente arquivos temporários fictícios; não altera o PDF original.
- Windows: 392 unitários, 3 recuperação, 22 editor, 4 proteção, 7 sanitização, 6 assinatura, 175 integrados esperados; homologação pendente.
- Referências técnicas: https://cryptography.io/en/stable/hazmat/primitives/asymmetric/serialization/ ; https://opensource.adobe.com/dc-acrobat-sdk-docs/standards/pdfstandards/pdf/PDF32000_2008.pdf.
- F7-03B: validação de integridade/confiança/revogação, diagnóstico de PAdES e avaliação de ICP-Brasil A1/A3 e tempo confiável. Não importar certificados reais nem ampliar gates sem decisão posterior. Nenhum commit até F7-06.
