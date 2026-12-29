const { contextBridge } = require("electron");
contextBridge.exposeInMainWorld("noveraDesktop", {
  platform: process.platform,
  isDesktop: true
});
