// SPDX-License-Identifier: AGPL-3.0-or-later
// Videomaker da Su para Windows (versão Duet): o que a tela pode pedir ao Windows.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("videomakerPC", {
  abrirPasta: () => ipcRenderer.invoke("abrir-pasta"),
  pasta: () => ipcRenderer.invoke("pasta"),
});
