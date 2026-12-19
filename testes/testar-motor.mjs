// SPDX-License-Identifier: AGPL-3.0-or-later
// Teste do motor de vídeo no Node, com o mesmo FFmpeg (WebAssembly) do app.
// Cria um vídeo deitado de 2 segundos e uma camada de marca, exporta em pé (9:16) e confere o resultado.
// Uso: node testes/testar-motor.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "www");
const BASE = "http://app.local/";

// Um "Worker" de mentirinha: roda o trabalhador.js num contexto separado, como no navegador.
class WorkerDeTeste {
  constructor(url) {
    const ctx = { console, URL, TextDecoder, Uint8Array, WebAssembly, Blob, File, btoa, atob, setTimeout, clearTimeout, Promise, performance };
    ctx.self = ctx; ctx.globalThis = ctx;
    ctx.location = new URL(url);
    ctx.fetch = async (u) => new Response(fs.readFileSync(path.join(RAIZ, new URL(u).pathname)));
    ctx.importScripts = (u) => { const p = path.join(RAIZ, new URL(u).pathname); vm.runInContext(fs.readFileSync(p, "utf8"), ctx, { filename: p }); };
    ctx.postMessage = (msg) => setTimeout(() => !this.morto && this.onmessage && this.onmessage({ data: msg }), 0);
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(RAIZ, "motor/trabalhador.js"), "utf8"), ctx);
    this.ctx = ctx;
  }
  postMessage(m) { setTimeout(() => !this.morto && this.ctx.onmessage({ data: m }), 0); }
  terminate() { this.morto = true; }
}
globalThis.Worker = WorkerDeTeste;
globalThis.location = { href: BASE };

const { Motor, argumentosDeExportar, duracaoDoRegistro } = await import(path.join(RAIZ, "motor.js"));

function confere(cond, msg) { if (!cond) { console.error("FALHOU:", msg); process.exit(1); } console.log("ok:", msg); }

// 1) o pedido para o FFmpeg
const a = argumentosDeExportar({ entrada: "/in/v.mp4", camada: "/in/c.png", saida: "/out/p.mp4", W: 720, H: 1280, crf: 26, encaixe: "inteiro", corFundo: "#FDF2F1" });
confere(a.join(" ").includes("pad=720:1280") && a.join(" ").includes("color=0xFDF2F1"), "modo 'vídeo inteiro' completa com a cor de fundo do kit");
const b = argumentosDeExportar({ entrada: "x", camada: "y", saida: "z", W: 1080, H: 1920, encaixe: "preencher", temSom: false });
confere(b.join(" ").includes("crop=1080:1920") && !b.includes("0:a?"), "modo 'preencher' corta as sobras e funciona sem som");
confere(Math.abs(duracaoDoRegistro("  Duration: 00:01:02.50, start") - 62.5) < 0.01, "lê a duração do registro");

// 2) gerar um vídeo de teste e uma camada com o próprio motor
const m = new Motor(() => {});
await m.iniciar();
let r = await m.pedir("rodar", { args: ["-f", "lavfi", "-i", "testsrc=size=640x360:rate=25:duration=2", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", "/out/deitado.mp4"] });
confere(r.ret === 0, "criei um vídeo deitado de teste");
const deitado = await m.pedir("pegar", { caminho: "/out/deitado.mp4" });
r = await m.pedir("rodar", { args: ["-f", "lavfi", "-i", "color=c=0xF5926C@0.6:s=720x1280,format=rgba", "-frames:v", "1", "/out/camada.png"] });
confere(r.ret === 0, "criei uma camada de marca de teste");
const camada = await m.pedir("pegar", { caminho: "/out/camada.png" });
m.parar();

// 3) exportar de verdade, nos dois encaixes
for (const encaixe of ["preencher", "inteiro"]) {
  const video = new File([deitado], "meu video.mp4", { type: "video/mp4" });
  const t0 = Date.now();
  const pronto = await new Motor(() => {}).exportar({ video, camadaPNG: new Blob([camada], { type: "image/png" }), qualidade: "rapida", encaixe, corFundo: "#FDF2F1" });
  confere(pronto.length > 5000, `exportei (${encaixe}) um MP4 de ${pronto.length} bytes em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // conferir tamanho 720x1280 e som lendo o arquivo pronto com o motor
  const conf = new Motor(() => {});
  await conf.iniciar();
  await conf.pedir("entradas", { arquivos: [{ blob: new Blob([pronto]), nome: "pronto.mp4" }] });
  const info = await conf.pedir("rodar", { args: ["-i", "/in/pronto.mp4", "-f", "null", "-"] });
  conf.parar();
  confere(/720x1280/.test(info.log), `o vídeo (${encaixe}) ficou em pé, 720 x 1280`);
  confere(/Audio: aac/.test(info.log), `o vídeo (${encaixe}) manteve o som`);
  if (process.env.SALVAR_TESTE) { fs.mkdirSync("testes/saida", { recursive: true }); fs.writeFileSync(`testes/saida/teste-${encaixe}.mp4`, pronto); }
}

// 4) vídeo sem som também precisa funcionar
{
  const m2 = new Motor(() => {});
  await m2.iniciar();
  await m2.pedir("rodar", { args: ["-f", "lavfi", "-i", "testsrc=size=360x640:rate=25:duration=1", "-c:v", "libx264", "-preset", "ultrafast", "/out/mudo.mp4"] });
  const mudo = await m2.pedir("pegar", { caminho: "/out/mudo.mp4" });
  m2.parar();
  const pronto = await new Motor(() => {}).exportar({ video: new File([mudo], "mudo.mp4"), camadaPNG: new Blob([camada]), qualidade: "rapida", encaixe: "preencher", corFundo: "#000000" });
  confere(pronto.length > 1000, "vídeo sem som também exporta");
}
// 5) juntar o som do original com uma imagem já pronta (como depois de tirar o fundo)
{
  const { argumentosDeJuntarSom } = await import(path.join(RAIZ, "motor.js"));
  const j = argumentosDeJuntarSom({ imagem: "a", original: "b", saida: "c", recodificar: false }).join(" ");
  confere(j.includes("-c:v copy") && j.includes("1:a?"), "juntar o som copia a imagem e pega o som do original");
  const m3 = new Motor(() => {});
  await m3.iniciar();
  await m3.pedir("rodar", { args: ["-f", "lavfi", "-i", "testsrc=size=360x640:rate=30:duration=2", "-c:v", "libx264", "-preset", "ultrafast", "-an", "/out/so-imagem.mp4"] });
  const soImagem = await m3.pedir("pegar", { caminho: "/out/so-imagem.mp4" });
  m3.parar();
  const pronto = await new Motor(() => {}).juntarSom({ imagem: soImagem, video: new File([deitado], "original.mp4") });
  const conf = new Motor(() => {});
  await conf.iniciar();
  await conf.pedir("entradas", { arquivos: [{ blob: new Blob([pronto]), nome: "p.mp4" }] });
  const info = await conf.pedir("rodar", { args: ["-i", "/in/p.mp4", "-f", "null", "-"] });
  conf.parar();
  confere(/360x640/.test(info.log) && /Audio: aac/.test(info.log), "a imagem pronta ganhou o som do vídeo original");
}
console.log("Tudo certo com o motor.");
