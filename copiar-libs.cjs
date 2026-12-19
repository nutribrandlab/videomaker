// SPDX-License-Identifier: AGPL-3.0-or-later
// Copia as bibliotecas livres que o app usa para dentro de www/, para funcionar sem internet.
// Uso: npm install && npm run libs
const fs = require("fs");
const path = require("path");
const nm = (...p) => path.join(__dirname, "node_modules", ...p);
const www = (...p) => path.join(__dirname, "www", ...p);
fs.mkdirSync(www("ort"), { recursive: true });
fs.mkdirSync(www("lib"), { recursive: true });
// ONNX Runtime Web (Microsoft, licença MIT): roda os modelos de recorte de fundo no aparelho.
for (const f of ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  fs.copyFileSync(nm("onnxruntime-web", "dist", f), www("ort", f));
}
// O pacote não traz o arquivo de licença; esta é a licença MIT do projeto (github.com/microsoft/onnxruntime).
fs.writeFileSync(www("ort", "LICENSE.txt"), `MIT License

Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`);
fs.writeFileSync(www("ort", "VERSAO.txt"), require(nm("onnxruntime-web", "package.json")).version + "\n");
// mp4-muxer (Vanilagy, licença MIT): junta os quadros prontos num MP4.
fs.copyFileSync(nm("mp4-muxer", "build", "mp4-muxer.mjs"), www("lib", "mp4-muxer.mjs"));
fs.copyFileSync(nm("mp4-muxer", "LICENSE"), www("lib", "LICENSE-mp4-muxer.txt"));
console.log("Bibliotecas copiadas para www/ort e www/lib");
