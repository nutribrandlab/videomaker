// SPDX-License-Identifier: AGPL-3.0-or-later
// Videomaker da Su (versão Duet) · tirar o fundo do vídeo, tudo no aparelho.
//
// Partes adaptadas do Concat (https://github.com/jub0t/Concat), arquivo
// src/crates/concat-vision/src/segment.rs, commit 08b59d7,
// SPDX-FileCopyrightText: 2026 Jareer Abdullah, licença AGPL-3.0-or-later.
// O que mudou: reescrito em JavaScript para rodar no navegador com o ONNX Runtime Web;
// o tamanho de trabalho do modelo de pessoa ficou menor (384) para caber no celular;
// a troca do fundo (cor da marca ou desfoque) é feita no canvas.
//
// Dois modelos, como no Concat:
// - "rapido": selfie segmentation do MediaPipe (Apache-2.0), 256 x 256, poucos milissegundos.
// - "caprichado": Robust Video Matting MobileNetV3 (GPL-3.0), borda de verdade no cabelo,
//   lembra o quadro anterior para o contorno não piscar. Mais lento.
import * as ort from "./ort/ort.wasm.min.mjs";

export const MODELOS = {
  rapido: { nome: "Rápido", arquivo: "modelos/selfie-segmentation.onnx" },
  caprichado: { nome: "Caprichado", arquivo: "modelos/rvm-mobilenetv3.onnx", lado: 384 },
};

// O tamanho em que o modelo trabalha (como Segmenter::input_size no Concat).
export function tamanhoDoModelo(tipo, largura, altura) {
  if (tipo === "rapido") return [256, 256];
  const lado = MODELOS.caprichado.lado;
  const w = Math.max(1, largura), h = Math.max(1, altura);
  const escala = lado / Math.max(w, h);
  // múltiplos de 16, para nada sobrar nas divisões dentro da rede
  const arred = (x) => Math.max(64, Math.round((x * escala) / 16) * 16);
  return [arred(w), arred(h)];
}

// RGBA (0..255) em três planos de 0..1, vermelho, verde e azul (como planes() no Concat).
export function planos(rgba, largura, altura) {
  const n = largura * altura;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    out[i] = rgba[i * 4] / 255;
    out[n + i] = rgba[i * 4 + 1] / 255;
    out[2 * n + i] = rgba[i * 4 + 2] / 255;
  }
  return out;
}

// 0..1 do modelo em 0..255 (como probabilities() no Concat).
export function probabilidades(dados, n) {
  const out = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) out[i] = Math.round(Math.min(1, Math.max(0, dados[i])) * 255);
  return out;
}

export class Recortador {
  // tipo: "rapido" ou "caprichado"; base: endereço do app (para achar ort/ e modelos/);
  // bytes: o modelo já carregado (usado nos testes)
  static async abrir(tipo, { base, bytes } = {}) {
    const raiz = base || (typeof location !== "undefined" ? location.href : "");
    ort.env.wasm.numThreads = 1; // sem SharedArrayBuffer no app
    if (raiz) ort.env.wasm.wasmPaths = new URL("ort/", raiz).href;
    let modelo = bytes;
    if (!modelo) {
      const r = await fetch(new URL(MODELOS[tipo].arquivo, raiz));
      if (!r.ok) throw new Error("Não achei o modelo de recorte (" + r.status + ")");
      modelo = new Uint8Array(await r.arrayBuffer());
    }
    const sessao = await ort.InferenceSession.create(modelo, { executionProviders: ["wasm"] });
    return new Recortador(tipo, sessao);
  }

  constructor(tipo, sessao) {
    this.tipo = tipo;
    this.sessao = sessao;
    this.estado = null;
  }

  // Começa uma sequência de quadros em ordem (o modelo caprichado esquece o quadro anterior).
  comecar() {
    this.estado = null;
  }

  // rgba: pixels já no tamanho do modelo (use tamanhoDoModelo). Devolve a máscara 0..255.
  async mascara(rgba, largura, altura) {
    const n = largura * altura;
    const src = new ort.Tensor("float32", planos(rgba, largura, altura), [1, 3, altura, largura]);
    if (this.tipo === "rapido") {
      const r = await this.sessao.run({ pixel_values: src });
      return probabilidades(r.alphas.data, n);
    }
    const zero = () => new ort.Tensor("float32", new Float32Array([0]), [1, 1, 1, 1]);
    const e = this.estado;
    const entrada = {
      src,
      r1i: e ? e[0] : zero(),
      r2i: e ? e[1] : zero(),
      r3i: e ? e[2] : zero(),
      r4i: e ? e[3] : zero(),
      downsample_ratio: new ort.Tensor("float32", new Float32Array([1]), [1]),
    };
    const r = await this.sessao.run(entrada);
    this.estado = [r.r1o, r.r2o, r.r3o, r.r4o];
    return probabilidades(r.pha.data, n);
  }
}

// ---------------- trocar o fundo no canvas ----------------
// criarCanvas(w, h): devolve um canvas (no app: document.createElement; nos testes: @napi-rs/canvas)
export class TrocaDeFundo {
  constructor(criarCanvas) {
    this.criar = criarCanvas;
    this.cache = new Map();
  }

  tela(nome, w, h) {
    let c = this.cache.get(nome);
    if (!c || c.width !== w || c.height !== h) {
      c = this.criar(w, h);
      this.cache.set(nome, c);
    }
    return c;
  }

  // Lê os pixels de "fonte" no tamanho do modelo.
  pixelsParaModelo(fonte, mw, mh) {
    const c = this.tela("modelo", mw, mh);
    const x = c.getContext("2d");
    x.drawImage(fonte, 0, 0, mw, mh);
    return x.getImageData(0, 0, mw, mh).data;
  }

  // Desenha em ctx (W x H): o fundo novo e a pessoa de "fonte" por cima, usando a máscara.
  // modo: "cor" | "desfoque" | "nenhum"
  compor(ctx, W, H, fonte, mascara, mw, mh, modo, cor) {
    if (modo === "nenhum" || !mascara) {
      ctx.drawImage(fonte, 0, 0, W, H);
      return;
    }
    // a máscara vira um canvas só de transparência
    const mc = this.tela("mascara", mw, mh);
    const mx = mc.getContext("2d");
    const img = mx.createImageData(mw, mh);
    for (let i = 0; i < mascara.length; i++) img.data[i * 4 + 3] = mascara[i];
    mx.putImageData(img, 0, 0);
    // a pessoa recortada
    const pc = this.tela("pessoa", W, H);
    const px = pc.getContext("2d");
    px.globalCompositeOperation = "source-over";
    px.clearRect(0, 0, W, H);
    px.drawImage(fonte, 0, 0, W, H);
    px.globalCompositeOperation = "destination-in";
    px.imageSmoothingEnabled = true;
    px.drawImage(mc, 0, 0, W, H);
    px.globalCompositeOperation = "source-over";
    // o fundo novo
    ctx.save();
    if (modo === "desfoque") {
      ctx.filter = `blur(${Math.round(W / 40)}px)`;
      ctx.drawImage(fonte, -W * 0.05, -H * 0.05, W * 1.1, H * 1.1);
      ctx.filter = "none";
    } else {
      ctx.fillStyle = cor || "#000000";
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    ctx.drawImage(pc, 0, 0);
  }
}
