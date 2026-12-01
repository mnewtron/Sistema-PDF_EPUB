# F10-03 — roteiro de homologação Windows
Execute ROTEIRO.txt do kit, com o aplicativo fechado; use os arquivos sintéticos do projeto.
1. Confirme revisão 1.29, versão 0.9.0, F10-02 homologada e HEAD do checkpoint 14.
2. Confira 631 unitários, 269 integrados previstos, F10_03_METRICS completo e approved true. Fria e reaberta: reads=100, hits=0; três warm: reads=0, hits=100; 100 resultados idênticos; pages <= 1024 e chars <= 1000000. Registre tempos reais e metas indicativas independentemente de aprovação.
3. npm.cmd start. Abra resources/quality/benchmark_100.pdf, pesquise MarcialReader duas vezes. Confirme 100 ocorrências e referências iguais; pesquise termo inexistente, verifique ausência de resultado. Feche a aba, reabra e confirme comportamento.
4. Abra benchmark_1000.pdf; navegue à página 500 e 1000, retorne à 1; zoom, duas páginas, contínuo e miniaturas. Pesquise e cancele; confirme resultado parcial e interface disponível.
5. Abra simultaneamente três PDFs extensos e dois EPUBs de teste, alterne abas, feche-as e reabra um documento. Verifique leitura, menus compactos, atalhos e fechamento.
6. Confira os quatro controles novos, seis F9-03 e hashes preservados nos logs; sem persistência adicional do cache. Verifique os documentos protegidos continuam com regras anteriores. Regressão manual de biblioteca, anotações, OCR, conversões, editor, formulários, pipelines e IA local.
7. Registre status dos alvos de RAM, valores medidos, tempos, e observações; não declare metas atingidas se ABOVE_TARGET ou NOT_MEASURED.
