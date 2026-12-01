# Fase 10 — maturidade e preparação para a versão 1.0
30/11/2026 (Manaus). Baseline oficial 14: 74d9868dea25388adc2d52200862153cc8f01142.
Fases 0–9 homologadas no escopo de desenvolvimento; versão 0.9.0; revisão documental 1.23. Autorizado iniciar Fase 10. A F10-01 atualiza somente documentação e ferramentas de verificação (rev. 1.24). A versão do aplicativo será alterada em etapa funcional posterior.
 
| Etapa | Entrega e condição de aceite |
|---|---|
| F10-01 | Revisão de requisitos: rastrear os 72 critérios até a implementação, lacunas e evidências; nenhuma promoção automática. |
| F10-02 | Ampliar edição, anotação, leitura, conversão, OCR e automação em incrementos pequenos; originais preservados e laboratório ampliado somente após validação de segurança. |
| F10-03 | Desempenho, memória, robustez e integridade; stress PDF/EPUB e indicadores reproduzíveis. |
| F10-04 | IA, segurança e privacidade; validação de documentos autorizados, evidências e revisão independente. |
| F10-05 | Licenças, SBOM, proveniência, instalador gráfico Windows x64 autocontido, testes de instalação e manutenção. Candidato privado. |
| F10-06 | Regressão integral, homologação de instalação, gate final e checkpoint 15 somente com autorização específica. |
 
## Objetivo do instalador
MarcialReader_Setup_1.0.0_x64.exe é o nome pretendido após homologação de versão; candidatos anteriores devem ser identificados como tal. Assistente pt-BR, instalação individual/global com elevação autorizada, registro de associação PDF sem forçar preferência, atalhos opcionais, desinstalação e atualização com dados preservados. Testar em Windows limpo sem Node/npm/Python pré-instalados; verificar cópia de runtimes, modelos, licenças e hashes. Distribuição dos componentes depende da revisão de licenças. Manual de usuário, SHA-256, SBOM/notices e backup de código são entregas finais previstas. Assinatura/proveniência e publicação exigem decisões independentes. Não contornar SmartScreen, UAC ou controle de acesso.
 
## Gates obrigatórios
G1–G6 da F9-05 permanecem bloqueados até evidências novas e decisão explícita. Requisitos M e RNF parciais não são encerrados por planejamento. S/C devem ser validados ou ter decisão documentada de escopo, não dispensas automáticas. Limites de laboratório, privacidade e bloqueios de documentos protegidos/ativos continuam; sem declarar PAdES, ICP-Brasil, PDF/X ou segurança universal.
 
Benchmark F9-06: 3/5 metas indicativas; RAM sem documentos 478,04/250 MiB e com um PDF 517,65/500 MiB; retenção 47,64 MiB. Investigar origem e medir antes/depois. Zero achados npm naquela execução não equivale a ausência de vulnerabilidades.
 
Nenhuma publicação, instalação, troca de dependências ou commit nesta revisão. A fase pode exigir incrementos corretivos; não é necessária uma Fase 11 para obter candidato privado, porém a distribuição depende dos gates.
