// SPDX-License-Identifier: AGPL-3.0-or-later
// Videomaker da Su para Windows (versão Duet).
// Abre a mesma tela do app do celular (pasta www) numa janela própria.
// Os vídeos prontos vão para a pasta Vídeos › Videomaker. Nada é apagado nem substituído.
const { app, BrowserWindow, protocol, session, ipcMain, shell, Menu } = require("electron");
const path = require("path");
const fs = require("fs");

const WWW = path.join(__dirname, "www");
const TESTE = process.argv.includes("--teste");

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".onnx": "application/octet-stream",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

// "app://videomaker/..." funciona como um site: guarda as marcas, abre o motor de vídeo e as fontes.
protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

function pastaDosVideos() {
  const p = path.join(app.getPath("videos"), "Videomaker");
  fs.mkdirSync(p, { recursive: true });
  return p;
}

// Nunca substitui um vídeo que já existe: se o nome já estiver lá, ganha (2), (3)...
function nomeLivre(pasta, nome) {
  const ext = path.extname(nome);
  const base = path.basename(nome, ext);
  let n = 1;
  let alvo = path.join(pasta, nome);
  while (fs.existsSync(alvo)) alvo = path.join(pasta, `${base} (${++n})${ext}`);
  return alvo;
}

app.whenReady().then(() => {
  protocol.handle("app", async (req) => {
    const url = new URL(req.url);
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
    const arq = path.normalize(path.join(WWW, rel));
    if (!arq.startsWith(WWW)) return new Response("", { status: 403 });
    try {
      const dados = await fs.promises.readFile(arq);
      return new Response(dados, {
        headers: { "content-type": TIPOS[path.extname(arq).toLowerCase()] || "application/octet-stream", "content-length": String(dados.length) },
      });
    } catch (e) {
      return new Response("", { status: 404 });
    }
  });

  // Vídeo pronto: salva direto em Vídeos › Videomaker, sem perguntar onde.
  session.defaultSession.on("will-download", (evento, item) => {
    const alvo = nomeLivre(pastaDosVideos(), item.getFilename() || "video versao Duet.mp4");
    item.setSavePath(alvo);
  });

  ipcMain.handle("abrir-pasta", () => shell.openPath(pastaDosVideos()));
  ipcMain.handle("pasta", () => pastaDosVideos());

  Menu.setApplicationMenu(null);
  const janela = new BrowserWindow({
    width: 1100,
    height: 900,
    minWidth: 420,
    minHeight: 600,
    show: !TESTE,
    backgroundColor: "#FDF2F1",
    title: "Videomaker",
    icon: path.join(__dirname, "icone.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
  });
  // links de fora (ex.: GitHub) abrem no navegador, não dentro do app
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  janela.loadURL("app://videomaker/index.html");

  if (TESTE) testar(janela);
});

app.on("window-all-closed", () => app.quit());

// ---------------- teste automático (só no GitHub, com --teste) ----------------
// Abre a tela de verdade, confere as marcas e exporta um vídeo de teste com o motor.
function testar(janela) {
  const erros = [];
  janela.webContents.on("console-message", (e) => {
    const nivel = e.level, msg = e.message;
    if (nivel === "error" || nivel === 3) erros.push(msg);
  });
  const desistir = setTimeout(() => { console.error("TESTE: demorou demais"); app.exit(2); }, 300000);
  janela.webContents.on("did-finish-load", async () => {
    try {
      const r = await janela.webContents.executeJavaScript(`(async () => {
        const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
        for (let i = 0; i < 50 && document.querySelectorAll('#listaKits .kit').length < 2; i++) await esperar(100);
        const kits = [...document.querySelectorAll('#listaKits .kit')].map((b) => b.textContent);
        const { Motor } = await import('./motor.js');
        const m = new Motor(() => {});
        await m.iniciar();
        await m.pedir('rodar', { args: ['-f','lavfi','-i','testsrc=size=640x360:rate=25:duration=2','-f','lavfi','-i','sine=duration=2','-c:v','libx264','-preset','ultrafast','-c:a','aac','-shortest','/out/t.mp4'] });
        const video = await m.pedir('pegar', { caminho: '/out/t.mp4' });
        m.parar();
        const c = document.createElement('canvas'); c.width = 720; c.height = 1280;
        const { desenharCamadas } = await import('./desenho.js');
        const K = await import('./kits.js');
        desenharCamadas(c.getContext('2d'), 720, 1280, K.kitsIniciais()[0], {}, { titulo: 'Teste no Windows' });
        const png = await new Promise((ok) => c.toBlob(ok, 'image/png'));
        const pronto = await new Motor(() => {}).exportar({ video: new File([video], 'teste.mp4'), camadaPNG: png, qualidade: 'rapida', encaixe: 'preencher', corFundo: '#FDF2F1' });
        const pc = window.videomakerPC ? await window.videomakerPC.pasta() : null;
        // remoção de fundo: quadro a quadro com a IA, depois junta o som
        const VR = await import('./video-recortado.js');
        const { Motor: M2 } = await import('./motor.js');
        const curto = new File([video], 'teste.mp4', { type: 'video/mp4' });
        const camada = document.createElement('canvas'); camada.width = 360; camada.height = 640;
        desenharCamadas(camada.getContext('2d'), 360, 640, K.kitsIniciais()[1], {}, { titulo: 'Fundo' });
        const recortes = {};
        for (const modelo of ['rapido', 'caprichado']) {
          const t0 = Date.now();
          const r = await VR.montarVideoRecortado({ arquivo: curto, W: 360, H: 640, fps: 10, encaixe: 'preencher', corFundo: '#05050B', modo: modelo === 'rapido' ? 'cor' : 'desfoque', modelo, camada });
          const final = await new M2(() => {}).juntarSom({ imagem: r.bytes, video: curto, recodificar: r.mux !== 'avc' });
          recortes[modelo] = { imagem: r.bytes.length, mux: r.mux, final: final.length, ms: Date.now() - t0 };
        }
        return { kits, bytes: pronto.length, pc, versao: document.getElementById('versao').textContent, recortes };
      })()`);
      clearTimeout(desistir);
      console.log("TESTE:", JSON.stringify(r), "erros:", JSON.stringify(erros));
      const ok = r.kits.length >= 2 && r.bytes > 5000 && r.pc && erros.length === 0 &&
        r.recortes && r.recortes.rapido.final > 2000 && r.recortes.caprichado.final > 2000;
      console.log(ok ? "TESTE: tudo certo" : "TESTE: FALHOU");
      app.exit(ok ? 0 : 1);
    } catch (e) {
      console.error("TESTE: FALHOU", e && e.message, JSON.stringify(erros));
      app.exit(1);
    }
  });
}
