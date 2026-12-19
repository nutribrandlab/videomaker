// SPDX-License-Identifier: AGPL-3.0-or-later
// Videomaker da Su (versão Duet) · conversa com o motor de vídeo (FFmpeg no aparelho).
// Cada exportação usa um motor novo, para um erro não passar para o próximo vídeo.

export const QUALIDADES = {
  rapida: { nome: "Rápida (720 x 1280)", W: 720, H: 1280, crf: 26 },
  alta: { nome: "Alta (1080 x 1920)", W: 1080, H: 1920, crf: 23 },
};

// Monta o pedido para o FFmpeg: deixa o vídeo em pé (9:16) e põe a camada da marca por cima.
// encaixe "preencher": corta as sobras para encher a tela.
// encaixe "inteiro": mostra o vídeo inteiro e completa com a cor de fundo do kit.
export function argumentosDeExportar({ entrada, camada, saida, W, H, crf, encaixe, corFundo, temSom }) {
  const cor = "0x" + String(corFundo || "#000000").replace("#", "");
  const ajuste =
    encaixe === "inteiro"
      ? `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=${cor}`
      : `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`;
  const filtro = `[0:v]${ajuste},setsar=1[base];[base][1:v]overlay=0:0:format=auto,format=yuv420p[saida]`;
  const args = ["-hide_banner", "-y", "-i", entrada, "-i", camada, "-filter_complex", filtro, "-map", "[saida]"];
  if (temSom !== false) args.push("-map", "0:a?", "-c:a", "aac", "-b:a", "128k");
  args.push("-c:v", "libx264", "-preset", "ultrafast", "-crf", String(crf || 23), "-movflags", "+faststart", saida);
  return args;
}

// Lê do registro do FFmpeg a duração do vídeo (para a barra de progresso).
export function duracaoDoRegistro(log) {
  const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(log || "");
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0;
}

export class Motor {
  constructor(aoMudar) {
    this.aoMudar = aoMudar || (() => {});
    this.trabalhador = null;
    this.pendentes = new Map();
    this.proximo = 1;
  }

  iniciar() {
    this.parar();
    this.trabalhador = new Worker(new URL("motor/trabalhador.js", location.href));
    this.trabalhador.onmessage = ({ data: m }) => {
      if (m.type === "loading") return this.aoMudar({ fase: "carregando", ...m.data });
      if (m.type === "progress") return this.aoMudar({ fase: "progresso", ...m.data });
      const p = this.pendentes.get(m.id);
      if (!p) return;
      this.pendentes.delete(m.id);
      m.type === "ok" ? p.ok(m.data) : p.erro(new Error(m.data));
    };
    this.trabalhador.onerror = (e) => {
      for (const p of this.pendentes.values()) p.erro(new Error(e.message || "erro no motor"));
      this.pendentes.clear();
    };
    return this.pedir("carregar", { base: location.href });
  }

  pedir(type, data, transfer) {
    return new Promise((ok, erro) => {
      const id = this.proximo++;
      this.pendentes.set(id, { ok, erro });
      this.trabalhador.postMessage({ id, type, data }, transfer || []);
    });
  }

  parar() {
    if (this.trabalhador) {
      this.trabalhador.onmessage = null;
      this.trabalhador.terminate();
    }
    for (const p of this.pendentes.values()) p.erro(new Error("parado"));
    this.pendentes.clear();
    this.trabalhador = null;
  }

  // video: File/Blob; camadaPNG: Blob; devolve Uint8Array do MP4 pronto
  async exportar({ video, camadaPNG, qualidade, encaixe, corFundo }) {
    const q = QUALIDADES[qualidade] || QUALIDADES.rapida;
    await this.iniciar();
    const ext = (/\.([a-z0-9]{2,5})$/i.exec(video.name || "") || [, "mp4"])[1].toLowerCase();
    await this.pedir("entradas", {
      arquivos: [
        { blob: video, nome: "video." + ext },
        { blob: camadaPNG, nome: "camada.png" },
      ],
    });
    const base = { entrada: "/in/video." + ext, camada: "/in/camada.png", saida: "/out/pronto.mp4", W: q.W, H: q.H, crf: q.crf, encaixe, corFundo };
    let r = await this.pedir("rodar", { args: argumentosDeExportar(base) });
    if (r.ret !== 0 && /matches no streams|Stream map '0:a\?'|does not contain any stream/i.test(r.log)) {
      r = await this.pedir("rodar", { args: argumentosDeExportar({ ...base, temSom: false }) });
    }
    if (r.ret !== 0) {
      this.parar();
      throw new Error("O motor não conseguiu montar o vídeo.\n" + r.log.split("\n").slice(-6).join("\n"));
    }
    const bytes = await this.pedir("pegar", { caminho: "/out/pronto.mp4" });
    this.parar(); // libera a memória
    return bytes;
  }
}
