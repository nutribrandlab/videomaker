// SPDX-License-Identifier: AGPL-3.0-or-later
// Teste da remoção de fundo: os dois modelos abrem, respondem no tamanho certo
// e a troca de fundo pinta o fundo com a cor da marca.
// Uso: node testes/testar-recorte.mjs [foto-com-pessoa.png]  (com a foto, salva o resultado em testes/saida/)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const WWW = path.join(AQUI, "..", "www");
const R = await import(path.join(WWW, "recorte.js"));
function confere(cond, msg) { if (!cond) { console.error("FALHOU:", msg); process.exit(1); } console.log("ok:", msg); }

confere(R.tamanhoDoModelo("rapido", 1080, 1920).join("x") === "256x256", "modelo rápido trabalha em 256 x 256");
confere(R.tamanhoDoModelo("caprichado", 1080, 1920).join("x") === "224x384", "modelo caprichado trabalha em pé, 224 x 384");
const pl = R.planos(new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]), 2, 1);
confere(pl[0] === 1 && pl[3] === 1 && pl[1] === 0, "pixels viram planos vermelho, verde e azul");

const troca = new R.TrocaDeFundo((w, h) => createCanvas(w, h));
for (const tipo of ["rapido", "caprichado"]) {
  const bytes = fs.readFileSync(path.join(WWW, R.MODELOS[tipo].arquivo));
  const rec = await R.Recortador.abrir(tipo, { bytes });
  const [mw, mh] = R.tamanhoDoModelo(tipo, 360, 640);
  const fonte = createCanvas(360, 640);
  const fx = fonte.getContext("2d");
  const foto = process.argv[2];
  if (foto) {
    const img = await loadImage(fs.readFileSync(foto));
    const esc = Math.max(360 / img.width, 640 / img.height);
    fx.drawImage(img, (360 - img.width * esc) / 2, (640 - img.height * esc) / 2, img.width * esc, img.height * esc);
  } else {
    fx.fillStyle = "#7d8a99"; fx.fillRect(0, 0, 360, 640);
  }
  rec.comecar();
  const t0 = Date.now();
  let m;
  for (let i = 0; i < 2; i++) m = await rec.mascara(troca.pixelsParaModelo(fonte, mw, mh), mw, mh);
  confere(m.length === mw * mh, `modelo ${tipo} respondeu ${mw} x ${mh} (2 quadros em ${Date.now() - t0} ms)`);
  const saida = createCanvas(360, 640);
  troca.compor(saida.getContext("2d"), 360, 640, fonte, m, mw, mh, "cor", "#F5926C");
  if (foto) {
    fs.mkdirSync(path.join(AQUI, "saida"), { recursive: true });
    fs.writeFileSync(path.join(AQUI, "saida", `recorte-${tipo}.png`), saida.toBuffer("image/png"));
    const media = m.reduce((a, b) => a + b, 0) / m.length;
    confere(media > 20 && media < 235, `modelo ${tipo} achou a pessoa (média da máscara ${media.toFixed(0)})`);
  } else {
    // uma tela lisa não tem ninguém: o fundo novo (coral) deve aparecer
    const p = saida.getContext("2d").getImageData(180, 20, 1, 1).data;
    confere(Math.abs(p[0] - 0xf5) < 40 && Math.abs(p[1] - 0x92) < 40, `modelo ${tipo}: numa tela sem pessoa, o fundo vira a cor da marca`);
  }
}
console.log("Tudo certo com o recorte.");
