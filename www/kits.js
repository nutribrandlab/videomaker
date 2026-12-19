// SPDX-License-Identifier: AGPL-3.0-or-later
// Videomaker da Su (versão Duet) · kits de marca
// Um kit junta tudo de uma marca: cores, fontes, logo, topo e legenda.
// O vídeo nunca guarda "azul" ou "Nunito": guarda só QUAL kit usa.
// Por isso trocar o kit troca o visual inteiro de uma vez.

export const VERSAO_KITS = 1;

// Os nomes das cores do kit. Tudo no desenho aponta para um destes nomes.
export const CORES_DO_KIT = [
  { chave: "principal", nome: "Cor principal" },
  { chave: "destaque", nome: "Cor de destaque" },
  { chave: "fundo", nome: "Cor de fundo" },
  { chave: "texto", nome: "Cor do texto" },
  { chave: "extra", nome: "Cor extra" },
];

// Escolhas que apontam para cores do kit (ou branco/preto/nenhuma).
export const OPCOES_DE_COR = [
  ...CORES_DO_KIT.map((c) => ({ chave: c.chave, nome: c.nome })),
  { chave: "branco", nome: "Branco" },
  { chave: "preto", nome: "Preto" },
];

export const FONTES_DO_APP = [
  { chave: "Nunito", nome: "Nunito" },
  { chave: "Poppins", nome: "Poppins" },
  { chave: "sistema", nome: "Fonte do celular" },
];

// Os kits que já vêm prontos. A Su pode mudar tudo, duplicar e criar outros.
export function kitsIniciais() {
  return [
    {
      id: "tdah-nutri",
      nome: "TDAH Nutri",
      cores: {
        principal: "#F5926C", // coral
        destaque: "#F0E09E", // amarelo
        fundo: "#FDF2F1", // rosinha
        texto: "#515460", // grafite
        extra: "#C6CBDF", // lilás
      },
      fontes: { titulo: "Nunito", texto: "Nunito" },
      logo: { tipo: "nenhum" },
      topo: {
        mostrar: true,
        nome: "TDAH NUTRI",
        detalhe: "",
        cor: "branco",
        fundo: "nenhum",
        distancia: 6,
      },
      titulo: { cor: "branco", fundo: "principal", maiusculas: false },
      legenda: {
        fonte: "texto",
        cor: "branco",
        destaque: "destaque",
        contorno: "texto",
        caixa: "nenhum",
        posicao: "baixo",
        maiusculas: false,
      },
      arquivado: false,
    },
    {
      id: "nb-lab",
      nome: "NB Lab",
      cores: {
        principal: "#324CA8", // azul
        destaque: "#FFBD59", // amarelo
        fundo: "#05050B", // quase preto
        texto: "#F2F3F8", // quase branco
        extra: "#9673A6", // lilás
      },
      fontes: { titulo: "Poppins", texto: "Poppins" },
      logo: { tipo: "padrao", arquivo: "marcas/nblab-icone.svg" },
      topo: {
        mostrar: true,
        nome: "NB LAB",
        detalhe: "",
        cor: "branco",
        fundo: "nenhum",
        distancia: 6,
      },
      titulo: { cor: "branco", fundo: "principal", maiusculas: true },
      legenda: {
        fonte: "texto",
        cor: "branco",
        destaque: "destaque",
        contorno: "preto",
        caixa: "nenhum",
        posicao: "baixo",
        maiusculas: true,
      },
      arquivado: false,
    },
  ];
}

// Um kit novo em branco, a partir de outro (para não começar do zero).
export function kitNovo(base, nome) {
  const k = copiar(base || kitsIniciais()[0]);
  k.id = "kit-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  k.nome = nome || "Nova marca";
  k.arquivado = false;
  return k;
}

export function duplicarKit(kit) {
  return kitNovo(kit, kit.nome + " (cópia)");
}

