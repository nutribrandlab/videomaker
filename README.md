# Videomaker da Su · versão Duet

Editor de vídeo próprio da Su, feito para trocar de identidade visual com um toque.
Tudo roda no celular: o vídeo não vai para servidor nenhum, e o vídeo original nunca é alterado.

## Baixar o app

Os apps prontos (APK do Android e .exe do Windows) da Su são montados num lugar privado, com a chave dela.
Quem quiser montar a partir deste código pode: veja `.github/workflows/testes.yml`, que monta o APK e o .exe
(com a chave de teste comum do Android).

## Versão para Windows (.exe)

É um arquivo só, não precisa instalar: dois cliques e abre. Os vídeos prontos vão para **Vídeos › Videomaker** (nada é substituído; nome repetido ganha (2), (3)...).
Se aparecer "O Windows protegeu o computador", clique em **Mais informações** e depois em **Executar assim mesmo**. O aviso aparece porque o app é novo e não tem a assinatura paga da Microsoft.
As marcas do PC ficam guardadas no PC, separadas das do celular.

## O que já faz (etapa 1)

1. **Kits de marca**: TDAH Nutri e NB Lab já vêm prontos. Cada kit guarda 5 cores, fonte dos títulos, fonte dos textos, logo, topo (nome, detalhe como o CRN, logo), estilo do título e estilo da legenda.
2. **Trocar de marca com um toque**: o vídeo só sabe qual kit usa, então trocar o kit muda tudo de uma vez.
3. **Criar, duplicar e guardar marcas**: "Nova marca", "Duplicar" e "Guardar no arquivo" (nada é apagado; dá para trazer de volta).
4. **Fontes e logos seus**: dá para adicionar uma fonte sua (ex.: Superbrain) e trocar o logo. Ficam guardados só no celular.
5. **Prévia**: mostra o vídeo em pé (9:16) com o topo, o título e um exemplo de legenda no estilo da marca.
6. **Exportar**: monta um MP4 em pé com o topo e o título da marca, em 720 x 1280 (rápido) ou 1080 x 1920. Pode fazer o mesmo vídeo em todas as marcas de uma vez. O arquivo sai como `nome - marca - versao Duet data.mp4` em Documentos › Videomaker, com botão de compartilhar.

## Remoção de fundo (trazida do Concat)

Em "Fundo do vídeo", dá para manter o fundo, trocar pela cor de fundo da marca ou desfocar.
Dois recortes, os mesmos do Concat: **Rápido** (MediaPipe Selfie Segmentation) e **Caprichado**
(Robust Video Matting, borda melhor no cabelo e sem piscar, bem mais lento).
Tudo roda no aparelho, quadro a quadro, e o som original entra no final.

## Próximas etapas (do plano)

2. Mais coisas nos kits (abertura e final, música, filtro de cor, montar kit a partir do Drive).
3. Linha do tempo simples: vários vídeos, cortar, mover, desfazer.
4. Limpar o som do ar-condicionado e cortar pausas.
5. Legendas automáticas em português no estilo do kit.
6. Exportar mais rápido (se precisar, com ferramenta nativa do Android).
7. Editar pelo texto, modelos com espaços, vídeo deitado virando em pé acompanhando a pessoa.

## Arquivos

- `www/index.html`, `www/estilo.css`, `www/app.js`: a tela.
- `www/kits.js`: os kits de marca e onde ficam guardados.
- `www/desenho.js`: desenha topo, título e legenda (o mesmo desenho na prévia e no vídeo exportado).
- `www/motor.js`, `www/motor/`: o motor de vídeo, FFmpeg em WebAssembly ([@ffmpeg/core 0.12.10](https://github.com/ffmpegwasm/ffmpeg.wasm), licença GPL-2.0-or-later).
- `www/fontes/`: Nunito e Poppins (licença OFL).
- `testes/`: `npm run testes` confere os kits, o desenho e uma exportação de verdade com o motor.
- `android/`: o app Android (Capacitor).
- `pc/`: o app do Windows (Electron), que abre a mesma tela da pasta `www`. O GitHub testa num Windows a cada envio (`.github/workflows/testes.yml`).

## Licença

Software livre sob a **GNU AGPL-3.0-or-later** (arquivo `LICENSE`). Avisos de terceiros em `THIRD_PARTY_NOTICES.md`.

**Powered By Concat** ([concatapp.com](https://concatapp.com)). O Videomaker se inspira no editor livre [Concat](https://github.com/jub0t/Concat), de Jareer Abdullah, e pode trazer partes dele sob a mesma licença. Não é um produto oficial do Concat.

Os nomes e logos TDAH Nutri e NB Lab nos kits de exemplo pertencem às suas donas e não fazem parte da licença do código.
