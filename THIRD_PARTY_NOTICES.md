# Avisos de terceiros

O Videomaker é software livre, sob a licença **GNU AGPL-3.0-or-later** (arquivo `LICENSE`).
Quem recebe o app (APK ou .exe) pode pegar o código inteiro neste repositório:
https://github.com/nutribrandlab/videomaker

## Concat

Powered By Concat (https://concatapp.com).

O Videomaker se inspira no editor de vídeo Concat, de Jareer Abdullah
(https://github.com/jub0t/Concat), software livre sob AGPL-3.0-or-later.
Partes trazidas do Concat, quando houver, ficam marcadas no próprio arquivo, com o aviso
de direitos autorais original e a indicação do que foi mudado, como a AGPL pede.
O nome e o logo do Concat não fazem parte da licença do código: o Videomaker tem nome e ícone próprios
e não é um produto oficial do Concat.

### Código trazido do Concat

- `www/recorte.js`: adaptado de `src/crates/concat-vision/src/segment.rs` (commit 08b59d7),
  SPDX-FileCopyrightText: 2026 Jareer Abdullah, AGPL-3.0-or-later. Reescrito em JavaScript para o
  ONNX Runtime Web; o modelo de pessoa trabalha em 384 em vez de 512; a troca de fundo é feita no canvas.

## Modelos de recorte de fundo (`www/modelos/`)

- `selfie-segmentation.onnx`: MediaPipe Selfie Segmentation (Google), convertido para ONNX pela ONNX Community
  (https://huggingface.co/onnx-community/mediapipe_selfie_segmentation). Apache License 2.0
  (`www/modelos/LICENSE-selfie-Apache-2.0.txt`). Mesmo arquivo que o Concat usa.
- `rvm-mobilenetv3.onnx`: Robust Video Matting, MobileNetV3, de Shanchuan Lin e colegas
  (https://github.com/PeterL1n/RobustVideoMatting, release v1.0.0, SHA-256
  88d4531297118f595bf2fd60f6f566aec2e559393802d1f436c380f0cbbd2828). GNU GPL-3.0
  (`www/modelos/LICENSE-rvm-GPL-3.0.txt`).

## ONNX Runtime Web (`www/ort/`)

Microsoft, licença MIT (`www/ort/LICENSE.txt`). Roda os modelos de recorte no aparelho.

## mp4-muxer (`www/lib/mp4-muxer.mjs`)

Vanilagy, licença MIT (`www/lib/LICENSE-mp4-muxer.txt`). Junta os quadros prontos num MP4.

## FFmpeg (motor de vídeo)

`www/motor/ffmpeg-core.js` e `www/motor/ffmpeg-core.wasm` são o @ffmpeg/core 0.12.10
(https://github.com/ffmpegwasm/ffmpeg.wasm), FFmpeg compilado para WebAssembly com libx264,
licença GPL-2.0-or-later. Código-fonte do FFmpeg: https://ffmpeg.org/download.html

## Fontes

- Nunito, de Vernon Adams, Cyreal e Jacques Le Bailly. SIL Open Font License 1.1 (`www/fontes/LICENSE-nunito.txt`).
- Poppins, da Indian Type Foundry e Jonny Pinhorn. SIL Open Font License 1.1 (`www/fontes/LICENSE-poppins.txt`).

## Bibliotecas do app

- Capacitor (`@capacitor/core`, `@capacitor/android`, `@capacitor/filesystem`, `@capacitor/share`), Ionic. Licença MIT.
- Electron (versão Windows), OpenJS Foundation. Licença MIT. Inclui o Chromium e outras partes com licenças próprias, listadas no próprio .exe.
- electron-builder. Licença MIT.

## Marcas

O nome e os logos das marcas TDAH Nutri e NB Lab que aparecem nos kits de exemplo
pertencem às suas donas e não fazem parte da licença do código.