// Transforma um nome de cor do kit no código da cor (#RRGGBB) ou null para "nenhum".
export function corDoKit(kit, chave) {
  if (!chave || chave === "nenhum") return null;
  if (chave === "branco") return "#FFFFFF";
  if (chave === "preto") return "#000000";
  if (/^#[0-9a-f]{6}$/i.test(chave)) return chave.toUpperCase();
  const c = kit.cores && kit.cores[chave];
  return c ? c.toUpperCase() : null;
}

// Nome da fonte para o desenho (canvas). "texto"/"titulo" apontam para as fontes do kit.
export function fonteDoKit(kit, qual) {
  const f = (kit.fontes && kit.fontes[qual]) || "Nunito";
  if (f === "sistema") return "system-ui, sans-serif";
  if (f.startsWith("propria:")) return `"${nomeDaFontePropria(f)}", Nunito, sans-serif`;
  return `"${f}", sans-serif`;
}

export function nomeDaFontePropria(chave) {
  return "SuFonte-" + chave.slice("propria:".length);
}

// Confere e completa um kit que veio do armazenamento (ou de uma versão antiga do app).
export function arrumarKit(k) {
  const modelo = kitsIniciais()[0];
  const out = Object.assign(copiar(modelo), copiar(k || {}));
  for (const parte of ["cores", "fontes", "topo", "titulo", "legenda", "logo"]) {
    out[parte] = Object.assign(copiar(modelo[parte]), (k && k[parte]) || {});
  }
  if (!out.id) out.id = kitNovo(out).id;
  if (!out.nome) out.nome = "Marca sem nome";
  for (const c of CORES_DO_KIT) {
    if (!/^#[0-9a-f]{6}$/i.test(out.cores[c.chave] || "")) out.cores[c.chave] = modelo.cores[c.chave];
  }
  out.topo.distancia = limitar(Number(out.topo.distancia), 0, 30, 6);
  return out;
}

function limitar(n, min, max, padrao) {
  if (!Number.isFinite(n)) return padrao;
  return Math.min(max, Math.max(min, n));
}

export function copiar(x) {
  return JSON.parse(JSON.stringify(x));
}

// Nome de arquivo seguro para o vídeo pronto.
export function nomeDoArquivo(nomeVideo, kit, data) {
  const base = String(nomeVideo || "video").replace(/\.[^.]+$/, "");
  const limpo = (s) =>
    String(s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9 _-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60) || "video";
  const d = data || new Date();
  const p = (n) => String(n).padStart(2, "0");
  const carimbo = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}h${p(d.getMinutes())}`;
  return `${limpo(base)} - ${limpo(kit.nome)} - versao Duet ${carimbo}.mp4`;
}

// ---------------- guardar no aparelho ----------------
// Os kits (texto) ficam no localStorage. Logos e fontes próprias (arquivos) ficam no IndexedDB.
const CHAVE = "videomaker.kits.v1";
const CHAVE_ESCOLHIDO = "videomaker.kitEscolhido";

export function lerKits(armazem) {
  const a = armazem || globalThis.localStorage;
  try {
    const salvo = JSON.parse(a.getItem(CHAVE) || "null");
    if (salvo && Array.isArray(salvo.kits) && salvo.kits.length) return salvo.kits.map(arrumarKit);
  } catch (e) {
    /* se estiver estragado, começa com os kits prontos (o estragado fica guardado ao lado) */
    try { a.setItem(CHAVE + ".estragado." + Date.now(), a.getItem(CHAVE)); } catch (e2) {}
  }
  return kitsIniciais();
}

export function salvarKits(kits, armazem) {
  const a = armazem || globalThis.localStorage;
  a.setItem(CHAVE, JSON.stringify({ versao: VERSAO_KITS, salvoEm: new Date().toISOString(), kits }));
}

export function lerEscolhido(armazem) {
  const a = armazem || globalThis.localStorage;
  return a.getItem(CHAVE_ESCOLHIDO) || "tdah-nutri";
}

export function salvarEscolhido(id, armazem) {
  const a = armazem || globalThis.localStorage;
  a.setItem(CHAVE_ESCOLHIDO, id);
}

let bancoP = null;
function banco() {
  if (!bancoP)
    bancoP = new Promise((ok, erro) => {
      const r = indexedDB.open("videomaker", 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains("arquivos")) db.createObjectStore("arquivos", { keyPath: "id" });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
  return bancoP;
}

// Guarda um arquivo (logo ou fonte). Nunca apaga: cada arquivo novo ganha um id novo.
export async function guardarArquivo(blob, nome, tipo) {
  const db = await banco();
  const id = tipo + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await new Promise((ok, erro) => {
    const t = db.transaction("arquivos", "readwrite");
    t.objectStore("arquivos").put({ id, nome, tipo, blob, criado: new Date().toISOString() });
    t.oncomplete = ok;
    t.onerror = () => erro(t.error);
  });
  return id;
}

export async function lerArquivo(id) {
  const db = await banco();
  return new Promise((ok, erro) => {
    const r = db.transaction("arquivos").objectStore("arquivos").get(id);
    r.onsuccess = () => ok(r.result || null);
    r.onerror = () => erro(r.error);
  });
}

export async function listarArquivos(tipo) {
  const db = await banco();
  return new Promise((ok, erro) => {
    const r = db.transaction("arquivos").objectStore("arquivos").getAll();
    r.onsuccess = () => ok((r.result || []).filter((a) => !tipo || a.tipo === tipo));
    r.onerror = () => erro(r.error);
  });
}
