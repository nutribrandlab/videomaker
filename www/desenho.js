// SPDX-License-Identifier: AGPL-3.0-or-later
// Videomaker da Su (versão Duet) · desenha as camadas da marca por cima do vídeo:
// o topo (nome, detalhe e logo), o título e o exemplo de legenda.
// A mesma função desenha a prévia na tela e a camada que vai para o vídeo exportado,
// então o que você vê é o que sai.
import { corDoKit, fonteDoKit } from "./kits.js";

export const LEGENDA_EXEMPLO = "Comer com atenção começa aqui";
export const PALAVRA_EXEMPLO = "atenção";

// ctx: contexto 2D de um canvas de W x H (ex.: 1080 x 1920)
// recursos: { logo: imagem já carregada ou null }
// opcoes: { titulo: "texto", legenda: "texto" | null, destaque: "palavra" }
export function desenharCamadas(ctx, W, H, kit, recursos = {}, opcoes = {}) {
  const s = W / 1080; // tudo é pensado em 1080 de largura e escala junto
  ctx.save();
  ctx.textBaseline = "middle";

  let baseDoTopo = H * (kit.topo.distancia / 100);
  if (kit.topo.mostrar) baseDoTopo = desenharTopo(ctx, W, H, s, kit, recursos.logo);

  if (opcoes.titulo && opcoes.titulo.trim()) {
    desenharTitulo(ctx, W, s, kit, opcoes.titulo.trim(), baseDoTopo + 36 * s);
  }

  if (opcoes.legenda) {
    desenharLegenda(ctx, W, H, s, kit, opcoes.legenda, opcoes.destaque || "");
  }
  ctx.restore();
}

function desenharTopo(ctx, W, H, s, kit, logo) {
  const t = kit.topo;
  const margem = 56 * s;
  const altura = 96 * s;
  const y = H * (t.distancia / 100);
  const meio = y + altura / 2;
  const corTexto = corDoKit(kit, t.cor) || "#FFFFFF";

  const fundo = corDoKit(kit, t.fundo);
  if (fundo) {
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = fundo;
    caixaRedonda(ctx, 32 * s, y - 8 * s, W - 64 * s, altura + 16 * s, 28 * s);
    ctx.fill();
    ctx.restore();
  }

  let direita = W - margem;
  if (logo && logo.width && logo.height) {
    const lado = altura * 0.9;
    const prop = logo.width / logo.height;
    const lw = prop >= 1 ? lado * Math.min(prop, 2.4) : lado * prop;
    const lh = prop >= 1 ? lw / prop : lado;
    ctx.drawImage(logo, direita - lw, meio - lh / 2, lw, lh);
    direita -= lw + 22 * s;
  }

  if (t.detalhe && t.detalhe.trim()) {
    ctx.font = `700 ${30 * s}px ${fonteDoKit(kit, "texto")}`;
    ctx.fillStyle = corTexto;
    ctx.textAlign = "right";
    ctx.fillText(t.detalhe.trim(), direita, meio);
    direita -= ctx.measureText(t.detalhe.trim()).width + 24 * s;
  }

  if (t.nome && t.nome.trim()) {
    let tamanho = 46 * s;
    ctx.font = `900 ${tamanho}px ${fonteDoKit(kit, "titulo")}`;
    const espaco = Math.max(direita - margem, 80 * s);
    while (ctx.measureText(t.nome.trim()).width > espaco && tamanho > 22 * s) {
      tamanho -= 2 * s;
      ctx.font = `900 ${tamanho}px ${fonteDoKit(kit, "titulo")}`;
    }
    ctx.fillStyle = corTexto;
    ctx.textAlign = "left";
    sombraLeve(ctx, s, !fundo);
    ctx.fillText(t.nome.trim(), margem, meio);
    ctx.shadowColor = "transparent";
  }
  return y + altura;
}

