# THIRD_PARTY_NOTICES — MarcialReader

Inventário consolidado de componentes de terceiros (Gate G2 — preparação para distribuição pública).

## 1. Dependências de Produção (npm)

| Pacote | Versão | Licença |
| :--- | :--- | :--- |
| @napi-rs/canvas | 1.2.1 | MIT |
| @napi-rs/canvas-android-arm64 | 1.2.1 | MIT |
| @napi-rs/canvas-darwin-arm64 | 1.2.1 | MIT |
| @napi-rs/canvas-darwin-x64 | 1.2.1 | MIT |
| @napi-rs/canvas-linux-arm-gnueabihf | 1.2.1 | MIT |
| @napi-rs/canvas-linux-arm64-gnu | 1.2.1 | MIT |
| @napi-rs/canvas-linux-arm64-musl | 1.2.1 | MIT |
| @napi-rs/canvas-linux-riscv64-gnu | 1.2.1 | MIT |
| @napi-rs/canvas-linux-x64-gnu | 1.2.1 | MIT |
| @napi-rs/canvas-linux-x64-musl | 1.2.1 | MIT |
| @napi-rs/canvas-win32-arm64-msvc | 1.2.1 | MIT |
| @napi-rs/canvas-win32-x64-msvc | 1.2.1 | MIT |
| @types/localforage | 0.0.34 | MIT |
| @xmldom/xmldom | 0.8.15 | MIT |
| core-js | 3.51.0 | MIT |
| core-util-is | 1.0.3 | MIT |
| d | 1.0.2 | ISC |
| epubjs | 0.3.93 | BSD-2-Clause |
| es5-ext | 0.10.64 | ISC |
| es6-iterator | 2.0.3 | MIT |
| es6-symbol | 3.1.4 | ISC |
| esniff | 2.0.1 | ISC |
| event-emitter | 0.3.7 | ISC |
| ext | 1.7.0 | ISC |
| immediate | 3.0.6 | MIT |
| inherits | 2.0.4 | ISC |
| isarray | 1.0.0 | MIT |
| jszip | 3.10.2 | (MIT OR GPL-3.0-or-later) |
| lie | 3.3.0 | MIT |
| localforage | 1.10.0 | Apache-2.0 |
| localforage/node_modules/lie | 3.1.1 | MIT |
| lodash | 4.18.1 | MIT |
| marks-pane | 1.0.9 | MIT |
| next-tick | 1.1.0 | ISC |
| pako | 1.0.11 | (MIT AND Zlib) |
| path-webpack | 0.0.3 | MIT |
| pdfjs-dist | 6.5.438 | Apache-2.0 |
| pend | 1.2.0 | MIT |
| process-nextick-args | 2.0.1 | MIT |
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| readable-stream | 2.3.8 | MIT |
| safe-buffer | 5.1.2 | MIT |
| scheduler | 0.28.0 | MIT |
| setimmediate | 1.0.5 | MIT |
| string_decoder | 1.1.1 | MIT |
| type | 2.7.3 | ISC |
| util-deprecate | 1.0.2 | MIT |
| yauzl | 3.4.0 | MIT |

## 2. Runtimes e Componentes Empacotados / Opcionais

| Componente | Versão | Licença | Empacotado no instalador? |
| :--- | :--- | :--- | :--- |
| Electron / Chromium | 45.5.0 | MIT / BSD-3-Clause | Sim |
| pypdfium2 / PDFium (pdfium.dll) | 5.15.2 / 159.0.8149.0 | Apache-2.0 / BSD-3-Clause | Sim (runtime privado) |
| MarcialReaderThumbnails (Shell Provider) | 1.0.0.0 | Própria (MarcialReader) | Sim (.NET 4 x64 nativo do Windows) |
| Tesseract OCR | 5.x | Apache-2.0 | Não (detecção local opcional) |

## 3. Observação Jurídica (Gate G6)
Todas as bibliotecas de produção listadas acima utilizam licenças permissivas conhecidas (MIT, Apache-2.0, BSD-3-Clause, ISC). A licença final do produto MarcialReader e a revisão jurídica de redistribuição devem ser formalizadas antes da publicação comercial.
