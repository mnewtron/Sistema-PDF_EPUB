# MR-039 / MR-040 — Orientação e padrão de leitura
28/11/2026 | MarcialReader v0.4.0 | Revisão 0.76

## MR-039
Botões Retrato e Paisagem, estado pressionado e indicação da orientação
efetiva na página selecionada do organizador. Usa viewport original com
rotação intrínseca, combinado com giro adicional do plano. A ação é
idempotente; página quadrada não muda de orientação. Alternar entre
as duas orientações e retornar reverte o giro aplicado (pares 0/90 e
180/270). Os giros manuais permanecem disponíveis em ambos os sentidos.
Não estica, recorta ou recompõe texto; usa a rotação permanente já validada
em F4-03, com todas as mesmas verificações e bloqueios, nova cópia e
preservação de originais e anotações locais.

## MR-040
PDF sem preferência explícita de ajuste recebe fit=page, zoom manual de
referência 100 e layout=continuous. Preserva fit/zoom explícitos por
fingerprint (inclusive Zoom manual 100%). Layout é independente entre
abas e inicializa em contínuo a cada abertura; acima das 10.000 páginas,
mantém página única pelo limite de virtualização existente. É possível
mudar para página única, duas páginas e demais ajustes. EPUB inalterado.
Sem migração SQLite, dependência nova ou alterações a permissões.
Os limites de canvases virtualizados e os limites do organizador são
mantidos. O novo padrão deve ser medido no próximo gate de qualidade.

## Testes
4 novos testes unitários (194 total); 2 novos integrados (102 total).
Ajustados testes legados que pressupunham modo página única: escolhem
explicitamente o modo nos cenários de regressão, mantendo os testes de
modos de leitura e novo padrão em cenário dedicado. Os demais testes
permanecem. TypeScript, build, 3 testes Python. Homologação Windows.
