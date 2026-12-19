# Videomaker (app da Su) · regras para quem mexer aqui

- Falar com a Su em português, com palavras simples e carinho (ela não é programadora; gosta de ser chamada de Su).
- Nunca apagar nada dela: mudanças entram como versão nova, marcada como "versão Duet". Cada etapa nova num ramo próprio; juntar no main só com o sim dela.
- Não usar o computador dela nem Claude Code no PC: tudo na nuvem. O APK é montado pelo GitHub Actions (`.github/workflows/apk.yml`).
- App escrito do zero. Não copiar código, efeitos, estilos ou visual do Concat (licença AGPL) nem de outros apps; só ideias.
- Prioridade nº 1: kits de marca (`www/kits.js`). O desenho nunca guarda cores ou fontes soltas, só aponta para o kit.
- O número da versão é a contagem de commits; a chave `android/app/videomaker-debug.keystore` não pode mudar,
  senão o APK novo não instala por cima.
- Antes de enviar: `npm run testes`.
- O motor de vídeo é o FFmpeg em WebAssembly (`www/motor/`), o mesmo do repo cortador-de-video da Su.
- App separado do Santuário (repo meuapk); o botão no Santuário é feito lá, não aqui.
- Versão Windows: `pc/` (Electron, .exe portátil via `.github/workflows/pc.yml`, release videomaker-pc). Usa a mesma pasta `www`.
