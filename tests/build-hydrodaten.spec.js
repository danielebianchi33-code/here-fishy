// Test dello script che prepara i dati di hydrodaten (pagina della stazione e grafico di previsione simulati).
const { test, expect } = require("@playwright/test");
const { pagina, previsione } = require("../scripts/build-hydrodaten.js");

// Stessa sequenza di testi della pagina reale della stazione 2020 (Ticino - Bellinzona, 11.12.2026).
const td = a => a.map(x => `<td>${x}</td>`).join("");
const HTML = `<html><head><script>var x="<b>no</b>"</script></head><body><h1>Ticino - Bellinzona</h1><span>2020</span>
<div>Abfluss und Wasserstand</div><div>Trübung</div>
<table><thead><tr><th></th><th>Abfluss</th><th>m³/s</th><th>Wasserstand</th><th>m ü.M.</th><th>Trübung</th><th>NTU</th></tr></thead>
<tr><td>Letzter Messwert</td><td>11.12.2026 17:00</td>${td([16, "226.78", 1])}</tr>
<tr><td>Mittelwert 24h</td>${td([21, "226.86", 1])}</tr><tr><td>Maximum 24h</td>${td([36, "227.10", 2])}</tr><tr><td>Minimum 24h</td>${td([10, "226.64", 1])}</tr></table>
<h3>Gefahrenstufen</h3><p>Abfluss m³/s</p>${td([5, "&gt; 1800", 4, "1450 - 1800", 3, "1100 - 1450", 2, "700 - 1100", 1, "&lt; 700"])}
<a>Die 5 Gefahrenstufen für Hochwasser und Verhaltensempfehlungen</a><div data-hydro-stations-plots-url="/plots/q_forecast/2020_q_forecast_de"></div></body></html>`;

test("pagina della stazione: valori, 24 ore e soglie di pericolo", () => {
  const d = pagina(HTML);
  expect(d.ora).toBe("11.12.2026 17:00");
  expect(d.parametri).toEqual([
    { p: "Q", nome: "Abfluss", unita: "m³/s", ultimo: 16, media24: 21, max24: 36, min24: 10 },
    { p: "W", nome: "Wasserstand", unita: "m ü.M.", ultimo: 226.78, media24: 226.86, max24: 227.1, min24: 226.64 },
    { p: "NTU", nome: "Trübung", unita: "NTU", ultimo: 1, media24: 1, max24: 2, min24: 1 },
  ]);
  expect(d.pericolo).toEqual({ p: "Q", nome: "Abfluss", unita: "m³/s", soglie: [
    { livello: 5, testo: "> 1800" }, { livello: 4, testo: "1450 - 1800" }, { livello: 3, testo: "1100 - 1450" }, { livello: 2, testo: "700 - 1100" }, { livello: 1, testo: "< 700" }] });
  expect(pagina("<html><body>Seite nicht gefunden</body></html>")).toBeNull();
});

test("previsione: solo i giorni futuri, mediana e minimo–massimo per giorno", () => {
  const tr = (name, x, y) => ({ name, x, y });
  const x = ["2026-12-11T14:00:00.000+01:00", "2026-12-11T20:00:00.000+01:00", "2026-12-12T08:00:00.000+01:00", "2026-12-12T20:00:00.000+01:00"];
  const j = { plot: { data: [tr("Min. / Max.", x, [1, 18.7, 14.4, 15]), tr("Min. / Max.", x, [1, 15.5, 16, 21]), tr("25.-75. Perzentil", x, [9, 9, 9, 9]), tr("Median", x, [99, 17.4, 14.6, 20.8]), tr("Gemessen", x, [26, null, null, null])] } };
  const p = previsione(j, "Q", new Date("2026-12-11T16:00:00Z"));
  expect(p).toEqual({ p: "Q", giorni: [
    { data: "2026-12-11", mediana_min: 17.4, mediana_max: 17.4, min: 15.5, max: 18.7 },
    { data: "2026-12-12", mediana_min: 14.6, mediana_max: 20.8, min: 14.4, max: 21 }] });
  expect(previsione({ plot: { data: [] } }, "Q", new Date())).toBeNull();
});
