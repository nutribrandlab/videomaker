// SPDX-License-Identifier: AGPL-3.0-or-later
// Videomaker da Su (versão Duet) · a tela
import * as K from "./kits.js";
import { desenharCamadas, LEGENDA_EXEMPLO, PALAVRA_EXEMPLO } from "./desenho.js";
import { Motor, QUALIDADES } from "./motor.js";
import { Recortador, TrocaDeFundo, tamanhoDoModelo } from "./recorte.js";
import { montarVideoRecortado, aparelhoConsegue, desenharQuadro } from "./video-recortado.js";

const $ = (id) => document.getElementById(id);
const C = window.Capacitor;
const nativo = !!(C && C.isNativePlatform && C.isNativePlatform());
const Arquivos = nativo ? (C.Plugins && C.Plugins.Filesystem) || C.registerPlugin("Filesystem") : null;
const Compartilhar = nativo ? (C.Plugins && C.Plugins.Share) || C.registerPlugin("Share") : null;

let kits = K.lerKits();
let escolhido = K.lerEscolhido();
if (!kits.some((k) => k.id === escolhido && !k.arquivado)) escolhido = (kits.find((k) => !k.arquivado) || kits[0]).id;
let videoArquivo = null;
let motor = null;
let parado = false;

const kitAtual = () => kits.find((k) => k.id === escolhido) || kits[0];
const salvar = () => K.salvarKits(kits);
const valorDoRadio = (nome) => (document.querySelector(`input[name="${nome}"]:checked`) || {}).value;

function avisar(texto, ms = 3200) {
  const a = $("aviso");
  a.textContent = texto;
  a.hidden = false;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => (a.hidden = true), ms);
}

// ---------------- logos e fontes de cada kit ----------------
const imagens = new Map();
async function logoDoKit(kit) {
  const l = kit.logo || {};
  const chave = l.tipo === "padrao" ? "p:" + l.arquivo : l.tipo === "proprio" ? "a:" + l.arquivo : null;
  if (!chave) return null;
  if (imagens.has(chave)) return imagens.get(chave);
  let url;
  if (l.tipo === "padrao") url = l.arquivo;
  else {
    const a = await K.lerArquivo(l.arquivo).catch(() => null);
    if (!a) return null;
    url = URL.createObjectURL(a.blob);
  }
  const img = await new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = url;
  });
  imagens.set(chave, img);
  return img;
}

