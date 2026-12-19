// SPDX-License-Identifier: AGPL-3.0-or-later
/* Videomaker da Su (versão Duet): roda o FFmpeg (WebAssembly) fora da tela principal.
   Mesma ideia do Cortador de vídeo da Su. O vídeo original nunca é alterado.
   Mensagens: {id, type, data} -> {id, type:'ok'|'err'|'progress'|'loading', data} */
let core = null;
let logs = [];

const post = (msg, transfer) => self.postMessage(msg, transfer || []);

async function carregar({ base }) {
  if (core) return true;
  const coreURL = new URL("motor/ffmpeg-core.js", base).href;
  const wasmURL = new URL("motor/ffmpeg-core.wasm", base).href;
  importScripts(coreURL);

  let wasmBytes = null;
  try {
    const res = await fetch(wasmURL);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const total = +res.headers.get("Content-Length") || 32232419;
    const reader = res.body.getReader();
    const partes = [];
    let veio = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      partes.push(value);
      veio += value.length;
      post({ type: "loading", data: { veio, total } });
    }
    wasmBytes = new Uint8Array(veio);
    let o = 0;
    for (const p of partes) { wasmBytes.set(p, o); o += p.length; }
  } catch (e) {
    wasmBytes = null; // deixa o próprio motor baixar
  }

  const opts = { mainScriptUrlOrBlob: coreURL + "#" + btoa(JSON.stringify({ wasmURL, workerURL: "" })) };
  if (wasmBytes) {
    opts.instantiateWasm = (imports, receber) => {
      WebAssembly.instantiate(wasmBytes, imports).then((r) => { wasmBytes = null; receber(r.instance, r.module); });
      return {};
    };
  }
  core = await self.createFFmpegCore(opts);
  core.setLogger(({ message }) => {
    logs.push(message);
    if (logs.length > 4000) logs.splice(0, 2000);
  });
  core.setProgress((p) => post({ type: "progress", data: p }));
  return true;
}

function garantirPasta(p) {
  try { core.FS.mkdir(p); } catch (e) { /* já existe */ }
}

// Põe os arquivos em /in sem copiar tudo para a memória (WORKERFS); se não der, copia.
let montado = false;
async function entradas({ arquivos }) {
  if (montado) { try { core.FS.unmount("/in"); } catch (e) {} montado = false; }
  garantirPasta("/in");
  for (const n of core.FS.readdir("/in")) {
    if (n !== "." && n !== "..") try { core.FS.unlink("/in/" + n); } catch (e) {}
  }
  const files = arquivos.map(({ blob, nome }) => new File([blob], nome));
  try {
    if (typeof FileReaderSync === "undefined") throw new Error("sem FileReaderSync");
    core.FS.mount(core.FS.filesystems.WORKERFS, { files }, "/in");
    montado = true;
    return "workerfs";
  } catch (e) {
    for (const f of files) core.FS.writeFile("/in/" + f.name, new Uint8Array(await f.arrayBuffer()));
    return "memfs";
  }
}

function rodar({ args }) {
  logs = [];
  garantirPasta("/out");
  core.setTimeout(-1);
  core.exec(...args);
  const ret = core.ret;
  core.reset();
  return { ret, log: logs.slice(-60).join("\n") };
}

self.onmessage = async ({ data: { id, type, data } }) => {
  try {
    let r;
    if (type !== "carregar" && !core) throw new Error("motor não carregado");
    switch (type) {
      case "carregar": r = await carregar(data); break;
      case "entradas": r = await entradas(data); break;
      case "rodar": r = rodar(data); break;
      case "pegar": {
        const bytes = core.FS.readFile(data.caminho);
        core.FS.unlink(data.caminho);
        post({ id, type: "ok", data: bytes }, [bytes.buffer]);
        return;
      }
      default: throw new Error("mensagem desconhecida: " + type);
    }
    post({ id, type: "ok", data: r });
  } catch (e) {
    post({ id, type: "err", data: String((e && e.message) || e) });
  }
};