function desenharTitulo(ctx, W, s, kit, texto, y0) {
  const k = kit.titulo;
  const t = k.maiusculas ? texto.toLocaleUpperCase("pt-BR") : texto;
  const tamanho = 62 * s;
  ctx.font = `900 ${tamanho}px ${fonteDoKit(kit, "titulo")}`;
  const linhas = quebrarLinhas(ctx, t, W - 2 * 90 * s).slice(0, 4);
  const altLinha = tamanho * 1.32;
  const fundo = corDoKit(kit, k.fundo);
  ctx.textAlign = "center";
  linhas.forEach((linha, i) => {
    const y = y0 + altLinha / 2 + i * (altLinha + 6 * s);
    const larg = ctx.measureText(linha).width;
    if (fundo) {
      ctx.fillStyle = fundo;
      caixaRedonda(ctx, W / 2 - larg / 2 - 26 * s, y - altLinha / 2, larg + 52 * s, altLinha, 18 * s);
      ctx.fill();
    }
    ctx.fillStyle = corDoKit(kit, k.cor) || "#FFFFFF";
    sombraLeve(ctx, s, !fundo);
    ctx.fillText(linha, W / 2, y);
    ctx.shadowColor = "transparent";
  });
}

function desenharLegenda(ctx, W, H, s, kit, texto, destaque) {
  const l = kit.legenda;
  const t = l.maiusculas ? texto.toLocaleUpperCase("pt-BR") : texto;
  const marca = l.maiusculas ? destaque.toLocaleUpperCase("pt-BR") : destaque;
  const tamanho = 60 * s;
  const fonte = fonteDoKit(kit, l.fonte === "titulo" ? "titulo" : "texto");
  ctx.font = `800 ${tamanho}px ${fonte}`;
  const linhas = quebrarLinhas(ctx, t, W - 2 * 100 * s).slice(0, 3);
  const altLinha = tamanho * 1.25;
  const yCentro = l.posicao === "meio" ? H * 0.52 : H * 0.74;
  const y0 = yCentro - ((linhas.length - 1) * altLinha) / 2;
  const contorno = corDoKit(kit, l.contorno);
  const caixa = corDoKit(kit, l.caixa);
  const corNormal = corDoKit(kit, l.cor) || "#FFFFFF";
  const corDestaque = corDoKit(kit, l.destaque) || corNormal;
  ctx.textAlign = "left";
  ctx.lineJoin = "round";

  linhas.forEach((linha, i) => {
    const y = y0 + i * altLinha;
    const larg = ctx.measureText(linha).width;
    let x = W / 2 - larg / 2;
    if (caixa) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = caixa;
      caixaRedonda(ctx, x - 24 * s, y - altLinha / 2, larg + 48 * s, altLinha, 16 * s);
      ctx.fill();
      ctx.restore();
    }
    // palavra por palavra, para a palavra em destaque ganhar a cor de destaque do kit
    const partes = linha.split(/(\s+)/);
    for (const p of partes) {
      if (!p) continue;
      const w = ctx.measureText(p).width;
      if (p.trim()) {
        if (contorno) {
          ctx.strokeStyle = contorno;
          ctx.lineWidth = 12 * s;
          ctx.strokeText(p, x, y);
        }
        const limpa = p.replace(/[.,!?;:]+$/, "");
        ctx.fillStyle = marca && limpa === marca ? corDestaque : corNormal;
        ctx.fillText(p, x, y);
      }
      x += w;
    }
  });
}

export function quebrarLinhas(ctx, texto, larguraMax) {
  const palavras = String(texto).split(/\s+/).filter(Boolean);
  const linhas = [];
  let atual = "";
  for (const p of palavras) {
    const teste = atual ? atual + " " + p : p;
    if (ctx.measureText(teste).width <= larguraMax || !atual) atual = teste;
    else {
      linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

function caixaRedonda(ctx, x, y, w, h, r) {
  r = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function sombraLeve(ctx, s, ligar) {
  if (!ligar) return;
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 10 * s;
  ctx.shadowOffsetY = 2 * s;
}
