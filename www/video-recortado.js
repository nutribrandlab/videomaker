// SPDX-License-Identifier: AGPL-3.0-or-later
// Videomaker da Su (versão Duet) · monta o vídeo com o fundo trocado, quadro a quadro.
// Cada quadro: o vídeo em pé (9:16) -> o recorte acha a pessoa -> fundo novo -> camada da marca.
// Os quadros prontos viram MP4 pelo codificador do próprio aparelho (WebCodecs) e o som
// original entra depois, pelo motor de vídeo. O vídeo original nunca é alterado.
import { Muxer, ArrayBufferTarget } from "./lib/mp4-muxer.mjs";
import { Recortador, TrocaDeFundo, tamanhoDoModelo } from "./recorte.js";

export function aparelhoConsegue() {
  return typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";
}

// Escolhe um formato que o aparelho sabe gravar: H.264 primeiro (o que o Instagram prefere), VP9 se não der.
export async function escolherCodec(W, H, fps) {
  const opcoes = [
    { codec: "avc1.640028", mux: "avc" },
    { codec: "avc1.4d0028", mux: "avc" },
    { codec: "avc1.42001f", mux: "avc" },
    { codec: "vp09.00.40.08", mux: "vp9" },
  ];
  for (const o of opcoes) {
    const cfg = { codec: o.codec, width: W, height: H, bitrate: W >= 1080 ? 8_000_000 : 5_000_000, framerate: fps };
    try {
      const r = await VideoEncoder.isConfigSupported(cfg);
      if (r.supported) return { ...o, cfg: r.config || cfg };
    } catch (e) { /* tenta o próximo */ }
  }
  throw new Error("Este aparelho não consegue gravar o vídeo com o fundo trocado.");
}

function irPara(video, t) {
  return new Promise((ok) => {
    if (Math.abs(video.currentTime - t) < 1e-4 && video.readyState >= 2) return ok();
    const fim = () => { video.removeEventListener("seeked", fim); clearTimeout(tempo); ok(); };
    const tempo = setTimeout(fim, 3000);
    video.addEventListener("seeked", fim);
    video.currentTime = t;
  });
}

// Desenha o quadro do vídeo em pé, como na prévia e na exportação sem recorte.
export function desenharQuadro(ctx, video, W, H, encaixe, corFundo) {
  const inteiro = encaixe === "inteiro";
  ctx.fillStyle = inteiro ? corFundo : "#000";
  ctx.fillRect(0, 0, W, H);
  const esc = inteiro ? Math.min(W / video.videoWidth, H / video.videoHeight) : Math.max(W / video.videoWidth, H / video.videoHeight);
  const w = video.videoWidth * esc, h = video.videoHeight * esc;
  ctx.drawImage(video, (W - w) / 2, (H - h) / 2, w, h);
}

// arquivo: o vídeo (File); camada: canvas W x H com topo e título da marca (transparente no resto)
// modo: "cor" | "desfoque"; modelo: "rapido" | "caprichado"
// devolve { bytes: Uint8Array do MP4 só com imagem, mux: "avc" | "vp9" }
export async function montarVideoRecortado({ arquivo, W, H, fps = 30, encaixe, corFundo, modo, modelo, camada, aoMudar, parar }) {
  const avisa = aoMudar || (() => {});
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const url = URL.createObjectURL(arquivo);
  video.src = url;
  try {
    await new Promise((ok, erro) => {
      video.onloadeddata = ok;
      video.onerror = () => erro(new Error("Não consegui abrir o vídeo."));
    });
    const duracao = video.duration;
    if (!(duracao > 0)) throw new Error("Não consegui ler a duração do vídeo.");
    avisa({ fase: "modelo" });
    const rec = await Recortador.abrir(modelo);
    rec.comecar();
    const troca = new TrocaDeFundo((w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; });
    const [mw, mh] = tamanhoDoModelo(modelo, W, H);
    const fonte = document.createElement("canvas"); fonte.width = W; fonte.height = H;
    const fx = fonte.getContext("2d", { willReadFrequently: false });
    const saida = document.createElement("canvas"); saida.width = W; saida.height = H;
    const sx = saida.getContext("2d");

    const escolha = await escolherCodec(W, H, fps);
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: escolha.mux, width: W, height: H, frameRate: fps }, fastStart: "in-memory" });
    let erroDoCodificador = null;
    const cod = new VideoEncoder({ output: (pedaco, meta) => muxer.addVideoChunk(pedaco, meta), error: (e) => (erroDoCodificador = e) });
    cod.configure(escolha.cfg);

    const total = Math.max(1, Math.floor(duracao * fps));
    const passo = 1e6 / fps;
    for (let i = 0; i < total; i++) {
      if (parar && parar()) throw new Error("parado");
      if (erroDoCodificador) throw erroDoCodificador;
      await irPara(video, Math.min(duracao - 0.001, (i + 0.5) / fps));
      desenharQuadro(fx, video, W, H, encaixe, corFundo);
      const m = await rec.mascara(troca.pixelsParaModelo(fonte, mw, mh), mw, mh);
      troca.compor(sx, W, H, fonte, m, mw, mh, modo, corFundo);
      if (camada) sx.drawImage(camada, 0, 0);
      const quadro = new VideoFrame(saida, { timestamp: Math.round(i * passo), duration: Math.round(passo) });
      cod.encode(quadro, { keyFrame: i % (fps * 2) === 0 });
      quadro.close();
      while (cod.encodeQueueSize > 4) await new Promise((ok) => setTimeout(ok, 5));
      avisa({ fase: "quadros", feito: i + 1, total });
    }
    await cod.flush();
    if (erroDoCodificador) throw erroDoCodificador;
    cod.close();
    muxer.finalize();
    return { bytes: new Uint8Array(muxer.target.buffer), mux: escolha.mux };
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
    video.load();
  }
}
