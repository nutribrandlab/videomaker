// SPDX-License-Identifier: AGPL-3.0-or-later
// Teste dos kits de marca e do desenho da camada (topo, título, legenda).
// Desenha a prévia das marcas em testes/saida/ para conferir de olho.
// Uso: node testes/testar-kits.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, loadImage, GlobalFonts } from "@napi-rs/canvas";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const WWW = path.join(AQUI, "..", "www");
const K = await import(path.join(WWW, "kits.js"));
const D = await import(path.join(WWW, "desenho.js"));

function confere(cond, msg) { if (!cond) { console.error("FALHOU:", msg); process.exit(1); } console.log("ok:", msg); }

// armazenamento de mentirinha
const mem = new Map();
const armazem = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };

const iniciais = K.kitsIniciais();
confere(iniciais.map((k) => k.nome).join(",") === "TDAH Nutri,NB Lab", "vêm dois kits prontos: TDAH Nutri e NB Lab");
confere(K.lerKits(armazem).length === 2, "sem nada salvo, começa com os kits prontos");

const tdah = iniciais[0];
confere(K.corDoKit(tdah, "principal") === "#F5926C", "a cor principal do TDAH Nutri é o coral #F5926C");
confere(K.corDoKit(tdah, "nenhum") === null && K.corDoKit(tdah, "branco") === "#FFFFFF", "nenhum e branco funcionam");

// trocar a cor no kit muda tudo que aponta para ela
const mudado = K.copiar(tdah); mudado.cores.principal = "#123456";
confere(K.corDoKit(mudado, mudado.titulo.fundo) === "#123456", "o título aponta para 'cor principal', então muda junto com o kit");

const dup = K.duplicarKit(tdah);
confere(dup.id !== tdah.id && dup.nome === "TDAH Nutri (cópia)", "duplicar cria um kit novo com nome de cópia");

K.salvarKits([...iniciais, dup], armazem);
const lidos = K.lerKits(armazem);
confere(lidos.length === 3 && lidos[2].nome === "TDAH Nutri (cópia)", "salvar e ler os kits funciona");

armazem.setItem("videomaker.kits.v1", "{estragado");
confere(K.lerKits(armazem).length === 2, "se o salvo estragar, volta aos kits prontos");
confere([...mem.keys()].some((k) => k.startsWith("videomaker.kits.v1.estragado.")), "e o salvo estragado fica guardado ao lado (nada é apagado)");

const arrumado = K.arrumarKit({ nome: "X", cores: { principal: "azul" }, topo: { distancia: 999 } });
confere(/^#/.test(arrumado.cores.principal) && arrumado.topo.distancia === 30 && arrumado.legenda && arrumado.fontes, "kit incompleto é completado com valores seguros");

const nome = K.nomeDoArquivo("Reels consulta.MOV", tdah, new Date(2026, 11, 19, 9, 5));
confere(nome === "Reels consulta - TDAH Nutri - versao Duet 2026-12-19 09h05.mp4", "nome do arquivo pronto: " + nome);

// desenhar as duas marcas sobre um 'vídeo' de mentirinha
for (const [fam, arq] of [["Nunito", "nunito-latin-900-normal.woff2"], ["Nunito", "nunito-latin-700-normal.woff2"], ["Nunito", "nunito-latin-400-normal.woff2"], ["Poppins", "poppins-latin-700-normal.woff2"], ["Poppins", "poppins-latin-600-normal.woff2"], ["Poppins", "poppins-latin-400-normal.woff2"]]) {
  GlobalFonts.registerFromPath(path.join(WWW, "fontes", arq), fam);
}
const logoNB = await loadImage(fs.readFileSync(path.join(WWW, "marcas", "nblab-icone.svg")));
fs.mkdirSync(path.join(AQUI, "saida"), { recursive: true });
for (const kit of iniciais) {
  const W = 540, H = 960;
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#7d8a99"); g.addColorStop(1, "#3c4450");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const k = K.copiar(kit); k.topo.detalhe = "CRN 3 00000";
  D.desenharCamadas(ctx, W, H, k, { logo: kit.logo.tipo === "padrao" ? logoNB : null }, { titulo: "3 sinais de fome que o TDAH esconde", legenda: D.LEGENDA_EXEMPLO, destaque: D.PALAVRA_EXEMPLO });
  const png = c.toBuffer("image/png");
  fs.writeFileSync(path.join(AQUI, "saida", `previa-${kit.id}.png`), png);
  // a camada sozinha (como vai para o vídeo) precisa ser transparente fora dos textos
  const c2 = createCanvas(W, H); const x2 = c2.getContext("2d");
  D.desenharCamadas(x2, W, H, k, {}, { titulo: "Teste" });
  const px = x2.getImageData(W / 2, H - 20, 1, 1).data;
  confere(px[3] === 0, `a camada de ${kit.nome} é transparente onde não tem nada`);
  const topo = x2.getImageData(0, 0, W, Math.round(H * 0.15)).data;
  let pintados = 0; for (let i = 3; i < topo.length; i += 4) if (topo[i] > 0) pintados++;
  confere(pintados > 300, `o topo de ${kit.nome} foi desenhado`);
}
console.log("Tudo certo com os kits.");
