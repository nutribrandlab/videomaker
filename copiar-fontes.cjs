// SPDX-License-Identifier: AGPL-3.0-or-later
// Copia as fontes livres (licença OFL) para dentro do app, para funcionar sem internet.
// Uso: npm install && npm run fontes (copiar-fontes.cjs)
const fs = require('fs');
const path = require('path');
const destino = path.join(__dirname, 'www', 'fontes');
fs.mkdirSync(destino, { recursive: true });
const fontes = {
  nunito: [400, 700, 900],
  poppins: [400, 600, 700],
};
for (const [nome, pesos] of Object.entries(fontes)) {
  const pasta = path.join(__dirname, 'node_modules', '@fontsource', nome);
  for (const peso of pesos) {
    for (const sub of ['latin', 'latin-ext']) {
      const arq = `${nome}-${sub}-${peso}-normal.woff2`;
      fs.copyFileSync(path.join(pasta, 'files', arq), path.join(destino, arq));
    }
  }
  fs.copyFileSync(path.join(pasta, 'LICENSE'), path.join(destino, `LICENSE-${nome}.txt`));
}
console.log('Fontes copiadas para www/fontes');
