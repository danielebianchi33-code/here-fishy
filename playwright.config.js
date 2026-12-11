// Configurazione della suite di regressione di Here Fishy!
// La rete esterna (Leaflet CDN, tessere swisstopo, ricerca geo.admin, font) è simulata nei test.
const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "tests",
  timeout: 30000,
  reporter: "list",
  use: {
    baseURL: "http://localhost:4173",
    serviceWorkers: "block",
    locale: "it-CH",
    // Per usare Chrome installato al posto del Chromium di Playwright: PW_CHANNEL=chrome npm test
    channel: process.env.PW_CHANNEL || undefined,
  },
  webServer: { command: "node tests/server.js", url: "http://localhost:4173", reuseExistingServer: true },
});