const fontesCarregadas = new Set();
async function carregarFontesProprias() {
  const lista = await K.listarArquivos("fonte").catch(() => []);
  for (const f of lista) {
    const chave = "propria:" + f.id;
    if (fontesCarregadas.has(chave)) continue;
    try {
      const face = new FontFace(K.nomeDaFontePropria(chave), await f.blob.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      fontesCarregadas.add(chave);
    } catch (e) {
      console.warn("fonte não abriu", f.nome, e);
    }
  }
  return lista;
}

async function prepararFontes(kit) {
  const pedidos = [];
  for (const qual of ["titulo", "texto"]) {
    const f = K.fonteDoKit(kit, qual);
    for (const peso of [400, 700, 800, 900]) pedidos.push(document.fonts.load(`${peso} 40px ${f}`, "AÇãé").catch(() => {}));
  }
  await Promise.all(pedidos);
}

// ---------------- prévia ----------------
const previa = $("previa");
const pctx = previa.getContext("2d");
const camada = document.createElement("canvas");
camada.width = previa.width;
camada.height = previa.height;
let camadaPronta = false;

async function refazerCamada() {
  const kit = kitAtual();
  await prepararFontes(kit);
  const logo = await logoDoKit(kit);
  const c = camada.getContext("2d");
  c.clearRect(0, 0, camada.width, camada.height);
  desenharCamadas(c, camada.width, camada.height, kit, { logo }, {
    titulo: $("titulo").value,
    legenda: $("mostrarLegenda").checked ? LEGENDA_EXEMPLO : null,
    destaque: PALAVRA_EXEMPLO,
  });
  camadaPronta = true;
  desenharPrevia();
  if (!$("editor").hidden) desenharMini();
}

// ---------------- recorte na prévia ----------------
const recortadores = {};
const trocaPrevia = new TrocaDeFundo((w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; });
const fontePrevia = document.createElement("canvas");
const compostoPrevia = document.createElement("canvas");
let compostoPronto = false;
let recortando = false;

function recorteAtivo() {
  return valorDoRadio("fundo") !== "nenhum";
}

async function recortadorDe(tipo) {
  if (!recortadores[tipo]) recortadores[tipo] = Recortador.abrir(tipo).catch((e) => { delete recortadores[tipo]; throw e; });
  return recortadores[tipo];
}

async function atualizarRecortePrevia() {
  const v = $("video");
  if (recortando || !recorteAtivo() || !videoArquivo || v.readyState < 2) return;
  recortando = true;
  try {
    const W = previa.width, H = previa.height, kit = kitAtual(), tipo = valorDoRadio("recorte");
    const rec = await recortadorDe(tipo);
    fontePrevia.width = W; fontePrevia.height = H; compostoPrevia.width = W; compostoPrevia.height = H;
    desenharQuadro(fontePrevia.getContext("2d"), v, W, H, valorDoRadio("encaixe"), K.corDoKit(kit, "fundo"));
    const [mw, mh] = tamanhoDoModelo(tipo, W, H);
    const m = await rec.mascara(trocaPrevia.pixelsParaModelo(fontePrevia, mw, mh), mw, mh);
    trocaPrevia.compor(compostoPrevia.getContext("2d"), W, H, fontePrevia, m, mw, mh, valorDoRadio("fundo"), K.corDoKit(kit, "fundo"));
    compostoPronto = true;
    if (!rodando) desenharPrevia(true);
  } catch (e) {
    console.warn(e);
    avisar("Não consegui abrir o recorte de fundo neste aparelho.");
  } finally {
    recortando = false;
  }
}

function desenharFundo(ctx, W, H, semPedirRecorte) {
  const kit = kitAtual();
  const v = $("video");
  if (videoArquivo && v.readyState >= 2 && v.videoWidth && recorteAtivo()) {
    if (compostoPronto) ctx.drawImage(compostoPrevia, 0, 0, W, H);
    else desenharQuadro(ctx, v, W, H, valorDoRadio("encaixe"), K.corDoKit(kit, "fundo"));
    if (!semPedirRecorte) atualizarRecortePrevia();
  } else if (videoArquivo && v.readyState >= 2 && v.videoWidth) {
    desenharQuadro(ctx, v, W, H, valorDoRadio("encaixe"), K.corDoKit(kit, "fundo"));
  } else {
    // sem vídeo: um fundo com as cores da marca, para ver o kit
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, K.corDoKit(kit, "extra"));
    g.addColorStop(1, K.corDoKit(kit, "texto"));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.font = `700 ${W * 0.035}px Nunito, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Seu vídeo aparece aqui", W / 2, H * 0.6);
  }
}

function desenharPrevia(semPedirRecorte) {
  desenharFundo(pctx, previa.width, previa.height, semPedirRecorte === true);
  if (camadaPronta) pctx.drawImage(camada, 0, 0);
}

function desenharMini() {
  const mini = $("previaMini");
  const m = mini.getContext("2d");
  desenharFundo(m, mini.width, mini.height, true);
  m.drawImage(camada, 0, 0, mini.width, mini.height);
}

let rodando = false;
function laco() {
  if (!rodando) return;
  desenharPrevia();
  requestAnimationFrame(laco);
}

// ---------------- lista de marcas ----------------
function desenharKits() {
  const lista = $("listaKits");
  lista.innerHTML = "";
  for (const kit of kits.filter((k) => !k.arquivado)) {
    const b = document.createElement("button");
    b.className = "kit";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(kit.id === escolhido));
    const bol = document.createElement("span");
    bol.className = "bolinhas";
    for (const c of ["principal", "destaque", "extra"]) {
      const i = document.createElement("i");
      i.style.background = K.corDoKit(kit, c);
      bol.appendChild(i);
    }
    const nome = document.createElement("span");
    nome.textContent = kit.nome;
    b.append(bol, nome);
    b.addEventListener("click", () => escolherKit(kit.id));
    lista.appendChild(b);
  }
}

function escolherKit(id) {
  escolhido = id;
  K.salvarEscolhido(id);
  desenharKits();
  refazerCamada();
}

// ---------------- editor do kit ----------------
const OPCOES = K.OPCOES_DE_COR;

function preencherSelectDeCor(sel, kit) {
  const atual = sel.value;
  sel.innerHTML = "";
  if (sel.hasAttribute("data-nenhum")) sel.add(new Option("Nenhum", "nenhum"));
  for (const o of OPCOES) {
    const hex = K.corDoKit(kit, o.chave);
    sel.add(new Option(`${o.nome} (${hex})`, o.chave));
  }
  sel.value = atual;
}

async function preencherFontes(kit) {
  const proprias = await carregarFontesProprias();
  for (const [id, qual] of [["kFonteTitulo", "titulo"], ["kFonteTexto", "texto"]]) {
    const sel = $(id);
    sel.innerHTML = "";
    for (const f of K.FONTES_DO_APP) sel.add(new Option(f.nome, f.chave));
    for (const f of proprias) sel.add(new Option(f.nome.replace(/\.[^.]+$/, "") + " (minha)", "propria:" + f.id));
    sel.value = kit.fontes[qual];
  }
}

const LIGACOES = [
  ["kTopoMostrar", "topo", "mostrar", "check"],
  ["kTopoNome", "topo", "nome"],
  ["kTopoDetalhe", "topo", "detalhe"],
  ["kTopoCor", "topo", "cor"],
  ["kTopoFundo", "topo", "fundo"],
  ["kTopoDist", "topo", "distancia", "numero"],
  ["kTitCor", "titulo", "cor"],
  ["kTitFundo", "titulo", "fundo"],
  ["kTitMaiusc", "titulo", "maiusculas", "check"],
  ["kLegFonte", "legenda", "fonte"],
  ["kLegCor", "legenda", "cor"],
  ["kLegDestaque", "legenda", "destaque"],
  ["kLegContorno", "legenda", "contorno"],
  ["kLegCaixa", "legenda", "caixa"],
  ["kLegPosicao", "legenda", "posicao"],
  ["kLegMaiusc", "legenda", "maiusculas", "check"],
];

async function abrirEditor() {
  const kit = kitAtual();
  $("kNome").value = kit.nome;
  const cores = $("kCores");
  cores.innerHTML = "";
  for (const c of K.CORES_DO_KIT) {
    const l = document.createElement("label");
    l.className = "cor";
    const inp = document.createElement("input");
    inp.type = "color";
    inp.value = kit.cores[c.chave].toLowerCase();
    const cod = document.createElement("code");
    cod.textContent = kit.cores[c.chave];
    inp.addEventListener("input", () => {
      kit.cores[c.chave] = inp.value.toUpperCase();
      cod.textContent = kit.cores[c.chave];
      mudou(true);
    });
    const nome = document.createElement("span");
    nome.textContent = c.nome;
    l.append(inp, nome, cod);
    cores.appendChild(l);
  }
  document.querySelectorAll("#editor select[data-cor]").forEach((s) => preencherSelectDeCor(s, kit));
  for (const [id, parte, campo, tipo] of LIGACOES) {
    const el = $(id);
    if (tipo === "check") el.checked = !!kit[parte][campo];
    else el.value = kit[parte][campo];
  }
  await preencherFontes(kit);
  await mostrarLogo(kit);
  desenharGuardadas();
  $("editor").hidden = false;
  $("principal").setAttribute("aria-hidden", "true");
  desenharMini();
}

function fecharEditor() {
  $("editor").hidden = true;
  $("principal").removeAttribute("aria-hidden");
  desenharKits();
}

// voltar do Android
window.voltarUmPasso = () => {
  if (!$("editor").hidden) {
    fecharEditor();
    return true;
  }
  return false;
};

let tempoSalvar = null;
function mudou(coresMudaram) {
  clearTimeout(tempoSalvar);
  tempoSalvar = setTimeout(salvar, 300);
  if (coresMudaram) document.querySelectorAll("#editor select[data-cor]").forEach((s) => preencherSelectDeCor(s, kitAtual()));
  refazerCamada();
}

for (const [id, parte, campo, tipo] of LIGACOES) {
  const el = $(id);
  el.addEventListener(el.tagName === "SELECT" || tipo === "check" ? "change" : "input", () => {
    const kit = kitAtual();
    kit[parte][campo] = tipo === "check" ? el.checked : tipo === "numero" ? Number(el.value) : el.value;
    mudou();
  });
}
$("kNome").addEventListener("input", () => {
  kitAtual().nome = $("kNome").value.trim() || "Marca sem nome";
  mudou();
});
for (const [id, qual] of [["kFonteTitulo", "titulo"], ["kFonteTexto", "texto"]]) {
  $(id).addEventListener("change", () => {
    kitAtual().fontes[qual] = $(id).value;
    mudou();
  });
}

$("kNovaFonte").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const face = new FontFace("teste-" + Date.now(), await f.arrayBuffer());
    await face.load();
  } catch (err) {
    return avisar("Esse arquivo não parece ser uma fonte. Tente um .ttf ou .otf.");
  }
  const id = await K.guardarArquivo(f, f.name, "fonte");
  await preencherFontes(kitAtual());
  $("kFonteTitulo").value = "propria:" + id;
  kitAtual().fontes.titulo = "propria:" + id;
  mudou();
  avisar(`Fonte ${f.name} guardada e usada nos títulos.`);
});

async function mostrarLogo(kit) {
  const caixa = $("kLogoVer");
  caixa.innerHTML = "";
  const img = await logoDoKit(kit);
  if (img) caixa.appendChild(img.cloneNode());
  else caixa.textContent = "sem logo";
}

$("kNovoLogo").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  const id = await K.guardarArquivo(f, f.name, "logo");
  const kit = kitAtual();
  kit.logo = { tipo: "proprio", arquivo: id, nome: f.name };
  await mostrarLogo(kit);
  mudou();
});
$("kSemLogo").addEventListener("click", async () => {
  const kit = kitAtual();
  // o logo antigo continua guardado; só deixa de aparecer
  kit.logo = { tipo: "nenhum", anterior: kit.logo };
  await mostrarLogo(kit);
  mudou();
});

$("kDuplicar").addEventListener("click", async () => {
  const novo = K.duplicarKit(kitAtual());
  kits.push(novo);
  salvar();
  escolherKit(novo.id);
  await abrirEditor();
  avisar("Cópia criada. Agora você está editando a cópia.");
});

$("kArquivar").addEventListener("click", () => {
  const ativos = kits.filter((k) => !k.arquivado);
  if (ativos.length <= 1) return avisar("Precisa ficar pelo menos uma marca ativa.");
  const kit = kitAtual();
  kit.arquivado = true;
  salvar();
  escolherKit(kits.find((k) => !k.arquivado).id);
  fecharEditor();
  avisar(`${kit.nome} foi guardada no arquivo. Dá para trazer de volta em "Marcas guardadas".`);
});

function desenharGuardadas() {
  const ul = $("listaGuardadas");
  ul.innerHTML = "";
  const guardadas = kits.filter((k) => k.arquivado);
  if (!guardadas.length) {
    ul.innerHTML = '<li class="dica">Nenhuma marca guardada.</li>';
    return;
  }
  for (const kit of guardadas) {
    const li = document.createElement("li");
    const nome = document.createElement("span");
    nome.textContent = kit.nome;
    const b = document.createElement("button");
    b.className = "botao suave";
    b.textContent = "Trazer de volta";
    b.addEventListener("click", () => {
      kit.arquivado = false;
      salvar();
      desenharGuardadas();
      desenharKits();
      avisar(`${kit.nome} voltou para a lista.`);
    });
    li.append(nome, b);
    ul.appendChild(li);
  }
}

$("editarKit").addEventListener("click", abrirEditor);
$("fecharEditor").addEventListener("click", fecharEditor);
$("novoKit").addEventListener("click", async () => {
  const novo = K.kitNovo(kitAtual(), "Nova marca");
  novo.topo.nome = "MINHA MARCA";
  novo.logo = { tipo: "nenhum" };
  kits.push(novo);
  salvar();
  escolherKit(novo.id);
  await abrirEditor();
  $("kNome").select();
});

// ---------------- vídeo ----------------
$("escolherVideo").addEventListener("change", (e) => {
  const f = e.target.files[0];
  if (!f) return;
  videoArquivo = f;
  const v = $("video");
  if (v.src) URL.revokeObjectURL(v.src);
  v.src = URL.createObjectURL(f);
  v.currentTime = 0;
  $("nomeVideo").textContent = `${f.name} · ${(f.size / 1e6).toFixed(1)} MB. O original fica como está.`;
  $("tocar").hidden = false;
  $("exportar").disabled = false;
  v.onloadeddata = () => {
    v.currentTime = Math.min(0.5, (v.duration || 1) / 3);
  };
  v.onseeked = () => { compostoPronto = false; desenharPrevia(); };
  compostoPronto = false;
});

$("tocar").addEventListener("click", () => {
  const v = $("video");
  if (v.paused) {
    v.play();
    $("tocar").textContent = "⏸️ Pausar";
    rodando = true;
    laco();
  } else {
    v.pause();
    $("tocar").textContent = "▶️ Tocar";
    rodando = false;
  }
});
$("video").addEventListener("ended", () => {
  $("tocar").textContent = "▶️ Tocar";
  rodando = false;
});

$("titulo").addEventListener("input", () => refazerCamada());
$("mostrarLegenda").addEventListener("change", () => refazerCamada());
document.querySelectorAll('input[name="encaixe"]').forEach((r) => r.addEventListener("change", () => { compostoPronto = false; desenharPrevia(); }));
document.querySelectorAll('input[name="fundo"], input[name="recorte"]').forEach((r) =>
  r.addEventListener("change", () => {
    $("tipoRecorte").hidden = !recorteAtivo();
    compostoPronto = false;
    if (recorteAtivo() && !aparelhoConsegue()) avisar("Este aparelho mostra a prévia, mas talvez não consiga exportar com o fundo trocado.", 5000);
    desenharPrevia();
  })
);

// ---------------- exportar ----------------
async function camadaParaExportar(kit, W, H) {
  await prepararFontes(kit);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  desenharCamadas(c.getContext("2d"), W, H, kit, { logo: await logoDoKit(kit) }, { titulo: $("titulo").value });
  return c;
}
const paraPNG = (c) => new Promise((ok) => c.toBlob(ok, "image/png"));

function estado(texto, fracao) {
  $("estado").textContent = texto;
  if (fracao != null) $("barra").style.width = Math.round(Math.max(0, Math.min(1, fracao)) * 100) + "%";
}

async function salvarVideo(bytes, nome) {
  if (!nativo) {
    const url = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
    // no Windows (app do PC) o vídeo vai sozinho para Vídeos › Videomaker
    return { url, onde: window.videomakerPC ? "Vídeos › Videomaker" : "Downloads do navegador" };
  }
  const caminho = "Videomaker/" + nome;
  try {
    await gravarEmPedacos(bytes, caminho, "DOCUMENTS");
    const { uri } = await Arquivos.getUri({ path: caminho, directory: "DOCUMENTS" });
    return { uri, onde: "Documentos › Videomaker" };
  } catch (e) {
    // se a pasta Documentos não deixar, guarda dentro do app e o botão Compartilhar salva onde você quiser
    console.warn("Documentos não deixou salvar", e);
    await gravarEmPedacos(bytes, caminho, "CACHE");
    const { uri } = await Arquivos.getUri({ path: caminho, directory: "CACHE" });
    return { uri, onde: "memória do app. Toque em Compartilhar para mandar para o Drive, Galeria ou Instagram" };
  }
}

async function gravarEmPedacos(bytes, caminho, directory) {
  const PEDACO = 3 * 256 * 1024; // múltiplo de 3 para o base64 emendar certinho
  for (let i = 0; i < bytes.length; i += PEDACO) {
    const parte = bytes.subarray(i, Math.min(i + PEDACO, bytes.length));
    let bin = "";
    for (let j = 0; j < parte.length; j += 0x8000) bin += String.fromCharCode.apply(null, parte.subarray(j, j + 0x8000));
    const data = btoa(bin);
    if (i === 0) await Arquivos.writeFile({ path: caminho, data, directory, recursive: true });
    else await Arquivos.appendFile({ path: caminho, data, directory });
    estado(`Salvando no celular… ${Math.round(((i + parte.length) / bytes.length) * 100)}%`);
  }
}

function mostrarPronto(nome, salvo) {
  const li = document.createElement("li");
  const n = document.createElement("div");
  n.className = "nome";
  n.textContent = "✅ " + nome;
  const onde = document.createElement("div");
  onde.className = "dica";
  onde.textContent = "Salvo em " + salvo.onde;
  const linha = document.createElement("div");
  linha.className = "linha";
  if (salvo.uri && Compartilhar) {
    const b = document.createElement("button");
    b.className = "botao";
    b.textContent = "📤 Compartilhar";
    b.addEventListener("click", () => Compartilhar.share({ title: nome, files: [salvo.uri] }).catch(() => {}));
    linha.appendChild(b);
  }
  if (salvo.url) {
    const a = document.createElement("a");
    a.className = "botao";
    a.href = salvo.url;
    a.download = nome;
    a.textContent = "⬇️ Baixar";
    a.click();
    if (window.videomakerPC) {
      const p = document.createElement("button");
      p.className = "botao";
      p.textContent = "📂 Abrir a pasta";
      p.addEventListener("click", () => window.videomakerPC.abrirPasta());
      linha.appendChild(p);
    } else linha.appendChild(a);
  }
  li.append(n, onde, linha);
  $("prontos").prepend(li);
}

$("exportar").addEventListener("click", async () => {
  if (!videoArquivo) return;
  const qualidade = valorDoRadio("qualidade");
  const q = QUALIDADES[qualidade];
  const encaixe = valorDoRadio("encaixe");
  const lista = $("todasMarcas").checked ? [kitAtual(), ...kits.filter((k) => !k.arquivado && k.id !== escolhido)] : [kitAtual()];
  const duracao = $("video").duration || 0;
  $("exportar").disabled = true;
  $("progresso").hidden = false;
  parado = false;
  $("video").pause();
  rodando = false;
  try {
    for (let i = 0; i < lista.length; i++) {
      if (parado) break;
      const kit = lista[i];
      const tag = lista.length > 1 ? `${kit.nome} (${i + 1} de ${lista.length}): ` : "";
      estado(tag + "Preparando a marca…", 0);
      const camadaKit = await camadaParaExportar(kit, q.W, q.H);
      const modoFundo = valorDoRadio("fundo");
      let bytes;
      if (modoFundo !== "nenhum") {
        if (!aparelhoConsegue()) throw new Error("Este aparelho não consegue gravar o vídeo com o fundo trocado.");
        const r = await montarVideoRecortado({
          arquivo: videoArquivo, W: q.W, H: q.H, fps: 30, encaixe, corFundo: K.corDoKit(kit, "fundo"),
          modo: modoFundo, modelo: valorDoRadio("recorte"), camada: camadaKit, parar: () => parado,
          aoMudar: (d) => {
            if (d.fase === "modelo") estado(tag + "Abrindo a IA de recorte…", 0);
            if (d.fase === "quadros") estado(tag + `Tirando o fundo… quadro ${d.feito} de ${d.total}`, d.feito / d.total);
          },
        });
        estado(tag + "Juntando o som…", 1);
        motor = new Motor(() => {});
        bytes = await motor.juntarSom({ imagem: r.bytes, video: videoArquivo, recodificar: r.mux !== "avc" });
        motor = null;
      } else {
      const png = await paraPNG(camadaKit);
      motor = new Motor((d) => {
        if (d.fase === "carregando") estado(tag + `Abrindo o motor de vídeo… ${Math.round((d.veio / d.total) * 100)}%`, d.veio / d.total);
        if (d.fase === "progresso") {
          const t = d.time > 0 ? d.time / 1e6 : 0;
          const f = t > 0 && duracao ? t / duracao : d.progress > 0 && d.progress <= 1 ? d.progress : 0;
          estado(tag + `Montando o vídeo… ${Math.min(100, Math.round(f * 100))}%`, f);
        }
      });
      bytes = await motor.exportar({ video: videoArquivo, camadaPNG: png, qualidade, encaixe, corFundo: K.corDoKit(kit, "fundo") });
      motor = null;
      }
      const nome = K.nomeDoArquivo(videoArquivo.name, kit);
      estado(tag + "Salvando…", 1);
      const salvo = await salvarVideo(bytes, nome);
      mostrarPronto(nome, salvo);
    }
    estado(parado ? "Parado. Nada do que já ficou pronto foi apagado." : "Pronto! 🎉", 1);
    if (!parado) avisar("Vídeo pronto, versão Duet ✨");
  } catch (err) {
    console.error(err);
    estado(parado ? "Parado." : "Não deu certo desta vez: " + String(err.message || err).split("\n")[0], null);
  } finally {
    motor = null;
    $("exportar").disabled = false;
    setTimeout(() => {
      if (!motor) $("progresso").hidden = true;
    }, 6000);
  }
});

$("parar").addEventListener("click", () => {
  parado = true;
  if (motor) motor.parar();
});

// ---------------- começo ----------------
(async function começar() {
  try {
    // o GitHub escreve o número da versão aqui ao montar o APK
    const r = await fetch("versao.txt", { cache: "no-store" });
    if (r.ok) $("versao").textContent = (await r.text()).trim();
  } catch (e) {}
  desenharKits();
  await carregarFontesProprias();
  await refazerCamada();
  document.fonts.ready.then(refazerCamada);
})();
