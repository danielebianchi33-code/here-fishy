// Suite di regressione di Here Fishy! — comportamento della versione 0.2.x
const { test, expect } = require("@playwright/test");
const { open, mockNet, avvia } = require("./helpers");

// Pulsante "Regole" di una riga dell'elenco (0.21.1): apre la finestra con le regole; chiudi() la richiude.
const rg = async (page, box, nome) => { const b = nome ? page.locator(box + " tr", { hasText: nome }).locator(".rbtn") : page.locator(box + " .rbtn").first(); await b.click(); const d = page.locator("#rdlg"); await expect(d).toBeVisible(); return d; };
const chiudi = async page => { await page.locator("#rdx").click(); await expect(page.locator("#rdlg")).toBeHidden(); };
const area = r => (Math.PI * r * r).toLocaleString("it-IT", { maximumFractionDigits: 0 }) + " km²";
const KEY = "herefishy.v1";
// Dalla 0.58.0 «Insetti d'acqua» sta dentro «Valutazione della giornata», che compare scelta un'acqua: lo si apre se è chiuso.
// Dalla 0.62.0 (richiesta di DaDo) i settori della patente sono accesi all'apertura della carta: si accendono o si spengono solo se serve.
const settori = async (page, on) => { const b = page.locator("#sgbtn"); await expect(b).toBeVisible(); await b.scrollIntoViewIfNeeded(); /* come faceva il tocco sul pulsante: la carta sullo schermo */ if ((await b.getAttribute("aria-pressed")) !== String(on)) await b.click(); await expect(b).toHaveAttribute("aria-pressed", String(on)); };
// 0.68.0 (richiesta di DaDo): «Dettaglio della valutazione» è chiuso all'avvio; i test che guardano i riquadri interni lo aprono prima.
const apriDet = async page => { const t = page.locator("#dettog"); await expect(t).toBeVisible(); if (await t.getAttribute("aria-expanded") !== "true") await t.click(); };
const apriIns = async page => { await apriDet(page); const t = page.locator("#instog"); await expect(t).toBeVisible(); if (await t.getAttribute("aria-expanded") !== "true") await t.click(); };

test.describe("Avvio", () => {
  test("si apre senza errori con la partenza d'esempio a Bellinzona e raggio 20 km", async ({ page }) => {
    const { errors } = await open(page);
    await expect(page).toHaveTitle("Here Fishy!");
    await expect(page.locator("#pname")).toHaveText("Bellinzona");
    await expect(page.locator("#ptag")).toContainText("posizione d'esempio");
    await expect(page.locator("#kmv")).toHaveText("20");
    await expect(page.locator('#pre button[aria-pressed="true"]')).toHaveText("20 km");
    expect(errors).toEqual([]);
  });

  test("mostra la carta swisstopo con attribuzione e non il disco di riserva", async ({ page }) => {
    const { calls } = await open(page);
    await expect(page.locator("#map")).toBeVisible();
    await expect(page.locator("#fig")).toBeHidden();
    await expect(page.locator(".leaflet-control-attribution")).toContainText("swisstopo");
    await expect.poll(() => calls.tiles.length).toBeGreaterThan(0);
    expect(calls.tiles[0]).toContain("ch.swisstopo.swissimage/default/current/3857/"); // 0.54.0 (richiesta di DaDo): di base le foto aeree; prima pixelkarte-farbe
  });
});

test.describe("Raggio", () => {
  test("lo slider aggiorna i km", async ({ page }) => {
    await open(page);
    await page.locator("#r").fill("35");
    await expect(page.locator("#kmv")).toHaveText("35");
    await expect(page.locator('#pre button[aria-pressed="true"]')).toHaveCount(0);
  });

  test("i preset impostano il raggio e risultano selezionati", async ({ page }) => {
    await open(page);
    for (const v of [5, 10, 20, 30, 50]) {
      await page.locator(`#pre button[data-v="${v}"]`).click();
      await expect(page.locator("#kmv")).toHaveText(String(v));
      await expect(page.locator(`#pre button[data-v="${v}"]`)).toHaveAttribute("aria-pressed", "true");
    }
  });

  test("lo slider va da 1 a 60 km", async ({ page }) => {
    await open(page);
    await expect(page.locator("#r")).toHaveAttribute("min", "1");
    await expect(page.locator("#r")).toHaveAttribute("max", "60");
  });

  test("niente riquadri dei numeri né elenco delle località; l'attribuzione swisstopo resta (0.21.3)", async ({ page }) => {
    const { errors } = await open(page);
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    await expect(page.locator(".stats, #area, #ncount, #bns, #bwe, #tb")).toHaveCount(0);
    await expect(page.getByText("Superficie coperta")).toHaveCount(0);
    await expect(page.getByText("Località e laghi nel raggio")).toHaveCount(0);
    await expect(page.locator(".leaflet-control-attribution a", { hasText: "swisstopo" })).toHaveAttribute("href", "https://www.swisstopo.admin.ch/"); // 0.72.0: la nota sotto l'elenco non c'è più, l'attribuzione è sulla carta
    await page.locator("#r").fill("1");
    await expect(page.locator("#kmv")).toHaveText("1");
    expect(errors).toEqual([]);
  });
});

test.describe("Ricerca", () => {
  test("trova le località dall'elenco locale e imposta la partenza", async ({ page }) => {
    await open(page);
    await page.locator("#q").fill("bias");
    await page.locator("#sug button", { hasText: "Biasca" }).click();
    await expect(page.locator("#pname")).toHaveText("Biasca");
    await expect(page.locator("#pco")).toHaveText("46,3590, 8,9700");
    await expect(page.locator("#msg")).toHaveText("Partenza impostata su Biasca.");
    await expect(page.locator("#sug button")).toHaveCount(0);
  });

  test("ignora gli accenti", async ({ page }) => {
    await open(page);
    await page.locator("#q").fill("ambri");
    await expect(page.locator("#sug button").first()).toContainText("Ambrì");
  });

  test("aggiunge i risultati swisstopo solo in Ticino e senza doppioni", async ({ page }) => {
    const { calls } = await open(page);
    await page.locator("#q").fill("ritom");
    await expect(page.locator("#sug button", { hasText: "Piora" })).toBeVisible();
    const items = await page.locator("#sug button").allTextContents();
    expect(items.filter(t => t.includes("Ritom")).length).toBe(1);
    expect(items.some(t => t.includes("Zürich"))).toBe(false);
    expect(calls.search[0]).toContain("SearchServer");
    expect(calls.search[0]).toContain("sr=4326");
  });

  test("le etichette swisstopo sono trattate come testo", async ({ page }) => {
    await open(page, { search: { results: [{ attrs: { label: '<img src=x onerror="window.__x=1">Evil', lat: 46.2, lon: 9.0 } }] } });
    await page.locator("#q").fill("evil");
    await expect(page.locator("#sug button", { hasText: "Evil" })).toBeVisible();
    expect(await page.evaluate(() => window.__x)).toBeUndefined();
    await expect(page.locator("#sug img")).toHaveCount(0);
  });

  test("Invio sceglie il primo suggerimento, Esc chiude la lista", async ({ page }) => {
    await open(page);
    await page.locator("#q").fill("lugano");
    await page.locator("#q").press("Enter");
    await expect(page.locator("#pname")).toHaveText("Lugano");
    await page.locator("#q").fill("loca");
    await expect(page.locator("#sug button")).not.toHaveCount(0);
    await page.locator("#q").press("Escape");
    await expect(page.locator("#sug button")).toHaveCount(0);
  });
});

test.describe("Coordinate manuali", () => {
  test("accetta coordinate in Ticino", async ({ page }) => {
    await open(page);
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click(); // 0.53.0: ora nella pagina ci sono altri riquadri da aprire
    await page.locator("#lat").fill("46.17");
    await page.locator("#lon").fill("8.8");
    await page.locator("#setc").click();
    await expect(page.locator("#pname")).toHaveText("Punto personalizzato");
    await expect(page.locator("#msg")).toHaveText("Coordinate impostate.");
  });

  test("rifiuta coordinate fuori dal Ticino o non valide", async ({ page }) => {
    await open(page);
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click(); // 0.53.0: ora nella pagina ci sono altri riquadri da aprire
    await page.locator("#lat").fill("47.37");
    await page.locator("#lon").fill("8.54");
    await page.locator("#setc").click();
    await expect(page.locator("#msg")).toHaveText("Queste coordinate sono fuori dal Ticino.");
    await expect(page.locator("#pname")).toHaveText("Bellinzona");
    await page.locator("#lat").fill("");
    await page.locator("#setc").click();
    await expect(page.locator("#msg")).toHaveText("Coordinate non valide.");
  });
});

test.describe("GPS", () => {
  test("posizione in Ticino: nome della località vicina e marcatura GPS", async ({ browser }) => {
    const ctx = await browser.newContext({ geolocation: { latitude: 46.172, longitude: 9.006, accuracy: 25 }, permissions: ["geolocation"], serviceWorkers: "block" });
    const page = await ctx.newPage();
    await open(page);
    await page.locator("#gps").click();
    await expect(page.locator("#pname")).toHaveText("Vicino a Giubiasco");
    await expect(page.locator("#ptag")).toContainText("dal GPS");
    await expect(page.locator("#msg")).toContainText("precisione circa 25 m");
    await ctx.close();
  });

  test("posizione fuori dal Ticino: messaggio e partenza invariata", async ({ browser }) => {
    const ctx = await browser.newContext({ geolocation: { latitude: 47.37, longitude: 8.54 }, permissions: ["geolocation"], serviceWorkers: "block" });
    const page = await ctx.newPage();
    await open(page);
    await page.locator("#gps").click();
    await expect(page.locator("#msg")).toContainText("Sei fuori dal Ticino");
    await expect(page.locator("#pname")).toHaveText("Bellinzona");
    await ctx.close();
  });

  test("permesso negato: messaggio chiaro", async ({ browser }) => {
    const ctx = await browser.newContext({ permissions: [], serviceWorkers: "block" });
    const page = await ctx.newPage();
    await open(page);
    await page.locator("#gps").click();
    await expect(page.locator("#msg")).toHaveClass(/err/);
    await expect(page.locator("#msg")).toContainText(/Permesso negato|non disponibile/);
    await ctx.close();
  });
});

test.describe("Carta", () => {
  test("toccare la carta in Ticino sposta la partenza", async ({ page }) => {
    await open(page);
    await settori(page, false); // dalla 0.62.0 con i settori accesi il tocco apre il settore: per spostare la partenza toccando si spengono
    await page.locator("#map").scrollIntoViewIfNeeded(); // dalla 0.59.0 la carta sta sotto i filtri anche sul computer
    const box = await page.locator("#map").boundingBox();
    await page.mouse.click(box.x + box.width / 2 - 40, box.y + box.height / 2 + 30);
    await expect(page.locator("#pname")).toHaveText(/Vicino a|Punto sulla carta/);
    await expect(page.locator("#msg")).toHaveText("Partenza spostata sulla carta.");
  });

  test("toccare la carta fuori dal Ticino non sposta la partenza", async ({ page }) => {
    await open(page);
    await page.locator("#map").scrollIntoViewIfNeeded(); // dalla 0.59.0 la carta sta sotto i filtri anche sul computer
    const box = await page.locator("#map").boundingBox();
    await page.mouse.click(box.x + box.width - 30, box.y + box.height / 2);
    await expect(page.locator("#msg")).toHaveText("Per ora l'app copre solo il Ticino.");
    await expect(page.locator("#pname")).toHaveText("Bellinzona");
  });

  test("il cambio di sfondo carica le tessere giuste e viene ricordato", async ({ page }) => {
    const { calls } = await open(page);
    await page.locator('#base button[data-b="foto"]').click();
    await expect(page.locator('#base button[data-b="foto"]')).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => calls.tiles.some(u => u.includes("ch.swisstopo.swissimage"))).toBe(true);
    await page.locator('#base button[data-b="grigia"]').click();
    await expect.poll(() => calls.tiles.some(u => u.includes("ch.swisstopo.pixelkarte-grau"))).toBe(true);
    await page.reload();
    await expect(page.locator('#base button[data-b="grigia"]')).toHaveAttribute("aria-pressed", "true");
  });

  test("senza tessere swisstopo mostra il disco radar di riserva", async ({ page }) => {
    const { errors } = await open(page, { tiles: false });
    await expect(page.locator("#fig")).toBeVisible({ timeout: 12000 });
    await expect(page.locator("#map")).toBeHidden();
    await expect(page.locator("#hint")).toContainText("non raggiungibile");
    await expect(page.locator("#s circle").first()).toBeAttached();
    expect(errors).toEqual([]);
  });

  test("senza Leaflet mostra subito il disco radar e l'app funziona", async ({ page }) => {
    const { errors } = await open(page, { leafletOk: false });
    await expect(page.locator("#fig")).toBeVisible();
    await page.locator('#pre button[data-v="10"]').click();
    await expect(page.locator("#s")).toContainText("raggio 10 km");
    expect(errors).toEqual([]);
  });
});

test.describe("Persistenza", () => {
  test("ricorda partenza e raggio dopo il ricaricamento", async ({ page }) => {
    await open(page);
    await page.locator("#q").fill("locarno");
    await page.locator("#sug button", { hasText: "Locarno" }).click();
    await page.locator('#pre button[data-v="30"]').click();
    await page.reload();
    await expect(page.locator("#pname")).toHaveText("Locarno");
    await expect(page.locator("#kmv")).toHaveText("30");
  });

  test("una posizione salvata fuori dal Ticino torna a Bellinzona", async ({ page }) => {
    await mockNet(page);
    await page.addInitScript(k => localStorage.setItem(k, JSON.stringify({ name: "Bologna", lat: 44.494, lon: 11.343, r: 100, src: "ricerca" })), KEY);
    await page.goto("/");
    await expect(page.locator("#pname")).toHaveText("Bellinzona");
    await expect(page.locator("#kmv")).toHaveText("60");
  });

  test("dati salvati corrotti non bloccano l'app", async ({ page }) => {
    const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    await mockNet(page);
    await page.addInitScript(k => localStorage.setItem(k, "{non json"), KEY);
    await page.goto("/");
    await expect(page.locator("#pname")).toHaveText("Bellinzona");
    expect(errors).toEqual([]);
  });
});

test.describe("Layout e accessibilità", () => {
  for (const w of [360, 400, 720, 1280]) {
    test(`nessuno scorrimento orizzontale a ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await open(page);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(sw).toBeLessThanOrEqual(w);
    });
  }

  test("sul telefono la carta viene dopo i comandi (ordine chiesto da DaDo, 0.22.1)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    const map = await page.locator(".sonar").boundingBox();
    const gps = await page.locator("#gps").boundingBox();
    expect(map.y).toBeGreaterThan(gps.y);
  });

  test("i comandi principali hanno aree di tocco di almeno 44 px", async ({ page }) => {
    await open(page);
    for (const sel of ["#gps", "#q", "#pre button", "#setc"]) {
      if (sel === "#setc") await page.locator("summary", { hasText: "Inserisci coordinate" }).click(); // 0.53.0: ora nella pagina ci sono altri riquadri da aprire
      const b = await page.locator(sel).first().boundingBox();
      expect(b.height, sel).toBeGreaterThanOrEqual(44);
    }
  });

  test("i campi hanno etichette e il testo dei campi è almeno 16 px", async ({ page }) => {
    await open(page);
    for (const id of ["q", "lat", "lon", "r"]) await expect(page.locator(`label[for="${id}"]`)).toHaveCount(1);
    const fs = await page.locator("#q").evaluate(e => parseFloat(getComputedStyle(e).fontSize));
    expect(fs).toBeGreaterThanOrEqual(16);
  });

  test("funziona in tema scuro", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    const { errors } = await open(page);
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(7, 28, 34)");
    expect(errors).toEqual([]);
  });
});

test.describe("PWA", () => {
  test("il manifest è valido e le icone esistono", async ({ request }) => {
    const m = await (await request.get("/manifest.webmanifest")).json();
    expect(m.name).toBe("Here Fishy!");
    expect(m.display).toBe("standalone");
    for (const i of m.icons) expect((await request.get("/" + i.src)).status()).toBe(200);
  });

  test("il nome della cache del service worker corrisponde alla versione", async ({ request }) => {
    const sw = await (await request.get("/sw.js")).text();
    const pkg = require("../package.json");
    expect(sw).toContain(`"herefishy-${pkg.version}"`);
  });

  test("il service worker si registra", async ({ browser }) => {
    const ctx = await browser.newContext({ serviceWorkers: "allow" });
    const page = await ctx.newPage();
    await mockNet(page);
    await page.goto("/");
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope).toContain("localhost");
    await ctx.close();
  });
});

test.describe("Acque nel raggio (0.3.0)", () => {
  const { WATERS, feat, poly } = require("./helpers");
  const names = sel => sel.locator(".lnk").evaluateAll(b => b.map(x => x.firstChild.textContent));

  test("elenca laghi e fiumi entro il raggio, ordinati per distanza, senza quelli lontani", async ({ page }) => {
    const { errors } = await open(page);
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    expect(await names(page.locator("#tl"))).toEqual(["Lago di Vogorno", "Lago Maggiore"]);
    expect(await names(page.locator("#tr"))).toEqual(["Ticino", "Moesa", "Verzasca"]);
    await expect(page.locator("#nl")).toHaveText("(2)");
    await expect(page.locator("#tl")).toContainText("1,68 km² · 470 m s.l.m. · profondità 204 m");
    await expect(page.locator("#tl")).toContainText("212,3 km²");
    expect(errors).toEqual([]);
  });

  test("scarica il Ticino a pagine con un riquadro fisso e non invia mai la posizione", async ({ browser }) => {
    const ctx = await browser.newContext({ geolocation: { latitude: 46.172, longitude: 9.006 }, permissions: ["geolocation"], serviceWorkers: "block" });
    const page = await ctx.newPage();
    const { calls } = await open(page);
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    expect(calls.identify.length).toBe(3);
    const rivers = calls.identify.filter(u => u.includes("gewaessernetz"));
    expect(rivers.map(u => new URL(u).searchParams.get("offset"))).toEqual(["0", "200"]);
    for (const u of calls.identify) expect(new URL(u).searchParams.get("geometry")).toBe("8.37,45.82,9.18,46.63");
    await page.locator("#gps").click();
    await page.locator('#pre button[data-v="50"]').click();
    await expect(page.locator("#wst")).toContainText("entro 50 km da Vicino a Giubiasco");
    expect(calls.identify.length).toBe(3);
    await ctx.close();
  });

  test("cambiare raggio aggiorna l'elenco", async ({ page }) => {
    await open(page);
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    await page.locator('#pre button[data-v="5"]').click();
    await expect(page.locator("#wst")).toHaveText("0 laghi e 1 fiumi entro 5 km da Bellinzona.");
    await expect(page.locator("#tl")).toContainText("Nessun lago entro 5 km.");
    await page.locator('#pre button[data-v="50"]').click();
    await expect(page.locator("#tl")).toContainText("Lago Ritom");
    await expect(page.locator("#tr")).toContainText("Maggia");
  });

  test("quota e profondità a zero non vengono mostrate", async ({ page }) => {
    await open(page);
    await page.locator('#pre button[data-v="50"]').click();
    const ritom = page.locator("#tl tr", { hasText: "Lago Ritom" });
    await expect(ritom).toContainText("1,49 km²");
    await expect(ritom).not.toContainText("s.l.m.");
    await expect(ritom).not.toContainText("profondità");
  });

  test("dentro un lago la distanza è 'qui'", async ({ page }) => {
    await open(page);
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click(); // 0.53.0: ora nella pagina ci sono altri riquadri da aprire
    await page.locator("#lat").fill("46.12");
    await page.locator("#lon").fill("8.80");
    await page.locator("#setc").click();
    await expect(page.locator("#tl tr", { hasText: "Lago Maggiore" })).toContainText("qui");
  });

  test("toccare un nome lo mostra sulla carta e ne dice distanza e direzione", async ({ page }) => {
    await open(page);
    await page.locator("#tl .lnk", { hasText: "Lago di Vogorno" }).click();
    await expect(page.locator("#msg")).toHaveText(/^Lago di Vogorno: \d+,\d km verso (N|NE|E|SE|S|SO|O|NO)\. Settore 93\.$/);
  });

  test("le acque nel raggio sono disegnate sulla carta", async ({ page }) => {
    await open(page);
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    await settori(page, false); // dalla 0.62.0 i settori sono accesi all'apertura: qui si contano solo le acque
    // cerchio del raggio + 2 laghi + 3 fiumi (Ticino in 3 tratti)
    await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(1 + 2 + 5);
  });

  test("servizio non raggiungibile: messaggio e Riprova", async ({ page }) => {
    const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    let fail = true;
    await mockNet(page);
    await page.route("**/api3.geo.admin.ch/**/identify**", r => fail ? r.fulfill({ status: 500, body: "x" }) : r.fallback());
    await page.goto("/");
    await avvia(page);
    await expect(page.locator("#wst")).toHaveText("Dati su laghi e fiumi non raggiungibili in questo momento.");
    await expect(page.locator("#wretry")).toBeVisible();
    fail = false;
    await page.locator("#wretry").click();
    await expect(page.locator("#wst")).toContainText("2 laghi e 3 fiumi");
    await expect(page.locator("#wretry")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("offline: messaggio chiaro", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "onLine", { get: () => false }));
    await open(page);
    await expect(page.locator("#wst")).toHaveText("Sei offline: i dati su laghi e fiumi servono la connessione.");
  });

  test("i nomi ricevuti sono trattati come testo", async ({ page }) => {
    const evil = { "ch.bafu.vec25-seen": [[feat(1, '<img src=x onerror="window.__y=1">Lago', poly(9.02, 46.19, 0.002))]], "ch.bafu.vec25-gewaessernetz_2000": [[]] };
    await open(page, { waters: evil });
    await expect(page.locator("#tl .lnk")).toContainText("<img");
    expect(await page.evaluate(() => window.__y)).toBeUndefined();
  });

  test("senza Leaflet l'elenco delle acque funziona", async ({ page }) => {
    const { errors } = await open(page, { leafletOk: false });
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#msg")).toContainText("Moesa:");
    expect(errors).toEqual([]);
  });
});

test.describe("Solo acque ticinesi (0.4.0)", () => {
  const names = sel => sel.locator(".lnk").evaluateAll(b => b.map(x => x.firstChild.textContent));

  test("esclude laghi e fiumi fuori dal Ticino e nelle enclavi", async ({ page }) => {
    const { calls } = await open(page);
    await page.locator('#pre button[data-v="50"]').click();
    await expect(page.locator("#wst")).toContainText("entro 50 km");
    const all = [...await names(page.locator("#tl")), ...await names(page.locator("#tr"))];
    expect(all).toEqual(expect.arrayContaining(["Lago Maggiore", "Lago Ritom", "Ticino", "Moesa", "Maggia"]));
    for (const n of ["Zervreilasee", "Calancasca", "Fiume enclave"]) expect(all).not.toContain(n);
    expect(calls.ti.length).toBe(1);
    // 0.72.0 (richiesta di DaDo): «Solo acque in territorio ticinese» è in «Come funziona», non più sotto l'elenco
  });

  test("confine non raggiungibile: messaggio e Riprova", async ({ page }) => {
    const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    let fail = true;
    await mockNet(page);
    await page.route("**/MapServer/ch.swisstopo.swissboundaries3d-kanton-flaeche.fill/**", r => fail ? r.fulfill({ status: 500, body: "x" }) : r.fallback());
    await page.goto("/");
    await avvia(page);
    await expect(page.locator("#wst")).toHaveText("Dati su laghi e fiumi non raggiungibili in questo momento.");
    fail = false;
    await page.locator("#wretry").click();
    await expect(page.locator("#wst")).toContainText("2 laghi e 3 fiumi");
    expect(errors).toEqual([]);
  });

  test("accetta partenze nel Ticino occidentale (oltre il vecchio limite 8,38°)", async ({ page }) => {
    await open(page);
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click(); // 0.53.0: ora nella pagina ci sono altri riquadri da aprire
    await page.locator("#lat").fill("46.45");
    await page.locator("#lon").fill("8.375");
    await page.locator("#setc").click();
    await expect(page.locator("#pname")).toHaveText("Punto personalizzato");
  });
});

test.describe("Dati dettagliati swissTLM3D (0.5.0)", () => {
  const names = sel => sel.locator(".lnk").evaluateAll(b => b.map(x => x.firstChild.textContent));
  const ln = (a, b) => [[a, b]];
  const TLM = {
    generato: "2026-12-11",
    acque: [
      { t: "corso", n: "Ticino | Le Tessin | Tessin", g: "CH0000560000", l: [[[9.00, 46.15], [9.01, 46.19]], [[9.01, 46.19], [9.00, 46.25]]] },
      { t: "corso", n: "Morobbia", g: "CH0000760000", l: ln([9.02, 46.17], [9.06, 46.16]) },
      { t: "corso", n: "Riale", g: "CH1", l: ln([9.03, 46.20], [9.035, 46.205]) },
      { t: "corso", n: "Riale", g: "CH2", l: ln([8.98, 46.21], [8.985, 46.215]) },
      { t: "lago", n: "Lago di Vogorno", g: "CH9668", l: ln([8.85, 46.23], [8.86, 46.23]) },
      { t: "lago", n: "Laghetto di Prova", g: "CH77", p: [[[[9.03, 46.25], [9.04, 46.25], [9.04, 46.26], [9.03, 46.26], [9.03, 46.25]]]] },
    ],
  };

  test("usa i corsi d'acqua swissTLM3D e aggiunge i laghi piccoli senza doppioni", async ({ page }) => {
    const { calls, errors } = await open(page, { tlm: TLM });
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    const rivers = await names(page.locator("#tr"));
    expect(rivers).toContain("Ticino");
    expect(rivers).toContain("Morobbia");
    expect(rivers).not.toContain("Moesa");                    // dati VEC25 non usati per i fiumi
    expect(rivers.filter(n => n === "Riale").length).toBe(2);  // due torrenti omonimi restano distinti
    expect(calls.identify.some(u => u.includes("gewaessernetz"))).toBe(false);
    const lakes = await names(page.locator("#tl"));
    expect(lakes).toEqual(expect.arrayContaining(["Lago di Vogorno", "Lago Maggiore", "Laghetto di Prova"]));
    expect(lakes.filter(n => n === "Lago di Vogorno").length).toBe(1);
    await expect(page.locator("#wsrc")).toHaveText(""); // 0.72.0: con i dati swissTLM3D nessuna nota, le fonti sono in «Come funziona»
    expect(errors).toEqual([]);
  });

  test("file assente o non valido: restano i dati UFAM VEC25", async ({ page }) => {
    await open(page, { tlm: "{rotto" });
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await expect(page.locator("#wsrc")).toContainText("mancano i laghetti più piccoli"); // 0.72.0: resta solo l'avviso sui dati ridotti
  });

  test("elenchi lunghi: i 15 più vicini e un pulsante per vederli tutti", async ({ page }) => {
    const many = { generato: "2026-12-11", acque: Array.from({ length: 22 }, (_, i) => ({ t: "corso", n: `Riale ${String(i + 1).padStart(2, "0")}`, g: "G" + i, l: ln([9.017 + i * 0.002, 46.20], [9.017 + i * 0.002, 46.201]) })) };
    await open(page, { tlm: many });
    await expect(page.locator("#tr .lnk")).toHaveCount(15);
    await page.locator("#tr .more").click();
    await expect(page.locator("#tr .lnk")).toHaveCount(22);
    await expect(page.locator("#tr .more")).toHaveText("Mostra solo i 15 più vicini");
    await page.locator("#tr .more").click();
    await expect(page.locator("#tr .lnk")).toHaveCount(15);
    await expect(page.locator("#tr .more")).toBeVisible();
    const b = await page.locator("#tr .more").boundingBox();
    expect(b.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe("Zone di protezione dal decreto (0.6.0)", () => {
  const fs = require("fs"), path = require("path");
  const D = require("../data/decreto-zone-protezione.json");

  test("il file del decreto riporta i punti testuali del PDF ufficiale, senza riscritture", async () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "data", "decreto-zone-protezione-2025-2030.txt"), "utf8").replace(/\s+/g, " ");
    const count = {};
    for (const p of D.punti) {
      count[p.id.replace(/-\d+$/, "")] = (count[p.id.replace(/-\d+$/, "")] || 0) + 1;
      // ogni frase del punto compare identica nel testo estratto (a parte gli a capo dell'impaginazione)
      for (const pezzo of p.testo.split(/(?<=[:,.;])\s/)) expect(src, p.id).toContain(pezzo.trim());
    }
    expect(count).toEqual({ art2: 32, "art3-cpv1": 4, "art3-cpv2": 8, "art4-cpv1": 2, "art4-cpv2": 3, art5: 8 });
    expect(D.validita).toBe("1° gennaio 2025 – 31 dicembre 2030");
  });

  test("segna i fiumi e i laghi nominati dal decreto", async ({ page }) => {
    const { errors } = await open(page);
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    await expect((await rg(page, "#tr", "Ticino")).locator(".rdo")).toContainText("Nominato in 5 punti del decreto"); await chiudi(page);
    await expect((await rg(page, "#tr", "Moesa")).locator(".rdo")).toContainText("Nominato in 1 punto del decreto"); await chiudi(page);
    await expect((await rg(page, "#tl", "Lago Maggiore")).locator(".rdo")).toContainText("Nominato in 6 punti del decreto"); await chiudi(page);
    await expect((await rg(page, "#tl", "Lago di Vogorno")).locator(".zp")).toHaveCount(0); await chiudi(page);
    await expect(page.locator("#zsrc")).toContainText("fanno stato le descrizioni ufficiali del decreto");
    await expect(page.locator("#zsrc a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    expect(errors).toEqual([]);
  });

  test("toccando un fiume mostra il testo ufficiale dei punti", async ({ page }) => {
    await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    const p = D.punti.find(x => x.id === "art2-11");
    await expect(page.locator("#zlist")).toContainText(p.testo);
    await expect(page.locator("#zlist")).toContainText("Pesca vietata · tutto l'anno");
    await expect(page.locator("#zlist")).toContainText("Art. 2, n. 11");
  });

  test("un lago senza punti nel decreto: nessuna promessa di pesca libera", async ({ page }) => {
    await open(page);
    await page.locator("#tl .lnk", { hasText: "Lago di Vogorno" }).click();
    await expect(page.locator("#zlist")).toContainText("il decreto non lo nomina");
    await expect(page.locator("#zlist")).toContainText("verifica sempre le normative di pesca in vigore");
  });

  test("zone temporanee: in vigore dal 1° aprile al 31 maggio", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-04-15T10:00:00"));
    await open(page);
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    const tmp = page.locator(".zi", { hasText: "Isole di Brissago" });
    await expect(tmp).toContainText("1° aprile - 31 maggio");
    await expect(tmp).toContainText("In vigore oggi");
    await page.clock.setFixedTime(new Date("2026-07-15T10:00:00"));
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator(".zi", { hasText: "Isole di Brissago" })).toContainText("Non in vigore oggi");
    await expect(page.locator(".zi", { hasText: "Foce fiume Maggia" })).toContainText("In vigore oggi");
  });

  test("dopo il 2030 avvisa che il decreto è scaduto", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2031-02-01T10:00:00"));
    await open(page);
    await expect(page.locator("#zsrc")).toContainText("Il decreto è scaduto");
  });

  test("decreto non disponibile: avviso prudente e nessun errore", async ({ page }) => {
    const { errors } = await open(page, { decreto: null });
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    await expect(page.locator("#zsrc")).toContainText("non è disponibile");
    await expect(page.locator("#tr")).not.toContainText("decreto");
    expect(errors).toEqual([]);
  });

  test("i testi del decreto sono trattati come testo", async ({ page }) => {
    const evil = { ...D, punti: [{ id: "x", art: 2, cpv: null, n: 1, tipo: "divieto", periodo: "tutto l'anno", lago: null, testo: '<img src=x onerror="window.__z=1">Fiume Moesa' }] };
    await open(page, { decreto: evil });
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#zlist")).toContainText("<img");
    expect(await page.evaluate(() => window.__z)).toBeUndefined();
  });
});

test.describe("Periodi di pesca per data (0.7.0)", () => {
  const fs = require("fs"), path = require("path");
  const P = require("../data/periodi-pesca.json");
  const names = sel => sel.locator(".lnk").evaluateAll(b => b.map(x => x.firstChild.textContent));
  const at = async (page, iso, opts = {}) => { await page.clock.setFixedTime(new Date(iso + "T10:00:00")); return open(page, { periodi: "reale", ...opts }); };

  test("il file dei periodi riporta i testi del regolamento ufficiale, senza riscritture", async () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "data", "regolamento-pesca-923.110.txt"), "utf8").replace(/\s+/g, " ");
    for (const l of Object.values(P.art24)) for (const pezzo of l.testo.split(/(?<=[:.;])\s/)) expect(src, "lett. " + l.lettera).toContain(pezzo.trim());
    for (const pezzo of P.temolo.testo.split(/(?<=[:,;])\s/)) expect(src).toContain(pezzo.trim());
    for (const lago of Object.values(P.laghi)) for (const s of lago.specie) {
      expect(src).toContain(s.specie.split(" ")[0]);
      if (s.periodo && s.periodo !== "nessuno") expect(src, s.specie).toContain(s.periodo.replace(/ al /, " al "));
    }
    expect(P.laghi.Verbano.specie).toHaveLength(17);
    expect(P.laghi.Ceresio.specie).toHaveLength(15);
    expect(P.laghi.Verbano.specie.find(s => s.specie === "Luccio")).toMatchObject({ periodo: "dal 15 marzo al 30 aprile", lunghezza_minima: "45 cm", inizio: { g: 15, m: 3 }, fine: { g: 30, m: 4 } });
    expect(P.art24.d).toMatchObject({ periodo: "dal 15 marzo all’ultima domenica di settembre", inizio: { g: 15, m: 3 }, fine: { domenica: -1, m: 9 } });
    expect(P.art24.c).toMatchObject({ inizio: { domenica: 1, m: 6 }, fine: { domenica: 2, m: 10 } });
    expect(P.fiumi.Tresa.specie.find(s => s.specie === "Trota")).toMatchObject({ periodo: "dal 30 settembre al 15 marzo" });
    expect(P.fiumi.Tresa.testo).toContain("La pesca è consentita tutto l’anno.");
  });

  test("a dicembre restano solo le acque aperte tutto l'anno, con le specie in divieto", async ({ page }) => {
    const { errors } = await at(page, "2026-12-11");
    await expect(page.locator("#wst")).toHaveText("1 laghi e 0 fiumi entro 20 km da Bellinzona. 4 acque chiuse oggi non sono in elenco.");
    expect(await names(page.locator("#tl"))).toEqual(["Lago Maggiore"]);
    await expect(page.locator("#tr")).toHaveText("Nessun fiume aperto oggi entro 20 km.");
    await expect((await rg(page, "#tl")).locator(".ps")).toHaveText("Aperto tutto l'anno. Specie in divieto oggi: Trota, Salmerino, Coregone lavarello, Coregone bondella; alcune specie sono sempre protette.");
    expect(errors).toEqual([]);
  });

  test("a luglio sono aperti fiumi e laghi", async ({ page }) => {
    await at(page, "2026-07-15");
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await expect((await rg(page, "#tr")).locator(".ps")).toHaveText("Pesca aperta: dal 15 marzo all’ultima domenica di settembre.");
    await chiudi(page);
    await expect((await rg(page, "#tl", "Vogorno")).locator(".ps")).toHaveText("Pesca aperta: dal 15 marzo all’ultima domenica di settembre.");
  });

  test("in aprile i fiumi restano con 'da verificare' e il lago mostra i divieti per specie", async ({ page }) => {
    await at(page, "2026-04-15");
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await expect((await rg(page, "#tr")).locator(".ps.dub")).toContainText("Da verificare");
    await chiudi(page);
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator("#plist tr.on")).toHaveCount(3);
    await expect(page.locator("#plist tr.on").first()).toContainText("Luccio (in divieto)");
    await expect(page.locator("#plist")).toContainText("I periodi di divieto iniziano e terminano alle ore 12.00");
    await expect(page.locator("#psrc a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
  });

  test("ultima domenica di settembre: aperto la domenica, chiuso il lunedì", async ({ page }) => {
    await at(page, "2026-09-27");
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await page.clock.setFixedTime(new Date("2026-09-28T10:00:00"));
    await page.locator("#oggi").click();
    await expect(page.locator("#wst")).toHaveText("1 laghi e 0 fiumi entro 20 km da Bellinzona. 4 acque chiuse oggi non sono in elenco.");
  });

  test("ottobre: Ticino e Moesa restano per la pesca del temolo, la Verzasca no", async ({ page }) => {
    await at(page, "2026-10-07");
    await expect(page.locator("#wst")).toContainText("2 acque chiuse oggi");
    expect(await names(page.locator("#tr"))).toEqual(["Ticino", "Moesa"]);
    await expect((await rg(page, "#tr")).locator(".ps")).toContainText("tranne la pesca del temolo con patente D3");
    await chiudi(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#plist")).toContainText("Art. 24 cpv. 2");
  });

  test("scegliere un altro giorno aggiorna l'elenco; Oggi torna alla data odierna", async ({ page }) => {
    await at(page, "2026-12-11");
    await expect(page.locator("#giorno")).toHaveValue("2026-12-11");
    await page.locator("#giorno").fill("2026-04-15");
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator(".zi", { hasText: "Isole di Brissago" })).toContainText("In vigore il 15 aprile 2026");
    await page.locator("#oggi").click();
    await expect(page.locator("#giorno")).toHaveValue("2026-12-11");
    await expect(page.locator("#wst")).toContainText("4 acque chiuse oggi");
  });

  test("lago senza quota nota: tolto solo se chiuso a ogni quota", async ({ page }) => {
    await at(page, "2026-04-15");
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click(); // 0.53.0: ora nella pagina ci sono altri riquadri da aprire
    await page.locator("#lat").fill("46.53");
    await page.locator("#lon").fill("8.69");
    await page.locator("#setc").click();
    await expect((await rg(page, "#tl", "Lago Ritom")).locator(".ps")).toHaveText("Da verificare: aperto se sotto i 1200 m di altitudine.");
    await chiudi(page);
    await page.locator("#giorno").fill("2026-11-15");
    await expect(page.locator("#tl")).not.toContainText("Lago Ritom");
  });

  test("fiume Tresa: aperto tutto l'anno con i suoi divieti per la trota", async ({ page }) => {
    const tlm = { generato: "2026-12-11", acque: [{ t: "corso", n: "Tresa", g: "T1", l: [[[9.02, 46.19], [9.03, 46.19]]] }, { t: "corso", n: "Morobbia", g: "M1", l: [[[9.02, 46.17], [9.06, 46.16]]] }] };
    await at(page, "2026-12-11", { tlm });
    await expect(page.locator("#wst")).toContainText("acque chiuse oggi");
    expect(await names(page.locator("#tr"))).toEqual(["Tresa"]);
    await expect((await rg(page, "#tr", "Tresa")).locator(".ps")).toContainText("Specie in divieto oggi: Trota");
  });

  test("periodi non disponibili: elenco completo e avviso prudente", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
    const { errors } = await open(page, { periodi: null });
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await expect(page.locator("#psrc")).toContainText("non sono disponibili");
    expect(errors).toEqual([]);
  });

  test("i testi dei periodi sono trattati come testo", async ({ page }) => {
    const evil = JSON.parse(JSON.stringify(P));
    evil.laghi.Verbano.specie[0].specie = '<img src=x onerror="window.__p=1">Trota';
    await at(page, "2026-12-11", { periodi: evil });
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator("#plist")).toContainText('<img src=x onerror="window.__p=1">Trota');
    expect(await page.evaluate(() => window.__p)).toBeUndefined();
  });
});

test.describe("Settore della patente per i laghi (0.8.0)", () => {
  const fs = require("fs"), path = require("path");
  const S = require("../data/settori-pesca.json");
  const cell = (page, nome) => page.locator("#tl tr", { hasText: nome }).locator("td").nth(2);
  const lago = (n, x, y, g) => ({ t: "lago", n, g, p: [[[[x, y], [x + 0.005, y], [x + 0.005, y + 0.005], [x, y + 0.005], [x, y]]]] });

  test("il file dei settori riporta la legenda della cartina ufficiale, senza riscritture", async () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "data", "cartina-pesca-ti.txt"), "utf8");
    expect(Object.keys(S.laghi_alpini)).toHaveLength(93);
    for (const [k, v] of Object.entries(S.laghi_alpini)) expect(src, k).toMatch(new RegExp("(^|\\s)" + k + " " + v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    for (const [k, v] of Object.entries({ ...S.laghi, ...S.settori_corsi_acqua })) expect(src, k).toContain(k + " " + v);
    expect(S.laghi).toEqual({ V: "Verbano", CN: "Ceresio Nord", CS: "Ceresio Sud", GA: "Golfo di Agno", T: "Fiume Tresa" });
    expect(Object.keys(S.settori_corsi_acqua)).toHaveLength(37);
    expect(S.laghi_alpini["20"]).toBe("Ritom");
    expect(S.laghi_alpini["93"]).toBe("Vogorno");
  });

  test("la tabella dei laghi mostra il settore al posto della direzione", async ({ page }) => {
    await open(page);
    await expect(page.locator("#tl").locator("xpath=..").locator("th").nth(2)).toHaveText("Settore");
    await expect(cell(page, "Lago Maggiore")).toHaveText("V");
    await expect(cell(page, "Lago di Vogorno")).toHaveText("93");
    await expect(page.locator("#tr").locator("xpath=..").locator("th").nth(2)).toHaveText("Settore");
    await expect(page.locator("#ssrc a")).toHaveAttribute("href", S.fonte);
    await expect(page.locator("#ssrc")).toHaveText("Verifica sempre le normative in vigore: la cartina della pesca (PDF) è solo indicativa per i divieti."); // 0.72.0: una riga sola
  });

  test("Ceresio, nomi doppi e laghi non in cartina", async ({ page }) => {
    const tlm = { generato: "2026-12-11", acque: [lago("Lago di Lugano", 9.03, 46.20, "L1"), lago("Lago di Froda", 9.04, 46.21, "F1"), lago("Laghetto di Prova", 9.05, 46.22, "P1"), lago("Lago Superiore", 9.06, 46.23, "S1"), lago("Lago di Isera", 9.02, 46.21, "I1")] };
    await open(page, { tlm });
    await expect(cell(page, "Lago di Lugano")).toHaveText("CN o CS o GA");
    await expect(cell(page, "Lago di Froda")).toHaveText("9 o 45");
    await expect(cell(page, "Laghetto di Prova")).toHaveText("–");
    await expect(cell(page, "Lago Superiore")).toHaveText("47");
    await expect(cell(page, "Lago di Isera")).toHaveText("11");
  });

  test("lago alpino con il nome della cartina (Ritom = 20)", async ({ page }) => {
    await open(page);
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click(); // 0.53.0: ora nella pagina ci sono altri riquadri da aprire
    await page.locator("#lat").fill("46.53");
    await page.locator("#lon").fill("8.69");
    await page.locator("#setc").click();
    await expect(cell(page, "Lago Ritom")).toHaveText("20");
  });

  test("settori non disponibili: trattino e avviso, nessun errore", async ({ page }) => {
    const { errors } = await open(page, { settori: null });
    await expect(cell(page, "Lago Maggiore")).toHaveText("–");
    await expect(page.locator("#ssrc")).toContainText("non sono disponibili");
    expect(errors).toEqual([]);
  });

  test("i testi dei settori sono trattati come testo", async ({ page }) => {
    const evil = JSON.parse(JSON.stringify(S));
    evil.laghi_alpini["93"] = 'Vogorno';
    evil.laghi.V = '<img src=x onerror="window.__s=1">';
    evil.avviso = '<img src=x onerror="window.__s=1">';
    await open(page, { settori: evil });
    expect(await page.evaluate(() => window.__s)).toBeUndefined();
    await page.goto("/come-funziona.html"); // 0.72.0: l'avviso della cartina si legge in «Come funziona»
    await expect(page.locator("#cart")).toContainText('<img src=x onerror="window.__s=1">');
    expect(await page.evaluate(() => window.__s)).toBeUndefined();
  });
});

test.describe("Livello e temperatura dalle stazioni UFAM (0.9.0)", () => {
  const ora = new Date("2026-12-11T16:00:00Z");
  const H = {
    stazioni: [
      { no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 },
      { no: "2068", name: "Riazzino", riverName: "Ticino", latitude: 46.163, longitude: 8.91 },
      { no: "2022", name: "Locarno", riverName: "Lago Maggiore", latitude: 46.164, longitude: 8.804 },
      { no: "2605", name: "Lavertezzo, Campiòi", riverName: "Verzasca", latitude: 46.249, longitude: 8.845 },
    ],
    live: [
      { stationNo: "2020", parameterName: "Q", timestamp: "2026-12-11T15:40:00Z", value: 16.5 },
      { stationNo: "2020", parameterName: "Q", timestamp: "2026-12-11T15:50:00Z", value: 17.064 },
      { stationNo: "2020", parameterName: "W", timestamp: "2026-12-11T15:50:00Z", value: 226.796 },
      { stationNo: "2068", parameterName: "WT", timestamp: "2026-12-11T15:50:00Z", value: 7.44 },
      { stationNo: "2022", parameterName: "W", timestamp: "2026-12-11T15:50:00Z", value: 192.557 },
    ],
    ore: [
      { parameterName: "Q", timestamp: "2026-12-11T10:00:00Z", value: 15.2 },
      { parameterName: "Q", timestamp: "2026-12-11T14:00:00Z", value: 21.4 },
      { parameterName: "W", timestamp: "2026-12-11T14:00:00Z", value: 226.8 },
    ],
    mesi: [
      { parameterName: "Q", timestamp: "2024-12-31T23:00:00Z", value: 30 },
      { parameterName: "Q", timestamp: "2025-12-31T23:00:00Z", value: 40 },
      { parameterName: "Q", timestamp: "2025-11-30T23:00:00Z", value: 99 },
    ],
  };
  const at = async (page, opts = {}) => { await page.clock.setFixedTime(ora); return open(page, { hydro: H, ...opts }); };

  test("mostra la stazione più vicina sullo stesso corso d'acqua con le ultime misure", async ({ page }) => {
    const { calls, errors } = await at(page);
    const ticino = page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".hs");
    await expect(ticino).toHaveText("Stazione UFAM Bellinzona: livello 226,80 m s.l.m. · portata 17,1 m³/s · ore 16:50");
    await expect(page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).locator(".hs")).toContainText("Stazione UFAM Locarno: livello 192,56 m s.l.m.");
    await expect(page.locator("#tl .lnk", { hasText: "Vogorno" }).locator(".hs")).toHaveCount(0);
    await expect(page.locator("#tr .lnk", { hasText: "Verzasca" }).locator(".hs")).toHaveCount(0);
    await expect(page.locator("#hsrc")).toHaveText(""); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    // privacy: alle richieste vanno solo il riquadro fisso del Ticino e i numeri delle stazioni
    for (const q of calls.hydro) { expect(q).not.toContain("46.192"); expect(q).not.toContain("9.017"); }
    expect(calls.hydro[0]).toContain("latitude:{_gte:45.82,_lte:46.63}");
    expect(errors).toEqual([]);
  });

  test("spostando la partenza cambia la stazione più vicina", async ({ page }) => {
    await at(page);
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click(); // 0.53.0: ora nella pagina ci sono altri riquadri da aprire
    await page.locator("#lat").fill("46.17");
    await page.locator("#lon").fill("8.92");
    await page.locator("#setc").click();
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".hs")).toHaveText("Stazione UFAM Riazzino: acqua 7,4 °C · ore 16:50");
  });

  test("toccando un'acqua mostra ultime 24 ore e media del mese", async ({ page }) => {
    await at(page);
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#hlist")).toContainText("stazione UFAM Bellinzona (n. 2020");
    const q = page.locator("#hlist tr", { hasText: "portata" });
    await expect(q).toContainText("17,1");
    await expect(q).toContainText("15,2 – 21,4");
    await expect(q).toContainText("35,0 (2024–2025)");
    await expect(page.locator("#hlist th").nth(3)).toHaveText("Media di dicembre");
  });

  test("acqua senza stazione: lo dice chiaramente", async ({ page }) => {
    await at(page);
    await page.locator("#tl .lnk", { hasText: "Vogorno" }).click();
    await expect(page.locator("#hlist")).toContainText("nessuna stazione di misura UFAM attiva su questo lago");
  });

  test("misura vecchia: viene segnalata", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-11T19:30:00Z"));
    await open(page, { hydro: { ...H, live: H.live.map(x => ({ ...x })) } });
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".hs")).toContainText("(dato non recente)");
  });

  test("servizio UFAM non raggiungibile: avviso e l'elenco resta", async ({ page }) => {
    const { errors } = await at(page, { hydro: null });
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await expect(page.locator("#hsrc")).toHaveText("Le misure delle stazioni UFAM non sono raggiungibili in questo momento.");
    await expect(page.locator(".hs")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  const HD = {
    fonte: "UFAM, Dati idrologici e previsioni (hydrodaten.admin.ch)", url: "https://www.hydrodaten.admin.ch/",
    avviso: "In caso di allerta fanno stato le indicazioni del bollettino dei pericoli naturali (www.naturgefahren.ch). Le previsioni sono risultati diretti dei modelli.",
    generato: "2026-12-11T16:20:00Z",
    stazioni: {
      "2020": { nome: "Bellinzona", acqua: "Ticino", ora: "11.12.2026 17:00",
        parametri: [{ p: "Q", nome: "Abfluss", unita: "m³/s", ultimo: 16, media24: 21, max24: 36, min24: 10 }, { p: "W", nome: "Wasserstand", unita: "m ü.M.", ultimo: 226.78, media24: 226.86, max24: 227.1, min24: 226.64 }, { p: "NTU", nome: "Trübung", unita: "NTU", ultimo: 1, media24: 1, max24: 2, min24: 1 }],
        pericolo: { p: "Q", nome: "Abfluss", unita: "m³/s", soglie: [{ livello: 5, testo: "> 1800" }, { livello: 4, testo: "1450 - 1800" }, { livello: 3, testo: "1100 - 1450" }, { livello: 2, testo: "700 - 1100" }, { livello: 1, testo: "< 700" }] },
        previsioni: { Q: { p: "Q", giorni: [{ data: "2026-12-12", mediana_min: 14.6, mediana_max: 20.8, min: 14.4, max: 21 }] }, W: { p: "W", giorni: [{ data: "2026-12-12", mediana_min: 226.74, mediana_max: 226.87, min: 226.74, max: 226.87 }] } } },
    },
  };

  test("hydrodaten: torbidità nell'elenco, pericolo e previsione nel dettaglio", async ({ page }) => {
    const { errors } = await at(page, { hd: HD });
    const ticino = page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".hs");
    await expect(ticino).toContainText("· torbidità 1 NTU");
    await expect(ticino).not.toContainText("pericolo");
    await expect(page.locator("#hsrc")).toHaveText(""); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#hlist")).toContainText("Altre misure (hydrodaten, 11.12.2026 17:00): torbidità 1 NTU (media 24 ore 1)");
    await expect(page.locator("#hlist")).toContainText("Pericolo piena: livello 1 su 5");
    await expect(page.locator("#hlist")).toContainText("1: < 700");
    const pr = page.locator("#hlist tr", { hasText: "dic" }).first();
    await expect(page.locator("#hlist th", { hasText: "Previsione portata" })).toHaveCount(1);
    await expect(pr).toContainText("14,6 – 20,8");
    await expect(page.locator("#hlist")).toContainText("naturgefahren.ch");
    expect(errors).toEqual([]);
  });

  test("hydrodaten: livello di pericolo 2 o più compare già nell'elenco", async ({ page }) => {
    const hd = JSON.parse(JSON.stringify(HD));
    hd.stazioni["2020"].parametri[0].ultimo = 750;
    await at(page, { hd });
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".hs")).toContainText("pericolo piena 2 su 5");
  });

  test("hydrodaten assente: restano le misure UFAM", async ({ page }) => {
    const { errors } = await at(page, { hd: null });
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".hs")).toHaveText("Stazione UFAM Bellinzona: livello 226,80 m s.l.m. · portata 17,1 m³/s · ore 16:50");
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#hlist tr", { hasText: "portata" })).toContainText("35,0 (2024–2025)");
    await expect(page.locator("#hlist")).not.toContainText("Pericolo piena");
    expect(errors).toEqual([]);
  });

  test("i nomi delle stazioni sono trattati come testo", async ({ page }) => {
    const evil = { ...H, stazioni: [{ ...H.stazioni[0], name: '<img src=x onerror="window.__h=1">' }] };
    await at(page, { hydro: evil });
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".hs")).toContainText('<img src=x onerror="window.__h=1">');
    expect(await page.evaluate(() => window.__h)).toBeUndefined();
  });
});

test.describe("Filtro per specie (0.10.0)", () => {
  const fs = require("fs"), path = require("path");
  const S = require("../data/specie-pesca.json");
  const names = sel => sel.locator(".lnk").evaluateAll(b => b.map(x => x.firstChild.textContent));
  const at = async (page, iso, opts = {}) => { await page.clock.setFixedTime(new Date(iso + "T10:00:00")); return open(page, { periodi: "reale", ...opts }); };
  const pesce = (page, n) => page.locator("#specie").selectOption(n);

  test("il file delle specie riporta i testi delle Normative ufficiali, senza riscritture", async () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "data", "normative-pesca-ti.txt"), "utf8").replace(/\s+/g, " ");
    expect(S.art22).toHaveLength(14);
    for (const r of S.art22) {
      expect(src, r.specie).toContain(r.specie);
      if (r.misura) expect(src, r.specie).toContain(r.specie + " " + r.misura);
      if (r.nota) expect(src, r.specie).toContain(r.nota);
    }
    for (const c of S.catture) expect(src, "cpv " + c.cpv).toContain(c.testo);
    expect(src).toContain(S.catture_laghi);
    expect(S.art22.find(r => r.specie === "anguilla")).toMatchObject({ protetta: "ovunque" });
    expect(S.art22.find(r => r.specie === "trota marmorata")).toMatchObject({ protetta: "corsi" });
    expect(S.fonte).toMatch(/^https:\/\/www4\.ti\.ch\//);
  });

  test("campo con etichetta, 'Tutti i pesci' di partenza, niente specie protette ovunque", async ({ page }) => {
    const { errors } = await at(page, "2026-07-15");
    await expect(page.getByLabel("Specie")).toBeEnabled();
    await expect(page.locator("#specie")).toHaveValue("");
    const opts = await page.locator("#specie option").allTextContents();
    expect(opts[0]).toBe("Tutti i pesci");
    expect(opts).toContain("Trota fario");
    expect(opts).toContain("Luccio");
    expect(opts).toContain("Trota marmorata");
    expect(opts.map(o => o.toLowerCase())).not.toContain("anguilla");
    expect(opts).not.toContain("Gambero indigeno");
    await expect(page.locator("#spsrc")).toHaveText("Il filtro segue le regole di pesca: dice dove una specie si può pescare, non se è presente in quell'acqua.");
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    expect(errors).toEqual([]);
  });

  test("trota marmorata: protetta nei corsi d'acqua, i fiumi escono dall'elenco", async ({ page }) => {
    await at(page, "2026-07-15");
    await pesce(page, "Trota marmorata");
    await expect(page.locator("#wst")).toHaveText('2 laghi e 0 fiumi entro 20 km da Bellinzona. Filtro "Trota marmorata": 3 acque tolte perché le regole non la ammettono o è in divieto.');
    await pesce(page, "");
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
  });

  test("luccio in aprile: il Lago Maggiore è in divieto, il resto mostra la misura minima", async ({ page }) => {
    await at(page, "2026-04-15");
    await pesce(page, "Luccio");
    await expect(page.locator("#wst")).toContainText("1 laghi e 3 fiumi");
    await expect.poll(() => names(page.locator("#tl"))).toEqual(["Lago di Vogorno"]);
    await expect((await rg(page, "#tl")).locator(".sp")).toHaveText("Luccio: misura minima cm 45");
    await chiudi(page);
    await page.locator("#giorno").fill("2026-07-15");
    await expect(page.locator("#wst")).toContainText("2 laghi e 3 fiumi");
    await expect((await rg(page, "#tl", "Lago Maggiore")).locator(".sp")).toHaveText("Luccio: misura minima 45 cm");
  });

  test("ottobre: il temolo resta solo dove è ammesso, la trota fario no", async ({ page }) => {
    await at(page, "2026-10-07");
    await pesce(page, "Temolo");
    await expect.poll(() => names(page.locator("#tr"))).toEqual(["Ticino", "Moesa"]);
    await expect(page.locator("#tl .lnk")).toHaveCount(0);
    await pesce(page, "Trota fario");
    await expect(page.locator("#tr .lnk")).toHaveCount(0);
  });

  test("temolo in luglio: nessuna acqua, perché è ammesso solo dal 1° ottobre al 30 novembre", async ({ page }) => {
    await at(page, "2026-07-15");
    await pesce(page, "Temolo");
    await expect(page.locator("#tr .lnk")).toHaveCount(0);
    await expect(page.locator("#tl .lnk")).toHaveCount(0);
  });

  test("specie senza misura nell'art. 22: l'acqua resta, con 'da verificare'", async ({ page }) => {
    await at(page, "2026-07-15");
    await pesce(page, "Tinca");
    await expect(page.locator("#wst")).toContainText("2 laghi e 3 fiumi");
    await expect((await rg(page, "#tr")).locator(".sp")).toHaveText("Tinca: nessuna misura minima nell'art. 22, da verificare.");
  });

  test("dettaglio: misure e catture massime dal testo ufficiale", async ({ page }) => {
    await at(page, "2026-07-15");
    await pesce(page, "Trota fario");
    await expect((await rg(page, "#tr", "Ticino")).locator(".sp")).toHaveText("Trota fario: misura minima cm 30, cm 26 o cm 24 secondo l'acqua (vedi dettaglio)");
    await chiudi(page);
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    const zi = page.locator(".zi", { hasText: "lunghezze minime" });
    await expect(zi).toContainText("trota fario: cm 30 fiume Ticino da Personico");
    await expect(page.locator(".zi", { hasText: "Catture massime" })).toContainText("Art. 22 cpv. 3:");
    await expect(page.locator(".zi", { hasText: "Catture massime" })).toContainText("Art. 22 cpv. 4:");
    await expect(page.locator(".zi", { hasText: "Catture massime" })).not.toContainText("cpv. 5");
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator(".zi", { hasText: "Catture massime" })).toContainText(S.catture_laghi.slice(0, 40));
  });

  test("file delle specie assente: campo disattivato con avviso, l'elenco resta", async ({ page }) => {
    const { errors } = await at(page, "2026-07-15", { specie: null, periodi: null });
    await expect(page.locator("#specie")).toBeDisabled();
    await expect(page.locator("#spsrc")).toHaveText("L'elenco delle specie non è disponibile in questo momento.");
    await expect(page.locator("#wst")).toContainText("2 laghi e 3 fiumi");
    expect(errors).toEqual([]);
  });

  test("i nomi delle specie sono trattati come testo", async ({ page }) => {
    const evil = { ...S, art22: [{ specie: '<img src=x onerror="window.__x=1">', misura: "cm 1", nota: "<b>x</b>" }] };
    await at(page, "2026-07-15", { specie: evil, periodi: null });
    await page.locator("#specie").selectOption({ index: 1 });
    await expect((await rg(page, "#tr")).locator(".sp")).toContainText("<img");
    expect(await page.locator("#rdlg img").count()).toBe(0);
    await chiudi(page);
    await page.locator("#tr .lnk").first().click();
    expect(await page.locator("#tl img, #tr img, #plist img, #specie img").count()).toBe(0);
    expect(await page.evaluate(() => window.__x)).toBeUndefined();
  });
});

test.describe("Temperatura dell'acqua per specie (0.11.0)", () => {
  const fs = require("fs"), path = require("path");
  const T = require("../data/temperature-specie.json");
  const H = wt => ({
    stazioni: [{ no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 }],
    live: wt === null ? [{ stationNo: "2020", parameterName: "Q", timestamp: "2026-07-15T07:50:00Z", value: 17 }]
      : [{ stationNo: "2020", parameterName: "WT", timestamp: "2026-07-15T07:50:00Z", value: wt }],
    ore: [], mesi: [],
  });
  const at = async (page, wt, opts = {}) => { await page.clock.setFixedTime(new Date("2026-07-15T10:00:00")); return open(page, { periodi: "reale", hydro: H(wt), ...opts }); };
  const pesce = (page, n) => page.locator("#specie").selectOption(n);
  const tc = page => page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".tc");

  test("le citazioni e le soglie corrispondono ai testi delle fonti", async () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "data", "temperature-fonti.txt"), "utf8").replace(/[-­]\s*\n\s*/g, "").replace(/\s+/g, " ");
    expect(src).toContain(T.fonti.bafu.citazione);
    expect(src).toContain(T.fonti.ucp.citazione);
    expect(src).toMatch(/SHA-256 del PDF: [0-9a-f]{64}/);
    const g = T.gruppi.find(x => x.fonte === "bafu");
    expect(T.fonti.bafu.citazione).toContain(`ab ca. ${g.stress} °C`);
    expect(T.fonti.bafu.citazione).toContain(`über ${g.letale} °C`);
    expect(T.gruppi.filter(x => x.fonte === "st").map(x => [x.nomi[0], ...x.ottimo, x.max])).toEqual([
      ["luccio", 10, 24, 31], ["pesce persico", 16, 27, 33], ["lucioperca", 27, 30, 35], ["barbo", 10, 24, 32]]);
  });

  test("trota fario: oltre 25 °C sconsigliato", async ({ page }) => {
    const { errors } = await at(page, 26);
    await pesce(page, "Trota fario");
    await expect(tc(page)).toHaveText("Sconsigliato: acqua a 26,0 °C, sopra i 25 °C può essere mortale per trota fario.");
    await expect(tc(page)).toHaveClass(/\bno\b/);
    expect(errors).toEqual([]);
  });

  test("trota fario: da 18 a 25 °C 'meglio evitare', sotto 18 °C nessun allarme", async ({ page }) => {
    await at(page, 18);
    await pesce(page, "Trota fario");
    await expect(tc(page)).toHaveText("Meglio evitare: acqua a 18,0 °C, da circa 18 °C il pesce mostra segni di stress.");
  });

  test("trota fario a 25 °C esatti: ancora 'meglio evitare'", async ({ page }) => {
    await at(page, 25);
    await pesce(page, "Trota fario");
    await expect(tc(page)).toContainText("Meglio evitare");
  });

  test("trota fario sotto 18 °C", async ({ page }) => {
    await at(page, 12.34);
    await pesce(page, "Trota fario");
    await expect(tc(page)).toHaveText("Acqua a 12,3 °C: sotto la soglia di stress (18 °C).");
  });

  test("luccio: freddo, ottimale, caldo e oltre il limite", async ({ page }) => {
    for (const [v, txt] of [
      [8, "Acqua a 8,0 °C, più fredda dell'intervallo ottimale (10–24 °C): il pesce può essere poco attivo."],
      [15, "Acqua a 15,0 °C: nell'intervallo ottimale (10–24 °C)."],
      [30, "Meglio evitare: acqua a 30,0 °C, più calda dell'intervallo ottimale (10–24 °C)."],
      [32, "Sconsigliato: acqua a 32,0 °C, sopra il limite di resistenza (31 °C)."],
    ]) {
      await at(page, v);
      await pesce(page, "Luccio");
      await expect(tc(page)).toHaveText(txt);
    }
  });

  test("dettaglio: citazione della fonte con traduzione e link", async ({ page }) => {
    await at(page, 20);
    await pesce(page, "Trota fario");
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    const zi = page.locator(".zi", { hasText: "Temperatura dell'acqua" });
    await expect(zi).toContainText(T.fonti.bafu.citazione);
    await expect(zi).toContainText(T.fonti.bafu.traduzione);
    await expect(zi.locator("a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await expect(zi).not.toContainText("a proposito della trota");
  });

  test("dettaglio del caso freddo: cita l'Ufficio caccia e pesca", async ({ page }) => {
    await at(page, 8);
    await pesce(page, "Luccio");
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    const zi = page.locator(".zi", { hasText: "Temperatura dell'acqua" });
    await expect(zi).toContainText(T.fonti.ucp.citazione);
    await expect(zi).toContainText(T.fonti.st.nota);
    await expect(zi.locator("a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
  });

  test("nessun consiglio senza specie, per specie senza soglie, senza temperatura o per un altro giorno", async ({ page }) => {
    await at(page, 26);
    await expect(page.locator(".tc")).toHaveCount(0);
    await pesce(page, "Tinca");
    await expect(page.locator("#wst")).toContainText("Filtro");
    await expect(page.locator(".tc")).toHaveCount(0);
    await pesce(page, "Trota fario");
    await expect(tc(page)).toHaveCount(1);
    await page.locator("#giorno").fill("2026-07-16");
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await expect(page.locator(".tc")).toHaveCount(0);
    await at(page, null);
    await pesce(page, "Trota fario");
    await expect(page.locator("#wst")).toContainText("Filtro");
    await expect(page.locator(".tc")).toHaveCount(0);
  });

  test("file delle temperature assente: nessun consiglio e nessun errore", async ({ page }) => {
    await page.route("**/data/temperature-specie.json", r => r.fulfill({ status: 404, body: "" }));
    const { errors } = await at(page, 26);
    await pesce(page, "Trota fario");
    await expect(page.locator("#wst")).toContainText("Filtro");
    await expect(page.locator(".tc")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("Luce e attività della trota (0.12.0)", () => {
  const fs = require("fs"), path = require("path");
  const A = require("../data/attivita-specie.json");
  const H = wt => ({
    stazioni: [{ no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 }],
    live: [{ stationNo: "2020", parameterName: "WT", timestamp: "2026-07-15T07:50:00Z", value: wt }], ore: [], mesi: [],
  });
  const at = async (page, iso, opts = {}) => { await page.clock.setFixedTime(new Date(iso + "T10:00:00")); return open(page, { periodi: "reale", ...opts }); };
  const pesce = (page, n) => page.locator("#specie").selectOption(n);
  const ta = page => page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".ta");

  test("le citazioni corrispondono al testo dello studio", async () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "data", "attivita-fonti.txt"), "utf8").replace(/\s+/g, " ");
    expect(src).toMatch(/SHA-256 del PDF: [0-9a-f]{64}/);
    expect(src).toContain(A.citazione_crepuscolo);
    expect(src).toContain("±1 h v. the times of sunrise and sunset");
    expect(src).toContain("(1.6–17.2 ◦ C)");
    for (const f of A.fasce) expect(src, f.testo).toContain(f.citazione.replace(/\s+/g, " "));
    expect(A.fasce.map(f => [f.da, f.fino_a])).toEqual([[undefined, 4], [4, 8], [8, 12], [12, 17.2]]);
  });

  // Valori di riferimento: libreria astral (Python), Bellinzona 46.192 N 9.017 E, arrotondati al minuto.
  for (const [iso, alba, tram] of [["2026-12-11", "07:57", "16:38"], ["2026-06-21", "05:33", "21:19"], ["2026-03-29", "07:10", "19:48"], ["2026-10-25", "06:55", "17:20"]]) {
    test(`alba e tramonto a Bellinzona il ${iso} (±2 minuti, anche col cambio d'ora)`, async ({ page }) => {
      await at(page, iso);
      const t = await page.locator("#luce b").textContent();
      const m = t.match(/^Alba (\d\d):(\d\d) · tramonto (\d\d):(\d\d)$/);
      expect(m, t).not.toBeNull();
      const min = (h, mm) => +h * 60 + +mm, ref = s => min(...s.split(":"));
      expect(Math.abs(min(m[1], m[2]) - ref(alba))).toBeLessThanOrEqual(2);
      expect(Math.abs(min(m[3], m[4]) - ref(tram))).toBeLessThanOrEqual(2);
    });
  }

  test("la luce segue il giorno scelto e il punto di partenza", async ({ page }) => {
    const { errors } = await at(page, "2026-12-11");
    await expect(page.locator("#luce")).toContainText("a Bellinzona, oggi.");
    const prima = await page.locator("#luce b").textContent();
    await page.locator("#giorno").fill("2026-06-21");
    await expect(page.locator("#luce")).toContainText("il 21 giugno 2026");
    expect(await page.locator("#luce b").textContent()).not.toBe(prima);
    await expect(page.locator("#luce")).not.toContainText("orizzonte libero"); // 0.72.0 (richiesta di DaDo): la nota è in «Come funziona»
    expect(errors).toEqual([]);
  });

  test("trota fario: finestre di alba e crepuscolo (±1 ora) con la fonte", async ({ page }) => {
    await at(page, "2026-07-15");
    await expect(page.locator("#luce .ta")).toHaveCount(0);
    await pesce(page, "Trota fario");
    await expect(page.locator("#luce .ta")).toContainText("Trota fario: più attiva al crepuscolo in tutte le stagioni");
    const t = await page.locator("#luce b").textContent(), m = t.match(/tramonto (\d\d):(\d\d)/);
    const prima = `${String(+m[1] - 1).padStart(2, "0")}:${m[2]}`, dopo = `${String(+m[1] + 1).padStart(2, "0")}:${m[2]}`;
    await expect(page.locator("#luce .ta")).toContainText(`circa dalle ${prima} alle ${dopo}`);
    await expect(page.locator("#luce .ta")).not.toContainText("Ovidio"); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await pesce(page, "Luccio");
    await expect(page.locator("#luce .ta")).toHaveCount(0);
  });

  for (const [v, txt] of [[3, "attiva meno del 10% del tempo, soprattutto al crepuscolo"], [4, "attiva soprattutto al crepuscolo"], [10, "attiva circa il 28% del tempo, all'alba e al crepuscolo"], [12, "attiva oltre il 40% del tempo, soprattutto al crepuscolo e di notte"], [17.2, "attiva oltre il 40% del tempo"]]) {
    test(`trota fario con l'acqua a ${v} °C`, async ({ page }) => {
      await at(page, "2026-07-15", { hydro: H(v) });
      await pesce(page, "Trota fario");
      await expect(ta(page)).toContainText(txt);
    });
  }

  test("fuori dall'intervallo studiato, per altre specie o altri giorni: nessuna frase sull'attività", async ({ page }) => {
    await at(page, "2026-07-15", { hydro: H(17.3) });
    await pesce(page, "Trota fario");
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".tc")).toBeVisible();
    await expect(ta(page)).toHaveCount(0);
    await at(page, "2026-07-15", { hydro: H(10) });
    await pesce(page, "Trota lacustre");
    await expect(page.locator("#wst")).toContainText("Filtro");
    await expect(ta(page)).toHaveCount(0);
    await pesce(page, "Trota fario");
    await expect(ta(page)).toHaveCount(1);
    await page.locator("#giorno").fill("2026-07-16");
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await expect(ta(page)).toHaveCount(0);
  });

  test("dettaglio: citazione dello studio e avvertenza", async ({ page }) => {
    await at(page, "2026-07-15", { hydro: H(10) });
    await pesce(page, "Trota fario");
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    const zi = page.locator(".zi", { hasText: "Attività della trota fario" });
    await expect(zi).toContainText("Con l'acqua a 10,0 °C: attiva circa il 28% del tempo");
    await expect(zi).toContainText(A.fasce[2].citazione);
    await expect(zi).toContainText("non quante catture si fanno");
    await expect(zi.locator("a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
  });

  test("file dell'attività assente: restano alba e tramonto, nessun errore", async ({ page }) => {
    await page.route("**/data/attivita-specie.json", r => r.fulfill({ status: 404, body: "" }));
    const { errors } = await at(page, "2026-07-15", { hydro: H(10) });
    await pesce(page, "Trota fario");
    await expect(page.locator("#luce b")).toContainText("Alba");
    await expect(page.locator(".ta")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("Meteo MeteoSvizzera vicino all'acqua (0.13.0)", () => {
  const fs = require("fs"), path = require("path");
  const MSJ = require("../data/meteo-stazioni-ti.json");
  const { stazioni } = require("../scripts/build-meteo.js");
  const H = "station_abbr;reference_timestamp;tre200s0;ure200s0;pp0qffs0;fu3010z0;fu3010z1;dkl010z0;rre150z0;sre000z0";
  // Righe ogni 10 minuti dalle 12:00 alle 15:00 UTC; ultima misura 15:00 UTC = 16:00 in Ticino d'inverno.
  const csv = (id, f = {}) => {
    const r = [H];
    for (let m = 0; m <= 180; m += 10) {
      const hh = String(12 + Math.floor(m / 60)).padStart(2, "0"), mm = String(m % 60).padStart(2, "0");
      const ult = m === 180, ora = m > 120;
      r.push([id, `11.12.2026 ${hh}:${mm}`, ult ? (f.t ?? "6.4") : "5", "80", m === 0 ? "1015.2" : ult ? (f.p ?? "1012.7") : "1014", ult ? (f.v ?? "12.3") : "5", ult ? "25.9" : "9", ult ? "315" : "200", ora ? (f.r ?? "0.2") : "0", ora ? "10" : "0"].join(";"));
    }
    return r.join("\n") + "\n";
  };
  const tutte = f => Object.fromEntries(MSJ.stazioni.map(s => [s.id, csv(s.id, f)]));
  const at = async (page, opts = {}) => { await page.clock.setFixedTime(new Date("2026-12-11T16:05:00+01:00")); return open(page, { meteo: tutte(), ...opts }); };
  const mt = (page, n) => page.locator("#tr .lnk", { hasText: n }).locator(".mt");

  test("l'elenco delle stazioni viene dai metadati ufficiali MeteoSvizzera", async () => {
    const meta = fs.readFileSync(path.join(__dirname, "..", "data", "meteo-stazioni-meta.csv"), "latin1");
    expect(stazioni(meta)).toEqual(MSJ.stazioni);
    const ids = MSJ.stazioni.map(s => s.id);
    for (const id of ["LUG", "MAG", "OTL", "BIA", "CEV", "SBO", "PIO", "GRO"]) expect(ids).toContain(id);
    expect(MSJ.stazioni.find(s => s.id === "LUG")).toMatchObject({ nome: "Lugano", quota: 273, cantone: "TI" });
    for (const s of MSJ.stazioni) { expect(s.lat).toBeGreaterThanOrEqual(45.82); expect(s.lat).toBeLessThanOrEqual(46.63); expect(s.lon).toBeGreaterThanOrEqual(8.37); expect(s.lon).toBeLessThanOrEqual(9.18); }
  });

  test("sotto ogni acqua la stazione più vicina con aria, vento e pressione", async ({ page }) => {
    const { calls, errors } = await at(page);
    await expect(mt(page, "Ticino")).toHaveText(/^Meteo .+ \(\d[\d']* m\): aria 6,4 °C · vento 12 km\/h da NO, raffiche 26 km\/h · pressione 1012,7 hPa \(−2,5 in 3 ore\) · ore 16:00$/);
    await expect(page.locator("#msrc")).toHaveText(""); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    // privacy e fair use: solo i file delle stazioni usate, nessuna coordinata nelle richieste
    expect(calls.meteo.length).toBeGreaterThan(0);
    expect(calls.meteo.length).toBeLessThanOrEqual(MSJ.stazioni.length);
    for (const u of calls.meteo) { expect(u).toMatch(/^https:\/\/data\.geo\.admin\.ch\/ch\.meteoschweiz\.ogd-smn\/[a-z]+\/ogd-smn_[a-z]+_t_now\.csv$/); expect(u).not.toContain("46.19"); }
    expect(errors).toEqual([]);
  });

  test("ogni acqua usa la stazione più vicina al proprio punto e il dettaglio lo dice", async ({ page }) => {
    await at(page);
    // Ticino a 0,6 km da Bellinzona: la stazione più vicina è Magadino / Cadenazzo (8 km), non Grono o Biasca.
    await expect(mt(page, "Ticino")).toContainText("Meteo Magadino / Cadenazzo (203 m)");
    // La Moesa (6,9 km a nord, verso la Mesolcina): stazione di Grono, più vicina all'acqua che alla partenza.
    await expect(mt(page, "Moesa")).toContainText("Meteo Grono (324 m)");
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(page.locator("#mlist")).toContainText("Verzasca: stazione MeteoSvizzera");
    await expect(page.locator("#mlist")).toContainText("dal punto dell'acqua più vicino alla partenza");
  });

  test("dettaglio: pioggia e sole dell'ultima ora, umidità, nota sulla pressione e link", async ({ page }) => {
    await at(page);
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    const box = page.locator("#mlist");
    await expect(box).toContainText("pioggia nell'ultima ora 1,2 mm · sole nell'ultima ora 60 min · umidità 80%");
    await expect(box).not.toContainText("non la usiamo nei consigli"); // 0.75.0: la nota sulla pressione è in «Come funziona»
    await expect(box.locator("a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
  });

  test("calma di vento: niente direzione; valori mancanti: si saltano", async ({ page }) => {
    await at(page, { meteo: tutte({ v: "0", t: "" }) });
    await expect(mt(page, "Ticino")).toHaveText(/: vento 0 km\/h, raffiche 26 km\/h · pressione/);
  });

  test("stazione che non misura tutto (colonne mancanti): si mostra solo quello che c'è, senza errori", async ({ page }) => {
    const ridotto = "station_abbr;reference_timestamp;tre200s0;pp0qffs0\n" + MSJ.stazioni.map(s => s.id).map(id => id + ";11.12.2026 15:00;6.4;1012.7").join("\n");
    const meteo = Object.fromEntries(MSJ.stazioni.map(s => [s.id, ridotto.split("\n").filter((r, i) => i === 0 || r.startsWith(s.id + ";")).join("\n")]));
    const { errors } = await at(page, { meteo });
    await expect(mt(page, "Ticino")).toHaveText("Meteo Magadino / Cadenazzo (203 m): aria 6,4 °C · pressione 1012,7 hPa · ore 16:00");
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#mlist")).toContainText("Misure delle ore 16:00: aria 6,4 °C · pressione 1012,7 hPa.");
    expect(errors).toEqual([]);
  });

  test("dato vecchio di più di 2 ore: segnalato", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-11T19:30:00+01:00"));
    await open(page, { meteo: tutte() });
    await expect(mt(page, "Ticino")).toContainText("ore 16:00 (dato non recente)");
  });

  test("MeteoSvizzera non raggiungibile: avviso, l'elenco resta", async ({ page }) => {
    const { errors } = await at(page, { meteo: null });
    await expect(page.locator("#msrc")).toHaveText("Il meteo delle stazioni MeteoSvizzera non è raggiungibile in questo momento.");
    await expect(page.locator("#tr .lnk").first()).toBeVisible();
    await expect(page.locator(".mt")).toHaveCount(0);
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#mlist")).toContainText("Misure non disponibili in questo momento.");
    expect(errors).toEqual([]);
  });

  test("elenco delle stazioni assente: avviso e nessuna richiesta", async ({ page }) => {
    await page.route("**/data/meteo-stazioni-ti.json", r => r.fulfill({ status: 404, body: "" }));
    const { calls, errors } = await at(page);
    await expect(page.locator("#msrc")).toHaveText("L'elenco delle stazioni meteo non è disponibile in questo momento.");
    await expect(page.locator("#tr .lnk").first()).toBeVisible();
    expect(calls.meteo).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("i file non si riscaricano a ogni cambio di filtro", async ({ page }) => {
    const { calls } = await at(page);
    await expect(mt(page, "Ticino")).toBeVisible();
    const n = calls.meteo.length;
    await page.locator("#specie").selectOption("Luccio");
    await page.locator("#specie").selectOption("");
    await expect(mt(page, "Ticino")).toBeVisible();
    expect(calls.meteo.length).toBe(n);
  });

  test("i nomi delle stazioni e i valori sono trattati come testo", async ({ page }) => {
    const evil = { ...MSJ, stazioni: [{ ...MSJ.stazioni[0], nome: '<img src=x onerror="window.__m=1">', url: 'javascript:alert(1)' }] };
    await page.route("**/data/meteo-stazioni-ti.json", r => r.fulfill({ json: evil }));
    await at(page, { meteo: { [MSJ.stazioni[0].id]: csv(MSJ.stazioni[0].id).replace("6.4", "<b>x</b>") } });
    await expect(page.locator(".mt").first()).toContainText("<img");
    await page.locator("#tr .lnk").first().click();
    expect(await page.locator("#tr img, #mlist img").count()).toBe(0);
    expect(await page.evaluate(() => window.__m)).toBeUndefined();
  });
});

test.describe("Previsione meteo per il giorno scelto (0.14.0)", () => {
  const fs = require("fs"), path = require("path"), crypto = require("crypto");
  const SIM = require("../data/meteo-simboli.json");
  const { righe, punti, ultimaCorsa, unisci, PAR } = require("../scripts/build-previsioni.js");
  const GG = ["20261211", "20261212", "20261213", "20261214", "20261215", "20261216", "20261217", "20261218", "20261219"];
  // Tre punti veri dei metadati MeteoSvizzera: stazione di Magadino, centro del CAP 6500 Bellinzona, stazione di Grono.
  const P = (t, id, n, cap, h, lat, lon, v) => ({ t, id, n, cap, st: "", h, lat, lon, v });
  const giorno = i => [[1, -0.3, 12.3, 0, 0, 0], [2, -2.3, 8.5, 0, 0, 0], [3, 4.8, 13.3, 0, 0, 0], [14, 1.7, 10.7, 2.7, 0, 20.5], [5, -0.8, 9.5, 0, 0, 0], [35, 1.8, 8, 0.1, 0, 6], [17, 4.5, 7.8, 12, 3.1, 25], [9, 3.7, 8.5, 0.7, 0, 13.6], [4, 3.1, 8, 1, 0, 10.7]][i];
  const prev = (o = {}) => ({
    fonte: "MeteoSvizzera, previsioni locali (ogd-local-forecasting)", corsa: o.corsa || "2026-12-11T12:00Z", generato: "2026-12-11T12:45:00Z",
    valori: PAR, simboli: o.simboli || SIM.simboli, giorni: GG,
    punti: o.punti || [
      P(1, 50, "Magadino / Cadenazzo", "", 203, 46.160025, 8.933672, GG.map((d, i) => giorno(i))),
      P(2, 650000, "Bellinzona", "6500", 233, 46.194139, 9.022436, GG.map((d, i) => giorno(i))),
      P(1, 22, "Grono", "", 324, 46.255075, 9.163758, GG.map((d, i) => giorno(i))),
    ],
  });
  const at = async (page, opts = {}) => { await page.clock.setFixedTime(new Date("2026-12-11T16:05:00+01:00")); return open(page, { prev: prev(), ...opts }); };
  const pv = (page, n) => page.locator("#tr .lnk", { hasText: n }).locator(".pv");
  const giornoScelto = async (page, d) => { await page.locator("#giorno").fill(d); await page.locator("#giorno").dispatchEvent("change"); };

  test("le descrizioni dei simboli sono i testi ufficiali MeteoSvizzera, senza modifiche", async () => {
    const raw = fs.readFileSync(path.join(__dirname, "..", "data", "meteo-simboli.fonte.json"));
    expect(crypto.createHash("sha256").update(raw).digest("hex")).toBe(SIM.fonte.sha256);
    const orig = JSON.parse(raw);
    expect(SIM.simboli).toEqual(Object.fromEntries(Object.entries(orig).map(([k, v]) => [k, v.description_it])));
    expect(SIM.simboli["1"]).toBe("soleggiato");
    expect(SIM.simboli["14"]).toBe("molto nuvoloso, deboli piogge");
    expect(Object.keys(SIM.simboli)).toHaveLength(84);
  });

  test("script: solo stazioni e CAP del Ticino, ultima esecuzione completa, valori uniti per giorno", async () => {
    const meta = "point_id;point_type_id;station_abbr;postal_code;point_name;point_type_de;point_type_fr;point_type_it;point_type_en;point_height_masl;point_coordinates_lv95_east;point_coordinates_lv95_north;point_coordinates_wgs84_lat;point_coordinates_wgs84_lon\n" +
      "50;1;MAG;;Magadino / Cadenazzo;Station;Station;Stazione;Station;203.0;1;1;46.160025;8.933672\n" +
      "650000;2;;6500;Bellinzona;x;x;x;x;233.0;1;1;46.194139;9.022436\n" +
      "9;3;;;Pizzo Claro;x;x;x;x;2727.0;1;1;46.268;9.073\n" +
      "800100;2;;8001;Zürich;x;x;x;x;408.0;1;1;47.37;8.54\n";
    const pp = punti(meta);
    expect(pp.map(p => p.n)).toEqual(["Magadino / Cadenazzo", "Bellinzona"]);
    expect(pp[1]).toMatchObject({ t: 2, id: 650000, cap: "6500", h: 233 });
    const a = (r, p) => [`vnut12.lssw.${r}.${p}.csv`, { href: `https://x/${r}/${p}` }];
    const items = [{ assets: Object.fromEntries([...PAR.map(p => a("202612110500", p)), ...PAR.map(p => a("202612110600", p)), a("202612110700", "tre200px")]) }];
    const c = ultimaCorsa(items);
    expect(c.corsa).toBe("202612110600"); // le 07:00 non hanno ancora tutti i parametri
    expect(c.href.jp2000d0).toBe("https://x/202612110600/jp2000d0");
    const f = Object.fromEntries(PAR.map((p, j) => [p, `point_id;point_type_id;Date;${p}\n50;1;202612110000;${j + 1}\n50;1;202612120000;\n650000;2;202612110000;${j + 10}\n9;3;202612110000;99\n`]));
    const u = unisci(pp, f);
    expect(u.giorni).toEqual(["20261211", "20261212"]);
    expect(u.punti[0].v).toEqual([[1, 2, 3, 4, 5, 6], [null, null, null, null, null, null]]);
    expect(u.punti[1].v).toEqual([[10, 11, 12, 13, 14, 15], null]);
    expect(righe("a;b\n1;2\n")).toEqual([{ a: "1", b: "2" }]);
  });

  test("oggi: sotto ogni acqua il tempo, le temperature e le precipitazioni del punto più vicino", async ({ page }) => {
    const { calls, errors } = await at(page);
    await expect(pv(page, "Ticino")).toHaveText("Previsione oggi (6500 Bellinzona): soleggiato · aria da 0 a 12 °C · precipitazioni 0,0 mm");
    // privacy: solo il file del Ticino da GitHub, nessuna coordinata; una sola volta anche se l'elenco si ridisegna
    await page.locator("#pre button", { hasText: "10 km" }).click();
    await expect(pv(page, "Ticino")).toBeVisible();
    expect(calls.prev).toEqual(["https://raw.githubusercontent.com/danielebianchi33-code/here-fishy/dati-previsioni/previsioni-ti.json"]);
    expect(errors).toEqual([]);
  });

  test("giorno scelto fra 3 giorni: i valori di quel giorno; nel dettaglio anche l'intervallo delle precipitazioni", async ({ page }) => {
    await at(page);
    await giornoScelto(page, "2026-12-14");
    await expect(pv(page, "Ticino")).toHaveText("Previsione il 14 dicembre 2026 (6500 Bellinzona): molto nuvoloso, deboli piogge · aria da 2 a 11 °C · precipitazioni 2,7 mm");
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    const box = page.locator("#mlist");
    await expect(box).toContainText("Previsione per il 14 dicembre 2026");
    await expect(box).toContainText("Punto di previsione MeteoSvizzera più vicino: 6500 Bellinzona");
    await expect(box).toContainText("233 m s.l.m.");
    await expect(box).toContainText("Molto nuvoloso, deboli piogge · aria da 2 a 11 °C · precipitazioni 2,7 mm (8 casi su 10 tra 0,0 e 20,5 mm).");
    await expect(box).not.toContainText("Fonte: MeteoSvizzera"); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
  });

  test("7 giorni da oggi sì, 8 giorni no: oltre la settimana la previsione non si mostra", async ({ page }) => {
    await at(page);
    await giornoScelto(page, "2026-12-18");
    await expect(pv(page, "Ticino")).toContainText("Previsione il 18 dicembre 2026 (6500 Bellinzona): nuvoloso con rovesci di pioggia · aria da 4 a 9 °C · precipitazioni 0,7 mm");
    await giornoScelto(page, "2026-12-19");
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await expect(page.locator("#tr .pv")).toHaveCount(0);
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#mlist")).toContainText("Il giorno scelto è oltre 7 giorni da oggi: la previsione non è abbastanza affidabile e non la mostriamo.");
    // il riquadro si aggiorna anche cambiando giorno dopo aver scelto l'acqua
    await giornoScelto(page, "2026-12-12");
    await expect(page.locator("#mlist")).toContainText("Previsione per il 12 dicembre 2026");
    await expect(page.locator("#mlist")).toContainText("Abbastanza soleggiato · aria da -2 a 9 °C");
  });

  test("giorno passato: nessuna previsione", async ({ page }) => {
    await at(page);
    await giornoScelto(page, "2026-12-10");
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await expect(page.locator("#tr .pv")).toHaveCount(0);
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#mlist")).toContainText("Per i giorni passati non ci sono previsioni.");
  });

  test("ogni acqua usa il punto più vicino a sé; per i laghi si dice anche la quota del lago", async ({ page }) => {
    await at(page);
    await expect(page.locator("#tl .lnk", { hasText: "Lago di Vogorno" }).locator(".pv")).toContainText("Previsione oggi (stazione Magadino / Cadenazzo)");
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator("#mlist")).toContainText("Punto di previsione MeteoSvizzera più vicino: stazione Magadino / Cadenazzo");
    await expect(page.locator("#mlist")).toContainText("Il lago è a 193 m s.l.m.");
  });

  test("file delle previsioni assente: niente righe, messaggio chiaro, nessun errore", async ({ page }) => {
    const { errors } = await at(page, { prev: null });
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#mlist")).toContainText("Le previsioni MeteoSvizzera non sono disponibili in questo momento.");
    await expect(page.locator("#tr .pv")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("giorno senza valori o file vecchio: lo si dice", async ({ page }) => {
    const p = prev({ corsa: "2026-12-10T12:00Z" });
    p.punti.forEach(x => x.v[2] = null);
    await at(page, { prev: p });
    await expect(pv(page, "Ticino")).toContainText("(previsione non aggiornata)");
    await giornoScelto(page, "2026-12-13");
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await expect(page.locator("#tr .pv")).toHaveCount(0);
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#mlist")).toContainText("Per questo giorno la previsione non è ancora disponibile.");
  });

  test("testi del file trattati come testo (nessun HTML eseguito)", async ({ page }) => {
    const p = prev({ simboli: { ...SIM.simboli, 1: '<img src=x onerror="window.__x=1">' } });
    p.punti[1].n = "<b>Bellinzona</b>";
    const { errors } = await at(page, { prev: p });
    await expect(pv(page, "Ticino")).toContainText('<img src=x onerror="window.__x=1">');
    await expect(pv(page, "Ticino")).toContainText("6500 <b>Bellinzona</b>");
    expect(await page.evaluate(() => window.__x)).toBeUndefined();
    expect(errors).toEqual([]);
  });
});

test.describe("Temperatura dei laghi Alplakes (0.15.0)", () => {
  const { giorni, PROF, LAGHI } = require("../scripts/build-laghi.js");
  const G = (t1, extra = {}) => ({ n: 8, T: { 1: t1, 5: t1 + 0.02, 10: t1 + 0.02, 20: t1 + 0.03, 30: 11.56, 50: 8.19 }, p10: { 1: t1 - 0.01 }, p90: { 1: t1 + 0.02 }, termoclino: 35.24, ...extra });
  const dati = (o = {}) => ({
    fonte: "Alplakes, Eawag: modello Simstrat (simulazione e previsione)", attribuzione: "Data: Alplakes, Eawag (CC BY 4.0)", url: "https://www.alplakes.eawag.ch/",
    avviso: "Valori calcolati da un modello, non misurati: possono scostarsi dalla realtà. Il servizio è fornito \"così com'è\".",
    generato: "2026-12-11T12:00:00Z", profondita: PROF,
    laghi: o.laghi || [
      { id: "maggiore", nome: "Lago Maggiore", bacino: "", fine: "2026-12-14", giorni: { "2026-12-11": G(11.67), "2026-12-12": G(11.6), "2026-12-14": G(11.43, { p10: { 1: 11.1 }, p90: { 1: 11.7 } }) } },
      { id: "upperlugano", nome: "Lago di Lugano", bacino: "nord", fine: "2026-12-14", giorni: { "2026-12-11": G(10.26, { termoclino: 22.34 }) } },
      { id: "lowerlugano", nome: "Lago di Lugano", bacino: "sud", fine: "2026-12-14", giorni: { "2026-12-11": G(9.51, { termoclino: 22.09 }) } },
    ],
  });
  const TLM = { generato: "2026-12-11", acque: [
    { t: "corso", n: "Ticino | Le Tessin | Tessin", g: "CH0000560000", l: [[[9.00, 46.15], [9.01, 46.19]], [[9.01, 46.19], [9.00, 46.25]]] },
    { t: "lago", n: "Ceresio | Lago di Lugano | Lac de Lugano | Lai da Lugano | Luganersee", g: "CH9179", p: [[[[9.03, 46.21], [9.035, 46.21], [9.035, 46.215], [9.03, 46.215], [9.03, 46.21]]]] },
  ] };
  const at = async (page, opts = {}) => { await page.clock.setFixedTime(new Date("2026-12-11T16:05:00+01:00")); return open(page, { laghi: dati(), tlm: TLM, ...opts }); };
  const lk = (page, n) => page.locator("#tl .lnk", { hasText: n }).locator(".lk");
  const giornoScelto = async (page, d) => { await page.locator("#giorno").fill(d); await page.locator("#giorno").dispatchEvent("change"); };

  test("script: medie del giorno in ora svizzera alle profondità scelte, con termoclino e percentili", async () => {
    expect(LAGHI.map(l => l.id)).toEqual(["maggiore", "upperlugano", "lowerlugano"]);
    // ore UTC 22:00 dell'11 = 23:00 in Svizzera (giorno 11); 23:30 UTC = 00:30 del 12
    const time = ["2026-12-11T10:00:00Z", "2026-12-11T22:00:00Z", "2026-12-11T23:30:00Z"];
    const depth = { data: [60, 50, 30, 20, 10, 5, 1, 0] };
    const col = (a, b, c) => [a, b, c];
    const T = [col(6, 6, 6), col(8, 8.2, 8.4), col(11, 11, 11), col(11.5, 11.5, 11.5), col(11.6, 11.6, 11.6), col(11.7, 11.7, 11.7), col(11.8, 12.0, 12.2), col(13, 13, 13)];
    const g = giorni({ time, depth, variables: { T: { data: T }, T_p10: { data: T }, T_p90: { data: T } } }, { time, variables: { Thermocline: { data: [30, 34, 40] } } });
    expect(Object.keys(g)).toEqual(["2026-12-11", "2026-12-12"]);
    expect(g["2026-12-11"]).toMatchObject({ n: 2, T: { 1: 11.9, 5: 11.7, 10: 11.6, 20: 11.5, 30: 11, 50: 8.1 }, termoclino: 32 });
    expect(g["2026-12-12"].T[1]).toBe(12.2);
    expect(g["2026-12-12"].termoclino).toBe(40);
    // profondità assente nel modello (lago poco profondo): si salta
    const g2 = giorni({ time: time.slice(0, 1), depth: { data: [10, 5, 1] }, variables: { T: { data: [[9], [10], [11]] } } }, null);
    expect(Object.keys(g2["2026-12-11"].T)).toEqual(["1", "5", "10"]);
    expect(g2["2026-12-11"].termoclino).toBeNull();
  });

  test("sotto il Lago Maggiore e il Ceresio la temperatura a 1 m; i bacini nord e sud si mostrano entrambi", async ({ page }) => {
    const { calls, errors } = await at(page);
    await expect(lk(page, "Lago Maggiore")).toHaveText("Acqua a 1 m, media del giorno (modello Alplakes): 11,7 °C");
    await expect(lk(page, "Ceresio")).toHaveText("Acqua a 1 m, media del giorno (modello Alplakes): nord 10,3 °C · sud 9,5 °C");
    await expect(lk(page, "Lago di Vogorno")).toHaveCount(0);
    await expect(page.locator("#tr .lk")).toHaveCount(0);
    expect(calls.laghi).toEqual(["https://raw.githubusercontent.com/danielebianchi33-code/here-fishy/dati-laghi/laghi-ti.json"]);
    expect(errors).toEqual([]);
  });

  test("dettaglio: profilo per profondità, termoclino, fonte e avviso che è un modello", async ({ page }) => {
    await at(page);
    await page.locator("#tl .lnk", { hasText: "Ceresio" }).click();
    const box = page.locator("#llist");
    await expect(box.locator("h3")).toHaveText(["Lago di Lugano, bacino nord", "Lago di Lugano, bacino sud"]);
    await expect(box.locator("table").first().locator("tbody tr")).toHaveText(["1 m10,3 °C", "5 m10,3 °C", "10 m10,3 °C", "20 m10,3 °C", "30 m11,6 °C", "50 m8,2 °C"]);
    await expect(box).toContainText("Termoclino (lo strato in cui la temperatura scende più in fretta con la profondità) a circa 22 m secondo il modello.");
    await expect(box).toContainText("Valori calcolati da un modello, non misurati");
    await expect(box).not.toContainText("Data: Alplakes"); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await expect(box).toContainText("Il modello arriva fino al 14 dicembre.");
    await expect(box.locator("a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
  });

  test("giorno scelto: valori di quel giorno, incertezza della previsione; oltre la fine del modello niente", async ({ page }) => {
    await at(page);
    await giornoScelto(page, "2026-12-14");
    await expect(lk(page, "Lago Maggiore")).toHaveText("Acqua a 1 m, media del giorno (modello Alplakes): 11,4 °C");
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator("#llist")).toContainText("A 1 m, secondo le diverse previsioni meteo, 8 casi su 10 tra 11,1 e 11,7 °C.");
    await giornoScelto(page, "2026-12-15");
    await expect(page.locator("#tl .lnk", { hasText: "Lago Maggiore" })).toBeVisible();
    await expect(page.locator("#tl .lk")).toHaveCount(0);
    await expect(page.locator("#llist")).toContainText("Il modello arriva fino al 14 dicembre: per il giorno scelto non ci sono temperature.");
    await giornoScelto(page, "2026-12-13");
    await expect(page.locator("#llist")).toContainText("Per questo giorno non abbiamo temperature del modello.");
  });

  test("piccola incertezza (meno di 0,1 °C): non si mostra", async ({ page }) => {
    await at(page);
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator("#llist")).toContainText("11,7 °C");
    await expect(page.locator("#llist")).not.toContainText("8 casi su 10");
  });

  test("lago non coperto dal modello: lo si dice", async ({ page }) => {
    await at(page);
    await page.locator("#tl .lnk", { hasText: "Lago di Vogorno" }).click();
    await expect(page.locator("#llist")).toHaveText("Lago di Vogorno: il modello Alplakes copre solo il Lago Maggiore e il Lago di Lugano.");
  });

  test("file assente: niente righe, messaggio chiaro, nessun errore", async ({ page }) => {
    const { errors } = await at(page, { laghi: null });
    await expect(page.locator("#tl .lnk", { hasText: "Lago Maggiore" })).toBeVisible();
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator("#llist")).toContainText("Le temperature del modello Alplakes non sono disponibili in questo momento.");
    await expect(page.locator("#tl .lk")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("senza laghi coperti nel raggio il file non si scarica", async ({ page }) => {
    const { WATERS } = require("./helpers");
    await page.clock.setFixedTime(new Date("2026-12-11T16:05:00+01:00"));
    const { calls } = await open(page, { laghi: dati(), waters: { ...WATERS, "ch.bafu.vec25-seen": [[]] } });
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await page.locator("#pre button", { hasText: "10 km" }).click();
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    expect(calls.laghi).toEqual([]);
  });

  test("testi del file trattati come testo (nessun HTML eseguito)", async ({ page }) => {
    const d = dati(); d.avviso = '<img src=x onerror="window.__x=1">'; d.laghi[1].bacino = "<b>nord</b>";
    const { errors } = await at(page, { laghi: d });
    await expect(lk(page, "Ceresio")).toContainText("<b>nord</b> 10,3 °C");
    await page.locator("#tl .lnk", { hasText: "Ceresio" }).click();
    await expect(page.locator("#llist")).toContainText('<img src=x onerror="window.__x=1">');
    expect(await page.evaluate(() => window.__x)).toBeUndefined();
    expect(errors).toEqual([]);
  });
});

test.describe("Consiglio per specie con la temperatura dei laghi (0.16.0)", () => {
  const { PROF } = require("../scripts/build-laghi.js");
  const prof = (t1, t5, t10, t20, t30, t50) => ({ n: 8, T: { 1: t1, 5: t5, 10: t10, 20: t20, 30: t30, 50: t50 }, p10: {}, p90: {}, termoclino: 15 });
  const dati = (mag, nord = prof(10.26, 10.28, 10.28, 10.26, 7.66, 6.94), sud = prof(9.51, 9.53, 9.53, 9.38, 7.54, 6.91)) => ({
    attribuzione: "Data: Alplakes, Eawag (CC BY 4.0)", url: "https://www.alplakes.eawag.ch/", avviso: "Valori calcolati da un modello, non misurati.", generato: "2026-12-11T12:00:00Z", profondita: PROF,
    laghi: [
      { id: "maggiore", nome: "Lago Maggiore", bacino: "", fine: "2026-12-14", giorni: { "2026-12-11": mag, "2026-12-13": prof(26, 25, 22, 19, 17, 12) } },
      { id: "upperlugano", nome: "Lago di Lugano", bacino: "nord", fine: "2026-12-14", giorni: { "2026-12-11": nord } },
      { id: "lowerlugano", nome: "Lago di Lugano", bacino: "sud", fine: "2026-12-14", giorni: { "2026-12-11": sud } },
    ],
  });
  const TLM = { generato: "2026-12-11", acque: [
    { t: "corso", n: "Ticino | Le Tessin | Tessin", g: "CH0000560000", l: [[[9.00, 46.15], [9.01, 46.19]], [[9.01, 46.19], [9.00, 46.25]]] },
    { t: "lago", n: "Ceresio | Lago di Lugano | Lac de Lugano | Lai da Lugano | Luganersee", g: "CH9179", p: [[[[9.03, 46.21], [9.035, 46.21], [9.035, 46.215], [9.03, 46.215], [9.03, 46.21]]]] },
  ] };
  const at = async (page, laghi, opts = {}) => { await page.clock.setFixedTime(new Date("2026-12-11T16:05:00+01:00")); return open(page, { laghi, tlm: TLM, ...opts }); };
  const pesce = (page, n) => page.locator("#specie").selectOption(n);
  const tc = (page, n) => page.locator("#tl .lnk", { hasText: n }).locator(".tc");
  const giornoScelto = async (page, d) => { await page.locator("#giorno").fill(d); await page.locator("#giorno").dispatchEvent("change"); };

  test("trota con superficie calda: «Meglio evitare» e le profondità con acqua sotto i 18 °C", async ({ page }) => {
    const { errors } = await at(page, dati(prof(19.5, 19, 18.2, 16, 12, 9)));
    await pesce(page, "Trota lacustre");
    await expect(tc(page, "Lago Maggiore")).toHaveText("Meglio evitare: acqua a 19,5 °C a 1 m secondo il modello, da circa 18 °C il pesce mostra segni di stress. Acqua sotto i 18 °C a 20, 30 e 50 m.");
    await expect(tc(page, "Lago Maggiore")).toHaveClass(/att/);
    expect(errors).toEqual([]);
  });

  test("oltre il limite letale e nessuna profondità adatta; il giorno scelto usa i valori di quel giorno", async ({ page }) => {
    await at(page, dati(prof(10, 10, 10, 10, 10, 10)));
    await pesce(page, "Trota lacustre");
    await expect(tc(page, "Lago Maggiore")).toHaveText("Acqua a 10,0 °C a 1 m secondo il modello: sotto la soglia di stress (18 °C).");
    await giornoScelto(page, "2026-12-13");
    await expect(tc(page, "Lago Maggiore")).toHaveText("Sconsigliato: acqua a 26,0 °C a 1 m secondo il modello, sopra i 25 °C può essere mortale per trota lacustre. Acqua sotto i 18 °C a 30 e 50 m.");
    await at(page, dati(prof(26, 25, 24, 23, 22, 21)));
    await pesce(page, "Trota lacustre");
    await expect(tc(page, "Lago Maggiore")).toHaveText("Sconsigliato: acqua a 26,0 °C a 1 m secondo il modello, sopra i 25 °C può essere mortale per trota lacustre. Nessuna profondità fino a 50 m con acqua sotto i 18 °C.");
  });

  test("Ceresio: un consiglio per bacino; luccio con l'intervallo ottimale (Souchon e Tissot)", async ({ page }) => {
    await at(page, dati(prof(11.67, 11.69, 11.69, 11.7, 11.56, 8.19), prof(10.26, 10.28, 10.28, 10.26, 7.66, 6.94), prof(9.51, 9.53, 9.53, 9.38, 7.54, 6.91)));
    await pesce(page, "Luccio");
    await expect(tc(page, "Ceresio")).toHaveText([
      "Bacino nord: Acqua a 10,3 °C a 1 m secondo il modello: nell'intervallo ottimale (10–24 °C).",
      "Bacino sud: Acqua a 9,5 °C a 1 m secondo il modello, più fredda dell'intervallo ottimale (10–24 °C): il pesce può essere poco attivo. Nessuna profondità fino a 50 m con acqua nell'intervallo ottimale.",
    ]);
  });

  test("dettaglio: consiglio dal modello con la fonte delle soglie e l'avviso che non è una misura", async ({ page }) => {
    await at(page, dati(prof(25, 24.5, 23, 20, 15, 9)), { periodi: "reale" });
    await pesce(page, "Luccio");
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    const box = page.locator("#plist");
    await expect(box).toContainText("Temperatura dell'acqua (modello Alplakes)");
    await expect(box).toContainText("Meglio evitare: acqua a 25,0 °C a 1 m secondo il modello, più calda dell'intervallo ottimale (10–24 °C). Acqua nell'intervallo ottimale a 10, 20 e 30 m.");
    await expect(box).toContainText("Temperature calcolate da un modello, non misurate."); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await expect(box).not.toContainText("Souchon"); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await expect(box).not.toContainText("Il consiglio usa l'ultima misura");
  });

  test("se la stazione UFAM misura il lago, vale la misura e non il modello", async ({ page }) => {
    const hydro = { stazioni: [{ no: "2022", name: "Locarno", riverName: "Lago Maggiore", latitude: 46.16, longitude: 8.80 }],
      live: [{ stationNo: "2022", parameterName: "WT", timestamp: "2026-12-11T14:50:00Z", value: 12.4 }], ore: [], mesi: [] };
    await at(page, dati(prof(19.5, 19, 18.2, 16, 12, 9)), { hydro });
    await pesce(page, "Luccio");
    await expect(tc(page, "Lago Maggiore")).toHaveText("Acqua a 12,4 °C: nell'intervallo ottimale (10–24 °C).");
    await expect(tc(page, "Ceresio")).toHaveCount(2);
  });

  test("senza specie, per i fiumi o senza dati del modello: nessun consiglio dal modello", async ({ page }) => {
    await at(page, dati(prof(19.5, 19, 18.2, 16, 12, 9)));
    await expect(page.locator("#tl .tc")).toHaveCount(0);
    await pesce(page, "Trota lacustre");
    await expect(tc(page, "Lago Maggiore")).toHaveCount(1);
    await expect(page.locator("#tr .tc")).toHaveCount(0);
    await at(page, null);
    await pesce(page, "Trota lacustre");
    await expect(page.locator("#tl .lnk", { hasText: "Lago Maggiore" })).toBeVisible();
    await expect(page.locator("#tl .tc")).toHaveCount(0);
  });
});

test.describe("Giudizio per acqua: pericolo di piena, torbidità, temperatura (0.17.0)", () => {
  const fs = require("fs"), path = require("path"), crypto = require("crypto");
  const PG = require("../data/pericolo-piena.json"), TB = require("../data/torbidita-fonte.json");
  const H = (wt) => ({ stazioni: [{ no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 }],
    live: [{ stationNo: "2020", parameterName: "Q", timestamp: "2026-12-11T15:50:00Z", value: 17 }, ...(wt != null ? [{ stationNo: "2020", parameterName: "WT", timestamp: "2026-12-11T15:50:00Z", value: wt }] : [])], ore: [], mesi: [] });
  const HD = (q, ntu) => ({ fonte: "UFAM, Dati idrologici e previsioni (hydrodaten.admin.ch)", url: "https://www.hydrodaten.admin.ch/", avviso: "x", generato: "2026-12-11T16:20:00Z",
    stazioni: { "2020": { nome: "Bellinzona", acqua: "Ticino", ora: "11.12.2026 17:00",
      parametri: [{ p: "Q", nome: "Abfluss", unita: "m³/s", ultimo: q }, ...(ntu != null ? [{ p: "NTU", nome: "Trübung", unita: "NTU", ultimo: ntu }] : [])],
      pericolo: { p: "Q", nome: "Abfluss", unita: "m³/s", soglie: [{ livello: 5, testo: "> 1800" }, { livello: 4, testo: "1450 - 1800" }, { livello: 3, testo: "1100 - 1450" }, { livello: 2, testo: "700 - 1100" }, { livello: 1, testo: "< 700" }] } } } });
  const at = async (page, q, ntu, opts = {}) => { await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00")); return open(page, { hydro: H(opts.wt), hd: HD(q, ntu), ...opts }); };
  const gv = page => page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".gv");

  test("i testi dei gradi di pericolo sono quelli ufficiali UFAM, senza modifiche", async () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "data", "pericolo-piena-fonte.txt"), "utf8");
    expect(src).toMatch(/SHA-256 della pagina HTML: [0-9a-f]{64}/);
    for (const [n, g] of Object.entries(PG.gradi)) { expect(src).toContain(`Grado di pericolo ${n}: ${g.nome}`); expect(src).toContain(g.consiglio); }
    expect(PG.gradi["4"].consiglio).toBe("Sostare in prossimità di fiumi e torrenti è pericoloso. Tenersi a distanza.");
    expect(TB.soglia_ntu).toBe(20);
    expect(TB.citazioni[1].testo).toContain("20-25 NTU");
  });

  test("pericolo 1 e acqua limpida: nessun limite nei dati", async ({ page }) => {
    const { errors } = await at(page, 300, 3);
    await expect(gv(page)).toHaveText("Giudizio: nessun limite nei dati disponibili");
    await expect(gv(page)).toHaveClass(/l0/);
    expect(errors).toEqual([]);
  });

  test("pericolo 2: attenzione, con il testo ufficiale nel dettaglio", async ({ page }) => {
    await at(page, 750, 3);
    await expect(gv(page)).toHaveText("Giudizio: attenzione (grado di pericolo di piena 2 su 5, pericolo moderato)");
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#hlist")).toContainText("Grado di pericolo 2: pericolo moderato. «Sostare in prossimità di fiumi e torrenti può rivelarsi pericoloso. Tenersi a debita distanza.»");
  });

  test("pericolo 4: sconsigliato", async ({ page }) => {
    await at(page, 1500, null);
    await expect(gv(page)).toHaveText("Giudizio: sconsigliato (grado di pericolo di piena 4 su 5, pericolo forte)");
    await expect(gv(page)).toHaveClass(/l2/);
  });

  test("torbidità da 20 NTU: attenzione, con la citazione della fonte nel dettaglio", async ({ page }) => {
    await at(page, 300, 19);
    await expect(gv(page)).toHaveText("Giudizio: nessun limite nei dati disponibili");
    await at(page, 300, 20);
    await expect(gv(page)).toHaveText("Giudizio: attenzione (acqua torbida, 20 NTU: il pesce vede peggio la preda)");
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#hlist")).toContainText("Acqua torbida (20 NTU, soglia 20 NTU): «Turbidity decreases reactive distance");
    await expect(page.locator("#hlist")).toContainText("per esposizioni di 2–3 settimane");
  });

  test("più motivi insieme e temperatura per la specie scelta", async ({ page }) => {
    await at(page, 750, 45, { wt: 19, periodi: null });
    await page.locator("#specie").selectOption("Trota fario");
    await expect(gv(page)).toHaveText("Giudizio: attenzione (grado di pericolo di piena 2 su 5, pericolo moderato; acqua torbida, 45 NTU: il pesce vede peggio la preda; acqua calda per trota fario)");
    await at(page, 300, 3, { wt: 26 });
    await page.locator("#specie").selectOption("Trota fario");
    await expect(gv(page)).toHaveText("Giudizio: sconsigliato (acqua troppo calda per trota fario)");
  });

  test("giorno diverso da oggi o nessun dato: niente giudizio dalle misure", async ({ page }) => {
    await at(page, 1500, 50);
    await page.locator("#giorno").fill("2026-12-13"); await page.locator("#giorno").dispatchEvent("change");
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await expect(page.locator("#tr .gv")).toHaveCount(0);
    await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00"));
    await open(page, { hydro: null, hd: null });
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await expect(page.locator(".gv")).toHaveCount(0);
  });
});

test.describe("Archivio giornaliero dei dati (0.18.0)", () => {
  const fs = require("fs"), path = require("path"), zlib = require("zlib");
  const { unisci, percorso, giorno, FILE } = require("../scripts/archivia.js");

  test("unisce i tre file con la data svizzera e il percorso per anno", async () => {
    const a = unisci(new Date("2026-12-12T21:50:00Z"), { hydrodaten: { stazioni: {} }, previsioni: { punti: [1] }, laghi: { laghi: [2] } });
    expect(a).toMatchObject({ formato: 1, data: "2026-12-12", archiviato: "2026-12-12T21:50:00.000Z", mancanti: [] });
    expect(Object.keys(a.file)).toEqual(["hydrodaten", "previsioni", "laghi"]);
    expect(percorso(a.data)).toBe(path.join("storico", "2026", "2026-12-12.json.gz"));
    // ora svizzera: 23:30 UTC del 31 dicembre è già il 1° gennaio; d'estate UTC+2
    expect(giorno(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(giorno(new Date("2026-07-15T22:30:00Z"))).toBe("2026-07-16");
    expect(giorno(new Date("2026-07-15T21:50:00Z"))).toBe("2026-07-15");
  });

  test("un file mancante resta null ed è elencato; il compresso si rilegge identico", async () => {
    const a = unisci(new Date("2026-12-12T21:50:00Z"), { hydrodaten: { x: 1 } });
    expect(a.mancanti).toEqual(["previsioni", "laghi"]);
    expect(a.file.previsioni).toBeNull();
    expect(JSON.parse(zlib.gunzipSync(zlib.gzipSync(JSON.stringify(a))))).toEqual(a);
    expect(Object.values(FILE).every(f => /^dati-[a-z]+\/[a-z]+-ti\.json$/.test(f))).toBe(true);
  });

  test("l'automazione aggiunge i commit al ramo storico senza sovrascriverlo", async () => {
    const y = fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "archivio.yml"), "utf8");
    expect(y).toContain("node scripts/archivia.js");
    expect(y).toContain("git push -q origin storico");
    expect(y).not.toMatch(/push\s+-q\s+-f|--force/);
  });
});

test.describe("Valutazione della giornata (0.39.0)", () => {
  const scegli = async (page, n) => { await page.locator("#tr .lnk", { hasText: n }).click(); await expect(page.locator("#msg")).toContainText(n); };
  test("nascosta finché non scegli un'acqua; poi pesce colorato con il giudizio più sfavorevole e i suoi motivi", async ({ page }) => {
    const { errors } = await open(page);
    await expect(page.locator("#gbox")).toBeHidden();
    await scegli(page, "Moesa");
    await expect(page.locator("#gbox")).toBeVisible();
    // dalla 0.39.1 (richiesta di DaDo) a schermo restano solo titolo e pesce: niente nota
    await expect(page.locator("#gbox > .note")).toHaveCount(0); // 0.40.0: la nota del popup chiuso non conta
    const R = await page.evaluate(() => Object.fromEntries(["h", "l", "p", "z"].map(k => [k, document.getElementById(k + "val").className.replace("rval rv-", "")])));
    const ord = { v: 0, g: 1, r: 2 }, val = Object.values(R).filter(c => c !== "n");
    const atteso = val.length ? val.reduce((a, b) => ord[b] > ord[a] ? b : a, "v") : "n";
    const col = { v: "rgb(46, 158, 91)", g: "rgb(242, 194, 48)", r: "rgb(232, 62, 40)", n: "rgb(138, 154, 160)" }[atteso];
    expect(await page.locator("#gfish").evaluate(n => getComputedStyle(n).fill)).toBe(col);
    await expect(page.locator("#gtit")).toHaveText({ v: "Favorevole", g: "Neutro", r: "Molto sfavorevole", n: "Nessun giudizio disponibile" }[atteso]);
    if (atteso !== "v" && atteso !== "n") for (const [k, c] of Object.entries(R)) if (c === atteso)
      await expect(page.locator("#gmot")).toContainText({ h: "Livello e temperatura", l: "Temperatura del lago", p: "Periodi di pesca", z: "Zone di protezione" }[k]);
    expect(errors).toEqual([]);
  });

  test("acqua chiusa nel giorno scelto: pesce rosso «Sconsigliato» con il motivo «Periodi di pesca: chiusa»", async ({ page }) => {
    const { errors } = await open(page);
    await scegli(page, "Moesa");
    // si forza lo stato chiuso dei periodi come lo scriverebbe rVal, e si ricalcola la giornata
    await page.evaluate(() => giornata({ h: { c: "v", t: "nessun limite" }, p: { c: "r", t: "chiusa" }, z: { c: "g", t: "tratto vietato nel raggio" }, l: { c: "n", t: "nessun giudizio" } }));
    await expect(page.locator("#gtit")).toHaveText("Molto sfavorevole");
    await expect(page.locator("#gmot li")).toHaveText(["Periodi di pesca: chiusa"]);
    expect(await page.locator("#gfish").evaluate(n => getComputedStyle(n).fill)).toBe("rgb(232, 62, 40)");
    await page.evaluate(() => giornata({ h: { c: "v", t: "nessun limite" }, p: { c: "v", t: "aperta" }, z: { c: "v", t: "nessuna zona nel raggio" } }));
    await expect(page.locator("#gtit")).toHaveText("Favorevole");
    await expect(page.locator("#gmot li")).toHaveCount(3);
    await page.evaluate(() => giornata({ h: { c: "n", t: "nessun giudizio" }, m: { c: "n", t: "x" } }));
    await expect(page.locator("#gtit")).toHaveText("Nessun giudizio disponibile");
    await expect(page.locator("#gmot li")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("scelta un'acqua la pagina si ferma sulla valutazione della giornata", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page);
    await scegli(page, "Verzasca");
    await page.waitForTimeout(800);
    await expect(page.locator("#gbox > h2")).toBeInViewport(); // dalla 0.58.0 il riquadro contiene altri titoli
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}): niente scorrimento orizzontale e testo leggibile`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      await open(page);
      await scegli(page, "Verzasca");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      // dalla 0.39.1 il giudizio scritto non si vede più: il titolo resta leggibile
      expect(parseFloat(await page.locator("#gbox > h2").evaluate(n => getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
    });
  }
});

test.describe("Valutazione della giornata solo con titolo e pesce (0.39.1)", () => {
  test("a schermo si vedono solo il titolo e il pesce; giudizio e motivi restano per i lettori di schermo", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#gbox")).toBeVisible();
    const box = await page.locator("#gbox").boundingBox();
    for (const id of ["#gtit", "#gmot"]) {
      const b = await page.locator(id).boundingBox();
      expect(b === null || b.x + b.width <= box.x || b.x >= box.x + box.width).toBe(true);
    }
    await expect(page.locator("#gtit")).not.toHaveText("");
    await expect(page.locator("#gfish")).toBeVisible();
    const vis = await page.evaluate(() => [...document.querySelectorAll("#gbox *")].filter(n => !n.closest("#gtesto, .vh, #gpop, #detcorpo") && !n.closest("svg") && n.childElementCount === 0 && n.textContent.trim()).map(n => n.textContent.trim()));
    expect(vis).toEqual(["Valutazione della giornata", "Dettaglio della valutazione"]); // dalla 0.58.0 il dettaglio sta nel riquadro
    expect(errors).toEqual([]);
  });
});

test.describe("Popup dei parametri della giornata (0.40.0)", () => {
  const scegli = async (page, n) => { await page.locator("#tr .lnk", { hasText: n }).click(); await expect(page.locator("#msg")).toContainText(n); };
  test("toccando il pesce si apre il popup con icona, nome e giudizio di ogni parametro; Chiudi ed Esc lo chiudono", async ({ page }) => {
    const { errors } = await open(page);
    await scegli(page, "Moesa");
    await expect(page.locator("#gpop")).toBeHidden();
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpop")).toBeVisible();
    await expect(page.locator("#gpl li")).toHaveCount(5); // 0.88.0: + Periodo IBCH
    await expect(page.locator("#gpl li b")).toHaveText(["Livello e temperatura", "Temperatura del lago", "Periodi di pesca", "Zone di protezione", "Periodo IBCH"]);
    await expect(page.locator("#gpl li svg.ricon")).toHaveCount(5);
    // ogni riga ha lo stesso colore e la stessa parola del riquadro corrispondente
    for (const k of ["h", "l", "p", "z"]) {
      const i = ["h", "l", "p", "z"].indexOf(k);
      const c = (await page.locator("#" + k + "val").getAttribute("class")).replace("rval rv-", "");
      await expect(page.locator("#gpl li").nth(i)).toHaveClass("gp-" + c);
      await expect(page.locator("#gpl li").nth(i).locator("span")).toHaveText(await page.locator("#" + k + "val span").textContent());
    }
    await expect(page.locator("#gpop")).not.toContainText("%");
    // 0.40.1 (richiesta di DaDo): la nota finisce dopo la fonte
    await expect(page.locator("#gpop .note")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await page.locator("#gpx").click();
    await expect(page.locator("#gpop")).toBeHidden();
    await expect(page.locator("#gbtn")).toBeFocused();
    await page.locator("#gbtn").press("Enter");
    await expect(page.locator("#gpop")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#gpop")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("il popup segue la giornata: rosso per il periodo chiuso, grigio dove manca il giudizio", async ({ page }) => {
    await open(page);
    await scegli(page, "Moesa");
    await page.evaluate(() => giornata({ h: { c: "v", t: "nessun limite" }, p: { c: "r", t: "chiusa" }, z: { c: "g", t: "tratto vietato nel raggio" } }));
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpl li")).toHaveClass(["gp-v", "gp-n", "gp-r", "gp-g", "gp-n"]); // 0.88.0: + Periodo IBCH
    await expect(page.locator("#gpl li").nth(1).locator("span")).toHaveText("nessun giudizio");
    await expect(page.locator("#gpl li").nth(2).locator("span")).toHaveText("chiusa");
  });

  test("pesce grande da toccare e con un nome per i lettori di schermo", async ({ page }) => {
    await open(page);
    await scegli(page, "Moesa");
    const b = await page.locator("#gbtn").boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(44); expect(b.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator("#gbtn")).toHaveAccessibleName("Mostra i parametri della valutazione");
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}) il popup sta nello schermo e il testo è leggibile`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      await open(page);
      await scegli(page, "Verzasca");
      await page.locator("#gbtn").click();
      const b = await page.locator("#gpop").boundingBox();
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(360);
      expect(parseFloat(await page.locator("#gpl li").first().evaluate(n => getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      // il pulsante Chiudi si distingue dal fondo del popup
      const [bg, fg, card] = await page.evaluate(() => { const b = getComputedStyle(document.getElementById("gpx")), p = getComputedStyle(document.getElementById("gpop")); return [b.backgroundColor, b.color, p.backgroundColor]; });
      expect(bg).not.toBe(card);
      expect(bg).toBe(cs === "dark" ? "rgb(120, 214, 206)" : "rgb(10, 46, 56)");
      expect(fg).toBe(cs === "dark" ? "rgb(10, 46, 56)" : "rgb(255, 255, 255)");
    });
  }
});

test.describe("Percentuali dinamiche della giornata (0.40.0)", () => {
  const scegli = async (page, n) => { await page.locator("#tr .lnk", { hasText: n }).click(); await expect(page.locator("#msg")).toContainText(n); };
  const pesi = (page, P) => page.route("**/data/pesi-giornata.json", r => P === 500 ? r.fulfill({ status: 500, body: "" }) : r.fulfill({ contentType: "application/json", body: JSON.stringify({ formato: 1, parametri: P }) }));
  const tutti = (peso, v, g, r) => Object.fromEntries(["h", "l", "p", "z"].map(k => [k, { peso, percentuale: { v, g, r } }]));
  const forza = page => page.evaluate(() => giornata({ h: { c: "v", t: "nessun limite" }, l: { c: "n", t: "nessun giudizio" }, p: { c: "r", t: "chiusa" }, z: { c: "g", t: "tratto vietato nel raggio" } }));

  test("il file del progetto ha tutti i valori vuoti: nessuna percentuale", async ({ page }) => {
    const f = require("../data/pesi-giornata.json");
    // 0.88.0 (DaDo, 20.12.2026: «per il momento usa lo stesso peso»): pesi tutti 1, percentuali ancora vuote
    for (const k of ["h", "l", "p", "z", "q"]) { expect(f.parametri[k].peso).toBe(1); expect(Object.values(f.parametri[k].percentuale)).toEqual([null, null, null]); }
    await open(page);
    await scegli(page, "Moesa");
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpop")).not.toContainText("%");
    await expect(page.locator("#gtot")).toBeHidden();
  });

  test("con tutti i valori: percentuale di ogni parametro e totale pesato; il grigio non conta", async ({ page }) => {
    await open(page);
    const P = tutti(1, 100, 50, 0); P.h.peso = 3;
    await pesi(page, P);
    await scegli(page, "Moesa");
    await forza(page);
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpl li").nth(0).locator(".gpc")).toHaveText("100%");
    await expect(page.locator("#gpl li").nth(1).locator(".gpc")).toHaveCount(0);
    await expect(page.locator("#gpl li").nth(2).locator(".gpc")).toHaveText("0%");
    await expect(page.locator("#gpl li").nth(3).locator(".gpc")).toHaveText("50%");
    // (100·3 + 0·1 + 50·1) / 5 = 70
    await expect(page.locator("#gtot")).toHaveText("Valutazione totale: 70%");
  });

  test("valori a metà: percentuali dove ci sono, totale nascosto; valori fuori scala ignorati", async ({ page }) => {
    await open(page);
    const P = tutti(1, 100, 50, 0); P.z.peso = null; P.p.percentuale.r = 150;
    await pesi(page, P);
    await scegli(page, "Moesa");
    await forza(page);
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpl li").nth(0).locator(".gpc")).toHaveText("100%");
    await expect(page.locator("#gpl li").nth(2).locator(".gpc")).toHaveCount(0);
    await expect(page.locator("#gpl li").nth(3).locator(".gpc")).toHaveText("50%");
    await expect(page.locator("#gtot")).toBeHidden();
  });

  test("file non raggiungibile: popup senza percentuali e nessun errore", async ({ page }) => {
    const { errors } = await open(page);
    await pesi(page, 500);
    await scegli(page, "Moesa");
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpl li")).toHaveCount(5); // 0.88.0: + Periodo IBCH
    await expect(page.locator("#gpop")).not.toContainText("%");
    expect(errors).toEqual([]);
  });
});

test.describe("Guida alla patente di pesca (0.41.0)", () => {
  const fs = require("fs");
  const norm = t => t.replace(/\s+/g, " ");
  const P = require("../data/patente-pesca.json");
  const legge = norm(fs.readFileSync(__dirname + "/../data/legge-pesca-923.100.txt", "utf8"));
  const reg = norm(fs.readFileSync(__dirname + "/../data/regolamento-pesca-923.110.txt", "utf8"));
  const punti = norm(fs.readFileSync(__dirname + "/../data/patente-turistica-punti-2026.txt", "utf8"));
  const app = norm(fs.readFileSync(__dirname + "/../data/app-pesca-ti.txt", "utf8"));
  const fonte = fs.readFileSync(__dirname + "/../data/patente-pesca.fonte.txt", "utf8");

  test("i dati della guida sono nelle fonti ufficiali, parola per parola e con i prezzi della categoria giusta", () => {
    const cats = [...P.turistica.categorie, ...P.dilettantistica.categorie];
    const nomi = ["Categoria P1", "Categoria D1", "Categoria D2", "Categoria D3", "Categoria T1", "Categoria T2"];
    for (const c of cats) {
      for (const k of ["acque", "escluso", "nota"]) if (c[k]) expect(legge, c.cat + " " + k).toContain(c[k]);
      // i prezzi stanno, in ordine, tra «Categoria X» e la categoria seguente
      const i = legge.indexOf("Categoria " + c.cat), dopo = nomi.map(n => legge.indexOf(n, i + 5)).filter(x => x > i);
      const tratto = legge.slice(i, dopo.length ? Math.min(...dopo) : undefined);
      let at = 0; for (const [, pr] of c.prezzi) { const j = tratto.indexOf(pr, at); expect(j, c.cat + " " + pr).toBeGreaterThan(-1); at = j + 1; }
      // prezzi 14–17 anni dal capoverso 2 dell'art. 16
      const cpv2 = legge.slice(legge.indexOf("Per i richiedenti con età tra 14 e 17 anni"), legge.indexOf("L’Ufficio della caccia e della pesca può rilasciare"));
      const g = cpv2.slice(cpv2.indexOf("Categoria " + c.cat)); at = 0;
      for (const [, pr] of c.giovani) { const j = g.indexOf(pr, at); expect(j, c.cat + " giovani " + pr).toBeGreaterThan(-1); at = j + 1; }
    }
    expect(legge).toContain(P.dilettantistica.requisito); expect(legge).toContain(P.dilettantistica.attestato);
    for (const s of P.dilettantistica.sovrattassa) expect(reg).toContain(s);
    for (const s of P.sportello.dilettantistica) expect(reg).toContain(s);
    expect(punti).toContain(P.sportello.turistica);
    expect(P.sportello.punti).toHaveLength(13);
    for (const p of P.sportello.punti) { expect(punti).toContain(p.indirizzo); expect(punti).toContain(p.tel); }
    for (const k of ["pagamento", "percorso", "controllo", "sincronizza"]) expect(app).toContain(P.app[k]);
    for (const [, u] of P.app.store) expect(fonte).toContain(u);
    for (const k of ["legge", "regolamento", "punti", "app"]) expect(P.fonti[k].url).toMatch(/^https:\/\/(m3|www4)\.ti\.ch\//); // 0.42.0: anche FTAP e swisstopo
    // per scelta di DaDo niente patente professionale
    expect(JSON.stringify([P.turistica, P.dilettantistica, P.sportello, P.app])).not.toMatch(/\bP[12]\b|professional/i);
  });

  test("turistica prima; turistica allo sportello: prezzi, tutte le Cancellerie e i 13 uffici turistici", async ({ page }) => {
    const { errors } = await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    const box = page.locator("#patbox");
    await expect(box.locator("h2")).toHaveText("Come fare la patente di pesca");
    await expect(box.locator("[data-pt]")).toHaveText([/^Turistica/, /^Dilettantistica/]);
    await expect(page.locator("#pat2")).toBeHidden();
    await box.locator('[data-pt="T"]').click();
    await expect(box.locator('[data-pt="T"]')).toHaveAttribute("aria-pressed", "true");
    await expect(box.locator(".patcat summary b")).toHaveText(["T1", "T2"]); // 0.51.0: categorie chiuse, codice nel titolo da toccare
    await expect(box.locator(".patcat").first()).toContainText("fr. 60.–");
    await expect(page.locator("#pat2")).toBeVisible();
    await box.locator('[data-pf="carta"]').click();
    await expect(page.locator("#pat3")).toContainText("In qualsiasi Cancelleria comunale oppure in un ufficio turistico");
    // dalla 0.42.0 gli sportelli sono in ordine di distanza; dalla 0.43.0 i primi 3, poi «Mostra di più» (100 Cancellerie + 13 uffici)
    await expect(page.locator("#pat3 .patpt li")).toHaveCount(3);
    await page.locator("#pattutti").click();
    await expect(page.locator("#pat3 .patpt li")).toHaveCount(113);
    await expect(page.locator('#pat3 a[href="tel:+41918623327"]')).toHaveCount(1);
    await expect(page.locator("#patfon a")).toHaveCount(0); await expect(page.locator("#patfon")).toHaveText("Verifica sempre sul sito del Cantone."); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await expect(box).not.toContainText(/professional/i);
    expect(errors).toEqual([]);
  });

  test("turistica online: link agli store e i passi dell'app", async ({ page }) => {
    await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await page.locator('#patbox [data-pt="T"]').click();
    await page.locator('#patbox [data-pf="online"]').click();
    await expect(page.locator("#pat3 .patlnk a")).toHaveText(["App Store (iPhone)", "Google Play (Android)"]);
    await expect(page.locator("#pat3 .patlnk a").first()).toHaveAttribute("href", P.app.store[0][1]);
    await expect(page.locator("#pat3 ol li")).toHaveCount(5);
    await expect(page.locator("#pat3")).toContainText("Impostazioni > Patente > Aggiungi patente");
    await expect(page.locator("#pat3")).toContainText("la patente turistica");
  });

  test("dilettantistica: serve l'attestato SaNa; cambiando tipo il passo 2 ricomincia; sportello del Comune", async ({ page }) => {
    await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await page.locator('#patbox [data-pt="T"]').click();
    await page.locator('#patbox [data-pf="online"]').click();
    await page.locator('#patbox [data-pt="D"]').click();
    await expect(page.locator("#patinfo")).toContainText("certificato SaNa o equipollente");
    await expect(page.locator("#patbox .patcat:not(#patsana) summary b")).toHaveText(["D1", "D2", "D3"]); // 0.42.0: escluso il riquadro SaNa; 0.51.0: codice nel titolo da toccare
    await expect(page.locator('#patbox [data-pf][aria-pressed="true"]')).toHaveCount(0);
    await expect(page.locator("#pat3")).toBeEmpty();
    await page.locator('#patbox [data-pf="carta"]').click();
    await expect(page.locator("#pat3")).toContainText("Se abiti in Ticino: alla Cancelleria del tuo Comune.");
    await expect(page.locator("#pat3")).toContainText("con il tuo attestato SaNa");
    // dalla 0.42.0 la dilettantistica elenca le Cancellerie in ordine di distanza, senza uffici turistici
    await expect(page.locator("#pat3 .patpt li", { hasText: "Ufficio turistico" })).toHaveCount(0);
    await page.locator('#patbox [data-pf="online"]').click();
    await expect(page.locator("#pat3")).toContainText("la patente dilettantistica");
  });

  test("file della guida non raggiungibile: messaggio chiaro con il link del Cantone, nessun errore", async ({ page }) => {
    await page.route("**/data/patente-pesca.json", r => r.fulfill({ status: 500, body: "" }));
    const { errors } = await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await page.locator('#patbox [data-pt="T"]').click();
    await expect(page.locator("#patinfo")).toContainText("Non riesco a caricare la guida");
    await expect(page.locator("#patinfo a")).toHaveAttribute("href", /ti\.ch/);
    await expect(page.locator("#pat2")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("la guida è il primo riquadro e le fonti restano l'ultima sezione, anche dopo aver scelto un'acqua", async ({ page }) => { // 0.44.0: guida subito prima delle fonti; 0.49.0 (richiesta di DaDo): guida in cima
    await page.setViewportSize({ width: 390, height: 900 });
    await open(page);
    const ordine = () => page.evaluate(() => [...document.querySelectorAll("main .box")].filter(n => getComputedStyle(n).display !== "none" && n.getBoundingClientRect().height > 0).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(n => n.id));
    let o = await ordine(); expect(o[0]).toBe("patbox"); expect(o.at(-1)).toBe("fonti");
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    o = await ordine(); expect(o[0]).toBe("patbox"); expect(o.at(-1)).toBe("fonti");
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}): niente scorrimento orizzontale, comandi grandi, link degli store leggibili`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
      await page.locator('#patbox [data-pt="T"]').click();
      await page.locator('#patbox [data-pf="online"]').click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      for (const b of await page.locator("#patbox [data-pt], #patbox [data-pf], #pat3 .patlnk a").all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
      const [bg, fg] = await page.locator("#pat3 .patlnk a").first().evaluate(n => { const c = getComputedStyle(n); return [c.backgroundColor, c.color]; });
      expect(bg).toBe(cs === "dark" ? "rgb(120, 214, 206)" : "rgb(10, 46, 56)");
      expect(fg).toBe(cs === "dark" ? "rgb(10, 46, 56)" : "rgb(255, 255, 255)");
      await page.locator('#patbox [data-pf="carta"]').click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
  }
});

test.describe("Corso SaNa e sportelli in ordine di distanza (0.42.0)", () => {
  const P = require("../data/patente-pesca.json"), C = require("../data/comuni-ti.json");
  const kmList = page => page.locator("#pat3 .patpt li .patkm").allTextContents();
  const num = t => t === "qui" ? 0 : parseFloat(t.replace("a ", "").replace(" km", "").replace(",", "."));

  test("dati: 100 Comuni del Ticino e uffici turistici con la loro posizione, dentro il Comune giusto", async ({ page }) => {
    expect(C.comuni).toHaveLength(100);
    expect(C.fonte).toContain("swissBOUNDARIES3D");
    for (const c of C.comuni) for (const r of c.r) for (const [lo, la] of r) { expect(la).toBeGreaterThan(45.8); expect(la).toBeLessThan(46.64); expect(lo).toBeGreaterThan(8.37); expect(lo).toBeLessThan(9.18); }
    const atteso = { Biasca: "Biasca", Olivone: "Blenio", Bellinzona: "Bellinzona", Airolo: "Airolo", Lugano: "Lugano", Morcote: "Morcote", Caslano: "Caslano", Tenero: "Tenero-Contra", Locarno: "Muralto", Ascona: "Ascona", Avegno: "Avegno Gordevio", "Vira Gambarogno": "Gambarogno", Brissago: "Brissago" };
    await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    for (const p of P.sportello.punti) {
      expect(p.pos, p.luogo).toHaveLength(2);
      expect(["indirizzo", "via"]).toContain(p.precisione);
      const dentro = await page.evaluate(([lo, la, C]) => C.comuni.filter(c => c.r.some(r => kmGeo(la, lo, { type: "Polygon", coordinates: [r] }) === 0)).map(c => c.n), [p.pos[0], p.pos[1], C]);
      expect(dentro, p.luogo).toContain(atteso[p.luogo]);
    }
    expect(P.sana.url).toBe("https://www.ftap.ch/corsi.php");
    expect(P.sana.tel).toBe("079 250 63 37"); expect(P.sana.email).toBe("corso.pesca@bluewin.ch");
  });

  test("turistica allo sportello: Cancellerie e uffici dal più vicino; il primo è il Comune del punto di partenza", async ({ page }) => {
    const { errors } = await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await page.locator('#patbox [data-pt="T"]').click();
    await page.locator('#patbox [data-pf="carta"]').click();
    await expect(page.locator("#pat3")).toContainText("Dal più vicino al punto di partenza (Bellinzona)");
    await expect(page.locator("#pat3 .patpt li").first()).toContainText("Cancelleria comunale di Bellinzona");
    await expect(page.locator("#pat3 .patpt li .patkm").first()).toHaveText("qui");
    await expect(page.locator("#pat3 ol li")).toHaveCount(3); // i passi allo sportello restano sotto l'elenco
    await expect(page.locator("#pat3 .patpt li", { hasText: "Ufficio turistico, Bellinzona" })).toHaveCount(1);
    await page.locator("#pattutti").click();
    await expect(page.locator("#pattutti")).toHaveAttribute("aria-expanded", "true");
    const km = (await kmList(page)).map(num);
    expect(km).toHaveLength(113);
    for (let i = 1; i < km.length; i++) expect(km[i]).toBeGreaterThanOrEqual(km[i - 1]);
    await page.locator("#pattutti").click();
    await expect(page.locator("#pat3 .patpt li")).toHaveCount(3); // 0.43.0: 3 invece di 8
    expect(errors).toEqual([]);
  });

  test("cambiando il punto di partenza l'ordine si aggiorna", async ({ page }) => {
    await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await page.locator('#patbox [data-pt="T"]').click();
    await page.locator('#patbox [data-pf="carta"]').click();
    await expect(page.locator("#pat3 .patpt li").first()).toContainText("Bellinzona");
    await page.evaluate(() => setPos("Airolo", 46.529, 8.610, "test", false));
    await expect(page.locator("#pat3")).toContainText("punto di partenza (Airolo)");
    await expect(page.locator("#pat3 .patpt li").first()).toContainText("Cancelleria comunale di Airolo");
    await expect(page.locator("#pat3 .patpt li", { hasText: "Ufficio turistico, Airolo" })).toHaveCount(1);
  });

  test("dilettantistica: riquadro del corso SaNa con sito, telefono ed email; allo sportello solo Cancellerie", async ({ page }) => {
    const { errors } = await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await page.locator('#patbox [data-pt="D"]').click();
    const s = page.locator("#patsana");
    await expect(s).toContainText("Non hai ancora l'attestato SaNa?");
    await expect(s).toContainText("Federazione Ticinese per l'Acquicoltura e la Pesca (FTAP)");
    await expect(s.locator("a")).toHaveText(["Iscriviti sul sito", "Chiama 079 250 63 37", "Scrivi una email"]);
    await expect(s.locator("a").nth(0)).toHaveAttribute("href", "https://www.ftap.ch/corsi.php");
    await expect(s.locator("a").nth(1)).toHaveAttribute("href", "tel:0792506337");
    await expect(s.locator("a").nth(2)).toHaveAttribute("href", "mailto:corso.pesca@bluewin.ch");
    await expect(s).toContainText("CHF 66");
    await page.locator('#patbox [data-pf="carta"]').click();
    await page.locator("#pattutti").click();
    await expect(page.locator("#pat3 .patpt li")).toHaveCount(100);
    await expect(page.locator("#patfon a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await page.locator('#patbox [data-pt="T"]').click();
    await expect(page.locator("#patsana")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("file dei Comuni non raggiungibile: restano gli uffici turistici in ordine e un avviso", async ({ page }) => {
    await page.route("**/data/comuni-ti.json", r => r.fulfill({ status: 500, body: "" }));
    const { errors } = await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await page.locator('#patbox [data-pt="T"]').click();
    await page.locator('#patbox [data-pf="carta"]').click();
    await expect(page.locator("#pat3")).toContainText("Le Cancellerie non si sono caricate");
    await page.locator("#pattutti").click();
    await expect(page.locator("#pat3 .patpt li")).toHaveCount(13);
    expect(errors).toEqual([]);
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}): elenco e riquadro SaNa senza scorrimento orizzontale, comandi grandi`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
      await page.locator('#patbox [data-pt="D"]').click();
      await page.locator('#patbox [data-pf="carta"]').click();
      await page.locator("#pattutti").click();
      await page.locator("#patsana > summary").click(); // 0.52.0: riquadro SaNa chiuso, si apre con un tocco
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      for (const b of await page.locator("#patsana a, #pattutti").all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("Sportelli: 3 più vicini e tragitto in auto (0.43.0)", () => {
  const apri = async page => { await page.locator('#patbox [data-pt="T"]').click(); await page.locator('#patbox [data-pf="carta"]').click(); await expect(page.locator("#pat3 .patpt li").first()).toBeVisible(); };

  test("si vedono i 3 più vicini; «Mostra di più» apre gli altri e «Mostra di meno» li richiude", async ({ page }) => {
    const { errors } = await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await apri(page);
    await expect(page.locator("#pat3 .patpt li")).toHaveCount(3);
    const b = page.locator("#pattutti");
    await expect(b).toHaveText("Mostra di più (altri 110)");
    await expect(b).toHaveAttribute("aria-expanded", "false");
    await b.click();
    await expect(page.locator("#pat3 .patpt li")).toHaveCount(113);
    await expect(page.locator("#pattutti")).toHaveText("Mostra di meno");
    await expect(page.locator("#pattutti")).toBeFocused();
    await page.locator("#pattutti").click();
    await expect(page.locator("#pat3 .patpt li")).toHaveCount(3);
    expect(errors).toEqual([]);
  });

  test("Android e computer: Google Maps con il tragitto in auto; la partenza la decide l'app delle mappe", async ({ page }) => {
    await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await apri(page);
    const a = page.locator("#pat3 .patpt li").first().locator("a.patmap");
    await expect(a).toContainText("Cancelleria comunale di Bellinzona");
    const h = new URL(await a.getAttribute("href"));
    expect(h.origin + h.pathname).toBe("https://www.google.com/maps/dir/");
    expect(h.searchParams.get("api")).toBe("1");
    expect(h.searchParams.get("travelmode")).toBe("driving");
    expect(h.searchParams.get("destination")).toBe("Cancelleria comunale, Bellinzona, Ticino");
    expect(h.searchParams.has("origin")).toBe(false); // la posizione non passa dall'app
    await expect(a).toHaveAttribute("target", "_blank");
    // ufficio turistico: destinazione con le coordinate dell'indirizzo ufficiale
    const P = require("../data/patente-pesca.json"), u = P.sportello.punti.find(p => p.luogo === "Bellinzona");
    const au = page.locator("#pat3 .patpt li", { hasText: "Ufficio turistico, Bellinzona" }).locator("a.patmap");
    expect(new URL(await au.getAttribute("href")).searchParams.get("destination")).toBe(u.pos[1] + "," + u.pos[0]);
    await expect(page.locator("#pat3 .patpt li", { hasText: "Ufficio turistico, Bellinzona" }).locator('a[href^="tel:"]')).toHaveCount(1);
    const bb = await a.boundingBox(); expect(bb.height).toBeGreaterThanOrEqual(44);
  });

  test("iPhone: Mappe di Apple con il tragitto in auto", async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" });
    const page = await ctx.newPage();
    await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
    await apri(page);
    const h = new URL(await page.locator("#pat3 .patpt li").first().locator("a.patmap").getAttribute("href"));
    expect(h.origin).toBe("https://maps.apple.com");
    expect(h.searchParams.get("daddr")).toBe("Cancelleria comunale, Bellinzona, Ticino");
    expect(h.searchParams.get("dirflg")).toBe("d");
    expect(h.searchParams.has("saddr")).toBe(false);
    await ctx.close();
  });

  test("l'avviso «Cookie e dati» dice che si apre l'app delle mappe e cosa riceve", async ({ page }) => {
    await open(page, { consenso: null, soloFiltri: true }); // 0.44.0: con la guida chiusa la pagina è più corta e l'avviso copre «Andiamo a pesca!», come negli altri test dell'avviso
    await expect(page.locator("#cons")).toContainText("si apre l'app delle mappe");
    await expect(page.locator("#cons")).toContainText("le passiamo solo lo sportello");
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}): elenco corto senza scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      await open(page); await page.locator("#pattog").click(); // 0.44.0: guida comprimibile
      await apri(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      expect((await page.locator("#pattutti").boundingBox()).height).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("Guida alla patente comprimibile, prima delle fonti (0.44.0)", () => {
  test("all'avvio la guida è chiusa: si vede solo il titolo; toccandolo si apre e si richiude", async ({ page }) => {
    const { errors } = await open(page);
    const t = page.locator("#pattog");
    await expect(t).toHaveText("Come fare la patente di pesca");
    await expect(t).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#patcorpo")).toBeHidden();
    await expect(page.locator('#patbox [data-pt="T"]')).toBeHidden();
    await t.click();
    await expect(t).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator('#patbox [data-pt="T"]')).toBeVisible();
    await t.click();
    await expect(page.locator("#patcorpo")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("si apre anche con la tastiera e la scelta fatta resta quando si richiude", async ({ page }) => {
    await open(page);
    await page.locator("#pattog").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#patcorpo")).toBeVisible();
    await page.locator('#patbox [data-pt="T"]').click();
    await page.locator("#pattog").click(); await page.locator("#pattog").click();
    await expect(page.locator('#patbox [data-pt="T"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#patinfo .patcat summary b")).toHaveText(["T1", "T2"]); // 0.51.0: codice nel titolo da toccare
  });

  test("anche all'avvio (solo filtri) la guida è chiusa e sta sopra le fonti", async ({ page }) => {
    await open(page, { soloFiltri: true });
    await expect(page.locator("#pattog")).toBeVisible();
    await expect(page.locator("#patcorpo")).toBeHidden();
    const g = await page.locator("#patbox").boundingBox(), f = await page.locator("#fonti").boundingBox();
    expect(g.y + g.height).toBeLessThanOrEqual(f.y + 1);
  });

  for (const cs of ["light", "dark"]) for (const w of [360, 1200]) {
    test(`a ${w}px (${cs}): titolo grande da toccare, niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 800 });
      await open(page);
      expect((await page.locator("#pattog").boundingBox()).height).toBeGreaterThanOrEqual(44);
      await page.locator("#pattog").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Pulsante delle regole nel riquadro del settore (0.38.1)", () => {
  // Contrasto WCAG tra due colori "rgb(r, g, b)"
  const lum = c => { const [r, g, b] = c.match(/\d+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrasto = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  for (const cs of ["light", "dark"]) {
    test(`(${cs}) pieno scuro con testo bianco da fermo, chiaro quando lo premi; sempre ben leggibile`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs });
      const { errors } = await open(page);
      await settori(page, true); // dalla 0.62.0 già accesi
      const bb = await page.locator(".sglab", { hasText: /^BN2$/ }).boundingBox();
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      const b = page.locator(".sgreg");
      await expect(b).toBeVisible();
      const st = () => b.evaluate(x => { const c = getComputedStyle(x); return { bg: c.backgroundColor, fg: c.color }; });
      const fermo = await st();
      expect(fermo).toEqual({ bg: "rgb(10, 46, 56)", fg: "rgb(255, 255, 255)" });
      expect(contrasto(fermo.bg, fermo.fg)).toBeGreaterThanOrEqual(4.5);
      await b.hover();
      const sopra = await st();
      expect(sopra).toEqual({ bg: "rgb(255, 255, 255)", fg: "rgb(10, 46, 56)" });
      expect(contrasto(sopra.bg, sopra.fg)).toBeGreaterThanOrEqual(4.5);
      expect(errors).toEqual([]);
    });
  }
});

test.describe("Profilo che preseleziona i filtri (0.38.0)", () => {
  const conProfilo = (page, p) => page.addInitScript(v => localStorage.setItem("herefishy-profilo-v1", v), JSON.stringify(p));
  test("all'apertura pesce e tecnica del profilo sono già scelti e compaiono nel riepilogo", async ({ page }) => {
    await conProfilo(page, { specie: "Trota fario", tecnica: "mosca", acqua: "torrente" });
    const { errors } = await open(page);
    await expect(page.locator("#specie")).toHaveValue("Trota fario");
    await expect(page.locator("#tecnica")).toHaveValue("mosca");
    // 0.72.0 (richiesta di DaDo): la descrizione della tecnica non è più sotto il filtro
    await expect(page.locator("#riept")).toContainText("Trota fario");
    await expect(page.locator("#riept")).toContainText("Pesca a mosca");
    expect(errors).toEqual([]);
  });

  test("solo all'apertura: se cambi il filtro, il profilo non lo rimette", async ({ page }) => {
    await conProfilo(page, { specie: "Trota fario", tecnica: "spinning" });
    await open(page, { soloFiltri: true });
    await expect(page.locator("#specie")).toHaveValue("Trota fario");
    await page.locator("#specie").selectOption("");
    await page.locator("#tecnica").selectOption("");
    await page.waitForTimeout(500);
    await expect(page.locator("#specie")).toHaveValue("");
    await expect(page.locator("#tecnica")).toHaveValue("");
  });

  test("profilo senza preferenze o con un pesce che non è nell'elenco: filtri su «Tutti»", async ({ page }) => {
    await conProfilo(page, { specie: "Pesce inesistente", tecnica: null });
    const { errors } = await open(page, { soloFiltri: true });
    await expect(page.locator("#specie")).toBeEnabled();
    await expect(page.locator("#specie")).toHaveValue("");
    await expect(page.locator("#tecnica")).toHaveValue("");
    expect(errors).toEqual([]);
  });

  test("senza consenso il profilo rimasto sul telefono non viene usato", async ({ page }) => {
    await conProfilo(page, { specie: "Trota fario", tecnica: "mosca" });
    await open(page, { consenso: "no", soloFiltri: true });
    await expect(page.locator("#specie")).toBeEnabled();
    await expect(page.locator("#specie")).toHaveValue("");
    await expect(page.locator("#tecnica")).toHaveValue("");
  });
});

test.describe("Profilo del pescatore (0.37.0)", () => {
  const PK = "herefishy-profilo-v1";
  const at = async (page, opts = {}) => { await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00")); const r = await open(page, opts); await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible(); return r; };
  const profilo = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "null"), PK);
  const crea = async (page, sp, tq, acq) => {
    await page.locator("#pfmod").click();
    await page.locator("#pfsp").selectOption(sp); await page.locator("#pftq").selectOption(tq); await page.locator("#pfacq").selectOption(acq);
    await page.locator("#pfform button[type=submit]").click();
  };

  test("si crea, si vede il riassunto e resta dopo aver riaperto l'app; si può modificare", async ({ page }) => {
    const { errors } = await at(page);
    await expect(page.locator("#pfsum")).toHaveText("Nessun profilo: dicci cosa preferisci pescare.");
    await expect(page.locator("#pfmod")).toHaveText("Crea il tuo profilo");
    await page.locator("#pfmod").click();
    await expect(page.locator("#pfsp option").first()).toHaveText("Nessuna preferenza");
    await expect(page.locator("#pftq option", { hasText: "Pesca a mosca" })).toHaveCount(1);
    await expect(page.locator("#pfacq option")).toHaveText(["Nessuna preferenza", "Fiume", "Torrente", "Lago", "Laghetto alpino"]);
    await page.locator("#pfann").click();
    await crea(page, "Trota fario", "spinning", "torrente");
    await expect(page.locator("#dmsg")).toHaveText("Profilo salvato.");
    expect(await profilo(page)).toMatchObject({ specie: "Trota fario", tecnica: "spinning", tecnica_nome: "Spinning (esche artificiali)", acqua: "torrente" });
    await expect(page.locator("#pfsum")).toHaveText("Pesce: Trota fario · Tecnica: Spinning (esche artificiali) · Acqua: torrente");
    await page.reload(); await avvia(page); await page.locator("#pname").waitFor();
    await expect(page.locator("#pfsum")).toContainText("Pesce: Trota fario");
    await expect(page.locator("#pfmod")).toHaveText("Modifica il profilo");
    await page.locator("#pfbox > summary").click(); // 0.53.0: con un profilo salvato il riquadro si apre con un tocco
    await page.locator("#pfmod").click();
    await expect(page.locator("#pfsp")).toHaveValue("Trota fario");
    await expect(page.locator("#pftq")).toHaveValue("spinning");
    await expect(page.locator("#pfacq")).toHaveValue("torrente");
    await page.locator("#pfacq").selectOption("");
    await page.locator("#pfform button[type=submit]").click();
    expect((await profilo(page)).acqua).toBeNull();
    expect(errors).toEqual([]);
  });

  test("senza la mosca come tecnica preferita il diario non chiede delle schiuse e salva schiusa null", async ({ page }) => {
    await at(page);
    await page.locator("#dnew").click();
    await expect(page.locator("#dsch")).toBeHidden(); // nessun profilo
    await page.locator("#dann").click();
    await crea(page, "", "spinning", "");
    await page.locator("#dnew").click();
    await expect(page.locator("#dsch")).toBeHidden();
    await page.locator("#dini").fill("07:00"); await page.locator("#dfin").fill("10:30");
    await page.locator("#dform button[type=submit]").click();
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem("herefishy-diario-v1"))))[0].schiusa).toBeNull();
  });

  test("con la mosca come tecnica preferita il diario chiede delle schiuse", async ({ page }) => {
    await at(page);
    await crea(page, "Trota fario", "mosca", "fiume");
    await page.locator("#dnew").click();
    await expect(page.locator("#dsch")).toBeVisible();
    await page.locator("#dschv").selectOption("no");
    await page.locator("#dini").fill("07:00"); await page.locator("#dfin").fill("10:30");
    await page.locator("#dform button[type=submit]").click();
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem("herefishy-diario-v1"))))[0].schiusa).toEqual({ vista: false });
  });

  test("con le moschette come tecnica preferita il diario chiede delle schiuse (0.91.0)", async ({ page }) => {
    await at(page);
    await crea(page, "", "moschette", "lago");
    await page.locator("#dnew").click();
    await expect(page.locator("#dsch")).toBeVisible();
  });

  test("senza consenso il profilo è spento; «Rifiuta» cancella il profilo salvato; l'avviso lo nomina", async ({ page }) => {
    await at(page, { consenso: "no" });
    await expect(page.locator("#pfmod")).toBeDisabled();
    await page.locator("#consapri").click();
    await expect(page.locator("#cons")).toContainText("il tuo profilo di pescatore (pesce, tecnica e acqua preferiti)");
    await page.locator("#consok").click();
    await expect(page.locator("#pfmod")).toBeEnabled();
    await crea(page, "Trota fario", "mosca", "lago");
    expect(await profilo(page)).not.toBeNull();
    await page.locator("#consapri").click();
    await page.locator("#consno").click();
    expect(await profilo(page)).toBeNull();
    await expect(page.locator("#pfmod")).toBeDisabled();
    await expect(page.locator("#pfsum")).toHaveText("Nessun profilo: dicci cosa preferisci pescare.");
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}) con il profilo aperto: niente scorrimento orizzontale, comandi alti almeno 44 px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      await at(page);
      await page.locator("#pfmod").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      for (const id of ["#pfsp", "#pftq", "#pfacq", "#pfann"]) expect((await page.locator(id).boundingBox()).height).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("Schiusa nel diario (0.36.0)", () => {
  const KEY = "herefishy-diario-v1";
  // Dalla 0.37.0 la domanda compare solo con la mosca come tecnica preferita nel profilo: qui il profilo è già salvato.
  const at = async page => { await page.addInitScript(() => localStorage.setItem("herefishy-profilo-v1", JSON.stringify({ tecnica: "mosca" }))); await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00")); const r = await open(page); await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible(); return r; };
  const nuova = async page => { await page.locator("#dnew").click(); await page.locator("#dini").fill("07:00"); await page.locator("#dfin").fill("10:30"); };
  const salva = page => page.locator("#dform button[type=submit]").click();
  const salvato = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "null"), KEY);

  test("di base «Non ho fatto caso»: si salva schiusa null e l'elenco non dice niente sulla schiusa", async ({ page }) => {
    const { errors } = await at(page);
    await nuova(page);
    await expect(page.locator("#dschv")).toHaveValue("");
    await expect(page.locator("#dschd")).toBeHidden();
    await salva(page);
    expect((await salvato(page))[0].schiusa).toBeNull();
    await expect(page.locator("#dlist .dent")).not.toContainText("Schiusa");
    expect(errors).toEqual([]);
  });

  test("«No, ho guardato»: si salva vista false (diverso da non aver fatto caso)", async ({ page }) => {
    await at(page);
    await nuova(page);
    await page.locator("#dschv").selectOption("no");
    await expect(page.locator("#dschd")).toBeHidden();
    await salva(page);
    expect((await salvato(page))[0].schiusa).toEqual({ vista: false });
    await expect(page.locator("#dlist .dent")).toContainText("Schiusa: non c'era");
  });

  test("«Sì»: compaiono ora e insetti, si salvano e si vedono nell'elenco e nel file esportato", async ({ page }) => {
    const { errors } = await at(page);
    await nuova(page);
    await page.locator("#dschv").selectOption("si");
    await expect(page.locator("#dschd")).toBeVisible();
    await page.locator("#dscho").fill("09:15");
    await page.locator("#dschg").selectOption("effimere");
    await salva(page);
    expect((await salvato(page))[0].schiusa).toEqual({ vista: true, ora: "09:15", insetti: "effimere" });
    await expect(page.locator("#dlist .dent")).toContainText("Schiusa: vista (effimere) alle 09:15");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#dexp").click()]);
    const j = JSON.parse(require("fs").readFileSync(await dl.path(), "utf8"));
    expect(j.formato).toBe(1);
    expect(j.uscite[0].schiusa).toEqual({ vista: true, ora: "09:15", insetti: "effimere" });
    expect(errors).toEqual([]);
  });

  test("«Sì» senza ora né insetti: si salva con valori vuoti; l'ora fuori dall'uscita è rifiutata", async ({ page }) => {
    await at(page);
    await nuova(page);
    await page.locator("#dschv").selectOption("si");
    await page.locator("#dscho").fill("12:00");
    await salva(page);
    await expect(page.locator("#derr")).toHaveText("L'ora della schiusa deve stare tra l'inizio e la fine dell'uscita.");
    await page.locator("#dscho").fill("");
    await salva(page);
    expect((await salvato(page))[0].schiusa).toEqual({ vista: true, ora: null, insetti: null });
    await expect(page.locator("#dlist .dent")).toContainText("Schiusa: vista");
  });

  test("una nuova uscita riparte da «Non ho fatto caso»", async ({ page }) => {
    await at(page);
    await nuova(page);
    await page.locator("#dschv").selectOption("si");
    await page.locator("#dann").click();
    await nuova(page);
    await expect(page.locator("#dschv")).toHaveValue("");
    await expect(page.locator("#dschd")).toBeHidden();
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}) con la schiusa aperta: niente scorrimento orizzontale, comandi alti almeno 44 px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      await at(page);
      await nuova(page);
      await page.locator("#dschv").selectOption("si");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      for (const id of ["#dschv", "#dscho", "#dschg"]) expect((await page.locator(id).boundingBox()).height).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("Diario delle uscite (0.19.0)", () => {
  const KEY = "herefishy-diario-v1";
  const at = async (page, opts = {}) => { await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00")); const r = await open(page, opts); await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible(); return r; };
  const nuova = async (page, o = {}) => {
    await page.locator("#dnew").click();
    if (o.acqua) await page.locator("#dacq").selectOption({ label: o.acqua });
    if (o.giorno) await page.locator("#dgio").fill(o.giorno);
    await page.locator("#dini").fill(o.inizio ?? "07:00");
    await page.locator("#dfin").fill(o.fine ?? "10:30");
  };
  const salvato = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "null"), KEY);

  test("versione dell'app nel diario uguale a package.json", async () => {
    const fs = require("fs"), path = require("path");
    const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    expect(html).toContain(`APP_VER="${require("../package.json").version}"`);
  });

  test("uscita con catture: salvata sul telefono, con i dati del giorno, e visibile anche dopo aver riaperto l'app", async ({ page }) => {
    const { errors } = await at(page);
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await nuova(page);
    await expect(page.locator("#dacq option:checked")).toHaveText(/^Ticino/);
    await page.locator("#dsp").selectOption("Trota fario");
    await page.locator("#dadd").click();
    await expect(page.locator("#dcat .dcs")).toHaveValue("Trota fario");
    await page.locator("#dcat .dcn").fill("2");
    await page.locator("#dcat .dcm").fill("32; 28,5");
    await page.locator("#desca").fill("Cucchiaino argentato");
    await page.locator("#dnote").fill("Acqua limpida");
    await page.locator("#dform button[type=submit]").click();
    await expect(page.locator("#dmsg")).toHaveText("Uscita salvata.");
    await expect(page.locator("#dform")).toBeHidden();
    const d = await salvato(page);
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ versione_app: require("../package.json").version, giorno: "2026-12-11", inizio: "07:00", fine: "10:30", specie_cercata: "Trota fario",
      catture: [{ specie: "Trota fario", numero: 2, misure_cm: [32, 28.5] }], esca: "Cucchiaino argentato", note: "Acqua limpida", acqua: { nome: "Ticino", tipo: "fiume" } });
    expect(d[0].dati).not.toBeNull();
    expect(d[0].dati.luce.alba).toMatch(/^2026-12-11T/);
    await page.reload(); await avvia(page); await page.locator("#pname").waitFor();
    const e = page.locator("#dlist .dent");
    await expect(e).toHaveCount(1);
    await expect(e).toContainText("11.12.2026, 07:00–10:30 · Ticino");
    await expect(e).toContainText("Cercavi trota fario. Trota fario: 2 (32; 28,5 cm)");
    await expect(e).toContainText("Esca o tecnica: Cucchiaino argentato");
    await expect(e).toContainText("Con i dati del giorno salvati dall'app.");
    expect(errors).toEqual([]);
  });

  test("uscita senza catture di un giorno passato: salvata, senza dati del giorno", async ({ page }) => {
    await at(page);
    await nuova(page, { acqua: "Verzasca (13,7 km)", giorno: "2026-12-05" });
    await page.locator("#dform button[type=submit]").click();
    const d = await salvato(page);
    expect(d[0]).toMatchObject({ giorno: "2026-12-05", catture: [], dati: null, acqua: { nome: "Verzasca" } });
    await expect(page.locator("#dlist .dent")).toContainText("nessuna cattura");
    await expect(page.locator("#dlist .dent")).toContainText("Senza dati del giorno");
  });

  test("controlli: ore mancanti o invertite, giorno futuro, numeri e misure non validi", async ({ page }) => {
    await at(page);
    const salva = () => page.locator("#dform button[type=submit]").click();
    await nuova(page, { inizio: "", fine: "" }); await salva();
    await expect(page.locator("#derr")).toHaveText("Scrivi l'ora di inizio e di fine.");
    await page.locator("#dini").fill("10:00"); await page.locator("#dfin").fill("09:00"); await salva();
    await expect(page.locator("#derr")).toHaveText("L'ora di fine deve venire dopo l'ora di inizio.");
    await page.locator("#dfin").fill("11:00"); await page.locator("#dgio").fill("2026-12-12"); await salva();
    await expect(page.locator("#derr")).toHaveText("Il giorno è nel futuro: il diario è per le uscite già fatte.");
    await page.locator("#dgio").fill("2026-12-11");
    await page.locator("#dadd").click(); await page.locator("#dcat .dcn").fill("0"); await salva();
    await expect(page.locator("#derr")).toHaveText("Nelle catture il numero deve essere un intero da 1 in su.");
    await page.locator("#dcat .dcn").fill("1"); await page.locator("#dcat .dcm").fill("30, 25"); await salva();
    await expect(page.locator("#derr")).toHaveText("Ci sono più misure che pesci in una riga delle catture.");
    await page.locator("#dcat .dcm").fill("trenta"); await salva();
    await expect(page.locator("#derr")).toHaveText("Le misure devono essere numeri in centimetri, separati da punto e virgola (per esempio: 32; 28,5).");
    await page.locator("#dcat .dcx").click(); await salva();
    await expect(page.locator("#dmsg")).toHaveText("Uscita salvata.");
    expect((await salvato(page))[0].catture).toEqual([]);
  });

  test("eliminazione solo dopo conferma; annulla non salva nulla", async ({ page }) => {
    await at(page);
    await expect(page.locator("#dexp")).toBeHidden();
    await nuova(page);
    await expect(page.locator("#dnew")).toBeHidden();
    await page.locator("#dann").click();
    await expect(page.locator("#dnew")).toBeVisible();
    expect(await salvato(page)).toBeNull();
    await nuova(page); await page.locator("#dform button[type=submit]").click();
    await page.locator("#dlist .ddel").click();
    await expect(page.locator("#dlist .ddel")).toHaveText("Conferma: elimina definitivamente");
    expect(await salvato(page)).toHaveLength(1);
    await page.locator("#dlist .ddel").click();
    await expect(page.locator("#dmsg")).toHaveText("Uscita eliminata.");
    await expect(page.locator("#dlist .dent")).toHaveCount(0);
    expect(await salvato(page)).toEqual([]);
  });

  test("esportazione: file JSON con tutte le uscite; nessuna richiesta in rete", async ({ page }) => {
    await at(page);
    await nuova(page); await page.locator("#dnote").fill("prova"); await page.locator("#dform button[type=submit]").click();
    const req = []; page.on("request", r => { if (!r.url().startsWith("http://localhost") && !r.url().startsWith("http://127.0.0.1") && !r.url().startsWith("blob:")) req.push(r.url()); });
    const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#dexp").click()]);
    expect(dl.suggestedFilename()).toBe("here-fishy-diario-2026-12-11.json");
    const j = JSON.parse(require("fs").readFileSync(await dl.path(), "utf8"));
    expect(j).toMatchObject({ app: "Here Fishy!", formato: 1, versione_app: require("../package.json").version });
    expect(j.uscite).toHaveLength(1);
    expect(j.uscite[0].note).toBe("prova");
    expect(req.filter(u => !/wmts|fonts/.test(u))).toEqual([]);
  });

  test("diario danneggiato: avviso e nessuna sovrascrittura", async ({ page }) => {
    await page.addInitScript(k => { if (!sessionStorage.getItem("x")) { localStorage.setItem(k, "{rotto"); sessionStorage.setItem("x", "1"); } }, KEY);
    const { errors } = await at(page);
    await expect(page.locator("#dlist")).toContainText("Il diario salvato non si legge");
    await nuova(page); await page.locator("#dform button[type=submit]").click();
    await expect(page.locator("#derr")).toContainText("non lo sovrascrivo");
    expect(await page.evaluate(k => localStorage.getItem(k), KEY)).toBe("{rotto");
    expect(errors).toEqual([]);
  });

  test("testi dell'utente trattati come testo; comandi grandi", async ({ page }) => {
    await at(page);
    await nuova(page);
    await page.locator("#dnote").fill('<img src=x onerror="window.__d=1">');
    await page.locator("#dform button[type=submit]").click();
    await expect(page.locator("#dlist .dent")).toContainText('Note: <img src=x onerror="window.__d=1">');
    expect(await page.evaluate(() => window.__d)).toBeUndefined();
    for (const s of ["#dnew", "#dexp", "#dlist .ddel"]) { const b = await page.locator(s).boundingBox(); expect(b.height, s).toBeGreaterThanOrEqual(44); }
  });
});

test.describe("Tecnica di pesca (0.20.0)", () => {
  const fs = require("fs"), path = require("path");
  const T = require("../data/tecniche-pesca.json");
  const names = sel => sel.locator(".lnk").evaluateAll(b => b.map(x => x.firstChild.textContent));
  const at = async (page, iso, opts = {}) => { await page.clock.setFixedTime(new Date(iso + "T10:00:00")); return open(page, { periodi: "reale", ...opts }); };
  const tec = (page, id) => page.locator("#tecnica").selectOption(id);
  const riga = (page, box, n) => page.locator(box + " .lnk", { hasText: n });

  test("le citazioni corrispondono parola per parola alle Normative ufficiali", async () => {
    const N = s => s.replace(/’/g, "'").replace(/[-­]\s*\n\s*/g, "").replace(/\s+/g, " ");
    const src = N(fs.readFileSync(path.join(__dirname, "..", "data", "normative-pesca-ti.txt"), "utf8")).replace(/ \d (?=[A-Z])/g, " ");
    for (const [k, c] of Object.entries(T.citazioni)) { expect(src, k).toContain(N(c.testo)); expect(c.art, k).toMatch(/RALCSP/); }
    expect(T.tecniche.map(t => t.id)).toEqual(["galleggiante", "fondo", "spinning", "pesciolino", "mosca", "moschette", "traina", "notte"]); // 0.90.0: moschette (richiesta di DaDo)
    for (const t of T.tecniche) for (const k of t.cit) expect(T.citazioni[k], t.id + " " + k).toBeTruthy();
    expect(T.fonte).toBe(require("../data/specie-pesca.json").fonte);
  });

  test("campo con etichetta, 'Qualsiasi tecnica' di partenza, niente reti", async ({ page }) => {
    const { errors } = await at(page, "2026-07-15");
    await expect(page.getByLabel("Tecnica di pesca")).toBeEnabled();
    await expect(page.locator("#tecnica")).toHaveValue("");
    const opts = await page.locator("#tecnica option").allTextContents();
    expect(opts).toEqual(["Qualsiasi tecnica", ...T.tecniche.map(t => t.nome)]);
    expect(opts.join(" ").toLowerCase()).not.toMatch(/rete|reti|bilancino|ghiaccio|strappo/);
    await expect(page.locator("#tqsrc")).toHaveText(""); // 0.72.0 (richiesta di DaDo): avviso, escluse e fonte in «Come funziona»
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await tec(page, "spinning");
    await expect(page.locator("#tqdes")).toHaveCount(0); // 0.72.0: descrizioni solo in «Come funziona»
    await expect(page.locator("#wst")).toHaveText('2 laghi e 3 fiumi entro 20 km da Bellinzona. Tecnica "Spinning (esche artificiali)": 0 acque tolte perché le regole non la ammettono.');
    await tec(page, "");
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    expect(errors).toEqual([]);
  });

  test("traina: restano i laghi, il Verbano con la patente, gli altri da verificare", async ({ page }) => {
    await at(page, "2026-07-15");
    await tec(page, "traina");
    await expect(page.locator("#wst")).toHaveText('2 laghi e 0 fiumi entro 20 km da Bellinzona. Tecnica "Traina dalla barca": 3 acque tolte perché le regole non la ammettono.');
    await expect((await rg(page, "#tl", "Lago Maggiore")).locator(".rdo .tq")).toHaveText("Serve la patente D1 o T1."); await chiudi(page);
    await expect((await rg(page, "#tl", "Vogorno")).locator(".rdo .tq.dub")).toContainText("Da verificare: fuori da Verbano e Ceresio"); await chiudi(page);
    const { errors } = await at(page, "2026-12-11");
    await tec(page, "traina");
    await expect((await rg(page, "#tl", "Lago Maggiore")).locator(".rdo .tq")).toHaveText("Serve la patente D1 o T1. Molagna e cavedanera vietate: trota in divieto oggi."); await chiudi(page);
    expect(errors).toEqual([]);
  });

  test("notte: solo il Verbano dalla riva", async ({ page }) => {
    await at(page, "2026-07-15");
    await tec(page, "notte");
    await expect(page.locator("#wst")).toHaveText('1 laghi e 0 fiumi entro 20 km da Bellinzona. Tecnica "Pesca notturna dalla riva": 4 acque tolte perché le regole non la ammettono.');
    expect(await names(page.locator("#tl"))).toEqual(["Lago Maggiore"]);
    await expect((await rg(page, "#tl")).locator(".rdo .tq")).toHaveText("Dalla riva con la canna, a ogni ora."); await chiudi(page);
    await expect(page.locator("#tr")).toHaveText("Nessun fiume aperto oggi entro 20 km.");
  });

  test("fondo: da verificare nel basso Ticino dal 15 marzo al 31 maggio, altrove pasturazione vietata", async ({ page }) => {
    await at(page, "2026-04-15");
    await tec(page, "fondo");
    await expect(page.locator("#wst")).toContainText("0 acque tolte");
    await expect((await rg(page, "#tr", "Ticino")).locator(".rdo .tq.dub")).toHaveText("Da verificare: dal 15 marzo al 31 maggio, nel tratto basso, è vietata la pesca di fondo con moschette o camole."); await chiudi(page);
    await expect((await rg(page, "#tr", "Moesa")).locator(".rdo .tq.dub")).toHaveCount(1); await chiudi(page);
    await expect((await rg(page, "#tr", "Verzasca")).locator(".rdo .tq")).toHaveText("Pasturazione vietata in quest'acqua."); await chiudi(page);
    await expect((await rg(page, "#tl", "Lago Maggiore")).locator(".rdo .tq")).toHaveCount(0); await chiudi(page);
    await at(page, "2026-06-01");
    await tec(page, "fondo");
    await expect((await rg(page, "#tr", "Ticino")).locator(".rdo .tq")).toHaveText("Pasturazione vietata in quest'acqua."); await chiudi(page);
  });

  test("ottobre, tratti del temolo: la mosca resta con le sue regole, il galleggiante con esca naturale no", async ({ page }) => {
    await at(page, "2026-10-07");
    await tec(page, "mosca");
    await expect(page.locator("#wst")).toContainText('Tecnica "Pesca a mosca (secca, ninfe, streamer)": 0 acque tolte');
    expect(await names(page.locator("#tr"))).toEqual(["Ticino", "Moesa"]);
    await expect((await rg(page, "#tr", "Ticino")).locator(".rdo .tq")).toHaveText("Solo pesca di superficie, al massimo tre moschette, niente mosche e ninfe affondanti."); await chiudi(page);
    await tec(page, "galleggiante");
    await expect(page.locator("#tr")).toHaveText("Nessun fiume aperto oggi entro 20 km.");
    await expect(page.locator("#wst")).toContainText('Tecnica "Galleggiante con esca naturale": 2 acque tolte');
  });

  test("pesciolino: vivo nel Verbano, morto nei fiumi, da verificare negli altri laghi", async ({ page }) => {
    await at(page, "2026-07-15");
    await tec(page, "pesciolino");
    await expect((await rg(page, "#tl", "Lago Maggiore")).locator(".rdo .tq")).toHaveText("Pesciolino vivo permesso."); await chiudi(page);
    await expect((await rg(page, "#tr", "Verzasca")).locator(".rdo .tq")).toHaveText("Nei corsi d'acqua solo pesciolino morto."); await chiudi(page);
    await expect((await rg(page, "#tl", "Vogorno")).locator(".rdo .tq.dub")).toContainText("Da verificare"); await chiudi(page);
  });

  test("dettaglio dell'acqua: testo ufficiale citato con articolo e fonte", async ({ page }) => {
    await at(page, "2026-07-15");
    await tec(page, "traina");
    await riga(page, "#tl", "Lago Maggiore").click();
    const box = page.locator("#plist");
    await expect(box).toContainText("Tecnica: Traina dalla barca");
    await expect(box).toContainText("«" + T.citazioni.traina.testo + "»");
    await expect(box).toContainText(T.citazioni.canna.art);
    await expect(box.locator(".zi a", { hasText: "Normative di pesca" })).toHaveAttribute("href", T.fonte);
  });

  test("insieme al filtro per specie: i due conteggi sono separati", async ({ page }) => {
    await at(page, "2026-07-15");
    await page.locator("#specie").selectOption("Trota marmorata");
    await tec(page, "notte");
    await expect(page.locator("#wst")).toHaveText('1 laghi e 0 fiumi entro 20 km da Bellinzona. Filtro "Trota marmorata": 3 acque tolte perché le regole non la ammettono o è in divieto. Tecnica "Pesca notturna dalla riva": 1 acqua tolta perché le regole non la ammettono. I dati sui pesci non sono disponibili in questo momento: le acque non sono filtrate per "Trota marmorata". Sulla carta solo i settori delle acque in elenco.'); // 0.66.0: in questo test il file dei ritrovamenti non c'è; 0.67.0: settori delle acque in elenco
  });

  test("file delle tecniche assente: campo disattivato, messaggio chiaro, elenco intatto", async ({ page }) => {
    await page.route("**/data/tecniche-pesca.json", r => r.fulfill({ status: 404, body: "" }));
    const { errors } = await at(page, "2026-07-15");
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await expect(page.locator("#tecnica")).toBeDisabled();
    await expect(page.locator("#tqsrc")).toHaveText("L'elenco delle tecniche non è disponibile in questo momento.");
    expect(errors).toEqual([]);
  });

  test("telefono 360 px: campo grande e niente scorrimento orizzontale", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await at(page, "2026-07-15");
    await tec(page, "fondo");
    const b = await page.locator("#tecnica").boundingBox();
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

test.describe("Settore nella tabella dei fiumi (0.20.1)", () => {
  // Dalla 0.33.0 il settore dei fiumi arriva dai confini ufficiali: qui si simula il file mancante (trattino e nota aggiornati).
  test("i fiumi non mostrano più la direzione: trattino spiegato e nota con la cartina", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-07-15T10:00:00"));
    const { errors } = await open(page, { periodi: "reale", sgeo: null });
    await expect(page.locator("#wst")).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    const celle = page.locator("#tr tr td:nth-child(3)");
    await expect(celle).toHaveCount(3);
    for (const t of await celle.allTextContents()) expect(t).toBe("–");
    await expect(page.locator("#tr td:nth-child(3) span").first()).toHaveAttribute("aria-label", "settore non disponibile in questo momento");
    await expect(page.locator("#rset")).toContainText("Controlla il settore sulla cartina della pesca");
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(page.locator("#msg")).toContainText(" verso ");
    expect(errors).toEqual([]);
  });
});

test.describe("Regole per il popup dei settori (dati, non ancora nell'app)", () => {
  const fs = require("fs"), path = require("path");
  const R = require("../data/settori-regole.json");
  const S = require("../data/settori-pesca.json");
  test("ogni testo è una citazione parola per parola delle Normative, con titolo e articolo", async () => {
    const N = s => s.replace(/’/g, "'").replace(/[-­]\s*\n\s*/g, "").replace(/\s+/g, " ");
    const src = N(fs.readFileSync(path.join(__dirname, "..", "data", "normative-pesca-ti.txt"), "utf8")).replace(/ \d (?=[A-Z])/g, " ");
    const all = [...Object.values(R.principali).flat(), ...R.speciali_settori, ...R.speciali_acque, ...R.speciali_laghi];
    expect(all.length).toBeGreaterThan(30);
    for (const r of all) {
      expect(src, r.titolo).toContain(N(r.testo));
      expect(r.titolo.length, r.titolo).toBeLessThanOrEqual(70);
      expect(r.art, r.titolo).toMatch(/RALCSP|Normative/);
    }
  });
  test("i settori citati esistono nella legenda della cartina; i link sono le fonti ufficiali", async () => {
    for (const r of R.speciali_settori) for (const c of r.settori) expect(S.settori_corsi_acqua[c], c).toBeTruthy();
    expect(R.link.map(l => l.url)).toEqual([require("../data/periodi-pesca.json").fonte, require("../data/specie-pesca.json").fonte]);
    for (const r of R.speciali_laghi) expect(r.laghi.length).toBeGreaterThan(0);
  });
});

test.describe("Regole che valgono per settore, giorno e tecnica (0.45.0)", () => {
  const fs = require("fs"), path = require("path");
  const R = require("../data/settori-regole.json"), TQ = require("../data/tecniche-pesca.json");
  const at = async (page, iso, opts = {}) => { await page.clock.setFixedTime(new Date(iso + "T10:00:00")); return open(page, { periodi: "reale", ...opts }); };
  const settoreApri = async (page, c) => { await settori(page, true); await page.evaluate(c => { const b = document.createElement("button"); b.className = "sgreg"; b.dataset.c = c; document.body.append(b); b.click(); b.remove(); }, c); await expect(page.locator("#rdt")).toContainText("Settore " + c); };
  const vis = page => page.locator("#rdc > details:not(.rgpiu) > summary").allTextContents();
  const piu = page => page.locator("#rdc .rgpiu details > summary").allTextContents();

  test("dati: ordine, orari, ora estiva e tecniche corrispondono ai testi ufficiali", async () => {
    const N = s => s.replace(/[’‘]/g, "'").replace(/[-­]\s*\n\s*/g, "").replace(/\s+/g, " ");
    const src = N(fs.readFileSync(path.join(__dirname, "..", "data", "normative-pesca-ti.txt"), "utf8")).replace(/ \d (?=[A-Z])/g, " ");
    const all = [...Object.values(R.principali).flat(), ...R.speciali_settori, ...R.speciali_acque, ...R.speciali_laghi];
    for (const r of all) expect(r.ordine, r.titolo).toBe(src.indexOf(N(r.testo)));
    const P = R.principali, mesi = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
    const conOrari = all.filter(r => r.orari);
    expect(conOrari.map(r => r.titolo)).toEqual(["Orari", "Orari", "Orari con barca, bilancino e traina", "Orari"]);
    for (const r of conOrari) {
      expect(src, r.titolo).toContain(N(r.estiva_testo));
      for (const [m, [a, b]] of Object.entries(r.orari)) expect(a < b || a.length < b.length, r.titolo + " " + m).toBe(true);
    }
    // art. 4 cpv. 1 (fiumi e laghi alpini): ogni mese con il suo orario, nella frase del testo
    for (const r of [P.corsi, P.laghi_alpini].map(L => L.find(x => x.orari))) {
      expect(Object.keys(r.orari).map(Number)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11]);
      for (const [m, [a, b]] of Object.entries(r.orari)) expect(new RegExp(`dalle ore ${a} alle ${b} ne[il] mes[ei] di [^d]*${mesi[m - 1]}`).test(r.testo), mesi[m - 1]).toBe(true);
    }
    const lago = P.verbano_ceresio.find(x => x.orari);
    for (const [m, [a, b]] of Object.entries(lago.orari)) expect(new RegExp(`${mesi[m - 1]}\\*?(, [a-z]+\\*?)*( e [a-z]+\\*?)?: dalle ore ${a} alle ore ${b}`).test(lago.testo) || new RegExp(`[a-z]+\\*?, [a-z]+\\*? e ${mesi[m - 1]}\\*?: dalle ore ${a} alle ore ${b}`).test(lago.testo) || new RegExp(`${mesi[m - 1]}\\*?, [a-z]+\\*? e [a-z]+\\*?: dalle ore ${a} alle ore ${b}`).test(lago.testo), mesi[m - 1]).toBe(true);
    const tresa = P.tresa.find(x => x.orari), art4 = P.corsi.find(x => x.orari).orari;
    expect(tresa.testo).toContain("per i mesi da marzo a ottobre, quelli previsti dall'art. 4 cpv.1 del Regolamento; per i mesi da novembre a febbraio, dalle ore 08.00 alle 17.00.");
    for (let m = 1; m <= 12; m++) expect(tresa.orari[m], String(m)).toEqual(m >= 3 && m <= 10 ? art4[m] : ["08.00", "17.00"]);
    // tecniche: id esistenti; il testo della regola è una citazione delle tecniche o parla della pesca di fondo con moschette
    const ids = TQ.tecniche.map(t => t.id);
    for (const r of all.filter(r => r.tecniche)) {
      for (const t of r.tecniche) expect(ids, r.titolo).toContain(t);
      const cit = Object.entries(TQ.citazioni).filter(([, c]) => N(c.testo).includes(N(r.testo)) || N(r.testo).includes(N(c.testo))).map(([k]) => k);
      const da = [...new Set(TQ.tecniche.filter(t => t.cit.some(k => cit.includes(k))).map(t => t.id))].sort();
      if (cit.length) expect(da, r.titolo).toEqual([...r.tecniche].sort());
      else expect(r.testo, r.titolo).toContain("la pesca di fondo con moschette o con camole naturali o artificiali");
    }
    expect(all.filter(r => r.vale).map(r => r.vale).sort()).toEqual(["affluenti_1200", "lago_sopra_1200", "lago_sotto_1200"]);
  });

  test("luglio (ora estiva): orario del giorno spostato di un'ora; «Ora estiva» e regole che non valgono in «Mostra di più»", async ({ page }) => {
    const { errors } = await at(page, "2026-07-15");
    const d = await rg(page, "#tr", "Ticino");
    const t = await vis(page);
    expect(t).toContain("Orari oggi: dalle 05.00 alle 22.00 (ora estiva)");
    expect(t).not.toContain("Ora estiva");
    expect(t).not.toContain("Affluenti dei laghi alpini sopra i 1200 m");
    const o = d.locator("details.rgor");
    await o.locator("summary").click();
    await expect(o.locator("blockquote")).toHaveCount(2);
    await expect(o.locator("blockquote").nth(1)).toContainText("sono posticipati di un’ora");
    const g = d.locator(".rgpiu");
    await expect(g.locator("> summary")).toHaveText(/^Mostra di più \(altre \d+ regole\)$/);
    await expect(g.locator("details").first()).toBeHidden();
    await g.locator("> summary").click();
    const p = await piu(page);
    expect(p).toContain("Ora estivaGià compresa nell'orario del giorno");
    expect(p).toContain("Affluenti dei laghi alpini sopra i 1200 mNessun lago alpino sopra i 1200 m nel settore");
    expect((await g.locator("> summary").boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(errors).toEqual([]);
  });

  test("ottobre dopo il cambio d'ora, novembre e dicembre: orario senza ora estiva o nessun orario nel testo", async ({ page }) => {
    await at(page, "2026-07-15");
    await page.locator("#giorno").fill("2026-10-28");
    await expect(page.locator("#wst")).toContainText("fiumi entro");
    await rg(page, "#tr", "Ticino");
    expect(await vis(page)).toContain("Orari il 28 ottobre 2026: dalle 06.30 alle 18.30");
    await chiudi(page);
    await page.locator("#giorno").fill("2026-10-20");
    await expect(page.locator("#wst")).toContainText("fiumi entro");
    await rg(page, "#tr", "Ticino");
    expect(await vis(page)).toContain("Orari il 20 ottobre 2026: dalle 07.30 alle 19.30 (ora estiva)");
    await chiudi(page);
    await page.locator("#giorno").fill("2026-12-01");
    await expect(page.locator("#wst")).toContainText("fiumi entro");
    await settoreApri(page, "BN2"); // a dicembre i fiumi sono chiusi e non sono nell'elenco: si guarda la scheda del settore
    expect(await vis(page)).toContain("Orari: per dicembre il testo non indica orari");
  });

  test("Lago Maggiore a gennaio: orario con barca del giorno; la traina va in «Mostra di più» con lo spinning", async ({ page }) => {
    await at(page, "2027-01-12");
    await page.locator("#tecnica").selectOption("spinning");
    await rg(page, "#tl", "Lago Maggiore");
    const t = await vis(page);
    expect(t).toContain("Orari con barca, bilancino e traina oggi: dalle 07.00 alle 18.00");
    expect(t).toContain("Dalla riva con la canna a ogni ora");
    expect(t).not.toContain("Traina: massimo 25 esche per barca");
    expect(await piu(page)).toContain("Traina: massimo 25 esche per baraRiguarda un'altra tecnica di pesca".replace("bara", "barca"));
  });

  test("tecnica: con lo spinning le regole della pesca di fondo vanno in «Mostra di più», con il fondo restano", async ({ page }) => {
    await at(page, "2026-04-15");
    await page.locator("#tecnica").selectOption("spinning");
    await rg(page, "#tr", "Ticino");
    expect(await vis(page)).not.toContain("Fondo con moschette o camole vietato dal 15 marzo al 31 maggio");
    expect(await piu(page)).toContain("Fondo con moschette o camole vietato dal 15 marzo al 31 maggioRiguarda un'altra tecnica di pesca");
    expect(await vis(page)).not.toContain("Pesciolino vivo vietato");
    await chiudi(page);
    await page.locator("#tecnica").selectOption("fondo");
    await rg(page, "#tr", "Ticino");
    expect(await vis(page)).toContain("Fondo con moschette o camole vietato dal 15 marzo al 31 maggio");
    expect(await vis(page)).toContain("Da giugno, al massimo tre fili laterali");
    await chiudi(page);
    await page.locator("#tecnica").selectOption("");
    await rg(page, "#tr", "Ticino");
    expect(await vis(page)).toContain("Pesciolino vivo vietato");
    expect(await vis(page)).toContain("Fondo con moschette o camole vietato dal 15 marzo al 31 maggio");
  });

  test("settori: la regola degli affluenti sopra i 1200 m solo dove c'è un lago alpino sopra i 1200 m; laghi alpini con la loro quota", async ({ page }) => {
    const { errors } = await at(page, "2026-07-15");
    await settoreApri(page, "BN2");
    expect(await vis(page)).not.toContain("Affluenti dei laghi alpini sopra i 1200 m");
    await chiudi(page);
    await settoreApri(page, "BE");
    expect(await vis(page)).toContain("Affluenti dei laghi alpini sopra i 1200 m");
    await chiudi(page);
    await settoreApri(page, "20");
    expect(await vis(page)).toContain("Quando si pesca sopra i 1200 m");
    expect(await vis(page)).not.toContain("Quando si pesca sotto i 1200 m");
    expect(await piu(page)).toContain("Quando si pesca sotto i 1200 mVale per i laghi a un'altra quota");
    await chiudi(page);
    await settoreApri(page, "93");
    expect(await vis(page)).toContain("Quando si pesca sotto i 1200 m");
    expect(await vis(page)).not.toContain("Quando si pesca sopra i 1200 m");
    expect(errors).toEqual([]);
  });

  test("le regole visibili seguono l'ordine delle Normative", async ({ page }) => {
    await at(page, "2026-07-15");
    await settoreApri(page, "BE");
    const tit = await page.locator("#rdc > details:not(.rgpiu)").evaluateAll(d => d.map(x => x.querySelector("summary").textContent));
    const ord = tit.map(t => { const r = [...Object.values(R.principali).flat(), ...R.speciali_settori].find(r => r.titolo === t || t.startsWith(r.titolo + " ")); return r.ordine; });
    const principali = ord.slice(0, ord.length);
    expect(principali).toEqual([...principali].sort((a, b) => a - b));
  });

  test("se il telefono non sa dire l'ora estiva: testo completo degli orari e regola dell'ora estiva visibile", async ({ page }) => {
    await page.addInitScript(() => { const F = Intl.DateTimeFormat; Intl.DateTimeFormat = function (l, o) { if (o && o.timeZoneName) throw new Error("no"); return new F(l, o); }; });
    const { errors } = await at(page, "2026-07-15");
    await rg(page, "#tr", "Ticino");
    const t = await vis(page);
    expect(t).toContain("Orari");
    expect(t).toContain("Ora estiva");
    expect(errors).toEqual([]);
  });

  test("pesce (0.46.0): le regole del solo temolo si vedono con il temolo o senza pesce, con un altro pesce vanno in «Mostra di più»", async ({ page }) => {
    const sp = [...R.speciali_acque, ...Object.values(R.principali).flat()].filter(r => r.specie);
    expect(sp.map(r => r.titolo)).toEqual(["Temolo: solo patente D3, ottobre e novembre", "Temolo: al massimo 2 al giorno e 10 a stagione"]);
    for (const r of sp) { expect(r.specie).toEqual(["temolo"]); expect(r.testo.toLowerCase()).toContain("temolo"); }
    const { errors } = await at(page, "2026-07-15");
    await page.locator("#specie").selectOption("Trota fario");
    await rg(page, "#tr", "Ticino");
    let t = await vis(page);
    for (const r of sp) expect(t).not.toContain(r.titolo);
    expect(t).toContain("Temolo: solo pesca di superficie con tre moschette");
    const p = await piu(page);
    for (const r of sp) expect(p).toContain(r.titolo + "Riguarda un altro pesce");
    await chiudi(page);
    await page.locator("#specie").selectOption("");
    await rg(page, "#tr", "Ticino");
    t = await vis(page);
    for (const r of sp) expect(t).toContain(r.titolo);
    await chiudi(page);
    await page.locator("#giorno").fill("2026-10-07");
    await page.locator("#specie").selectOption("Temolo");
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toHaveCount(1);
    await rg(page, "#tr", "Ticino");
    t = await vis(page);
    for (const r of sp) expect(t).toContain(r.titolo);
    expect(errors).toEqual([]);
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}): «Mostra di più» aperto senza scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      await at(page, "2026-07-15");
      await rg(page, "#tr", "Ticino");
      await page.locator(".rgpiu > summary").click();
      for (const x of await page.locator(".rgpiu details > summary").all()) await x.click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
  }
});

test.describe("Pulsante Regole con finestra (0.21.0, 0.21.1)", () => {
  const R = require("../data/settori-regole.json");
  const at = async (page, opts = {}, iso = "2026-07-15") => { await page.clock.setFixedTime(new Date(iso + "T10:00:00")); return open(page, { periodi: "reale", ...opts }); };
  const pronto = page => expect(page.locator("#wst")).toContainText("fiumi entro");

  test("nell'elenco niente regole: solo il pulsante 'Regole' in ogni riga; toccare il nome non apre finestre", async ({ page }) => {
    const { errors } = await at(page);
    await pronto(page);
    await expect(page.locator("#tl .rbtn, #tr .rbtn")).toHaveCount(5);
    await expect(page.locator("#tr .rbtn").first()).toHaveText("Regole");
    await expect(page.locator("#tr .rbtn").first()).toHaveAttribute("aria-label", "Regole di Ticino");
    await expect(page.locator("#tl .ps, #tr .ps, #tl .sp, #tr .sp, #tl .tq, #tr .tq, #tl .zp, #tr .zp")).toHaveCount(0);
    await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
    await expect(page.locator("#msg")).toContainText("Ticino");
    await expect(page.locator("#rdlg")).toBeHidden();
    await expect(page.locator(".leaflet-popup")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("fiume: stato del giorno, regole principali e speciali solo di quel fiume, testo ufficiale da aprire, link", async ({ page }) => {
    const { errors } = await at(page);
    await page.locator("#specie").selectOption("Trota fario");
    const d = await rg(page, "#tr", "Ticino");
    await expect(d.locator("h3")).toHaveText("Ticino");
    await expect(d).toContainText("Corso d'acqua");
    await expect(d.locator("h4").first()).toHaveText("Oggi");
    await expect(d.locator(".rdo .ps")).toHaveText("Pesca aperta: dal 15 marzo all’ultima domenica di settembre.");
    await expect(d.locator(".rdo .sp")).toContainText("Trota fario: misura minima");
    await expect(d.locator(".rdo .zp")).toContainText("decreto sulle zone di protezione");
    const tit = await d.locator("summary").allTextContents();
    // 0.45.0: nell'ordine delle Normative, senza le regole che non valgono qui (in «Mostra di più») e con l'orario del giorno
    const vis = [...R.principali.corsi, ...R.principali.tutte].filter(r => !r.vale && !r.estiva_di).sort((a, b) => a.ordine - b.ordine).map(r => r.titolo === "Orari" ? "Orari oggi: dalle 05.00 alle 22.00 (ora estiva)" : r.titolo);
    expect(tit.slice(0, vis.length)).toEqual(vis);
    expect(tit).toContain("Trota fario da 30 cm");
    expect(tit).toContain("Massimo 3 trote e salmerini al giorno nell'asta principale");
    expect(tit).not.toContain("Pesce persico da 15 cm");
    const det = d.locator("details", { hasText: "Trota fario da 30 cm" });
    await expect(det.locator("blockquote")).toBeHidden();
    await det.locator("summary").click();
    await expect(det.locator("blockquote")).toContainText(R.speciali_acque[0].testo);
    await expect(det.locator("small")).toHaveText("Art. 22 cpv. 1 RALCSP");
    expect(await d.locator(".rl a").evaluateAll(a => a.map(x => x.href))).toEqual(R.link.map(l => l.url));
    await chiudi(page);
    expect(errors).toEqual([]);
  });

  test("giorno scelto diverso da oggi: il titolo dice la data", async ({ page }) => {
    await at(page);
    await page.locator("#giorno").fill("2026-08-03");
    await expect(page.locator("#wst")).toContainText("fiumi entro");
    const d = await rg(page, "#tr", "Verzasca");
    await expect(d.locator("h4").first()).toHaveText("Il 3 agosto 2026");
    await expect(d).toContainText("Nessuna regola speciale per quest'acqua nei testi usati dall'app.");
  });

  test("Lago Maggiore: regole del Verbano; Vogorno: laghi alpini e persico da 15 cm", async ({ page }) => {
    await at(page);
    let d = await rg(page, "#tl", "Lago Maggiore");
    await expect(d).toContainText("Lago Maggiore (Verbano) · settore V");
    let tit = await d.locator("summary").allTextContents();
    expect(tit).toContain("Due canne, massimo 10 esche");
    expect(tit).not.toContain("Una sola canna");
    await chiudi(page);
    d = await rg(page, "#tl", "Vogorno");
    await expect(d).toContainText("Lago alpino o bacino numerato nella cartina · settore 93");
    tit = await d.locator("summary").allTextContents();
    expect(tit).toContain("Massimo 12 trote e salmerini al giorno");
    expect(tit).toContain("Pesce persico da 15 cm");
  });

  test("tastiera: il fuoco va sulle regole, Esc le chiude e il fuoco torna sul pulsante", async ({ page }) => {
    await at(page);
    await pronto(page);
    await page.locator("#tr .rbtn").first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#rdlg")).toBeVisible();
    expect(await page.evaluate(() => document.getElementById("rdlg").contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.locator("#rdlg")).toBeHidden();
    expect(await page.evaluate(() => document.activeElement.getAttribute("aria-label"))).toBe("Regole di Ticino");
  });

  test("le regole compaiono sotto «Acque nel raggio», senza bloccare la pagina (0.21.2, posizione cambiata nella 0.32.2)", async ({ page }) => {
    await at(page);
    await pronto(page);
    await expect(page.locator("#rdlg")).toBeHidden();
    expect(await page.evaluate(() => document.getElementById("wbox").nextElementSibling.id)).toBe("rdlg");
    await rg(page, "#tr", "Moesa");
    const [hb, rt] = await page.evaluate(() => [document.getElementById("wbox").getBoundingClientRect().bottom, document.getElementById("rdlg").getBoundingClientRect().top]);
    expect(rt).toBeGreaterThanOrEqual(hb);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(page.locator("#msg")).toContainText("Verzasca");
    await rg(page, "#tr", "Ticino");
    await expect(page.locator("#rdlg h3")).toHaveText("Ticino");
    await chiudi(page);
  });

  test("senza carta il pulsante funziona lo stesso", async ({ page }) => {
    const { errors } = await at(page, { leafletOk: false });
    const d = await rg(page, "#tr", "Moesa");
    await expect(d.locator("summary", { hasText: "Trota fario da 30 cm" })).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test("file delle regole assente: lo stato del giorno resta, messaggio con il link del Cantone", async ({ page }) => {
    await page.route("**/data/settori-regole.json", r => r.fulfill({ status: 404, body: "" }));
    const { errors } = await at(page);
    const d = await rg(page, "#tr", "Ticino");
    await expect(d).toContainText("Le regole non sono disponibili in questo momento.");
    await expect(d.locator("#rdc a")).toHaveAttribute("href", "https://www.ti.ch/pesca");
    await expect(d.locator(".rdo .ps")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("telefono 360 px: regole dentro lo schermo, comandi grandi, niente scorrimento orizzontale", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await at(page);
    const d = await rg(page, "#tr", "Ticino");
    const b = await d.boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(360);
    for (const s of ["#rdx", "#rdlg summary >> nth=0", "#tr .rbtn >> nth=0"]) { const r = await page.locator(s).boundingBox(); expect(r.height, s).toBeGreaterThanOrEqual(44); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

test.describe("Da dove arrivano i dati (0.22.0)", () => {
  test("riquadro chiuso all'avvio; si apre e si chiude con il pulsante, anche da tastiera", async ({ page }) => {
    const { errors } = await open(page);
    const b = page.locator("#fbtn");
    await expect(b).toHaveText("Da dove arrivano i dati?");
    await expect(b).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#fcorpo")).toBeHidden();
    await b.click();
    await expect(b).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#fcorpo")).toBeVisible();
    await expect(page.locator("#fcorpo .fon")).toHaveCount(25); // 0.92.0: + qualità biologica (MOCA); 0.88.0: + periodo IBCH; 0.83.0: + deflussi discontinui; 0.41.0: + patente di pesca; 0.47.0: + rilascio del pesce; 0.63.0: + tragitti; 0.65.0: + pesci
    await b.focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#fcorpo")).toBeHidden();
    expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(errors).toEqual([]);
  });

  test("ogni fonte ha un titolo e i link sono quelli già usati dai dati dell'app", async ({ page }) => {
    await open(page);
    await page.locator("#fbtn").click();
    const hrefs = await page.locator("#fcorpo .fon a").evaluateAll(a => a.map(x => x.getAttribute("href")));
    expect(hrefs.length).toBe(24); // 0.92.0: + Ufficio della protezione delle acque; 0.88.0: + modulo UFAM IBCH; 0.83.0: + guida UFAM sui deflussi discontinui; 0.41.0: + legge sulla pesca; 0.47.0: + opuscolo UFAM e Keep Fish Wet sul rilascio; 0.63.0: + OpenStreetMap; 0.65.0: + studio del Ceresio
    const noti = [
      require("../data/periodi-pesca.json").fonte, require("../data/specie-pesca.json").fonte, require("../data/settori-pesca.json").fonte,
      require("../data/decreto-zone-protezione.json").fonte, require("../data/temperature-specie.json").fonti.bafu.url, require("../data/temperature-specie.json").fonti.st.url,
      require("../data/attivita-specie.json").fonte.url, require("../data/torbidita-fonte.json").url, require("../data/pericolo-piena.json").url,
      "https://www.geo.admin.ch/it/condizioni-generali-di-utilizzo-ifdg", "https://www.swisstopo.admin.ch/", "https://www.hydrodaten.admin.ch/", "https://www.meteosvizzera.admin.ch/", "https://www.alplakes.eawag.ch/",
      "https://www.gbif.org", // insetti d'acqua (0.26.0): stesso link del campo fonte di data/insetti-ti.json
      require("../data/settori-geo.json").condizioni, // confini dei settori (0.33.0): condizioni d'uso cantonali
      require("../data/patente-pesca.json").fonti.legge.url, // guida alla patente (0.41.0)
      require("../data/rilascio-pesce.json").fonti.ufam.url, require("../data/rilascio-pesce.json").fonti.kfw.url, // rilascio del pesce (0.47.0)
      "https://www.openstreetmap.org/copyright", // tragitti verso gli sportelli (0.63.0): campo url di data/tragitti-ti.json
      require("../data/pesci-laghi.json").fonti_nomi.ceresio.url, // pesci (0.65.0)
      require("../data/ibch-periodi.json").url, // periodo IBCH (0.88.0)
      require("../data/deflussi-discontinui.json").url, // deflussi discontinui (0.83.0)
      require("../data/ibch-moca.json").url, // qualità biologica IBCH, campagna MOCA (0.92.0)
    ];
    for (const h of hrefs) expect(noti, h).toContain(h);
    for (const t of await page.locator("#fcorpo .fon h3").allTextContents()) expect(t.trim().length).toBeGreaterThan(3);
  });

  for (const [w, sch] of [[360, "light"], [360, "dark"], [1200, "light"]]) {
    test(`aperto a ${w}px in tema ${sch === "dark" ? "scuro" : "chiaro"}: niente scorrimento orizzontale`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 }); await page.emulateMedia({ colorScheme: sch });
      await open(page);
      await page.locator("#fbtn").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      for (const a of await page.locator("#fcorpo .fon a").all()) expect((await a.boundingBox()).height).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("Ordine della pagina (0.22.1)", () => {
  const ORDINE = ["Quando vai a pescare?", "Punto di partenza", "Raggio d'azione", "Che pesce cerchi?", "Come vuoi pescare?", "#map", "Acque nel raggio", "Diario delle uscite", "Da dove arrivano i dati"];
  for (const w of [360, 1200]) {
    test(`a ${w}px i riquadri seguono l'ordine chiesto da DaDo`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      const { errors } = await open(page);
      const pos = async x => x.startsWith("#") ? page.locator(x).boundingBox() : page.locator("h2", { hasText: x }).first().boundingBox();
      const b = []; for (const x of ORDINE) b.push(await pos(x));
      if (w === 360) for (let i = 1; i < b.length; i++) expect(b[i].y, ORDINE[i]).toBeGreaterThan(b[i - 1].y);
      else {
        // dalla 0.59.0 la carta sta nella colonna dei filtri, sotto «Come vuoi pescare?»; dalla 0.61.0 anche l'elenco, sotto la carta
        for (let i = 1; i < 7; i++) expect(b[i].y, ORDINE[i]).toBeGreaterThan(b[i - 1].y);
        for (let i = 8; i < b.length; i++) expect(b[i].y, ORDINE[i]).toBeGreaterThan(b[i - 1].y);
        expect(b[7].x).toBeGreaterThan(b[6].x);
      }
      expect(errors).toEqual([]);
    });
  }
});

test.describe("Tocco su un'acqua (0.22.2)", () => {
  test("a 360px toccare un nome non riporta la pagina alla cartina (bug segnalato da DaDo)", async ({ page }) => {
    // Dalla 0.30.0 la pagina va ai dati dell'acqua scelta (subito sotto la carta), non alla carta.
    await page.setViewportSize({ width: 360, height: 800 });
    const { errors } = await open(page);
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    await page.waitForTimeout(400);
    const l = page.locator("#tr .lnk", { hasText: "Moesa" });
    await l.scrollIntoViewIfNeeded();
    await l.click();
    await expect(page.locator("#msg")).toContainText("Moesa");
    await page.waitForTimeout(800);
    // dalla 0.39.0 la pagina si ferma sulla valutazione della giornata, che sta subito sopra «Livello e temperatura»
    const top = await page.locator("#gbox").evaluate(n => n.getBoundingClientRect().top);
    expect(Math.abs(top)).toBeLessThan(40);
    await expect(page.locator("#map")).not.toBeInViewport();
    expect(errors).toEqual([]);
  });
});

test.describe("Dati dell'acqua prima dell'elenco (0.30.0)", () => {
  // dalla 0.60.0 (richiesta di DaDo) la valutazione, con i dati dell'acqua, viene dopo «Acque nel raggio»
  const ordine = page => page.evaluate(() => ["map", "wbox", "hbox", "mbox", "pbox", "zbox", "dbox", "fonti"].map(id => [id, document.getElementById(id).getBoundingClientRect().top + scrollY]));
  for (const w of [360, 720, 1280]) {
    test(`a ${w}px: prima della scelta l'elenco viene dopo la carta; scelta un'acqua: carta, dati dell'acqua, elenco, diario, fonti`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      const { errors } = await open(page);
      await expect(page.locator("#wst")).toContainText("entro 20 km");
      let o = Object.fromEntries(await ordine(page));
      if (w <= 820) expect(o.wbox).toBeGreaterThan(o.map); // dalla 0.59.0 sul computer la carta è nella colonna dei filtri
      await expect(page.locator("#hbox")).toBeHidden(); // dalla 0.58.0 i dati dell'acqua stanno nella valutazione, che compare scelta un'acqua
      await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
      await expect(page.locator("#msg")).toContainText("Verzasca"); await apriDet(page); // 0.68.0: il dettaglio è chiuso all'avvio
      o = await ordine(page);
      if (w > 820) o = o.filter(x => x[0] !== "map" && x[0] !== "wbox"); // sul computer la carta (0.59.0) e l'elenco (0.61.0) sono nella colonna dei filtri
      const ys = o.map(x => x[1]);
      expect(ys).toEqual([...ys].sort((a, b) => a - b));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      expect(errors).toEqual([]);
    });
  }

  test("dopo la scelta si può toccare un'altra acqua dell'elenco e la pagina torna ai suoi dati", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); await apriDet(page); // 0.68.0: il dettaglio è chiuso all'avvio
    const m = page.locator("#tr .lnk", { hasText: "Moesa" });
    await m.scrollIntoViewIfNeeded();
    await m.click();
    await expect(page.locator("#msg")).toContainText("Moesa");
    await page.waitForTimeout(800);
    await expect(page.locator("#hbox h2")).toBeInViewport();
  });
});

test.describe("Piè di pagina (0.23.0)", () => {
  test("mostra marchio, diritti riservati e versione uguale a package.json", async ({ page }) => {
    const { errors } = await open(page);
    const f = page.locator("footer.pie");
    await expect(f).toContainText("Pess, Grapin e Capott");
    await expect(f).toContainText(`© ${new Date().getFullYear()} Diritti riservati`);
    await expect(page.locator("#fver")).toHaveText(require("../package.json").version);
    expect(errors).toEqual([]);
  });
  for (const w of [360, 1200]) {
    test(`a ${w}px sta in fondo alla pagina, sotto le fonti, senza scorrimento orizzontale`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await open(page);
      const fo = await page.locator("#fonti").boundingBox(), pi = await page.locator("footer.pie").boundingBox();
      expect(pi.y).toBeGreaterThan(fo.y + fo.height - 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Anno nel piè di pagina (0.23.1)", () => {
  test("l'anno segue la data del telefono", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2027-01-02T10:00:00+01:00"));
    const { errors } = await open(page);
    await expect(page.locator("footer.pie")).toContainText("© 2027 Diritti riservati");
    expect(errors).toEqual([]);
  });
});

test.describe("Andiamo a pesca! (0.24.0)", () => {
  const RIS = ["#map", "#wbox", "#dbox"];
  test("all'avvio si vedono solo i filtri, il pulsante e le fonti", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    for (const h of ["Quando vai a pescare?", "Punto di partenza", "Raggio d'azione", "Che pesce cerchi?", "Come vuoi pescare?"])
      await expect(page.locator("h2", { hasText: h })).toBeVisible();
    await expect(page.locator("#vai")).toHaveText("Andiamo a pesca!");
    for (const x of RIS) await expect(page.locator(x)).toBeHidden();
    await expect(page.locator("#riep")).toBeHidden();
    await expect(page.locator("#fbtn")).toBeVisible();
    await expect(page.locator("footer.pie")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("il pulsante mostra carta, elenco e diario e riduce i filtri a un riepilogo", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    await page.locator("#r").fill("30");
    await page.locator("#vai").click();
    for (const x of RIS) await expect(page.locator(x)).toBeVisible();
    await expect(page.locator("#riep")).toBeVisible();
    await expect(page.locator("#riept")).toHaveText("Oggi · da Bellinzona · entro 30 km · Tutti i pesci · Qualsiasi tecnica");
    for (const id of ["#giorno", "#q", "#r", "#specie", "#tecnica", "#vai"]) await expect(page.locator(id)).toBeHidden();
    await expect(page.locator("#riep")).toBeFocused();
    await expect(page.locator("#wst")).toContainText("entro 30 km");
    // la carta, creata quando era nascosta, ha la sua misura vera e le tessere
    const b = await page.locator("#map").boundingBox();
    expect(b.width).toBeGreaterThan(200);
    await expect(page.locator(".leaflet-tile-loaded").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("Cambia i filtri li riapre, i risultati restano e si aggiornano; il pulsante li richiude", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    await page.locator("#cambia").click();
    await expect(page.locator("#riep")).toBeHidden();
    await expect(page.locator("#fprimo")).toBeFocused(); // dalla 0.31.1 (prima #giorno)
    for (const x of RIS) await expect(page.locator(x)).toBeVisible();
    await page.locator("#r").fill("12");
    await expect(page.locator("#wst")).toContainText("entro 12 km");
    await page.locator("#vai").click();
    await expect(page.locator("#riept")).toContainText("entro 12 km");
    await expect(page.locator("#r")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("da tastiera: Invio sul pulsante e su Cambia i filtri", async ({ page }) => {
    await open(page, { soloFiltri: true });
    await page.locator("#vai").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#riep")).toBeFocused();
    await page.locator("#cambia").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#fprimo")).toBeFocused(); // dalla 0.31.1 (prima #giorno)
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [1200, "light"]]) {
    test(`a ${w}px (${cs}) prima e dopo il pulsante: niente scorrimento orizzontale, pulsante grande`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs });
      await page.setViewportSize({ width: w, height: 900 });
      await open(page, { soloFiltri: true });
      const v = await page.locator("#vai").boundingBox();
      expect(v.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.locator("#vai").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const r = await page.locator("#riep").boundingBox(), m = await page.locator("#map").boundingBox();
      if (w === 360) expect(m.y).toBeGreaterThan(r.y);
    });
  }

  test("senza carta swisstopo il disco radar compare dopo il pulsante", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true, leafletOk: false });
    await page.locator("#vai").click();
    await expect(page.locator("#fig")).toBeVisible();
    expect(await page.locator("#s circle").count()).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

test.describe("Frase del punto di partenza (0.24.1)", () => {
  test("non invita a toccare la carta, che all'apertura non si vede", async ({ page }) => {
    await open(page, { soloFiltri: true });
    await expect(page.locator("p.or")).toHaveText("oppure cerca una località ticinese");
  });
});

test.describe("Cookie e dati (0.25.0)", () => {
  const KEYP = "herefishy.v1", KEYD = "herefishy-diario-v1", KEYC = "herefishy-consenso";
  const ls = (page, k) => page.evaluate(k => localStorage.getItem(k), k);
  const USCITA = [{ id: "a1", giorno: "2026-12-01", inizio: "08:00", fine: "10:00", acqua: { nome: "Ticino" }, catture: [] }];

  test("alla prima apertura compare l'avviso con Accetta e Rifiuta, e finché non scegli non si salva niente", async ({ page }) => {
    const { errors } = await open(page, { consenso: null, soloFiltri: true });
    const c = page.locator("#cons");
    await expect(c).toBeVisible();
    await expect(c.locator("h2")).toHaveText("Cookie e dati");
    await expect(c).toContainText("non usa cookie, pubblicità o strumenti di tracciamento");
    await expect(page.locator("#consok")).toHaveText("Accetta");
    await expect(page.locator("#consno")).toHaveText("Rifiuta");
    await page.locator("#r").fill("33");
    await expect(page.locator("#kmv")).toHaveText("33");
    expect(await ls(page, KEYP)).toBeNull();
    expect(await ls(page, KEYC)).toBeNull();
    await expect(page.locator("#dnew")).toBeDisabled();
    await expect(page.locator("#doff")).not.toHaveAttribute("hidden");
    expect(errors).toEqual([]);
  });

  test("Accetta: l'avviso sparisce, partenza e raggio si salvano e restano dopo il ricaricamento", async ({ page }) => {
    await open(page, { consenso: null, soloFiltri: true });
    await page.locator("#consok").click(); await avvia(page);
    await expect(page.locator("#cons")).toBeHidden();
    expect(await ls(page, KEYC)).toBe("si");
    await page.locator("#r").fill("33");
    await expect.poll(() => ls(page, KEYP)).toContain('"r":33');
    await expect(page.locator("#dnew")).toBeEnabled();
    await expect(page.locator("#doff")).toBeHidden();
    await page.reload(); await avvia(page);
    await expect(page.locator("#cons")).toBeHidden();
    await expect(page.locator("#kmv")).toHaveText("33");
  });

  test("Rifiuta: niente salvato, diario spento, dopo il ricaricamento nessun avviso e raggio di partenza", async ({ page }) => {
    await open(page, { consenso: null, soloFiltri: true });
    await page.locator("#consno").click(); await avvia(page);
    await expect(page.locator("#cons")).toBeHidden();
    expect(await ls(page, KEYC)).toBe("no");
    await page.locator("#r").fill("33");
    await expect(page.locator("#kmv")).toHaveText("33");
    await page.waitForTimeout(300);
    expect(await ls(page, KEYP)).toBeNull();
    await expect(page.locator("#dnew")).toBeDisabled();
    await expect(page.locator("#doff")).toBeVisible();
    await page.reload(); await avvia(page);
    await expect(page.locator("#cons")).toBeHidden();
    await expect(page.locator("#kmv")).toHaveText("20");
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([KEYC]);
  });

  test("Rifiuta dopo aver accettato: il diario si cancella solo dopo la conferma", async ({ page }) => {
    await page.addInitScript(([k, u]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(u)); }, [KEYD, USCITA]);
    await open(page);
    await expect(page.locator("#dlist")).toContainText("Uscite salvate (1)");
    await page.locator("#consapri").click();
    await expect(page.locator("#cons")).toBeVisible();
    await expect(page.locator("#const")).toBeFocused();
    await page.locator("#consno").click();
    await expect(page.locator("#consw")).toHaveText(/Nel diario c'è 1 uscita\. Se rifiuti verrà cancellato tutto/);
    await expect(page.locator("#consno")).toHaveText("Conferma: rifiuta e cancella");
    expect(await ls(page, KEYD)).not.toBeNull();
    await page.locator("#consno").click();
    await expect(page.locator("#cons")).toBeHidden();
    await expect(page.locator("#consapri")).toBeFocused();
    expect(await ls(page, KEYD)).toBeNull();
    expect(await ls(page, KEYP)).toBeNull();
    await expect(page.locator("#dlist")).not.toContainText("Uscite salvate");
    await expect(page.locator("#dnew")).toBeDisabled();
  });

  test("Cookie e dati in fondo alla pagina: da Rifiuta si può passare ad Accetta e il diario si accende", async ({ page }) => {
    await open(page, { consenso: "no" });
    await expect(page.locator("#cons")).toBeHidden();
    await expect(page.locator("#dnew")).toBeDisabled();
    await page.locator("#consapri").click();
    await page.locator("#consok").click();
    await expect(page.locator("#dnew")).toBeEnabled();
    await expect.poll(() => ls(page, KEYP)).not.toBeNull();
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [1200, "light"]]) {
    test(`a ${w}px (${cs}) l'avviso sta nello schermo, pulsanti grandi, niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs });
      await page.setViewportSize({ width: w, height: 760 });
      await open(page, { consenso: null, soloFiltri: true });
      const b = await page.locator("#cons").boundingBox();
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(w);
      expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(760);
      for (const id of ["#consok", "#consno"]) expect((await page.locator(id).boundingBox()).height).toBeGreaterThanOrEqual(44);
      await expect(page.locator("#consok")).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Fonti discrete (0.25.1)", () => {
  test("titolo con il punto di domanda, più piccolo dei titoli dell'app e senza riquadro", async ({ page }) => {
    await open(page);
    const t = await page.locator("#fonti h2").evaluate(e => ({ f: parseFloat(getComputedStyle(e).fontSize) }));
    const h = await page.locator("#wbox h2").evaluate(e => parseFloat(getComputedStyle(e).fontSize));
    expect(t.f).toBeLessThan(h);
    expect(t.f).toBeGreaterThanOrEqual(16);
    await expect(page.locator("#fbtn")).toHaveText("Da dove arrivano i dati?");
    expect((await page.locator("#fbtn").boundingBox()).height).toBeGreaterThanOrEqual(44);
    const s = await page.locator("#fonti").evaluate(e => { const c = getComputedStyle(e); return [c.borderLeftWidth, c.backgroundColor]; });
    expect(s).toEqual(["0px", "rgba(0, 0, 0, 0)"]);
  });
});

test.describe("Insetti d'acqua da GBIF (0.26.0)", () => {
  const INS = {
    titolo: "Ritrovamenti di effimere, plecotteri e tricotteri nel Ticino", fonte: "https://www.gbif.org",
    avviso: "Ritrovamenti pubblicati su GBIF: non dicono se l'insetto c'è oggi.", generato: "2026-12-12T17:00:00Z",
    filtro: { ordini: [{ k: "E", it: "Effimere" }, { k: "P", it: "Plecotteri" }, { k: "T", it: "Tricotteri" }] },
    stadi: { a: "adulto", l: "larva", p: "pupa" },
    dataset: [{ key: "ds1", titolo: "Ephemeroptera del museo", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/ds1" }],
    r: [
      ["E", "Baetis rhodani", "Baetidae", 46.23, 8.855, 3535, 2024, 6, "l", 0],     // vicino alla Verzasca e dentro il Lago di Vogorno
      ["E", "Baetis rhodani", "Baetidae", 46.24, 8.846, 500, 2001, 5, "a", 0, 3],   // sulla Verzasca, 3 ritrovamenti uguali
      ["P", "Perla grandis", "Perlidae", 46.23, 8.90, 1000, 2010, 7, null, 0],      // a circa 4 km: fuori dalla precisione
      ["T", "Rhyacophila dorsalis", "Rhyacophilidae", 46.21, 8.845, null, 2012, 8, "a", 0], // senza precisione: non assegnato
      ["T", "<img src=x onerror=alert(1)>", null, 46.25, 8.848, 200, 2015, 9, null, 0],
    ],
  };
  // Dalla 0.26.1 il riquadro compare solo con la pesca a mosca.
  // Dalla 0.31.2 il riquadro è chiuso: si apre toccando il titolo.
  // Dalla 0.58.0 il riquadro sta dentro «Valutazione della giornata», che compare scelta un'acqua: si apre dopo la scelta.
  const mosca = async page => { await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("mosca"); };
  const tocca = async (page, sel, nome) => { await page.locator(sel + " .lnk", { hasText: nome }).click(); await apriIns(page); };

  test("toccando un fiume mostra le specie trovate entro la precisione del dato, con mesi, stadi e fonte", async ({ page }) => {
    const { errors } = await open(page, { insetti: INS }); await mosca(page);
    await tocca(page, "#tr", "Verzasca");
    const b = page.locator("#ilist");
    await expect(b).toContainText("Verzasca: 2 specie trovate nei dintorni.");
    await expect(b.locator("h3", { hasText: "Effimere (1)" })).toBeVisible();
    await expect(b.locator("li", { hasText: "Baetis rhodani" })).toContainText("4 ritrovamenti, 2001–2024. Mesi — larva: giugno; adulto: maggio.");
    await expect(b).not.toContainText("Perla grandis");
    await expect(b).not.toContainText("Rhyacophila");
    await expect(b.locator('a[href="https://www.gbif.org"]')).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await expect(b.locator('a[href="https://www.gbif.org/dataset/ds1"]')).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale (le raccolte sono in «Come funziona»)
    await expect(b).not.toContainText("(CC BY 4.0)"); // 0.75.0: licenze delle raccolte in «Come funziona»
    expect(errors).toEqual([]);
  });

  test("con le moschette il riquadro e l'etichetta dei fiumi ci sono come con la mosca (0.91.0)", async ({ page }) => {
    const { errors } = await open(page, { insetti: INS });
    await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("moschette");
    await tocca(page, "#tr", "Verzasca");
    await expect(page.locator("#ibox")).toBeVisible();
    await expect(page.locator("#ilist")).toContainText("Verzasca: 2 specie trovate nei dintorni.");
    await page.locator("#tecnica").selectOption("spinning");
    await expect(page.locator("#ibox")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("i nomi ricevuti sono trattati come testo", async ({ page }) => {
    const { errors } = await open(page, { insetti: INS }); await mosca(page);
    await tocca(page, "#tr", "Verzasca");
    await expect(page.locator("#ilist")).toContainText("<img src=x onerror=alert(1)>");
    await expect(page.locator("#ilist img")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("lago: un ritrovamento dentro il lago è a meno di 100 m", async ({ page }) => {
    await open(page, { insetti: INS }); await mosca(page);
    await tocca(page, "#tl", "Lago di Vogorno");
    await expect(page.locator("#ilist li", { hasText: "Baetis rhodani" })).toContainText("Punto a meno di 100 m dall'acqua, preciso entro 3,5 km.");
  });

  test("acqua senza ritrovamenti vicini: lo dice senza concludere che non ci sono insetti", async ({ page }) => {
    await open(page, { insetti: INS }); await mosca(page);
    await tocca(page, "#tr", "Moesa");
    await expect(page.locator("#ilist")).toContainText("Moesa: nei dati GBIF non ci sono ritrovamenti vicini a quest'acqua. Non vuol dire che non ci siano insetti");
  });

  test("file assente: messaggio chiaro, nessun errore, il resto della scheda funziona", async ({ page }) => {
    const { errors } = await open(page); await mosca(page);
    await tocca(page, "#tr", "Verzasca");
    await expect(page.locator("#ilist")).toContainText("I dati sugli insetti d'acqua non sono disponibili in questo momento.");
    await expect(page.locator("#msg")).toContainText("Verzasca");
    expect(errors).toEqual([]);
  });

  test("telefono 360 px: niente scorrimento orizzontale con la lista degli insetti", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, { insetti: INS }); await mosca(page);
    await tocca(page, "#tr", "Verzasca");
    await expect(page.locator("#ilist li").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("lo script tiene solo specie con coordinate e licenze aperte, unisce i ritrovamenti uguali, cita i dataset", async () => {
    const { spawn, execFileSync } = require("child_process"), fs = require("fs"), os = require("os"), p = require("path");
    const out = p.join(os.tmpdir(), "insetti-test.json"), port = "4198";
    const srv = spawn(process.execPath, [p.join(__dirname, "fixtures", "gbif-mock.js")], { env: { ...process.env, PORT: port } });
    try {
      await new Promise(r => srv.stdout.once("data", r));
      execFileSync(process.execPath, [p.join(__dirname, "..", "scripts", "build-insetti.js")], { env: { ...process.env, GBIF_API: "http://localhost:" + port, DELAY_MS: "1", OUT: out } });
    } finally { srv.kill(); }
    const D = JSON.parse(fs.readFileSync(out, "utf8"));
    expect(D.r).toEqual([
      ["E", "Baetis rhodani", "Baetidae", 46.33607, 8.76991, 3535, 2024, 6, "l", 0, 2],
      ["E", "Ecdyonurus helveticus", "Baetidae", 46.33607, 8.76991, null, 2024, 6, "a", 0, 1],
      ["T", "Rhyacophila dorsalis", "Rhyacophilidae", 46.33607, 8.76991, 3535, 2024, 6, "l", 1, 1], // record CC0 in un dataset CC BY-NC
    ]);
    expect(D.scartati_licenza).toBe(2); // Perla grandis (CC BY-ND) e, dalla 0.86.0, Perla marginata (CC BY-NC): scartate
    expect(D.dataset.map(x => [x.key, x.licenza, x.licenza_dataset, x.url])).toEqual([["ds1", "CC BY 4.0", undefined, "https://www.gbif.org/dataset/ds1"], ["ds5", "CC0 1.0", "CC BY-NC 4.0", "https://www.gbif.org/dataset/ds5"]]); // si cita la licenza dei record usati
    expect(D.fonte).toBe("https://www.gbif.org");
  });

  test("più di 5 specie: si vedono le più trovate e un pulsante mostra tutte, anche da tastiera", async ({ page }) => {
    const molti = { ...INS, r: Array.from({ length: 7 }, (_, i) => ["T", "Specie " + String.fromCharCode(65 + i), null, 46.24, 8.846, 500, 2020, 6, null, 0, 10 - i]) };
    const { errors } = await open(page, { insetti: molti }); await mosca(page);
    await tocca(page, "#tr", "Verzasca"); // dalla 0.58.0 il riquadro si apre dopo la scelta dell'acqua
    const b = page.locator("#ilist"), sp = b.locator("ul.ins:not(.ical ul) > li"); // dalla 0.27.0 il calendario ha una sua lista
    await expect(b.locator("h3:not(.ical h3)")).toHaveText("Tricotteri (7)");
    await expect(sp).toHaveCount(5);
    await expect(sp.first()).toContainText("Specie A");
    await expect(sp.first()).toContainText("10 ritrovamenti, 2020. Mesi — stadio non indicato: giugno.");
    await b.locator("details.insg > summary").click(); // 0.53.0: gruppi chiusi, si aprono con un tocco
    const t = b.locator(".itog");
    await expect(t).toHaveText("Mostra di più (altre 2 specie)"); // 0.78.0 (richiesta di DaDo): stessa scritta «Mostra di più» di tutti gli elenchi
    await expect(t).toHaveAttribute("aria-expanded", "false");
    await t.focus(); await page.keyboard.press("Enter");
    await expect(sp).toHaveCount(7);
    await expect(b.locator(".itog")).toHaveText("Mostra di meno");
    await expect(b.locator(".itog")).toBeFocused();
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(sp).toHaveCount(5); // cambiando acqua la lista torna corta
    expect(errors).toEqual([]);
  });

  test("file reale, se presente: struttura valida, solo licenze aperte, ogni dataset citato", async () => {
    const fs = require("fs"), p = require("path").join(__dirname, "..", "data", "insetti-ti.json");
    test.skip(!fs.existsSync(p), "file non ancora generato dall'automazione");
    const D = JSON.parse(fs.readFileSync(p, "utf8"));
    expect(D.fonte).toBe("https://www.gbif.org");
    expect(D.r.length).toBeGreaterThan(0);
    for (const x of D.dataset) { expect(["CC0 1.0", "CC BY 4.0"]).toContain(x.licenza); /* 0.86.0 (scelta di DaDo): niente CC BY-NC */ expect(x.url).toMatch(/^https:\/\/www\.gbif\.org\/dataset\//); }
    // Controllo in JavaScript semplice: decine di migliaia di righe, un expect per riga sarebbe troppo lento.
    const male = D.r.filter(r => !["E", "P", "T"].includes(r[0]) || typeof r[1] !== "string" || !(r[3] > 45.7 && r[3] < 46.7 && r[4] > 8.3 && r[4] < 9.3) || !D.dataset[r[9]] || !(r[10] >= 1));
    expect(male.slice(0, 5)).toEqual([]);
  });
});

test.describe("Insetti solo con la pesca a mosca (0.26.1)", () => {
  const INS1 = { fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-12T17:00:00Z", filtro: { ordini: [{ k: "E", it: "Effimere" }] }, stadi: {},
    dataset: [{ titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/d" }], r: [["E", "Baetis rhodani", null, 46.24, 8.846, 500, 2001, 5, null, 0, 1]] };
  test("senza tecnica o con un'altra tecnica il riquadro non c'è e il file non si scarica; con la mosca compare", async ({ page }) => {
    let scaricato = 0;
    page.on("request", r => { if (r.url().includes("insetti-ti.json")) scaricato++; });
    const { errors } = await open(page, { insetti: INS1 });
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(page.locator("#msg")).toContainText("Verzasca");
    await expect(page.locator("#ibox")).toBeHidden();
    await expect(page.locator("#tecnica")).toBeEnabled();
    await page.locator("#tecnica").selectOption("spinning");
    await expect(page.locator("#ibox")).toBeHidden();
    expect(scaricato).toBe(0);
    await page.locator("#tecnica").selectOption("mosca");
    await apriDet(page); // 0.68.0: il dettaglio è chiuso all'avvio
    await expect(page.locator("#ibox")).toBeVisible();
    await expect(page.locator("#ilist")).toContainText("Verzasca: 1 specie trovata nei dintorni.");
    await page.locator("#tecnica").selectOption("");
    await expect(page.locator("#ibox")).toBeHidden();
    expect(errors).toEqual([]);
  });
});

test.describe("Calendario degli adulti (0.27.0)", () => {
  const CAL = {
    fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-12T17:00:00Z",
    filtro: { ordini: [{ k: "E", it: "Effimere" }, { k: "P", it: "Plecotteri" }, { k: "T", it: "Tricotteri" }] },
    stadi: { a: "adulto", l: "larva", p: "pupa" },
    dataset: [{ titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/d" }],
    r: [
      ["E", "Baetis rhodani", "Baetidae", 46.24, 8.846, 500, 2001, 5, "a", 0, 3],      // adulti a maggio (3)
      ["E", "Ecdyonurus venosus", "Heptageniidae", 46.24, 8.846, 500, 2010, 6, "a", 0], // adulto a giugno
      ["T", "Hydropsyche <b>x</b>", null, 46.24, 8.846, 500, 2015, 6, "l", 0],         // solo larve: nessun adulto
      ["T", "Rhyacophila dorsalis", null, 46.00, 8.95, 100, 2012, 6, "a", 0],          // lontano: conta solo nel calendario del Ticino
    ],
  };
  const mosca = async page => { await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("mosca"); };

  test("mese scelto: conteggi per gruppo, mese con più raccolte, specie con adulti in cima e nota", async ({ page }) => {
    const { errors } = await open(page, { insetti: CAL });
    await page.locator("#giorno").fill("2026-06-15");
    await mosca(page);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    const c = page.locator("#ilist .ical");
    await expect(c.locator("h3")).toHaveText("Calendario degli adulti: giugno");
    await expect(c).toContainText("1 specie di quelle trovate qui ha adulti già raccolti in Ticino a giugno: effimere 1.");
    await expect(c).toContainText("Effimere: adulti raccolti in Ticino a giugno 1 volta, su 4 in tutto l'anno; il mese con più raccolte è maggio.");
    await expect(c).toContainText("Tricotteri: adulti raccolti in Ticino a giugno 1 volta, su 1 in tutto l'anno; il mese con più raccolte è giugno.");
    await expect(c).not.toContainText("Plecotteri");
    await expect(c).toContainText("non è una previsione di schiusa per il giorno scelto. Per 1 specie di questa lista non ci sono adulti registrati.");
    const eff = page.locator("#ilist li", { hasText: "Heptageniidae" });
    await expect(eff.locator(".iadu")).toHaveText("adulti a giugno");
    await expect(eff).toContainText("Adulti raccolti in Ticino (periodo di volo osservato): giugno 1 pochi dati."); // 0.85.0 (richiesta di DaDo): raccolte per mese e «pochi dati»
    await expect(page.locator("#ilist li", { hasText: "Baetidae" }).locator(".iadu")).toHaveCount(0);
    // Ecdyonurus (adulti a giugno) prima di Baetis, anche se Baetis ha più ritrovamenti.
    const testo = await page.locator("#ilist").innerText();
    expect(testo.indexOf("Ecdyonurus venosus")).toBeLessThan(testo.indexOf("Baetis rhodani"));
    await expect(page.locator("#ilist b", { hasText: "x" })).toHaveCount(0);
    await expect(page.locator("#ilist")).toContainText("Hydropsyche <b>x</b>");
    expect(errors).toEqual([]);
  });

  test("cambiare il giorno aggiorna il calendario senza toccare di nuovo l'acqua", async ({ page }) => {
    const { errors } = await open(page, { insetti: CAL });
    await page.locator("#giorno").fill("2026-06-15");
    await mosca(page);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(page.locator("#ilist .ical h3")).toHaveText("Calendario degli adulti: giugno");
    await page.locator("#giorno").fill("2026-05-20");
    await expect(page.locator("#ilist .ical h3")).toHaveText("Calendario degli adulti: maggio");
    await expect(page.locator("#ilist .ical")).toContainText("Effimere: adulti raccolti in Ticino a maggio 3 volte, su 4 in tutto l'anno");
    await expect(page.locator("#ilist li", { hasText: "Baetidae" }).locator(".iadu")).toHaveText("adulti a maggio");
    expect(errors).toEqual([]);
  });

  test("mese senza adulti: lo dice chiaramente", async ({ page }) => {
    await open(page, { insetti: CAL });
    await page.locator("#giorno").fill("2026-06-15");
    await mosca(page);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await page.locator("#giorno").fill("2026-11-10");
    await expect(page.locator("#ilist .ical")).toContainText("Nessuna delle specie trovate qui ha adulti raccolti in Ticino a novembre.");
    await expect(page.locator("#ilist .iadu")).toHaveCount(0);
  });
});

test.describe("Etichetta degli insetti sui fiumi (0.28.0)", () => {
  const LAB = {
    fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-12T17:00:00Z",
    filtro: { ordini: [{ k: "E", it: "Effimere" }, { k: "T", it: "Tricotteri" }] }, stadi: { a: "adulto", l: "larva" },
    dataset: [{ titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/d" }],
    r: [
      ["E", "Baetis rhodani", null, 46.24, 8.846, 500, 2001, 5, "a", 0],     // Verzasca: adulti a maggio
      ["E", "Ecdyonurus venosus", null, 46.24, 8.846, 500, 2010, 6, "l", 0], // Verzasca: solo larve
    ],
  };
  const mosca = async page => { await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("mosca"); };
  const riga = (page, n) => page.locator("#tr tr", { has: page.locator(".nm", { hasText: n }) });

  test("con la mosca: verde se ci sono adulti nel mese, giallo se no, grigio senza ritrovamenti; si aggiorna col giorno", async ({ page }) => {
    const { errors } = await open(page, { insetti: LAB });
    await page.locator("#giorno").fill("2026-05-15");
    await mosca(page);
    const v = riga(page, "Verzasca").locator(".ilab");
    await expect(v).toHaveText("Insetti: 1 specie con adulti raccolti a maggio");
    await expect(v).toHaveClass(/\biv\b/);
    const m = riga(page, "Moesa").locator(".ilab");
    await expect(m).toHaveText("Insetti: nessun ritrovamento vicino");
    await expect(m).toHaveClass(/\bin\b/);
    await page.locator("#giorno").fill("2026-06-15");
    await expect(v).toHaveText("Insetti: trovati, nessun adulto raccolto a giugno");
    await expect(v).toHaveClass(/\big\b/);
    await expect(page.locator("#tl .ilab")).toHaveCount(0); // solo i fiumi
    expect(errors).toEqual([]);
  });

  test("senza la mosca nessuna etichetta e il file non si scarica", async ({ page }) => {
    let scaricato = 0;
    page.on("request", r => { if (r.url().includes("insetti-ti.json")) scaricato++; });
    const { errors } = await open(page, { insetti: LAB });
    await page.locator("#tecnica").selectOption("spinning");
    await expect(page.locator("#tr .ilab")).toHaveCount(0);
    expect(scaricato).toBe(0);
    await page.locator("#tecnica").selectOption("mosca");
    await expect(page.locator("#tr .ilab").first()).toBeVisible();
    await page.locator("#tecnica").selectOption("");
    await expect(page.locator("#tr .ilab")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("file degli insetti assente: nessuna etichetta, l'elenco resta", async ({ page }) => {
    const { errors } = await open(page);
    await mosca(page);
    await expect(page.locator("#tr .lnk", { hasText: "Verzasca" })).toBeVisible();
    await page.waitForTimeout(300);
    await expect(page.locator("#tr .ilab")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("Temperatura accanto al calendario (0.29.0)", () => {
  const INSX = {
    fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-12T17:00:00Z",
    filtro: { ordini: [{ k: "E", it: "Effimere" }] }, stadi: { a: "adulto" },
    dataset: [{ titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/d" }],
    r: [
      ["E", "Baetis rhodani", null, 46.19, 9.01, 500, 2001, 5, "a", 0],   // Ticino
      ["E", "Baetis rhodani", null, 46.24, 8.846, 500, 2001, 5, "a", 0],  // Verzasca
      ["E", "Baetis rhodani", null, 46.29, 9.085, 500, 2001, 5, "a", 0],  // Moesa
    ],
  };
  const t = new Date(Date.now() - 10 * 60e3).toISOString();
  const HX = {
    stazioni: [
      { no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 },
      { no: "2068", name: "Riazzino <b>x</b>", riverName: "Ticino", latitude: 46.163, longitude: 8.91 },
      { no: "2605", name: "Lavertezzo, Campiòi", riverName: "Verzasca", latitude: 46.249, longitude: 8.845 },
    ],
    live: [
      { stationNo: "2020", parameterName: "Q", timestamp: t, value: 17 },
      { stationNo: "2068", parameterName: "WT", timestamp: t, value: 9.34 },
      { stationNo: "2605", parameterName: "Q", timestamp: t, value: 3 },
    ],
    ore: [], mesi: [],
  };
  const vai = async (page, n) => {
    await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("mosca");
    await page.locator("#tr .lnk", { hasText: n }).click();
    await apriIns(page); // dalla 0.31.2 il riquadro è chiuso; dalla 0.58.0 si apre dopo la scelta dell'acqua
    await expect(page.locator("#ilist .ical")).toBeVisible();
  };

  test("mostra la temperatura della stazione che la misura sullo stesso fiume, come testo, senza ora di schiusa", async ({ page }) => {
    const { errors } = await open(page, { insetti: INSX, hydro: HX });
    await vai(page, "Ticino");
    const p = page.locator("#ilist .ical .itmp");
    await expect(p).toContainText("9,3 °C");
    await expect(p).toContainText("(stazione UFAM Riazzino <b>x</b>). Gli studi trovati non permettono di ricavarne l'ora della schiusa.");
    await expect(p).toContainText("Temperatura dell'acqua misurata oggi alle ");
    await expect(page.locator("#ilist b", { hasText: /^x$/ })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("stazione senza temperatura e fiume senza stazione", async ({ page }) => {
    await open(page, { insetti: INSX, hydro: HX });
    await vai(page, "Verzasca");
    await expect(page.locator("#ilist .ical")).toContainText("Temperatura dell'acqua: le stazioni UFAM su questo corso d'acqua non la misurano.");
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#ilist .ical")).toContainText("Temperatura dell'acqua: nessuna stazione UFAM attiva su questo corso d'acqua.");
  });

  test("senza le misure UFAM il calendario resta, senza riga della temperatura", async ({ page }) => {
    const { errors } = await open(page, { insetti: INSX });
    await vai(page, "Ticino");
    await expect(page.locator("#ilist .ical")).not.toContainText("Temperatura dell'acqua");
    expect(errors).toEqual([]);
  });
});

test.describe("Riquadri compressi con il pesce colorato (0.31.0)", () => {
  const H = { stazioni: [{ no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 }],
    live: [{ stationNo: "2020", parameterName: "Q", timestamp: "2026-12-11T15:50:00Z", value: 17 }], ore: [], mesi: [] };
  const HD = q => ({ fonte: "UFAM", url: "https://www.hydrodaten.admin.ch/", avviso: "x", generato: "2026-12-11T16:20:00Z",
    stazioni: { "2020": { nome: "Bellinzona", acqua: "Ticino", ora: "11.12.2026 17:00", parametri: [{ p: "Q", nome: "Abfluss", unita: "m³/s", ultimo: q }],
      pericolo: { p: "Q", nome: "Abfluss", unita: "m³/s", soglie: [{ livello: 5, testo: "> 1800" }, { livello: 4, testo: "1450 - 1800" }, { livello: 3, testo: "1100 - 1450" }, { livello: 2, testo: "700 - 1100" }, { livello: 1, testo: "< 700" }] } } } });
  const at = async (page, q) => { await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00")); return open(page, { hydro: H, hd: HD(q) }); };
  const tocca = (page, sel, n) => page.locator(sel + " .lnk", { hasText: n }).click();
  const val = (page, k) => page.locator(`#${k}val`);

  test("i riquadri sono chiusi; il titolo li apre e li chiude, anche da tastiera", async ({ page }) => {
    const { errors } = await open(page);
    for (const k of ["h", "l", "m", "p", "z"]) {
      await expect(page.locator(`#${k}tog`)).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator(`#${k}body`)).toBeHidden();
      await expect(val(page, k)).toBeEmpty(); // nessun pesce prima di scegliere un'acqua
    }
    await tocca(page, "#tr", "Verzasca");
    await apriDet(page); await page.locator("#ptog").click();
    await expect(page.locator("#pbody")).toBeVisible();
    await expect(page.locator("#ptog")).toHaveAttribute("aria-expanded", "true");
    await page.locator("#ztog").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#zbody")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("#zbody")).toBeHidden();
    const b = await page.locator("#ptog").boundingBox();
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(errors).toEqual([]);
  });

  for (const [q, c, t] of [[300, "v", "nessun limite"], [750, "g", "attenzione"], [1500, "r", "sconsigliato"]]) {
    test(`livello e temperatura: portata ${q} m³/s → pesce ${c} «${t}»`, async ({ page }) => {
      const { errors } = await at(page, q);
      await tocca(page, "#tr", "Ticino");
      await expect(val(page, "h")).toHaveText(t);
      await expect(val(page, "h")).toHaveClass(new RegExp(`rv-${c}\\b`));
      await expect(page.locator("#htog > svg.ricon")).toHaveAttribute("aria-hidden", "true"); // dalla 0.31.3 icona a tema (prima svg.rfish); dalla 0.77.0 (scelta di DaDo) accanto al titolo
      await expect(val(page, "m")).toHaveText("nessun giudizio");
      await expect(val(page, "m")).toHaveClass(/rv-n\b/);
      expect(errors).toEqual([]);
    });
  }

  test("senza misure: grigio «nessun giudizio»; periodi non disponibili: «nessun dato»", async ({ page }) => {
    await open(page);
    await tocca(page, "#tr", "Moesa");
    await expect(val(page, "h")).toHaveText("nessun giudizio");
    await expect(val(page, "l")).toHaveText("nessun giudizio");
    await expect(val(page, "p")).toHaveText("nessun dato");
  });

  // Dalla 0.34.0 le zone seguono i tratti ufficiali: qui si controlla il ripiego sul confronto per nome (file dei tratti mancante).
  test("periodi e zone seguono lo stato mostrato nei riquadri", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-04-15T10:00:00"));
    const { errors } = await open(page, { periodi: "reale", zgeo: null });
    await tocca(page, "#tl", "Lago Maggiore");
    await expect(page.locator("#plist")).toContainText("Lago Maggiore");
    const txt = await page.locator("#plist p").first().textContent();
    const atteso = txt.includes("pesca chiusa") ? ["r", "chiusa"] : txt.includes("Da verificare") ? ["g", "da verificare"] : ["v", "aperta"];
    await expect(val(page, "p")).toHaveText(atteso[1]);
    await expect(val(page, "p")).toHaveClass(new RegExp(`rv-${atteso[0]}\\b`));
    const nom = (await page.locator("#zlist").textContent()).includes("il decreto non lo nomina");
    await expect(val(page, "z")).toHaveText(nom ? "non nominata" : "nominata nel decreto");
    await expect(val(page, "z")).toHaveClass(nom ? /rv-v\b/ : /rv-g\b/);
    expect(errors).toEqual([]);
  });
});

test.describe("Cambia i filtri senza aprire il calendario (0.31.1)", () => {
  test("il cursore va sul titolo dei filtri, non sulla casella del giorno (bug segnalato da DaDo)", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const { errors } = await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    await page.locator("#cambia").click();
    await expect(page.locator("#giorno")).not.toBeFocused();
    await expect(page.locator("#fprimo")).toBeFocused();
    await expect(page.locator("#fprimo")).toBeInViewport();
    await expect(page.locator("#giorno")).toBeEnabled();
    expect(errors).toEqual([]);
  });
});

test.describe("Insetti compressi con il pesce colorato (0.31.2)", () => {
  const INSP = {
    fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-12T17:00:00Z",
    filtro: { ordini: [{ k: "E", it: "Effimere" }] }, stadi: { a: "adulto", l: "larva" },
    dataset: [{ titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/d" }],
    r: [["E", "Baetis rhodani", null, 46.24, 8.846, 500, 2001, 5, "a", 0], ["E", "Ecdyonurus venosus", null, 46.24, 8.846, 500, 2010, 6, "l", 0]],
  };
  const mosca = async page => { await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("mosca"); };
  const v = page => page.locator("#insval");

  test("chiuso con il titolo; pesce verde, giallo o grigio come l'etichetta dei fiumi; si apre col titolo", async ({ page }) => {
    const { errors } = await open(page, { insetti: INSP });
    await page.locator("#giorno").fill("2026-05-15");
    await mosca(page);
    await expect(page.locator("#instog")).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#insbody")).toBeHidden();
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); await apriDet(page); // 0.68.0: il dettaglio è chiuso all'avvio
    await expect(v(page)).toHaveText("adulti a maggio: 1 specie");
    await expect(v(page)).toHaveClass(/rv-v\b/);
    await page.locator("#giorno").fill("2026-06-15");
    await expect(v(page)).toHaveText("nessun adulto a giugno");
    await expect(v(page)).toHaveClass(/rv-g\b/);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(v(page)).toHaveText("nessun ritrovamento vicino");
    await expect(v(page)).toHaveClass(/rv-n\b/);
    await page.locator("#instog").click();
    await expect(page.locator("#insbody")).toBeVisible();
    await expect(page.locator("#ilist")).toContainText("Moesa: nei dati GBIF non ci sono ritrovamenti vicini");
    expect(errors).toEqual([]);
  });

  test("file degli insetti assente: pesce grigio «nessun dato»", async ({ page }) => {
    const { errors } = await open(page);
    await mosca(page);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(v(page)).toHaveText("nessun dato");
    await expect(v(page)).toHaveClass(/rv-n\b/);
    expect(errors).toEqual([]);
  });
});

test.describe("Icone a tema nei riquadri (0.31.3)", () => {
  test("ogni riquadro ha la sua icona, diversa dalle altre, decorativa e con la parola accanto", async ({ page }) => {
    const { errors } = await open(page, { insetti: { fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-12T17:00:00Z", filtro: { ordini: [] }, stadi: {}, dataset: [], r: [] } });
    await page.locator("#tecnica").selectOption("mosca");
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); await apriDet(page); // 0.68.0: il dettaglio è chiuso all'avvio
    await expect(page.locator("#insval")).toHaveText("nessun ritrovamento vicino");
    const forme = [];
    for (const k of ["h", "l", "m", "p", "z", "ins"]) {
      const svg = page.locator(`#${k}tog > svg.ricon`); // 0.77.0 (scelta di DaDo): l'icona colorata è accanto al titolo, al posto di quella a linee
      await expect(svg).toHaveAttribute("aria-hidden", "true");
      expect((await page.locator(`#${k}val span`).textContent()).length).toBeGreaterThan(0);
      forme.push(await svg.innerHTML());
      const b = await svg.boundingBox(); expect(b.width).toBeGreaterThanOrEqual(24);
    }
    expect(new Set(forme).size).toBe(6);
    await expect(page.locator("svg.rfish")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("Laghi e fiumi compressi nell'elenco (0.32.0)", () => {
  test("dopo la ricerca le sezioni sono chiuse con il numero di acque; si aprono e si richiudono quando si vuole", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    for (const k of ["tl", "tr"]) {
      await expect(page.locator(`#${k}tog`)).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator(`#${k}body`)).toBeHidden();
    }
    await expect(page.locator("#tltog")).toHaveText("Laghi (2)");
    await expect(page.locator("#trtog")).toHaveText("Fiumi (3)");
    await page.locator("#trtog").click();
    await expect(page.locator("#trbody")).toBeVisible();
    await expect(page.locator("#tlbody")).toBeHidden(); // si apre solo quella scelta
    await expect(page.locator("#tr .lnk", { hasText: "Verzasca" })).toBeVisible();
    await page.locator("#trtog").click();
    await expect(page.locator("#trbody")).toBeHidden();
    await page.locator("#tltog").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#tlbody")).toBeVisible();
    await expect(page.locator("#tltog")).toHaveAttribute("aria-expanded", "true");
    expect((await page.locator("#tltog").boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(errors).toEqual([]);
  });

  test("la sezione aperta resta aperta quando l'elenco si aggiorna (raggio diverso)", async ({ page }) => {
    await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    await page.locator("#trtog").click();
    await page.locator("#cambia").click();
    await page.locator("#r").fill("12");
    await expect(page.locator("#wst")).toContainText("entro 12 km");
    await expect(page.locator("#trbody")).toBeVisible();
    await expect(page.locator("#tlbody")).toBeHidden();
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}): niente scorrimento orizzontale, titoli leggibili`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs });
      await page.setViewportSize({ width: 360, height: 800 });
      await open(page, { soloFiltri: true });
      await page.locator("#vai").click();
      await page.locator("#tltog").click(); await page.locator("#trtog").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
  }
});

test.describe("Pulsante Oggi accanto al giorno (0.32.1)", () => {
  // Segnalato da DaDo sul telefono: «Oggi» sovrapposto al campo data. Su Safari (iPhone) la casella della data
  // ha una larghezza minima propria; qui si simula con una larghezza minima grande e si controlla che non si sovrapponga.
  for (const w of [320, 360, 400]) {
    test(`a ${w}px la casella del giorno e «Oggi» non si sovrappongono, anche con una casella che non si stringe`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      const { errors } = await open(page, { soloFiltri: true });
      for (const forza of [false, true]) {
        if (forza) await page.addStyleTag({ content: "#giorno::-webkit-datetime-edit{min-width:260px}" });
        const a = await page.locator("#giorno").boundingBox(), b = await page.locator("#oggi").boundingBox();
        const sovrapposti = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
        expect(sovrapposti).toBe(false);
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      }
      expect(errors).toEqual([]);
    });
  }
});

test.describe("Regole sotto le acque nel raggio (0.32.2)", () => {
  for (const w of [360, 1280]) {
    test(`a ${w}px le regole compaiono dopo «Acque nel raggio», anche dopo aver scelto un'acqua`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      const { errors } = await open(page);
      await expect(page.locator("#wst")).toContainText("entro 20 km");
      const sotto = async () => { const [ab, rt] = await page.evaluate(() => [document.getElementById("wbox").getBoundingClientRect().bottom, document.getElementById("rdlg").getBoundingClientRect().top]); expect(rt).toBeGreaterThanOrEqual(ab); };
      await page.locator("#tr tr", { hasText: "Moesa" }).locator(".rbtn").click();
      await expect(page.locator("#rdlg")).toBeVisible();
      await sotto();
      await expect(page.locator("#rdlg")).toBeInViewport();
      await page.locator("#rdx").click();
      await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); // scelta un'acqua l'elenco scende sotto i dati (0.30.0)
      await page.locator("#tr tr", { hasText: "Verzasca" }).locator(".rbtn").click();
      await expect(page.locator("#rdlg h3")).toHaveText("Verzasca");
      await sotto();
      const [rb, dt] = await page.evaluate(() => [document.getElementById("rdlg").getBoundingClientRect().bottom, document.getElementById("dbox").getBoundingClientRect().top]);
      if (w <= 820) expect(rb).toBeLessThanOrEqual(dt); // prima del diario; dalla 0.61.0 sul computer le regole stanno con l'elenco nella colonna dei filtri
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      expect(errors).toEqual([]);
    });
  }
});

test.describe("Confini ufficiali dei settori di pesca (0.33.0)", () => {
  const G = require("../data/settori-geo.json");
  test("il file viene dal geodato cantonale con la fonte richiesta e tutti i settori della cartina", () => {
    expect(G.fonte).toBe("Fonte: Amministrazione cantonale – Canton Ticino");
    expect(G.strato).toBe("ti_035_1_v1_0_settori_pesca_settori");
    expect(G.settori.length).toBe(139);
    const leg = require("../data/settori-pesca.json");
    const cod = new Set(G.settori.map(s => s.codice));
    for (const k of Object.keys(leg.settori_corsi_acqua)) expect(cod, k).toContain(k);
    for (const k of Object.keys(leg.laghi)) expect(cod, k).toContain(k);
    // controllo fatto dallo script: quasi tutti i tratti di fiume ufficiali cadono nel settore del loro codice
    expect(G.controllo_fiumi.nel_settore / G.controllo_fiumi.tratti).toBeGreaterThan(0.99);
    for (const s of G.settori) for (const pl of s.p) for (const r of pl) { expect(r.length).toBeGreaterThanOrEqual(4); for (const [x, y] of r) { expect(x).toBeGreaterThan(8.3); expect(x).toBeLessThan(9.3); expect(y).toBeGreaterThan(45.7); expect(y).toBeLessThan(46.7); } }
  });

  test("la tabella dei fiumi mostra i settori del tratto entro il raggio, con la nota e la fonte", async ({ page }) => {
    const { errors } = await open(page);
    const riga = n => page.locator("#tr tr", { has: page.locator(".nm", { hasText: n }) }).locator("td:nth-child(3)");
    await expect(riga("Moesa")).toHaveText("BN1");
    await expect(riga("Verzasca")).toHaveText("VZ2");
    await expect(riga("Ticino")).toContainText("BN1");
    await expect(page.locator(".leaflet-control-attribution")).toContainText("Fonte: Amministrazione cantonale – Canton Ticino"); // 0.72.0: la fonte è sulla carta
    expect(errors).toEqual([]);
  });

  test("con un raggio piccolo restano solo i settori del tratto vicino", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#r").fill("3"); await page.locator("#r").dispatchEvent("change");
    const riga = page.locator("#tr tr", { has: page.locator(".nm", { hasText: "Ticino" }) }).locator("td:nth-child(3)");
    await expect(riga).toHaveText("BN1");
    expect(errors).toEqual([]);
  });

  test("le regole di un fiume indicano il settore e tengono solo le regole di settore che lo riguardano", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr tr", { has: page.locator(".nm", { hasText: "Moesa" }) }).locator(".rbtn").click();
    await expect(page.locator("#rdc")).toContainText("settore BN1");
    await expect(page.locator("#rdc")).toContainText("Massimo 3 trote e salmerini al giorno nell'asta principale");
    expect(errors).toEqual([]);
  });

  test("«Mostra i settori»: settori sulla carta, tocco su un settore = scheda con le regole, la partenza non si sposta", async ({ page }) => {
    const { errors } = await open(page);
    await expect(page.locator("#sgbtn")).toBeVisible();
    await expect(page.locator("#sgbtn")).toHaveAttribute("aria-pressed", "true"); // dalla 0.62.0 accesi all'apertura
    await page.locator("#sgbtn").scrollIntoViewIfNeeded(); // prima lo faceva il tocco sul pulsante
    expect((await page.locator("#sgbtn").boundingBox()).height).toBeGreaterThanOrEqual(44);
    const prima = await page.locator("#pco").innerText();
    await expect(page.locator("#hint")).toContainText("Tocca un settore");
    await expect(page.locator(".sglab", { hasText: /^BN2$/ })).toHaveCount(1);
    const bb = await page.locator(".sglab", { hasText: /^BN2$/ }).boundingBox();
    await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await expect(page.locator(".sgpop")).toContainText("Settore BN2 · Bellinzonese Sud");
    await expect(page.locator(".sgpop")).not.toContainText("Fonte:"); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale (resta nell'angolo della carta)
    await expect(page.locator("#pco")).toHaveText(prima);
    await page.locator(".sgreg").click();
    await expect(page.locator("#rdlg")).toBeVisible();
    await expect(page.locator("#rdt")).toHaveText("Settore BN2 · Bellinzonese Sud");
    await expect(page.locator("#rdc")).toContainText("Regole principali");
    await expect(page.locator("#rdc")).toContainText("Massimo 3 trote e salmerini al giorno nell'asta principale");
    await page.locator("#sgbtn").click();
    await expect(page.locator(".sglab")).toHaveCount(0);
    await expect(page.locator("#hint")).toContainText("Tocca la carta");
    expect(errors).toEqual([]);
  });

  test("settore di diritto privato: la scheda riporta l'osservazione ufficiale e nessuna regola della patente", async ({ page }) => {
    const { errors } = await open(page);
    await settori(page, true); // dalla 0.62.0 già accesi
    // si apre la scheda come farebbe il pulsante del popup
    await page.evaluate(() => { const b = document.createElement("button"); b.className = "sgreg"; b.dataset.c = "DP3"; document.body.append(b); b.click(); b.remove(); });
    await expect(page.locator("#rdt")).toContainText("Settore DP3");
    await expect(page.locator("#rdc")).toContainText("La patente cantonale non ha validità in queste acque.");
    await expect(page.locator("#rdc")).not.toContainText("Regole principali");
    expect(errors).toEqual([]);
  });

  test("senza il file dei confini: niente pulsante sulla carta, nota con la cartina", async ({ page }) => {
    const { errors } = await open(page, { sgeo: null });
    await expect(page.locator("#sgbtn")).toBeHidden();
    await expect(page.locator("#rset")).toContainText("Controlla il settore sulla cartina della pesca");
    expect(errors).toEqual([]);
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}) con i settori accesi: niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      const { errors } = await open(page);
      await settori(page, true); // dalla 0.62.0 già accesi
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      expect(errors).toEqual([]);
    });
  }
});

test.describe("Contorni dei settori ed evidenziazione (0.35.0)", () => {
  const rosso = 'path.leaflet-interactive[stroke="#2fa89c"][stroke-dasharray]'; // dalla 0.87.0 (richiesta di DaDo) i contorni sono verdi
  const spessore = async page => Number(await page.locator(rosso).first().getAttribute("stroke-width"));
  test("contorni più spessi del solito, su un bordo bianco, e più spessi ancora zoomando", async ({ page }) => {
    const { errors } = await open(page);
    await settori(page, true); // dalla 0.62.0 già accesi
    await expect(page.locator(rosso)).toHaveCount(139);
    await expect(page.locator('path[stroke="#ffffff"]')).toHaveCount(139);
    const w1 = await spessore(page);
    expect(w1).toBeGreaterThanOrEqual(3); // prima della 0.35.0 era 2 a ogni zoom
    expect(Number(await page.locator('path[stroke="#ffffff"]').first().getAttribute("stroke-width"))).toBeCloseTo(w1 + 3);
    const zin = page.locator(".leaflet-control-zoom-in"), zout = page.locator(".leaflet-control-zoom-out");
    for (let i = 0; i < 3; i++) { await zin.click(); await page.waitForTimeout(400); }
    await expect.poll(() => spessore(page)).toBeGreaterThan(w1);
    expect(await spessore(page)).toBeLessThanOrEqual(7);
    // tornando indietro fino allo zoom più lontano permesso il contorno si assottiglia, ma mai sotto 3
    for (let i = 0; i < 8 && !(await zout.getAttribute("class")).includes("leaflet-disabled"); i++) { await zout.click(); await page.waitForTimeout(400); }
    await expect.poll(() => spessore(page)).toBeLessThanOrEqual(w1);
    expect(await spessore(page)).toBeGreaterThanOrEqual(3);
    expect(errors).toEqual([]);
  });

  test("il settore toccato si colora di verde tenue finché la scheda è aperta; un altro settore prende il suo posto", async ({ page }) => {
    const { errors } = await open(page);
    await settori(page, true); // dalla 0.62.0 già accesi
    const verde = page.locator('path.leaflet-interactive[fill="#78d6ce"]');
    await expect(verde).toHaveCount(0);
    const tocca = async c => { const bb = await page.locator(".sglab", { hasText: new RegExp("^" + c + "$") }).boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); };
    await tocca("BN2");
    await expect(page.locator(".sgpop")).toContainText("Settore BN2");
    await expect(verde).toHaveCount(1);
    expect(Number(await verde.getAttribute("fill-opacity"))).toBeLessThanOrEqual(0.5);
    await page.locator(".leaflet-popup-close-button").click();
    await expect(verde).toHaveCount(0);
    await tocca("BN2");
    await expect(verde).toHaveCount(1);
    await page.locator("#sgbtn").click();
    await expect(verde).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("il fiume scelto nell'elenco resta evidenziato sulla carta; scegliendone un altro l'evidenziazione si sposta", async ({ page }) => {
    const { errors } = await open(page);
    const alone = page.locator('path[stroke="#78d6ce"]');
    await expect(alone).toHaveCount(0);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(alone).not.toHaveCount(0);
    const n1 = await alone.count();
    expect(Number(await alone.first().getAttribute("stroke-width"))).toBeGreaterThan(3); // più largo del tratto blu
    // l'alone sta sotto il tratto blu
    expect(await page.evaluate(() => { const p = [...document.querySelectorAll("path")]; return p.findIndex(x => x.getAttribute("stroke") === "#78d6ce") < p.findIndex(x => x.getAttribute("stroke") === "#1f6fd1"); })).toBe(true);
    await page.locator("#tl .lnk").first().click();
    await expect(page.locator('path[stroke="#78d6ce"][fill="#78d6ce"]')).not.toHaveCount(0);
    expect(errors).toEqual([]);
    expect(n1).toBeGreaterThan(0);
  });

  test("l'evidenziazione resta quando l'elenco si ridisegna (raggio cambiato) e sparisce se l'acqua esce dal raggio", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    const alone = page.locator('path[stroke="#78d6ce"]');
    await expect(alone).not.toHaveCount(0);
    await page.locator("#r").fill("25"); await page.locator("#r").dispatchEvent("change");
    await expect(alone).not.toHaveCount(0);
    await page.locator("#r").fill("1"); await page.locator("#r").dispatchEvent("change");
    await expect(page.locator("#tr .lnk", { hasText: "Verzasca" })).toHaveCount(0);
    await expect(alone).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("Tratti ufficiali delle zone di protezione (0.34.0)", () => {
  const Z = require("../data/zone-geo.json"), D = require("../data/decreto-zone-protezione.json");
  // Acque simulate che passano sui tratti reali: Moesa a Lumino (art. 2 n. 11) e foce del Ticino nel Verbano (art. 3 cpv. 1 n. 2).
  const f = (id, name, geometry) => ({ type: "Feature", featureId: id, id, layerBodId: "x", geometry, properties: { name, label: name } });
  const W = {
    "ch.bafu.vec25-seen": [[f(18, "Lago Maggiore", { type: "Polygon", coordinates: [[[8.80, 46.10], [8.90, 46.10], [8.90, 46.17], [8.80, 46.17], [8.80, 46.10]]] })]],
    "ch.bafu.vec25-gewaessernetz_2000": [[f(3, "Moesa", { type: "LineString", coordinates: [[9.030, 46.200], [9.070, 46.226], [9.0765, 46.2293], [9.083, 46.233]] }), f(5, "Verzasca", { type: "LineString", coordinates: [[8.84, 46.20], [8.85, 46.26]] })]],
  };
  const zona = (page, n) => page.locator("#zlist .zi", { hasText: n });

  test("ogni punto vietato del decreto (art. 2–4) ha il suo tratto, con la fonte e l'avviso dell'art. 7", () => {
    expect(Z.fonte).toBe("Fonte: Amministrazione cantonale – Canton Ticino");
    expect(Z.avviso).toContain("art. 7");
    const ids = D.punti.filter(p => /^art[234]/.test(p.id)).map(p => p.id);
    expect(Z.zone.map(z => z.id).sort()).toEqual(ids.sort());
    expect(Z.scarti).toEqual([]);
    for (const z of Z.zone) expect((z.l || z.p).length).toBeGreaterThan(0);
  });

  test("fiume sul tratto vietato: zona nel raggio, giudizio «tratto vietato nel raggio», zona disegnata sulla carta", async ({ page }) => {
    const { errors } = await open(page, { waters: W });
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#zval")).toContainText("tratto vietato nel raggio");
    await apriDet(page); await page.locator("#ztog").click();
    await expect(page.locator("#zlist")).toContainText("1 zona tocca quest'acqua secondo i tratti ufficiali del Cantone");
    await expect(zona(page, "Fiume Moesa a Lumino")).toContainText("Nel raggio");
    await expect(page.locator("#zsrc")).not.toContainText("Fonte:"); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await expect(page.locator("#zsrc")).toContainText("fanno stato le descrizioni ufficiali del decreto");
    await settori(page, false); // dalla 0.62.0 i settori sono accesi all'apertura: qui si conta solo la zona
    await expect(page.locator(".leaflet-overlay-pane path[stroke='#e83e28'][stroke-width='5']")).toHaveCount(1);
    const b = zona(page, "Fiume Moesa a Lumino").locator(".zgo");
    expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await b.click();
    await expect.poll(() => page.evaluate(() => document.querySelector("#map").getBoundingClientRect().top < innerHeight)).toBe(true);
    expect(errors).toEqual([]);
  });

  test("con un raggio che non arriva al tratto: zona «Fuori dal raggio» e giudizio verde", async ({ page }) => {
    const { errors } = await open(page, { waters: W });
    await page.locator("#r").fill("3"); await page.locator("#r").dispatchEvent("change");
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await apriDet(page); await page.locator("#ztog").click();
    await expect(zona(page, "Fiume Moesa a Lumino")).toContainText("Fuori dal raggio");
    await expect(page.locator("#zval")).toContainText("nessuna zona nel raggio");
    expect(errors).toEqual([]);
  });

  test("lago con la foce protetta: la zona del Verbano compare e un fiume lontano non ne ha", async ({ page }) => {
    const { errors } = await open(page, { waters: W });
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await apriDet(page); await page.locator("#ztog").click();
    await expect(zona(page, "Foce fiume Ticino")).toContainText("Nel raggio");
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(page.locator("#zval")).toContainText("nessuna zona nel raggio");
    await expect(page.locator(".leaflet-overlay-pane path[stroke-width='5']")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("zona temporanea del lucioperca: in vigore solo dal 1° aprile al 31 maggio", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-04-15T10:00:00"));
    const W2 = { ...W, "ch.bafu.vec25-seen": [[f(18, "Lago Maggiore", { type: "Polygon", coordinates: [[[8.70, 46.10], [8.90, 46.10], [8.90, 46.20], [8.70, 46.20], [8.70, 46.10]]] })]] };
    const { errors } = await open(page, { waters: W2 });
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await apriDet(page); await page.locator("#ztog").click();
    await expect(zona(page, "Golfo di Locarno").first()).toContainText("In vigore");
    expect(errors).toEqual([]);
  });

  test("senza il file dei tratti: resta il confronto per nome del decreto", async ({ page }) => {
    const { errors } = await open(page, { waters: W, zgeo: null });
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#zval")).toContainText("nominata nel decreto");
    await expect(page.locator("#zsrc")).not.toContainText("Tratti sulla carta");
    expect(errors).toEqual([]);
  });

  for (const cs of ["light", "dark"]) {
    test(`a 360px (${cs}) con le zone aperte: niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 360, height: 800 });
      const { errors } = await open(page, { waters: W });
      await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
      await apriDet(page); await page.locator("#ztog").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      expect(errors).toEqual([]);
    });
  }
});

test.describe("Come rilasciare il pesce (0.47.0)", () => {
  const fs = require("fs"), path = require("path"), crypto = require("crypto");
  const R = require("../data/rilascio-pesce.json");
  const N = s => s.replace(/[’‘]/g, "'").replace(/[-­]\s*\n\s*/g, "").replace(/\s+/g, " ");
  const testo = f => N(fs.readFileSync(path.join(__dirname, "..", "data", f), "utf8"));

  test("ogni testo è una citazione parola per parola dell'opuscolo UFAM, delle Normative o di Keep Fish Wet; fonti", () => {
    const u = testo("rilascio-pesce-ufam.txt"), n = testo("normative-pesca-ti.txt").replace(/ \d (?=[A-Z])/g, " "), k = testo("rilascio-pesce-kfw.txt");
    const src = f => ({ ufam: u, ralcsp: n, kfw: k })[f];
    expect(R.passi.length).toBe(10);
    for (const p of R.passi) for (const x of [p, ...(p.altre || [])]) {
      expect(src(x.fonte), x.testo).toContain(N(x.testo));
      expect(!!x.traduzione, x.testo).toBe(x.fonte === "kfw"); // solo Keep Fish Wet è in inglese
    }
    const kt = fs.readFileSync(path.join(__dirname, "..", "data", "rilascio-pesce-kfw.txt"), "utf8"), [testa, corpo] = [kt.split("\n\n")[0], kt.slice(kt.indexOf("\n\n") + 2)];
    expect(testa).toContain(R.fonti.kfw.url);
    expect(testa).toContain(crypto.createHash("sha256").update(corpo).digest("hex"));
    for (const p of [...R.obbligo, ...R.passi]) {
      expect(src(p.fonte), p.titolo || p.art).toContain(N(p.testo));
      if (p.fonte === "ralcsp") expect(p.art).toMatch(/^Art\. 21 cpv\. \d RALCSP$/);
      if (p.art_testo) expect(n).toContain(N(p.art_testo));
      if (p.titolo) expect(p.titolo.length).toBeLessThanOrEqual(50);
    }
    expect(R.fonti.ufam.url).toMatch(/^https:\/\/www4\.ti\.ch\//);
    expect(R.fonti.ralcsp.url).toBe(require("../data/specie-pesca.json").fonte);
    const f = fs.readFileSync(path.join(__dirname, "..", "data", "rilascio-pesce.fonte.txt"), "utf8");
    expect(f).toContain(R.fonti.ufam.url);
    expect(f).toMatch(/SHA-256 del PDF: [0-9a-f]{64}/);
  });

  test("chiuso all'avvio; aperto mostra l'obbligo, gli 8 punti e il testo ufficiale da aprire; sta prima delle fonti", async ({ page }) => { // 0.49.0: la guida alla patente è andata in cima
    const { errors } = await open(page);
    const t = page.locator("#riltog");
    await expect(t).toHaveText("Come rilasciare il pesce");
    await expect(t).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#rilcorpo")).toBeHidden();
    const a = await page.locator("#rilbox").boundingBox(), b = await page.locator("#patbox").boundingBox(), c = await page.locator("#fonti").boundingBox();
    expect(b.y + b.height).toBeLessThanOrEqual(a.y + 1); expect(a.y + a.height).toBeLessThanOrEqual(c.y + 1);
    await t.click();
    await expect(page.locator("#rilobb")).toHaveText(R.obbligo[0].testo);
    await expect(page.locator("#rilc ol > li summary")).toHaveText(R.passi.map(p => p.titolo));
    const d = page.locator("#rilc details").nth(6);
    await expect(d.locator("blockquote").first()).toBeHidden();
    await d.locator("summary").click();
    await expect(d.locator("blockquote")).toHaveCount(2);
    await expect(d.locator("blockquote").nth(1)).toContainText("il filo deve essere reciso vicino alle labbra del pesce");
    await expect(d.locator("blockquote").nth(1).locator("small")).toHaveText("Art. 21 cpv. 2 RALCSP");
    await expect(page.locator("#rilc .note a")).toHaveCount(0); // 0.72.0 (richiesta di DaDo): le fonti del rilascio sono in «Come funziona»
    // Keep Fish Wet: traduzione dell'app e frase originale con la fonte
    const kf = page.locator("#rilc details", { hasText: "Il meno possibile fuori dall'acqua" });
    await kf.locator("summary").click();
    await expect(kf.locator("blockquote")).toHaveCount(2);
    await expect(kf.locator("blockquote").first()).toContainText("Anche pochi secondi all'aria");
    // 0.47.1 (richiesta di DaDo): sotto le frasi di Keep Fish Wet niente fonte e originale; una nota sola sotto i punti
    await expect(kf.locator("blockquote small")).toHaveCount(0);
    await expect(kf).not.toContainText("Even short durations");
    await expect(page.locator("#rilkfw")).toHaveCount(0); // 0.72.0: la nota di Keep Fish Wet è in «Come funziona»
    await expect(page.locator("#rilc small", { hasText: "Traduzione dell'app" })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("anche nella schermata dei filtri si vede, chiuso, sopra la guida alla patente", async ({ page }) => {
    await open(page, { soloFiltri: true });
    await expect(page.locator("#riltog")).toBeVisible();
    await expect(page.locator("#rilcorpo")).toBeHidden();
  });

  test("file non raggiungibile: messaggio chiaro con il link all'opuscolo, nessun errore", async ({ page }) => {
    await page.route("**/data/rilascio-pesce.json", r => r.fulfill({ status: 500, body: "" }));
    const { errors } = await open(page);
    await page.locator("#riltog").click();
    await expect(page.locator("#rilc")).toContainText("Non riesco a caricare i consigli");
    await expect(page.locator("#rilc a")).toHaveAttribute("href", R.fonti.ufam.url);
    expect(errors).toEqual([]);
  });

  test("tastiera: si apre con Invio e i punti si aprono con Invio", async ({ page }) => {
    await open(page);
    await page.locator("#riltog").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#rilc ol > li")).toHaveCount(10);
    await page.locator("#rilc summary").first().focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#rilc details").first().locator("blockquote")).toBeVisible();
  });

  for (const cs of ["light", "dark"]) for (const w of [360, 1200]) {
    test(`a ${w}px (${cs}): comandi grandi, niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 800 });
      await open(page);
      await page.locator("#riltog").click();
      for (const x of await page.locator("#rilc summary").all()) { await x.click(); expect((await x.boundingBox()).height).toBeGreaterThanOrEqual(44); }
      expect((await page.locator("#riltog").boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Filtri raggruppati in «Dove andiamo a pescare?» (0.48.0)", () => {
  const FILTRI = ["Quando vai a pescare?", "Punto di partenza", "Raggio d'azione", "Che pesce cerchi?", "Come vuoi pescare?"];
  test("all'avvio il gruppo è aperto e contiene i cinque filtri e il pulsante, nell'ordine", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    const t = page.locator("#dovetog");
    await expect(t).toHaveText("Dove andiamo a pescare?");
    await expect(t).toHaveAttribute("aria-expanded", "true");
    const h = await page.locator("#dovecorpo .box:not(#riep):not(#carbox):not(#wbox) h2").allTextContents(); // 0.55.0: escluso il riepilogo, nascosto all'avvio; 0.59.0: esclusa la carta; 0.61.0: escluso l'elenco
    expect(h).toEqual(FILTRI);
    expect(await page.locator("#dovecorpo > :nth-last-child(4)").getAttribute("id")).toBe("vai"); // dopo il pulsante: la carta (0.59.0), l'elenco e le regole (0.61.0)
    expect(await page.locator("#dovecorpo > :nth-last-child(-n+3)").evaluateAll(n => n.map(x => x.id))).toEqual(["carbox", "wbox", "rdlg"]);
    await expect(page.locator("#vai")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("si chiude e si riapre, anche da tastiera", async ({ page }) => {
    await open(page, { soloFiltri: true });
    await page.locator("#dovetog").click();
    await expect(page.locator("#dovetog")).toHaveAttribute("aria-expanded", "false");
    for (const id of ["#giorno", "#q", "#r", "#specie", "#tecnica", "#vai"]) await expect(page.locator(id)).toBeHidden();
    await expect(page.locator("#dovetog")).toBeVisible();
    await page.locator("#dovetog").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#dovetog")).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#vai")).toBeVisible();
  });

  test("dopo «Andiamo a pesca!» il gruppo mostra il riepilogo; «Cambia i filtri» lo riapre anche se era chiuso", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    await expect(page.locator("#dovebox")).toBeVisible(); // 0.55.0 (richiesta di DaDo): il riepilogo resta dentro il gruppo; prima il gruppo spariva
    await expect(page.locator("#dovecorpo #riep")).toBeVisible();
    await page.locator("#cambia").click();
    await expect(page.locator("#dovebox")).toBeVisible();
    await page.locator("#dovetog").click();
    await expect(page.locator("#vai")).toBeHidden();
    // 0.55.0: con il gruppo chiuso si torna ai risultati; riaperto mostra il riepilogo e «Cambia i filtri» riapre i filtri
    await page.locator("#dovetog").click(); await page.locator("#vai").click();
    await page.locator("#dovetog").click(); await expect(page.locator("#riep")).toBeHidden();
    await page.locator("#dovetog").click();
    await page.locator("#cambia").click();
    await expect(page.locator("#dovetog")).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#fprimo")).toBeFocused();
    await expect(page.locator("#giorno")).toBeVisible();
    expect(errors).toEqual([]);
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): titolo grande, niente scorrimento orizzontale, filtri senza doppia cornice`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs });
      await page.setViewportSize({ width: w, height: 900 });
      await open(page, { soloFiltri: true });
      const b = await page.locator("#dovetog").boundingBox();
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await page.locator("#dovecorpo .box").first().evaluate(e => getComputedStyle(e).borderLeftWidth)).toBe("0px");
      const g = await page.locator("#giorno").boundingBox(), d = await page.locator("#dovebox").boundingBox();
      expect(g.x + g.width).toBeLessThanOrEqual(d.x + d.width);
    });
  }
});

test.describe("Guida alla patente come primo riquadro (0.49.0)", () => {
  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): prima della ricerca all'avvio, visibile anche dopo «Andiamo a pesca!», niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs });
      await page.setViewportSize({ width: w, height: 900 });
      const { errors } = await open(page, { soloFiltri: true });
      const p = await page.locator("#patbox").boundingBox(), d = await page.locator("#dovebox").boundingBox();
      expect(p.y + p.height).toBeLessThanOrEqual(d.y + 1);
      await expect(page.locator("#pattog")).toHaveAttribute("aria-expanded", "false");
      await page.locator("#pattog").click();
      await page.locator('#patbox [data-pt="T"]').click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.locator("#pattog").click();
      await page.locator("#vai").click();
      await expect(page.locator("#patbox")).toBeVisible();
      await expect(page.locator("#riep")).toBeVisible();
      await page.locator("#pattog").click();
      await page.locator('#patbox [data-pf="carta"]').click();
      await expect(page.locator("#pat3 .patpt li").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    });
  }
  test("il riquadro delle fonti dice che la guida è in cima alla pagina", async ({ page }) => {
    await open(page);
    await expect(page.locator("#fonti")).toContainText("nella guida «Come fare la patente di pesca», in cima alla pagina.");
  });
});


test.describe("Solo lo store del telefono nella guida alla patente (0.50.0)", () => {
  const P = require("../data/patente-pesca.json");
  const UA = {
    iPhone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    Android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    iPad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
    Mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
    Windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  };
  const ATTESI = { iPhone: ["App Store (iPhone)"], Android: ["Google Play (Android)"], iPad: ["App Store (iPhone)"], Mac: ["App Store (iPhone)", "Google Play (Android)"], Windows: ["App Store (iPhone)", "Google Play (Android)"] };
  for (const k of Object.keys(UA)) {
    test(`${k}: ${ATTESI[k].join(" e ")}`, async ({ browser }) => {
      const ctx = await browser.newContext({ userAgent: UA[k], hasTouch: k === "iPad" || k === "iPhone" || k === "Android" });
      const page = await ctx.newPage();
      if (k === "iPad") await page.addInitScript(() => { Object.defineProperty(navigator, "platform", { get: () => "MacIntel" }); Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 }); });
      if (k === "Mac") await page.addInitScript(() => { Object.defineProperty(navigator, "platform", { get: () => "MacIntel" }); Object.defineProperty(navigator, "maxTouchPoints", { get: () => 0 }); });
      const { errors } = await open(page);
      await page.locator("#pattog").click();
      await page.locator('#patbox [data-pt="T"]').click();
      await page.locator('#patbox [data-pf="online"]').click();
      await expect(page.locator("#pat3 .patlnk a")).toHaveText(ATTESI[k]);
      for (const a of await page.locator("#pat3 .patlnk a").all()) {
        const t = await a.textContent();
        expect(await a.getAttribute("href")).toBe(P.app.store.find(x => x[0] === t)[1]);
      }
      await expect(page.locator("#pat3 ol li").first()).toHaveText("Scarica l'app Pesca TI.");
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
});

test.describe("Categorie della patente chiuse con una descrizione corta (0.51.0)", () => {
  const P = require("../data/patente-pesca.json");
  test("turistica: T1 e T2 chiuse con la descrizione di DaDo; toccandone una si aprono acque e prezzi", async ({ page }) => {
    const { errors } = await open(page); await page.locator("#pattog").click();
    await page.locator('#patbox [data-pt="T"]').click();
    const s = page.locator("#patinfo .patcat > summary");
    await expect(s).toHaveText(["T1– tutte le acque pubbliche", "T2– Verbano e Ceresio"]);
    for (const d of await page.locator("#patinfo details.patcat").all()) expect(await d.getAttribute("open")).toBeNull();
    await expect(page.locator("#patinfo .patcat table").first()).toBeHidden();
    await s.first().click();
    await expect(page.locator("#patinfo .patcat").first()).toContainText(P.turistica.categorie[0].acque.slice(1));
    await expect(page.locator("#patinfo .patcat table").first()).toBeVisible();
    await expect(page.locator("#patinfo .patcat table").nth(1)).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("dilettantistica: D1, D2, D3 chiuse con la descrizione corta; il riquadro SaNa c'è", async ({ page }) => {
    await open(page); await page.locator("#pattog").click();
    await page.locator('#patbox [data-pt="D"]').click();
    await expect(page.locator("#patinfo details.patcat:not(#patsana) > summary")).toHaveText(["D1– tutte le acque pubbliche", "D2– Verbano e Ceresio", "D3– pesca del temolo"]); // 0.52.0: escluso il SaNa, ora chiuso anche lui
    await expect(page.locator("#patsana > summary")).toBeVisible(); // 0.52.0: anche il SaNa è chiuso con il suo titolo
    await page.locator("#patinfo details.patcat:not(#patsana) > summary").nth(2).click();
    await expect(page.locator("#patinfo details.patcat:not(#patsana)").nth(2)).toContainText("Solo se hai già la patente D1 dello stesso anno.");
  });

  test("da tastiera si apre con Invio; scegliendo come comprarla la categoria aperta resta aperta", async ({ page }) => {
    await open(page); await page.locator("#pattog").click();
    await page.locator('#patbox [data-pt="T"]').click();
    await page.locator("#patinfo .patcat > summary").nth(1).focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#patinfo details.patcat").nth(1)).toHaveAttribute("open", "");
    await page.locator('#patbox [data-pf="online"]').click();
    await expect(page.locator("#patinfo details.patcat").nth(1)).toHaveAttribute("open", "");
    expect(await page.locator("#patinfo details.patcat").first().getAttribute("open")).toBeNull();
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): titoli da toccare grandi, niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs });
      await page.setViewportSize({ width: w, height: 900 });
      await open(page); await page.locator("#pattog").click();
      await page.locator('#patbox [data-pt="D"]').click();
      for (const x of await page.locator("#patinfo .patcat > summary").all()) expect((await x.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await page.locator("#patinfo .patcat > summary").first().click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Riquadro SaNa chiuso (0.52.0)", () => {
  test("chiuso con il titolo; toccandolo si aprono corso, iscrizione e contatti; resta aperto scegliendo come comprarla", async ({ page }) => {
    const { errors } = await open(page); await page.locator("#pattog").click();
    await page.locator('#patbox [data-pt="D"]').click();
    const s = page.locator("#patsana"), t = s.locator("> summary");
    await expect(t).toHaveText("Non hai ancora l'attestato SaNa?");
    expect(await s.getAttribute("open")).toBeNull();
    await expect(s.locator("a").first()).toBeHidden();
    expect((await t.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await t.focus(); await page.keyboard.press("Enter");
    await expect(s.locator("a")).toHaveText(["Iscriviti sul sito", "Chiama 079 250 63 37", "Scrivi una email"]);
    await expect(s.locator("a").first()).toBeVisible();
    await page.locator('#patbox [data-pf="carta"]').click();
    await expect(page.locator("#patsana")).toHaveAttribute("open", "");
    expect(errors).toEqual([]);
  });
});


test.describe("Riquadri chiusi: diario, fonti, insetti (0.53.0)", () => {
  const KEY = "herefishy-diario-v1", PK = "herefishy-profilo-v1";
  const at = async (page, opts = {}) => { await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00")); const r = await open(page, opts); await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible(); return r; };
  const uscita = { id: "u1", giorno: "2026-12-10", inizio: "07:00", fine: "09:00", acqua: { nome: "Ticino" }, catture: [], schiusa: null };

  test("profilo: senza profilo è aperto e invita a crearlo; con un profilo è chiuso e mostra il riassunto", async ({ page }) => {
    const { errors } = await at(page);
    await expect(page.locator("#pfbox")).toHaveAttribute("open", "");
    await expect(page.locator("#pfmod")).toBeVisible();
    await page.locator("#pfmod").click();
    await page.locator("#pfsp").selectOption("Trota fario"); await page.locator("#pftq").selectOption("mosca");
    await page.locator("#pfform button[type=submit]").click();
    await page.reload(); await avvia(page); await page.locator("#pname").waitFor();
    await expect(page.locator("#pfsum")).toContainText("Pesce: Trota fario");
    expect(await page.locator("#pfbox").getAttribute("open")).toBeNull();
    await expect(page.locator("#pfbox > summary")).toContainText("Il tuo profilo di pescatore");
    await expect(page.locator("#pfsum")).toBeVisible();
    await expect(page.locator("#pfsum")).toContainText("Pesce: Trota fario");
    await expect(page.locator("#pfmod")).toBeHidden();
    await page.locator("#pfbox > summary").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#pfmod")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("uscite salvate: chiuse con il numero; si aprono con un tocco; dopo un salvataggio l'elenco è aperto", async ({ page }) => {
    await page.addInitScript(([k, u]) => { if (!sessionStorage.getItem("x")) { localStorage.setItem(k, JSON.stringify([u])); sessionStorage.setItem("x", "1"); } }, [KEY, uscita]);
    const { errors } = await at(page);
    const d = page.locator("#dusc");
    await expect(d.locator("> summary")).toHaveText("Uscite salvate (1)");
    expect(await d.getAttribute("open")).toBeNull();
    await expect(page.locator("#dlist .ddel")).toBeHidden();
    await expect(page.locator("#dexp")).toBeVisible(); // l'esportazione resta a vista
    await d.locator("> summary").click();
    await expect(page.locator("#dlist .ddel")).toBeVisible();
    await page.locator("#dlist .ddel").click(); // la conferma ridisegna l'elenco: deve restare aperto
    await expect(page.locator("#dlist .ddel")).toHaveText("Conferma: elimina definitivamente");
    await expect(page.locator("#dlist .ddel")).toBeVisible();
    await d.locator("> summary").click();
    await page.locator("#dnew").click(); await page.locator("#dini").fill("07:00"); await page.locator("#dfin").fill("08:00");
    await page.locator("#dform button[type=submit]").click();
    await expect(page.locator("#dusc > summary")).toHaveText("Uscite salvate (2)");
    await expect(page.locator("#dusc")).toHaveAttribute("open", "");
    expect(errors).toEqual([]);
  });

  test("fonti: si vedono solo i titoli; toccandone uno si apre il dettaglio con il link", async ({ page }) => {
    await open(page);
    await page.locator("#fbtn").click();
    const f = page.locator("#fcorpo details.fon");
    await expect(f).toHaveCount(25); // 0.92.0: + qualità biologica (MOCA); 0.88.0: + periodo IBCH; 0.83.0: + deflussi discontinui; 0.63.0: + tragitti verso gli sportelli; 0.65.0: + pesci
    for (const x of await f.all()) expect(await x.getAttribute("open")).toBeNull();
    const p = f.filter({ hasText: "Periodi di pesca" });
    await expect(p.locator("p").first()).toBeHidden();
    await p.locator("> summary").click();
    await expect(p.locator("p").first()).toBeVisible();
    await expect(p.locator("a")).toBeVisible();
    for (const s of await page.locator("#fcorpo .fon > summary").all()) expect((await s.boundingBox()).height).toBeGreaterThanOrEqual(44);
  });

  test("insetti: ogni gruppo chiuso con il numero di specie; resta aperto toccando «Mostra tutte»; cambiando acqua si richiude", async ({ page }) => {
    const molti = { titolo: "x", fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-12T17:00:00Z",
      filtro: { ordini: [{ k: "E", it: "Effimere" }, { k: "T", it: "Tricotteri" }] }, stadi: { a: "adulto" },
      dataset: [{ key: "ds1", titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/ds1" }],
      r: [["E", "Baetis rhodani", null, 46.24, 8.846, 500, 2001, 5, "a", 0, 3], ...Array.from({ length: 7 }, (_, i) => ["T", "Specie " + String.fromCharCode(65 + i), null, 46.24, 8.846, 500, 2020, 6, null, 0, 10 - i])] };
    const { errors } = await open(page, { insetti: molti });
    await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("mosca");
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); await apriIns(page); // dalla 0.58.0 dopo la scelta dell'acqua
    const g = page.locator("#ilist details.insg");
    await expect(g.locator("> summary")).toHaveText(["Effimere (1)", "Tricotteri (7)"]);
    for (const x of await g.all()) expect(await x.getAttribute("open")).toBeNull();
    await expect(page.locator("#ilist .ical")).toBeVisible(); // il calendario degli adulti resta a vista
    await g.nth(1).locator("> summary").click();
    await page.locator("#ilist .itog").click();
    await expect(page.locator("#ilist details.insg").nth(1)).toHaveAttribute("open", "");
    await expect(page.locator("#ilist details.insg").nth(1).locator("ul.ins > li")).toHaveCount(7);
    expect(await page.locator("#ilist details.insg").first().getAttribute("open")).toBeNull();
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(page.locator("#ilist details.insg > summary")).toHaveText(["Effimere (1)", "Tricotteri (7)"]);
    expect(await page.locator("#ilist details.insg").nth(1).getAttribute("open")).toBeNull();
    expect(errors).toEqual([]);
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): diario e fonti con titoli grandi e niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await page.addInitScript(([k, u]) => localStorage.setItem(k, JSON.stringify([u])), [KEY, uscita]);
      await at(page);
      for (const s of ["#pfbox > summary", "#dusc > summary"]) expect((await page.locator(s).boundingBox()).height, s).toBeGreaterThanOrEqual(44);
      await page.locator("#dusc > summary").click();
      await page.locator("#fbtn").click(); await page.locator("#fcorpo .fon > summary").first().click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Foto aeree come sfondo di base (0.54.0)", () => {
  test("all'avvio è scelto «Foto» e si possono scegliere Carta e Grigia", async ({ page }) => {
    const { calls, errors } = await open(page);
    await expect(page.locator('#base button[data-b="foto"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#base button")).toHaveText(["Carta", "Foto", "Grigia"]);
    await expect.poll(() => calls.tiles.some(u => u.includes("ch.swisstopo.swissimage"))).toBe(true);
    expect(calls.tiles.some(u => u.includes("pixelkarte-farbe"))).toBe(false);
    await page.locator('#base button[data-b="carta"]').click();
    await expect.poll(() => calls.tiles.some(u => u.includes("ch.swisstopo.pixelkarte-farbe"))).toBe(true);
    expect(errors).toEqual([]);
  });

  test("lo sfondo salvato dalle versioni precedenti (sempre «carta») non vale più: si parte dalle foto", async ({ page }) => {
    await page.addInitScript(() => { if (!sessionStorage.getItem("x")) { localStorage.setItem("herefishy-consenso", "si"); localStorage.setItem("herefishy.v1", JSON.stringify({ name: "Biasca", lat: 46.359, lon: 8.97, r: 15, src: "ricerca", base: "carta" })); sessionStorage.setItem("x", "1"); } });
    await open(page, { consenso: "si" });
    await expect(page.locator("#pname")).toHaveText("Biasca");
    await expect(page.locator('#base button[data-b="foto"]')).toHaveAttribute("aria-pressed", "true");
  });

  test("lo sfondo scelto dall'utente resta anche dopo aver riaperto l'app, anche «Carta»", async ({ page }) => {
    await open(page, { consenso: "si" });
    await page.locator('#base button[data-b="carta"]').click();
    await page.reload();
    await expect(page.locator('#base button[data-b="carta"]')).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("Riepilogo dentro «Dove andiamo a pescare?» (0.55.0)", () => {
  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): dopo la ricerca il gruppo resta con solo il riepilogo; si chiude e si riapre; niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      const { errors } = await open(page, { soloFiltri: true });
      await page.locator("#vai").click();
      await expect(page.locator("#dovetog")).toBeVisible();
      await expect(page.locator("#dovetog")).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator("#dovecorpo > *:visible")).toHaveCount(3); // dalla 0.59.0 anche la carta e dalla 0.61.0 l'elenco, fuori dal riepilogo
      expect(await page.locator("#dovecorpo > *:visible").evaluateAll(n => n.map(x => x.id))).toEqual(["riep", "carbox", "wbox"]);
      await expect(page.locator("#riept")).toHaveText("Oggi · da Bellinzona · entro 20 km · Tutti i pesci · Qualsiasi tecnica");
      const [d, r] = await page.evaluate(() => ["dovebox", "riep"].map(i => { const b = document.getElementById(i).getBoundingClientRect(); return { y: b.y, h: b.height }; })); // una sola lettura: lo scorrimento dolce sposta la pagina
      expect(r.y).toBeGreaterThan(d.y); expect(r.y + r.h).toBeLessThanOrEqual(d.y + d.h + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.locator("#dovetog").click();
      await expect(page.locator("#riep")).toBeHidden();
      await page.locator("#dovetog").click();
      await expect(page.locator("#cambia")).toBeVisible();
      await page.locator("#cambia").click();
      await expect(page.locator("#giorno")).toBeVisible();
      await expect(page.locator("#riep")).toBeHidden();
      expect(errors).toEqual([]);
    });
  }
});


test.describe("Riquadri dei risultati comprimibili (0.56.0)", () => {
  const T = [["#cartog", "#carcorpo", "Carta"], ["#acqtog", "#acqcorpo", "Acque nel raggio"], ["#diatog", "#diacorpo", "Diario delle uscite"]];
  test("dopo «Andiamo a pesca!» carta, acque e diario sono aperti e si chiudono e riaprono, anche da tastiera", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    for (const [t, c, n] of T) {
      await expect(page.locator(t)).toHaveText(n);
      await expect(page.locator(t)).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator(c)).toBeVisible();
      await page.locator(t).click();
      await expect(page.locator(c)).toBeHidden();
      await expect(page.locator(t)).toBeVisible();
      await page.locator(t).focus(); await page.keyboard.press("Enter");
      await expect(page.locator(c)).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test("carta chiusa e riaperta: ha la sua misura e le tessere", async ({ page }) => {
    await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    await page.locator("#cartog").click();
    await expect(page.locator("#map")).toBeHidden();
    await page.locator("#cartog").click();
    await expect(page.locator("#map")).toBeVisible();
    expect((await page.locator("#map").boundingBox()).width).toBeGreaterThan(200);
    await expect(page.locator(".leaflet-tile-loaded").first()).toBeVisible();
  });

  test("valutazione della giornata: si chiude; scegliendo un'altra acqua si riaprono valutazione e carta", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#giotog")).toHaveText("Valutazione della giornata");
    await expect(page.locator("#giocorpo")).toBeVisible();
    await page.locator("#giotog").click();
    await expect(page.locator("#gfish")).toBeHidden();
    await page.locator("#cartog").click();
    await expect(page.locator("#map")).toBeHidden();
    await page.locator("#tr .lnk", { hasText: "Ticino" }).first().click();
    await expect(page.locator("#giocorpo")).toBeVisible();
    await expect(page.locator("#map")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("acque nel raggio chiuse: l'elenco resta com'era quando si riapre", async ({ page }) => {
    await open(page);
    await expect(page.locator("#tr .lnk", { hasText: "Moesa" })).toBeVisible();
    await page.locator("#acqtog").click();
    await expect(page.locator("#trtog")).toBeHidden();
    await page.locator("#acqtog").click();
    await expect(page.locator("#tr .lnk", { hasText: "Moesa" })).toBeVisible();
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): titoli da toccare grandi, niente scorrimento orizzontale, anche con tutto chiuso`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await open(page, { soloFiltri: true });
      await page.locator("#vai").click();
      for (const [t] of T) { expect((await page.locator(t).boundingBox()).height, t).toBeGreaterThanOrEqual(44); await page.locator(t).click(); }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Dettaglio della valutazione (0.57.0)", () => {
  const SEI = ["#hbox", "#lbox", "#mbox", "#pbox", "#zbox", "#qbox", "#pesbox", "#ibox"]; // 0.65.0: + pesci, prima degli insetti; 0.88.0: + periodo IBCH dopo le zone
  test("i sei riquadri dei dati stanno dentro «Dettaglio della valutazione», chiuso (0.68.0); si apre e si richiude, anche da tastiera", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click(); // dalla 0.58.0 il dettaglio sta nella valutazione, che compare scelta un'acqua
    const t = page.locator("#dettog");
    await expect(t).toHaveText("Dettaglio della valutazione");
    await expect(t).toHaveAttribute("aria-expanded", "false"); // 0.68.0 (richiesta di DaDo): chiuso all'avvio
    for (const id of SEI) expect(await page.locator(`#detcorpo > ${id}`).count(), id).toBe(1);
    expect(await page.locator("#detcorpo > .box").evaluateAll(n => n.map(x => x.id))).toEqual(SEI.map(x => x.slice(1)));
    for (const id of ["#htog", "#ltog", "#mtog", "#ptog", "#ztog"]) await expect(page.locator(id)).toBeHidden();
    await t.click();
    await expect(t).toHaveAttribute("aria-expanded", "true");
    for (const id of ["#htog", "#ltog", "#mtog", "#ptog", "#ztog"]) await expect(page.locator(id)).toBeVisible();
    await t.focus(); await page.keyboard.press("Enter");
    for (const id of ["#htog", "#ltog", "#mtog", "#ptog", "#ztog"]) await expect(page.locator(id)).toBeHidden();
    await expect(page.locator("#ibox")).toBeHidden(); // gli insetti restano solo con la mosca
    expect(errors).toEqual([]);
  });

  test("scegliendo un'altra acqua il dettaglio resta come l'ha lasciato l'utente, con i giudizi aggiornati (0.68.0)", async ({ page }) => {
    await open(page);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); // dalla 0.58.0 il dettaglio compare scelta un'acqua
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#dettog")).toHaveAttribute("aria-expanded", "false"); // 0.68.0: prima si riapriva da solo
    await page.locator("#dettog").click();
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await expect(page.locator("#dettog")).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#pval")).toBeVisible();
    await expect(page.locator("#pval")).not.toBeEmpty();
  });

  test("viene dopo la valutazione della giornata e prima del diario", async ({ page }) => {
    await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    const [g, d, di] = await page.evaluate(() => ["gbox", "detbox", "dbox"].map(i => document.getElementById(i).getBoundingClientRect().top));
    expect(g).toBeLessThan(d); expect(d).toBeLessThan(di);
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): titolo grande, riquadri interni senza doppia cornice, niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await open(page);
      await page.locator("#tr .lnk", { hasText: "Moesa" }).click(); // dalla 0.58.0 il dettaglio compare scelta un'acqua
      expect((await page.locator("#dettog").boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect(await page.locator("#hbox").evaluate(e => getComputedStyle(e).borderLeftWidth)).toBe("0px");
      await apriDet(page); await page.locator("#htog").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Dettaglio dentro la valutazione della giornata (0.58.0)", () => {
  test("«Dettaglio della valutazione» sta dentro «Valutazione della giornata», dopo il pesce; prima della scelta di un'acqua non si vede", async ({ page }) => {
    const { errors } = await open(page);
    expect(await page.locator("#giocorpo > #detbox").count()).toBe(1);
    await expect(page.locator("#gbox")).toBeHidden();
    await expect(page.locator("#dettog")).toBeHidden();
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#dettog")).toBeVisible();
    const [f, d] = await page.evaluate(() => ["gbtn", "detbox"].map(i => document.getElementById(i).getBoundingClientRect().top));
    expect(f).toBeLessThan(d);
    expect(errors).toEqual([]);
  });

  test("chiudendo la valutazione si chiude anche il dettaglio; il dettaglio si chiude da solo lasciando il pesce", async ({ page }) => {
    await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#htog")).toBeHidden(); // 0.68.0: il dettaglio è chiuso all'avvio
    await expect(page.locator("#gbtn")).toBeVisible();
    await page.locator("#dettog").click();
    await page.locator("#giotog").click();
    await expect(page.locator("#dettog")).toBeHidden();
    await expect(page.locator("#gbtn")).toBeHidden();
    await page.locator("#giotog").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#htog")).toBeVisible();
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): il dettaglio sta nella cornice della valutazione, senza doppia cornice né scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await open(page);
      await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
      const g = await page.locator("#gbox").boundingBox(), d = await page.locator("#detbox").boundingBox();
      expect(d.x).toBeGreaterThanOrEqual(g.x); expect(d.x + d.width).toBeLessThanOrEqual(g.x + g.width + 0.5);
      expect(await page.locator("#detbox").evaluate(e => getComputedStyle(e).borderLeftWidth)).toBe("0px");
      expect(parseFloat(await page.locator("#detbox > h2").evaluate(n => getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
      expect((await page.locator("#dettog").boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Carta dentro «Dove andiamo a pescare?» (0.59.0)", () => {
  test("la carta sta nel gruppo dopo il pulsante, fuori da «I tuoi filtri»; prima della ricerca non si vede, dopo viene subito sotto il riepilogo", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    expect(await page.locator("#dovecorpo > #carbox").count()).toBe(1);
    expect(await page.locator("#riep #carbox, #riep #map").count()).toBe(0);
    expect(await page.locator("#carbox #map").count()).toBe(1);
    await expect(page.locator("#cartog")).toBeHidden();
    await page.locator("#vai").click();
    await expect(page.locator("#cartog")).toBeVisible();
    await expect(page.locator("#map")).toBeVisible();
    const [r, c] = await page.evaluate(() => ["riep", "carbox"].map(i => document.getElementById(i).getBoundingClientRect().top));
    expect(c).toBeGreaterThan(r);
    expect(errors).toEqual([]);
  });

  test("chiudendo il gruppo si chiude anche la carta; la carta si chiude e si riapre da sola, anche da tastiera", async ({ page }) => {
    await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    await page.locator("#cartog").click();
    await expect(page.locator("#map")).toBeHidden();
    await expect(page.locator("#riep")).toBeVisible();
    await page.locator("#cartog").focus(); await page.keyboard.press("Enter");
    await expect(page.locator("#map")).toBeVisible();
    await page.locator("#dovetog").click();
    await expect(page.locator("#cartog")).toBeHidden();
    await page.locator("#dovetog").click();
    await expect(page.locator("#map")).toBeVisible();
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): chiuso, il titolo «Carta» è come quello degli altri riquadri; niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await open(page, { soloFiltri: true });
      await page.locator("#vai").click();
      await page.locator("#cartog").click();
      const st = sel => page.locator(sel).evaluate(b => { const h = b.closest("h2"), c = getComputedStyle(b), p = getComputedStyle(b.querySelector(".tic")), x = getComputedStyle(h), bx = getComputedStyle(b.closest(".box"));
        return { colore: c.color, freccia: p.color, dim: x.fontSize, font: x.fontFamily, peso: x.fontWeight, fondo: bx.backgroundImage + " " + bx.backgroundColor }; });
      const carta = await st("#cartog"), altro = await st("#acqtog");
      expect(carta.colore).toBe(altro.colore); expect(carta.freccia).toBe(altro.freccia);
      expect(carta.dim).toBe(altro.dim); expect(carta.font).toBe(altro.font); expect(carta.peso).toBe(altro.peso);
      expect(carta.fondo).toBe("none rgba(0, 0, 0, 0)"); // nessun fondo scuro attorno al titolo chiuso
      await expect(page.locator("#cartog")).toHaveAttribute("aria-expanded", "false");
      expect((await page.locator("#cartog").boundingBox()).height).toBeGreaterThanOrEqual(44);
      await page.locator("#cartog").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Valutazione dopo «Acque nel raggio» (0.60.0)", () => {
  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): scelta un'acqua, la valutazione viene subito dopo l'elenco e prima del diario; la pagina va alla valutazione`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      const { errors } = await open(page);
      await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
      await expect(page.locator("#msg")).toContainText("Verzasca");
      const [a, g, d] = await page.evaluate(() => ["wbox", "gbox", "dbox"].map(i => { const b = document.getElementById(i).getBoundingClientRect(); return { t: b.top, b: b.bottom }; }));
      if (w <= 820) expect(g.t).toBeGreaterThanOrEqual(a.b); // dalla 0.61.0 sul computer l'elenco è nella colonna dei filtri
      expect(d.t).toBeGreaterThanOrEqual(g.b);
      await page.waitForTimeout(800);
      await expect(page.locator("#gbox > h2")).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    });
  }

  test("dopo la valutazione si può tornare all'elenco e scegliere un'altra acqua", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    const m = page.locator("#tr .lnk", { hasText: "Moesa" });
    await m.scrollIntoViewIfNeeded(); await m.click();
    await expect(page.locator("#msg")).toContainText("Moesa");
    await expect(page.locator("#gbox")).toBeVisible();
  });
});

test.describe("«Acque nel raggio» dentro «Dove andiamo a pescare?» (0.61.0)", () => {
  test("l'elenco sta nel gruppo dopo la carta, fuori dal riepilogo; prima della ricerca non si vede; le regole restano subito sotto", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    expect(await page.locator("#dovecorpo > #wbox").count()).toBe(1);
    expect(await page.locator("#riep #wbox").count()).toBe(0);
    await expect(page.locator("#acqtog")).toBeHidden();
    await page.locator("#vai").click();
    await expect(page.locator("#acqtog")).toBeVisible();
    const [c, w] = await page.evaluate(() => ["carbox", "wbox"].map(i => document.getElementById(i).getBoundingClientRect()));
    expect(w.top).toBeGreaterThanOrEqual(c.bottom);
    await page.locator("#tltog").click();
    await page.locator("#tl .rbtn").first().click();
    await expect(page.locator("#rdlg")).toBeVisible();
    const [wb, r] = await page.evaluate(() => [document.getElementById("wbox").getBoundingClientRect().bottom, document.getElementById("rdlg").getBoundingClientRect().top]);
    expect(r).toBeGreaterThanOrEqual(wb);
    expect(errors).toEqual([]);
  });

  test("chiudendo il gruppo si chiude anche l'elenco; scegliendo un'acqua la pagina va alla valutazione", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    await expect(page.locator("#wst")).toContainText("entro 20 km");
    if (await page.locator("#trtog").getAttribute("aria-expanded") !== "true") await page.locator("#trtog").click();
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await page.waitForTimeout(800);
    await expect(page.locator("#gbox > h2")).toBeInViewport();
    await page.locator("#dovetog").click();
    await expect(page.locator("#acqtog")).toBeHidden();
    await page.locator("#dovetog").click();
    await expect(page.locator("#acqtog")).toBeVisible();
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): l'elenco ha la stessa cornice dei riquadri del gruppo e niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await open(page, { soloFiltri: true });
      await page.locator("#vai").click();
      const st = id => page.locator(id).evaluate(e => { const c = getComputedStyle(e); return [c.borderLeftWidth, c.backgroundColor, c.borderTopWidth]; });
      expect(await st("#wbox")).toEqual(await st("#carbox"));
      expect((await page.locator("#acqtog").boundingBox()).height).toBeGreaterThanOrEqual(44);
      await page.locator("#tltog").click(); await page.locator("#trtog").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Pulsante dei settori leggibile sulla carta (0.61.1)", () => {
  const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrasto = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const cs of ["light", "dark"]) {
    test(`tema ${cs === "dark" ? "scuro" : "chiaro"}: «Mostra i settori della patente» si legge sul fondo scuro, spento e acceso`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: 390, height: 900 });
      await open(page, { soloFiltri: true });
      await page.locator("#vai").click();
      const b = page.locator("#sgbtn");
      await expect(b).toBeVisible();
      await settori(page, false); // dalla 0.62.0 accesi all'apertura: si controlla prima spento
      await expect(b).toHaveText("Mostra i settori della patente");
      const fondo = "rgb(10, 46, 56)"; // acqua profonda, il colore più chiaro del fondo della carta è più scuro di #11414d
      expect(contrasto(await b.evaluate(e => getComputedStyle(e).color), fondo)).toBeGreaterThanOrEqual(4.5);
      expect(contrasto(await b.evaluate(e => getComputedStyle(e).color), "rgb(17, 65, 77)")).toBeGreaterThanOrEqual(4.5);
      await b.click();
      await expect(b).toHaveAttribute("aria-pressed", "true");
      await page.mouse.move(0, 0); // dalla 0.62.0: senza il puntatore sopra, come sul telefono (prima il test misurava il colore al passaggio del mouse)
      const [c, bg] = await b.evaluate(e => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]);
      expect(bg).toBe("rgb(120, 214, 206)");
      expect(contrasto(c, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

test.describe("Settori accesi all'apertura della carta (0.62.0)", () => {
  test("aperta la carta i settori sono già disegnati, con le sigle; il pulsante li toglie e li rimette, anche da tastiera", async ({ page }) => {
    const { errors } = await open(page, { soloFiltri: true });
    await page.locator("#vai").click();
    const b = page.locator("#sgbtn");
    await expect(b).toHaveAttribute("aria-pressed", "true");
    await expect(b).toHaveText("Nascondi i settori della patente");
    await expect(page.locator("#hint")).toContainText("Tocca un settore");
    await expect(page.locator(".sglab", { hasText: /^BN2$/ })).toHaveCount(1);
    await b.click();
    await expect(b).toHaveAttribute("aria-pressed", "false");
    await expect(b).toHaveText("Mostra i settori della patente");
    await expect(page.locator(".sglab")).toHaveCount(0);
    await expect(page.locator("#hint")).toContainText("Tocca la carta");
    await b.focus(); await page.keyboard.press("Enter");
    await expect(b).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".sglab", { hasText: /^BN2$/ })).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test("spenti a mano, restano spenti cambiando acqua e raggio", async ({ page }) => {
    await open(page);
    await settori(page, false);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#sgbtn")).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".sglab")).toHaveCount(0);
  });

  test("senza il file dei confini niente pulsante e nessun errore", async ({ page }) => {
    const { errors } = await open(page, { sgeo: null });
    await expect(page.locator("#sgbtn")).toBeHidden();
    await expect(page.locator(".sglab")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): settori accesi senza scorrimento orizzontale, pulsante leggibile e grande`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await open(page);
      await expect(page.locator("#sgbtn")).toHaveAttribute("aria-pressed", "true");
      expect((await page.locator("#sgbtn").boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect(await page.locator("#sgbtn").evaluate(e => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor])).toEqual(["rgb(10, 46, 56)", "rgb(120, 214, 206)"]); // acceso: testo scuro su verde sonar
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Sportelli in ordine di tragitto in auto (0.63.0)", () => {
  const P = require("../data/patente-pesca.json");
  // Tabella finta: solo la riga del Comune di Bellinzona (5002); arrivi: Cancellerie di Bellinzona e Biasca, uffici di Biasca e Bellinzona
  const iB = P.sportello.punti.findIndex(p => p.luogo === "Bellinzona"), iBi = P.sportello.punti.findIndex(p => p.luogo === "Biasca");
  const TR = { formato: 1, fonte: "Dati © OpenStreetMap contributors (licenza ODbL), percorsi calcolati con OSRM, profilo auto", url: "https://www.openstreetmap.org/copyright",
    dest: [{ t: "c", bfs: 5002 }, { t: "c", bfs: 5281 }, { t: "u", i: iBi }, { t: "u", i: iB }],
    km: { 5002: [0, 24.7, 25.1, 0.9] }, min: { 5002: [0, 22, 23, 2] } };
  const apri = async page => { await page.locator("#pattog").click(); await page.locator('#patbox [data-pt="T"]').click(); await page.locator('#patbox [data-pf="carta"]').click(); };

  test("con la tabella dei tragitti: prima gli sportelli per strada in auto, poi gli altri in linea d'aria, con la fonte", async ({ page }) => {
    const { errors } = await open(page, { tragitti: TR }); await apri(page);
    await expect(page.locator("#pat3")).toContainText("Dal più vicino al punto di partenza (Bellinzona), per strada in auto dal centro del Comune di Bellinzona.");
    const li = page.locator("#pat3 .patpt li");
    await expect(li.nth(0)).toContainText("Cancelleria comunale di Bellinzona"); await expect(li.nth(0).locator(".patkm")).toHaveText("nel tuo Comune");
    await expect(li.nth(1)).toContainText("Ufficio turistico, Bellinzona"); await expect(li.nth(1).locator(".patkm")).toHaveText("0,9 km in auto");
    await expect(li.nth(2)).toContainText("Cancelleria comunale di Biasca"); await expect(li.nth(2).locator(".patkm")).toHaveText("24,7 km in auto");
    await expect(page.locator("#pattr")).toContainText("© OpenStreetMap contributors (ODbL)");
    await expect(page.locator("#pattr")).toContainText("che la Cancelleria sia lì è un'ipotesi");
    await page.locator("#pattutti").click();
    await expect(li.nth(3)).toContainText("Ufficio turistico, Biasca"); await expect(li.nth(3).locator(".patkm")).toHaveText("25,1 km in auto");
    const resto = (await page.locator("#pat3 .patpt li .patkm").allTextContents()).slice(4);
    expect(resto.length).toBe(109);
    for (const t of resto) expect(t).toMatch(/^(a \d+(,\d)? km|qui) in linea d'aria$/);
    const n = resto.map(t => parseFloat(t.replace("a ", "").replace(",", ".")));
    for (let i = 1; i < n.length; i++) expect(n[i]).toBeGreaterThanOrEqual(n[i - 1]);
    expect(errors).toEqual([]);
  });

  test("partenza in un Comune senza riga nella tabella: resta tutto in linea d'aria come prima", async ({ page }) => {
    await open(page, { tragitti: TR }); await apri(page);
    await page.evaluate(() => setPos("Airolo", 46.529, 8.610, "test", false));
    await expect(page.locator("#pat3")).toContainText("punto di partenza (Airolo), in linea d'aria.");
    await expect(page.locator("#pat3 .patpt li").first()).toContainText("Cancelleria comunale di Airolo");
    await expect(page.locator("#pattr")).toHaveCount(0);
  });

  test("file dei tragitti assente o rovinato: ordine in linea d'aria, nessun errore", async ({ page }) => {
    for (const t of [null, { formato: 2 }]) {
      const { errors } = await open(page, { tragitti: t }); await apri(page);
      await expect(page.locator("#pat3")).toContainText("Dal più vicino al punto di partenza (Bellinzona), in linea d'aria.");
      await expect(page.locator("#pat3 .patpt li .patkm").first()).toHaveText("qui");
      expect(errors).toEqual([]);
    }
  });

  test("i nomi dei Comuni e i valori della tabella non diventano HTML", async ({ page }) => {
    const brutto = { ...TR, km: { 5002: ["<b>x</b>", 24.7, null, 0.9] } };
    const { errors } = await open(page, { tragitti: brutto }); await apri(page);
    await expect(page.locator("#pat3 .patpt li").first()).toContainText("Ufficio turistico, Bellinzona");
    await expect(page.locator("#pat3 b", { hasText: /^x$/ })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("lo script sceglie il municipio solo quando è sicuro e scrive la tabella di OSRM", async () => {
    const { spawn, execFileSync } = require("child_process"), fs = require("fs"), os = require("os"), p = require("path");
    const gj = p.join(os.tmpdir(), "municipi-test.geojson"), out = p.join(os.tmpdir(), "tragitti-test.json"), port = "4197";
    const f = (id, nome, lo, la, tipo) => ({ type: "Feature", properties: { amenity: "townhall", name: nome, "@id": id, ...(tipo ? { "townhall:type": tipo } : {}) }, geometry: { type: "Point", coordinates: [lo, la] } });
    fs.writeFileSync(gj, JSON.stringify({ type: "FeatureCollection", features: [
      f("1", "Municipio di Biasca", 8.9714, 46.3596), f("4", "Centro diurno", 8.972, 46.358, "community_centre"), // Biasca: unico municipio vero
      f("2", "Palazzo Civico di Bellinzona", 9.0231, 46.1925), f("3", "Ex municipio di Claro", 9.0247, 46.2589), // Bellinzona: due, uno con il nome
      f("5", "Casa comunale", 8.95, 46.0), f("6", "Sala comunale", 8.952, 46.003), // Lugano: due senza il nome -> nessuno
      f("7", "Municipio di Bodio", 8.91178, 46.37842), f("7", "Municipio di Bodio", 8.91178, 46.37842), // Giornico: unico, ma porta il nome del Comune aggregato di Bodio -> scartato
      f("8", "Municipio di Ascona", 8.76747, 46.15477), f("9", "Municipio di Ascona", 8.76749, 46.15479), // Ascona: lo stesso edificio due volte -> uno solo
    ] }));
    const srv = spawn(process.execPath, [p.join(__dirname, "fixtures", "osrm-mock.js")], { env: { ...process.env, PORT: port } });
    try {
      await new Promise(r => srv.stdout.once("data", r));
      execFileSync(process.execPath, [p.join(__dirname, "..", "scripts", "build-tragitti.js"), gj, "http://localhost:" + port, "2026-12-17T00:00:00Z"], { env: { ...process.env, OUT: out, CANCELLERIE: "-" } }); // 0.64.0: senza gli indirizzi dei siti dei Comuni
    } finally { srv.kill(); }
    const D = JSON.parse(fs.readFileSync(out, "utf8"));
    expect(Object.keys(D.municipi).sort()).toEqual(["5002", "5091", "5281"]);
    expect(D.scelta[5091]).toBe("unico municipio nel territorio");
    expect(D.scelta[5073]).toBe("unico municipio, ma con il nome di un altro Comune");
    expect(D.municipi[5281].nome).toBe("Municipio di Biasca");
    expect(D.municipi[5002].nome).toBe("Palazzo Civico di Bellinzona");
    expect(D.scelta[5192]).toBe("2 municipi nel territorio, nessuno sicuro");
    expect(D.origini.find(o => o.bfs === 5192).da).toBe("baricentro");
    expect(D.dest.filter(d => d.t === "c").map(d => d.bfs).sort()).toEqual([5002, 5091, 5281]);
    expect(D.dest.filter(d => d.t === "u")).toHaveLength(P.sportello.punti.filter(x => x.pos).length);
    expect(D.km[5002][D.dest.findIndex(d => d.t === "c" && d.bfs === 5002)]).toBe(0);
    expect(D.km[5002][D.dest.findIndex(d => d.bfs === 5281)]).toBeGreaterThan(20); expect(D.min[5281][D.dest.findIndex(d => d.bfs === 5281)]).toBe(0);
    expect(D.url).toBe("https://www.openstreetmap.org/copyright");
    expect(D.dati_osm).toBe("2026-12-17T00:00:00Z");
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): elenco con i km in auto senza scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await open(page, { tragitti: TR }); await apri(page);
      await page.locator("#pattutti").click();
      await expect(page.locator("#pat3 .patpt li").nth(3)).toContainText("Biasca");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Tragitti reali verso gli sportelli (0.63.0)", () => {
  test("file del repository: valido, con la fonte OpenStreetMap; da Bellinzona il primo sportello è la sua Cancelleria", async ({ page }) => {
    const T = require("../data/tragitti-ti.json"), C = require("../data/comuni-ti.json");
    expect(T.formato).toBe(1); expect(T.url).toBe("https://www.openstreetmap.org/copyright"); expect(T.fonte).toContain("OpenStreetMap");
    expect(Object.keys(T.km)).toHaveLength(C.comuni.length);
    for (const r of Object.values(T.km)) expect(r).toHaveLength(T.dest.length);
    for (const [b, m] of Object.entries(T.municipi)) { const c = C.comuni.find(x => String(x.bfs) === b); expect(c, b).toBeTruthy(); }
    const { errors } = await open(page, { tragitti: "reale" });
    await page.locator("#pattog").click(); await page.locator('#patbox [data-pt="T"]').click(); await page.locator('#patbox [data-pf="carta"]').click();
    await expect(page.locator("#pat3")).toContainText("per strada in auto dal centro del Comune di Bellinzona");
    await expect(page.locator("#pat3 .patpt li").first()).toContainText("Cancelleria comunale di Bellinzona");
    expect(errors).toEqual([]);
  });
});

test.describe("Cancellerie dai siti ufficiali dei Comuni (0.64.0)", () => {
  const K = require("../data/cancellerie-ti.json"), C = require("../data/comuni-ti.json").comuni;
  const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  test("file valido: ogni indirizzo ha il sito del Comune e una posizione dentro il territorio del suo Comune", async () => {
    expect(K.formato).toBe(1); expect(K.posizioni.url).toBe("https://www.swisstopo.admin.ch/");
    expect(Object.keys(K.comuni)).toHaveLength(35); expect(Object.keys(K.senza)).toHaveLength(6);
    for (const [b, x] of Object.entries(K.comuni)) {
      const c = C.find(z => String(z.bfs) === b); expect(c, b).toBeTruthy();
      expect(x.sito, b).toMatch(/^https?:\/\/[a-z0-9.-]+\.(ch|swiss)\//); expect(x.indirizzo, b).toMatch(/\d{4} /); expect(x.egaid, b).toMatch(/^\d+$/);
      expect(c.r.some(r => inRing(x.pos[0], x.pos[1], r)), b + " " + x.indirizzo).toBe(true);
      expect(Object.keys(K.senza)).not.toContain(b);
    }
    for (const x of Object.values(K.senza)) { expect(x.sito).toMatch(/^https:\/\//); expect(x.motivo.length).toBeGreaterThan(10); }
  });

  test("lo script dei tragitti usa l'indirizzo del sito dove il municipio di OpenStreetMap non è sicuro", async () => {
    const { spawn, execFileSync } = require("child_process"), fs = require("fs"), os = require("os"), p = require("path");
    const gj = p.join(os.tmpdir(), "municipi-test2.geojson"), out = p.join(os.tmpdir(), "tragitti-test2.json"), port = "4198";
    fs.writeFileSync(gj, JSON.stringify({ type: "FeatureCollection", features: [
      { type: "Feature", properties: { amenity: "townhall", name: "Municipio di Bodio", "@id": "7" }, geometry: { type: "Point", coordinates: [8.91178, 46.37842] } },
      { type: "Feature", properties: { amenity: "townhall", name: "Municipio di Biasca", "@id": "1" }, geometry: { type: "Point", coordinates: [8.9714, 46.3596] } },
    ] }));
    const srv = spawn(process.execPath, [p.join(__dirname, "fixtures", "osrm-mock.js")], { env: { ...process.env, PORT: port } });
    try {
      await new Promise(r => srv.stdout.once("data", r));
      execFileSync(process.execPath, [p.join(__dirname, "..", "scripts", "build-tragitti.js"), gj, "http://localhost:" + port], { env: { ...process.env, OUT: out } });
    } finally { srv.kill(); }
    const D = JSON.parse(fs.readFileSync(out, "utf8"));
    expect(D.municipi[5073]).toEqual({ pos: K.comuni[5073].pos, nome: "Piazza del Municipio 1, 6743 Bodio", sito: "https://www.giornico.ch/" });
    expect(D.scelta[5073]).toBe("indirizzo dal sito del Comune (unico municipio, ma con il nome di un altro Comune)");
    expect(D.municipi[5281].nome).toBe("Municipio di Biasca"); // il municipio sicuro di OpenStreetMap resta
    expect(D.municipi[5063]).toBeUndefined(); // Bedretto: il sito non dà via e numero
    expect(Object.keys(D.municipi)).toHaveLength(1 + 35 - 1); // Biasca + gli indirizzi (Biasca ha già il municipio)
    expect(D.origini.find(o => o.bfs === 5073)).toEqual({ bfs: 5073, da: "municipio", pos: K.comuni[5073].pos });
  });

  test("file reale dei tragitti: le 35 Cancellerie dei siti hanno il tragitto; restano senza solo i 6 Comuni senza indirizzo", async () => {
    const T = require("../data/tragitti-ti.json");
    expect(Object.keys(T.municipi)).toHaveLength(94);
    for (const [b, x] of Object.entries(K.comuni)) {
      expect(T.municipi[b], b).toEqual({ pos: x.pos, nome: x.indirizzo, sito: x.sito });
      const i = T.dest.findIndex(d => d.t === "c" && String(d.bfs) === b); expect(i, b).toBeGreaterThanOrEqual(0);
      expect(T.km[b][i], b).toBe(0);
    }
    for (const b of Object.keys(K.senza)) expect(T.municipi[b], b).toBeUndefined();
  });
});

test.describe("Pesci (0.65.0)", () => {
  // Scelta di DaDo (17.12.2026): banca nazionale dei pesci (GBIF) più le liste dei laghi del Cantone, pescabili o no.
  const PESCI = {
    titolo: "Ritrovamenti di pesci e lamprede nel Ticino", fonte: "https://www.gbif.org",
    avviso: "Ritrovamenti pubblicati su GBIF: non dicono se il pesce c'è oggi.", generato: "2026-12-17T19:33:00Z",
    dataset: [{ key: "ds1", titolo: "Swiss National Fish Databank", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/ds1" }],
    r: [
      ["Telestes muticellus", "Leuciscidae", "Cypriniformes", 46.24, 8.846, 3535, 1990, 6, 0, 3], // sulla Verzasca, 3 ritrovamenti
      ["Telestes muticellus", "Leuciscidae", "Cypriniformes", 46.23, 8.855, 3535, 2021, 7, 0, 1],
      ["Salmo trutta", "Salmonidae", "Salmoniformes", 46.24, 8.846, 500, 2015, 5, 0, 1],
      ["Salvelinus fontinalis", "Salmonidae", "Salmoniformes", 46.24, 8.846, 500, 2016, 5, 0, 1],   // senza nome italiano nelle fonti
      ["Cottus gobio", "Cottidae", "Scorpaeniformes", 46.23, 8.90, 1000, 2010, 7, 0, 1],           // a circa 4 km: fuori dalla precisione
      ["Thymallus thymallus", "Salmonidae", "Salmoniformes", 46.21, 8.845, null, 2012, 8, 0, 1],   // senza precisione: non assegnato
      ["Esox lucius", "Esocidae", "Esociformes", 46.12, 8.80, 3535, 2005, 4, 0, 2],                // nel Lago Maggiore
    ],
  };
  const pesci = async () => {}; // dalla 0.66.0 il file si passa a open() con l'opzione pesci
  const apri = async page => { await apriDet(page); /* 0.68.0: il dettaglio è chiuso all'avvio */ const t = page.locator("#pestog"); await expect(t).toBeVisible(); if (await t.getAttribute("aria-expanded") !== "true") await t.click(); };

  test("toccando un fiume mostra le specie trovate entro la precisione, dalle più trovate, con nome italiano e fonti", async ({ page }) => {
    const { errors } = await open(page, { pesci: PESCI });
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); await apri(page);
    const b = page.locator("#peslist"), li = b.locator("ul.ins > li");
    await expect(b).toContainText("Verzasca: 3 specie trovate nei dintorni, dalle più trovate.");
    await expect(li).toHaveCount(3);
    await expect(li.first()).toContainText("Strigione Telestes muticellus");
    await expect(li.first()).toContainText("4 ritrovamenti, 1990–2021. Punto a 0,1 km dall'acqua, preciso entro 3,5 km.");
    await expect(li.nth(1)).toContainText("Nella Lista Rossa UFAM: trota atlantica (f. fario), trota di fiume (f. fluviatilis), trota di lago (f. lacustris), trota di mare (f. marinus)");
    await expect(li.nth(2).locator("b")).toHaveText("Salvelinus fontinalis"); // nessun nome italiano inventato
    await expect(b).not.toContainText("Cottus gobio");
    await expect(b).not.toContainText("Thymallus");
    await expect(b).not.toContainText("Dai documenti del Cantone"); // solo per Verbano e Ceresio
    await expect(b.locator('a[href="https://www.gbif.org"]')).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await expect(b.locator("a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale (raccolte e Lista Rossa in «Come funziona»)
    await expect(page.locator("#pesval")).toHaveText("3 specie trovate");
    await expect(page.locator("#pesval")).toHaveClass(/rv-n/); // nessun giudizio: grigio
    expect(errors).toEqual([]);
  });

  test("Lago Maggiore: specie del pescato 2024 dalla statistica del Cantone, poi i ritrovamenti", async ({ page }) => {
    const { errors } = await open(page, { pesci: PESCI });
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click(); await apri(page);
    const b = page.locator("#peslist");
    await expect(b.locator(".ical h3")).toHaveText("Dai documenti del Cantone");
    await expect(b.locator(".ical")).toContainText("Specie con un pescato nel 2024, con la lenza o con le reti (solo territorio svizzero): luccio, pesce persico, trota, agone, siluro, coregone, lucioperca, acerina, gardon.");
    await expect(b.locator(".ical a")).toHaveCount(0); // 0.75.0 (richiesta di DaDo): le fonti non sono più nella pagina principale
    await expect(b.locator("ul.ins > li")).toHaveCount(1);
    await expect(b.locator("ul.ins > li")).toContainText("Luccio Esox lucius");
    await expect(page.locator("#pesval")).toHaveText("1 specie trovata e liste del Cantone");
    expect(errors).toEqual([]);
  });

  test("senza il file dei ritrovamenti: messaggio chiaro, e per il lago restano le liste del Cantone", async ({ page }) => {
    const { errors } = await open(page, { pesci: null });
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); await apri(page);
    await expect(page.locator("#peslist")).toHaveText("I dati sui pesci non sono disponibili in questo momento.");
    await expect(page.locator("#pesval")).toHaveText("nessun dato");
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click(); await apri(page);
    await expect(page.locator("#peslist .ical")).toContainText("luccio, pesce persico");
    await expect(page.locator("#pesval")).toHaveText("liste del Cantone");
    expect(errors).toEqual([]);
  });

  test("nessun ritrovamento vicino: lo dice senza concludere che non ci sono pesci", async ({ page }) => {
    await open(page, { pesci: { ...PESCI, r: [] } });
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); await apri(page);
    await expect(page.locator("#peslist")).toContainText("Verzasca: nei dati GBIF non ci sono ritrovamenti di pesci vicini a quest'acqua. Non vuol dire che non ci siano pesci");
    await expect(page.locator("#pesval")).toHaveText("nessun ritrovamento vicino");
  });

  test("i nomi ricevuti sono trattati come testo", async ({ page }) => {
    const { errors } = await open(page, { pesci: { ...PESCI, r: [["<img src=x onerror=alert(1)>", null, "x", 46.24, 8.846, 200, 2015, 9, 0, 1]] } });
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); await apri(page);
    await expect(page.locator("#peslist")).toContainText("<img src=x onerror=alert(1)>");
    await expect(page.locator("#peslist img")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  // 0.78.0 (richiesta di DaDo): 5 specie invece di 8, scritta «Mostra di più»
  test("più di 5 specie: si vedono le più trovate e un pulsante mostra tutte, anche da tastiera", async ({ page }) => {
    await open(page, { pesci: { ...PESCI, r: Array.from({ length: 10 }, (_, i) => ["Specie " + String.fromCharCode(65 + i), null, "x", 46.24, 8.846, 500, 2020, 6, 0, 20 - i]) } });
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click(); await apri(page);
    const li = page.locator("#peslist ul.ins > li"), t = page.locator("#peslist .ptog");
    await expect(li).toHaveCount(5);
    await expect(li.first()).toContainText("Specie A");
    await expect(t).toHaveText("Mostra di più (altre 5 specie)"); await expect(t).toHaveAttribute("aria-expanded", "false");
    expect((await t.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await t.focus(); await page.keyboard.press("Enter");
    await expect(li).toHaveCount(10);
    await expect(page.locator("#peslist .ptog")).toBeFocused();
    await expect(page.locator("#peslist .ptog")).toHaveText("Mostra di meno");
  });

  for (const [w, sch] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`aperto a ${w}px in tema ${sch === "dark" ? "scuro" : "chiaro"}: niente scorrimento orizzontale`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 }); await page.emulateMedia({ colorScheme: sch });
      await open(page, { pesci: PESCI });
      await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click(); await apri(page);
      await expect(page.locator("#peslist ul.ins > li")).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect((await page.locator("#pestog").boundingBox()).height).toBeGreaterThanOrEqual(44);
    });
  }

  test("scripts/build-pesci.js: ordini controllati, ritrovamenti raggruppati, licenze non ammesse scartate", async () => {
    const { spawn, execFileSync } = require("child_process"), fs = require("fs"), os = require("os"), p = require("path");
    const out = p.join(os.tmpdir(), "pesci-test-" + process.pid + ".json"), port = String(4300 + (process.pid % 500));
    const run = async (env = {}) => {
      const srv = spawn(process.execPath, [p.join(__dirname, "fixtures", "gbif-pesci-mock.js")], { env: { ...process.env, PORT: port, ...env } });
      try { await new Promise(r => srv.stdout.once("data", r));
        execFileSync(process.execPath, [p.join(__dirname, "..", "scripts", "build-pesci.js")], { env: { ...process.env, GBIF_API: "http://localhost:" + port, DELAY_MS: "1", OUT: out }, stdio: "pipe" });
      } finally { srv.kill(); }
    };
    await run();
    const D = JSON.parse(fs.readFileSync(out, "utf8"));
    expect(D.r).toEqual([
      ["Salmo trutta", "Salmonidae", "Salmoniformes", 46.33607, 8.76991, 3535, 2024, 6, 0, 2],
      ["Thymallus thymallus", "Salmonidae", "Salmoniformes", 46.33607, 8.76991, null, 2024, 6, 0, 1],
      ["Perca fluviatilis", "Percidae", "Perciformes", 46.33607, 8.76991, 3535, 2024, 6, 1, 1], // record CC0 in un dataset CC BY-NC
    ]);
    expect(D.scartati_licenza).toBe(2); // Esox cisalpinus (CC BY-ND) e, dalla 0.86.0, Esox lucius (CC BY-NC): scartati
    expect(D.dataset.map(x => [x.key, x.licenza, x.licenza_dataset])).toEqual([["ds1", "CC BY 4.0", undefined], ["ds5", "CC0 1.0", "CC BY-NC 4.0"]]); // si cita la licenza dei record usati
    expect(D.filtro.ordini).toHaveLength(12);
    fs.unlinkSync(out);
    await expect(run({ NOMI: "sbagliati" })).rejects.toThrow(/Scorpaeniformes/);
    expect(fs.existsSync(out)).toBe(false);
  });

  test("data/pesci-laghi.json è quello che lo script ricava dai testi ufficiali estratti", async () => {
    const { execFileSync } = require("child_process"), fs = require("fs"), os = require("os"), p = require("path");
    const out = p.join(os.tmpdir(), "pesci-laghi-test-" + process.pid + ".json");
    execFileSync(process.execPath, [p.join(__dirname, "..", "scripts", "build-pesci-laghi.js")], { env: { ...process.env, OUT: out }, stdio: "pipe" });
    const nuovo = JSON.parse(fs.readFileSync(out, "utf8")); fs.unlinkSync(out);
    const L = require("../data/pesci-laghi.json");
    expect(L).toEqual(nuovo);
    // Ceresio 2020: 20 specie come nella riga «Specie TOTALI» della Tabella 3.1; nel 2011 22 più 3 incerte.
    const [c20, c11] = L.laghi.Ceresio.fonti;
    expect(c20.specie).toHaveLength(20);
    expect(c11.specie.filter(x => !x.incerta)).toHaveLength(22);
    expect(c11.specie.filter(x => x.incerta).map(x => x.it)).toEqual(["triotto", "pigo", "rovella"]);
    expect(c20.specie.map(x => x.it)).not.toContain("gambero rosso della louisiana");
    // Ogni citazione del pescato 2024 è nel testo ufficiale.
    const sta = fs.readFileSync(p.join(__dirname, "..", "data", "statistica-pesca-2024.txt"), "utf8").replace(/\s+/g, " ");
    for (const lg of ["Verbano", "Ceresio"]) for (const x of L.laghi[lg].fonti.find(f => f.id === "statistica-2024").specie) expect(sta).toContain(x.cit);
    // Nomi italiani: Lista Rossa UFAM prima del Ceresio; le forme della trota restano forme.
    expect(L.nomi["Squalius squalus"]).toEqual({ it: "Cavedano italiano", fonte: "lista-rossa" });
    expect(L.nomi["Sander lucioperca"]).toEqual({ it: "lucioperca", fonte: "ceresio" });
    expect(L.nomi["Scardinius erythrophthalmus"].it).toBe("Scardola");
    expect(L.nomi["Salmo trutta"].forme.map(f => f.forma)).toEqual(["f. fario", "f. fluviatilis", "f. lacustris", "f. marinus"]);
    expect(Object.keys(L.nomi).some(k => /Lista Rossa|Cmv/.test(k))).toBe(false);
  });

  test("le fonti dei pesci hanno lo SHA-256 dei PDF scaricati", async () => {
    const t = require("fs").readFileSync(require("path").join(__dirname, "..", "data", "pesci-laghi.fonte.txt"), "utf8");
    expect(t.match(/SHA-256 del PDF: [0-9a-f]{64}/g)).toHaveLength(3);
  });
});

test.describe("Solo settori e acque con il pesce scelto (0.66.0)", () => {
  // Scelta di DaDo (17.12.2026, «Settori e acque dell'elenco»): con un pesce scelto restano acque e settori dove è stato trovato.
  const P = {
    titolo: "x", fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-17T19:33:00Z",
    dataset: [{ key: "ds1", titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/ds1" }],
    r: [
      ["Salmo trutta", "Salmonidae", "Salmoniformes", 46.24, 8.846, 500, 2015, 5, 0, 1], // sulla Verzasca
      ["Salmo trutta", "Salmonidae", "Salmoniformes", 46.40, 8.70, null, 2015, 5, 0, 1],  // senza precisione: non conta
      ["Telestes muticellus", null, "x", 46.17, 9.005, 3535, 2015, 5, 0, 1],               // sul Ticino, altra specie
    ],
  };
  const pesci = async () => {};
  const sceglie = async (page, n) => { await expect(page.locator("#specie")).toBeEnabled(); await page.locator("#specie").selectOption(n); };
  const tratti = page => page.locator('#map path[stroke-dasharray="10 6"]').count(); // contorni dei settori (0.35.0)
  const sigle = page => page.locator("#map .sglab").allTextContents();

  test("trota fario: resta solo la Verzasca, le altre acque sono tolte e contate; senza pesce tornano tutte", async ({ page }) => {
    const { errors } = await open(page, { pesci: P });
    await expect(page.locator("#nr")).toHaveText("(3)");
    await sceglie(page, "Trota fario");
    await expect(page.locator("#nr")).toHaveText("(1)");
    await expect(page.locator("#tr .lnk")).toHaveText(["Verzasca"]);
    await expect(page.locator("#nl")).toHaveText("(0)");
    await expect(page.locator("#wst")).toContainText('Pesce "Trota fario": 4 acque tolte perché lì non è mai stato trovato; non vuol dire che non ci sia. Sulla carta solo i settori delle acque in elenco dove è stato trovato. I ritrovamenti non distinguono la trota fario dalla trota lacustre.');
    await page.locator("#specie").selectOption("");
    await expect(page.locator("#nr")).toHaveText("(3)");
    await expect(page.locator("#wst")).not.toContainText("Pesce");
    expect(errors).toEqual([]);
  });

  test("pesce persico: il Lago Maggiore resta grazie alla statistica del pescato 2024 del Cantone", async ({ page }) => {
    await open(page, { pesci: P });
    await sceglie(page, "Pesce persico");
    await expect(page.locator("#tl .lnk")).toHaveCount(1);
    await expect(page.locator("#tl .lnk")).toContainText("Lago Maggiore");
  });

  test("sulla carta restano solo i settori nel raggio dove il pesce è stato trovato", async ({ page }) => {
    const { errors } = await open(page, { pesci: P });
    await expect(page.locator("#sgbtn")).toHaveAttribute("aria-pressed", "true"); // dalla 0.62.0 accesi all'apertura
    const tutti = await tratti(page);
    expect(await sigle(page)).toContain("BN1");
    await sceglie(page, "Trota fario");
    await expect.poll(() => tratti(page)).toBeLessThan(tutti);
    expect(await tratti(page)).toBeGreaterThan(0);
    await expect.poll(() => sigle(page)).not.toContain("BN1");
    expect(await sigle(page)).toContain("VZ2");
    await page.locator("#specie").selectOption("");
    await expect.poll(() => tratti(page)).toBe(tutti);
    expect(errors).toEqual([]);
  });

  test("pesce senza ritrovamenti collegati: niente acque tolte e lo dice", async ({ page }) => {
    await open(page, { pesci: P });
    await sceglie(page, "Salmerino fontinalis");
    await expect(page.locator("#wst")).toContainText('Per "Salmerino fontinalis" non ci sono ritrovamenti collegati: le acque non sono filtrate per questo pesce.');
  });

  test("senza il file dei ritrovamenti: niente acque tolte e lo dice", async ({ page }) => {
    const { errors } = await open(page, { pesci: null });
    await sceglie(page, "Trota fario");
    await expect(page.locator("#wst")).toContainText('I dati sui pesci non sono disponibili in questo momento: le acque non sono filtrate per "Trota fario".');
    await expect(page.locator("#nr")).toHaveText("(3)");
    expect(errors).toEqual([]);
  });

  for (const [w, sch] of [[360, "dark"], [1200, "light"]]) {
    test(`a ${w}px in tema ${sch === "dark" ? "scuro" : "chiaro"}: messaggio leggibile, niente scorrimento orizzontale`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 }); await page.emulateMedia({ colorScheme: sch });
      await open(page, { pesci: P });
      await sceglie(page, "Trota fario");
      await expect(page.locator("#wst")).toContainText("Pesce");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Settori con le regole, coregoni e specie esotiche (0.67.0)", () => {
  // Richiesta di DaDo (17.12.2026): con un pesce scelto i settori seguono anche le regole; coregoni = «coregone» generico;
  // «siluro e altre specie esotiche» = specie della nota del regolamento.
  const P = {
    titolo: "x", fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-17T19:33:00Z",
    dataset: [{ key: "ds1", titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/ds1" }],
    r: [
      ["Salmo trutta", "Salmonidae", "Salmoniformes", 46.24, 8.846, 500, 2015, 5, 0, 1],     // sulla Verzasca
      ["Lepomis gibbosus", "Centrarchidae", "Perciformes", 46.17, 9.005, 500, 2015, 5, 0, 1], // persico sole sul Ticino
    ],
  };
  const at = async (page, iso, opts = {}) => { await page.clock.setFixedTime(new Date(iso + "T10:00:00")); return open(page, { periodi: "reale", pesci: P, ...opts }); };
  const sceglie = async (page, n) => { await expect(page.locator("#specie")).toBeEnabled(); await page.locator("#specie").selectOption(n); };
  const tratti = page => page.locator('#map path[stroke-dasharray="10 6"]').count();
  const sigle = page => page.locator("#map .sglab").allTextContents();

  test("trota fario a luglio: la Verzasca è aperta e il suo settore resta sulla carta", async ({ page }) => {
    const { errors } = await at(page, "2026-07-15");
    await sceglie(page, "Trota fario");
    await expect(page.locator("#tr .lnk")).toHaveText(["Verzasca"]);
    await expect.poll(() => sigle(page)).toEqual(["VZ2"]);
    expect(errors).toEqual([]);
  });

  test("trota fario a gennaio: i fiumi sono chiusi, quindi niente settori dei fiumi anche dove la trota è stata trovata", async ({ page }) => {
    const { errors } = await at(page, "2027-01-15");
    await sceglie(page, "Trota fario");
    await expect(page.locator("#nr")).toHaveText("(0)");
    await expect.poll(() => sigle(page)).not.toContain("VZ2");
    expect(await tratti(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test("pesce non collegato: le acque restano, ma sulla carta solo i settori delle acque in elenco", async ({ page }) => {
    await at(page, "2026-07-15");
    const tutti = await tratti(page);
    await sceglie(page, "Salmerino fontinalis");
    await expect(page.locator("#wst")).toContainText("non ci sono ritrovamenti collegati: le acque non sono filtrate per questo pesce. Sulla carta solo i settori delle acque in elenco.");
    await expect.poll(() => tratti(page)).toBeLessThan(tutti);
    expect(await tratti(page)).toBeGreaterThan(0);
  });

  test("coregone lavarello: vale il «coregone» delle liste del Cantone per il Lago Maggiore", async ({ page }) => {
    await at(page, "2026-07-15");
    await sceglie(page, "Coregone"); // 0.71.0 (richiesta di DaDo): lavarello e bondella sono sotto «Coregone»
    await expect(page.locator("#wst")).not.toContainText("non ci sono ritrovamenti collegati");
    await expect(page.locator("#tl .lnk")).toHaveCount(1);
    await expect(page.locator("#tl .lnk")).toContainText("Lago Maggiore");
  });

  test("siluro e altre specie esotiche: conta anche il persico sole trovato sul Ticino", async ({ page }) => {
    await at(page, "2026-07-15");
    await sceglie(page, "Siluro e altre specie esotiche");
    await expect(page.locator("#wst")).not.toContainText("non ci sono ritrovamenti collegati");
    await expect(page.locator("#tr .lnk")).toHaveText(["Ticino"]);
    await expect(page.locator("#tl .lnk")).toContainText("Lago Maggiore"); // siluro e acerina nella statistica del pescato 2024
  });

  test("le specie esotiche sono quelle della nota del regolamento, parola per parola", async () => {
    const G = require("../data/pesci-laghi.json").gruppi["siluro e altre specie esotiche"];
    const reg = require("fs").readFileSync(require("path").join(__dirname, "..", "data", "regolamento-pesca-923.110.txt"), "utf8").replace(/\s+/g, " ");
    expect(reg).toContain(G.cit);
    expect(G.nomi).toEqual(["siluro", "persico trota", "pesce gatto", "rodeo amaro", "acerina", "carassio", "pesce rosso", "carpa d’allevamento", "persico sole", "pseudorasbora", "umbridi"]);
  });
});

test.describe("Dettaglio della valutazione chiuso all'avvio (0.68.0)", () => {
  test("scelta un'acqua si vedono il pesce e il titolo del dettaglio chiuso; i riquadri interni si vedono solo aprendolo", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#gbtn")).toBeVisible();
    const t = page.locator("#dettog");
    await expect(t).toBeVisible(); await expect(t).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#detcorpo")).toBeHidden();
    await expect(page.locator("#hval")).not.toBeEmpty(); // i giudizi ci sono anche a dettaglio chiuso
    await t.focus(); await page.keyboard.press("Enter");
    await expect(t).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#htog")).toBeVisible();
    expect(errors).toEqual([]);
  });
  for (const [w, cs] of [[360, "light"], [360, "dark"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): dettaglio chiuso, tocco grande, niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await open(page);
      await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
      await expect(page.locator("#detcorpo")).toBeHidden();
      expect((await page.locator("#dettog").boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Nomi latini confermati da DaDo (0.69.0)", () => {
  // DaDo (17.12.2026) ha confermato: salmerino fontinalis = Salvelinus fontinalis, salmerino namaycush = Salvelinus namaycush,
  // carpa indigena = Cyprinus carpio (nelle liste dei laghi vale solo il nome «carpa» della Lista Rossa, non «carpa d'allevamento»).
  const P = {
    titolo: "x", fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-17T19:33:00Z",
    dataset: [{ key: "ds1", titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/ds1" }],
    r: [
      ["Salvelinus fontinalis", "Salmonidae", "Salmoniformes", 46.24, 8.846, 500, 2015, 5, 0, 1], // sulla Verzasca
      ["Salvelinus namaycush", "Salmonidae", "Salmoniformes", 46.17, 9.005, 500, 2015, 5, 0, 1],  // sul Ticino
    ],
  };
  const at = async (page, opts = {}) => { await page.clock.setFixedTime(new Date("2026-07-15T10:00:00")); return open(page, { periodi: "reale", pesci: P, ...opts }); };
  const sceglie = async (page, n) => { await expect(page.locator("#specie")).toBeEnabled(); await page.locator("#specie").selectOption(n); };

  test("salmerino fontinalis: resta solo la Verzasca dove è stato trovato", async ({ page }) => {
    const { errors } = await at(page);
    await sceglie(page, "Salmerino fontinalis");
    await expect(page.locator("#wst")).not.toContainText("non ci sono ritrovamenti collegati");
    await expect(page.locator("#tr .lnk")).toHaveText(["Verzasca"]);
    expect(errors).toEqual([]);
  });

  test("salmerino namaycush: resta solo il Ticino", async ({ page }) => {
    await at(page);
    await sceglie(page, "Salmerino namaycush (trota canadese)");
    await expect(page.locator("#tr .lnk")).toHaveText(["Ticino"]);
  });

  test("carpa indigena: resta il Lago di Lugano (carpa nello studio del Ceresio), non il Lago Maggiore (carpa assente dalla statistica 2024)", async ({ page }) => {
    const lago = (n, x, y, g) => ({ t: "lago", n, g, p: [[[[x, y], [x + 0.005, y], [x + 0.005, y + 0.005], [x, y + 0.005], [x, y]]]] });
    const tlm = { generato: "2026-12-11", acque: [lago("Lago di Lugano", 9.03, 46.20, "L1"), lago("Lago Maggiore", 8.80, 46.15, "M1")] };
    await at(page, { tlm });
    await sceglie(page, "Carpa indigena");
    await expect(page.locator("#wst")).not.toContainText("non ci sono ritrovamenti collegati");
    await expect(page.locator("#tl .lnk")).toHaveText(["Lago di Lugano"]);
  });
});

test.describe("Tasto «Mostra tutti i settori» (0.70.0)", () => {
  // Richiesta di DaDo (17.12.2026): con i settori filtrati, un tasto mostra tutti i settori; toccato di nuovo torna ai soli pescabili.
  const P = {
    titolo: "x", fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-17T19:33:00Z",
    dataset: [{ key: "ds1", titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/ds1" }],
    r: [["Salmo trutta", "Salmonidae", "Salmoniformes", 46.24, 8.846, 500, 2015, 5, 0, 1]], // sulla Verzasca
  };
  const at = page => { page.clock.setFixedTime(new Date("2026-07-15T10:00:00")); return open(page, { periodi: "reale", pesci: P }); };
  const sceglie = async (page, n) => { await expect(page.locator("#specie")).toBeEnabled(); await page.locator("#specie").selectOption(n); };
  const tratti = page => page.locator('#map path[stroke-dasharray="10 6"]').count();
  const sigle = page => page.locator("#map .sglab").allTextContents();
  const b = page => page.locator("#sgtutti");

  test("senza pesce scelto il tasto non c'è: la carta mostra già tutti i settori", async ({ page }) => {
    const { errors } = await at(page);
    await expect(page.locator("#sgbtn")).toHaveAttribute("aria-pressed", "true");
    await expect(b(page)).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("con un pesce: «Mostra tutti i settori» li mostra tutti; toccato di nuovo torna ai soli pescabili, anche da tastiera", async ({ page }) => {
    const { errors } = await at(page);
    const tutti = await tratti(page);
    await sceglie(page, "Trota fario");
    await expect.poll(() => sigle(page)).toEqual(["VZ2"]);
    const pescabili = await tratti(page);
    expect(pescabili).toBeLessThan(tutti);
    await expect(b(page)).toBeVisible();
    await expect(b(page)).toHaveText("Mostra tutti i settori"); await expect(b(page)).toHaveAttribute("aria-pressed", "false");
    await b(page).click();
    await expect.poll(() => tratti(page)).toBe(tutti);
    await expect.poll(() => sigle(page)).toContain("BN1");
    await expect(b(page)).toHaveText("Mostra solo i settori pescabili"); await expect(b(page)).toHaveAttribute("aria-pressed", "true");
    await b(page).focus(); await page.keyboard.press("Enter");
    await expect.poll(() => tratti(page)).toBe(pescabili);
    await expect(b(page)).toHaveText("Mostra tutti i settori");
    expect(errors).toEqual([]);
  });

  test("con i settori nascosti il tasto sparisce; togliendo il pesce torna allo stato di base", async ({ page }) => {
    await at(page);
    const tutti = await tratti(page);
    await sceglie(page, "Trota fario");
    await b(page).click();
    await page.locator("#sgbtn").click();
    await expect(b(page)).toBeHidden();
    expect(await tratti(page)).toBe(0);
    await page.locator("#sgbtn").click();
    await expect(b(page)).toHaveText("Mostra solo i settori pescabili");
    await expect.poll(() => tratti(page)).toBe(tutti);
    await page.locator("#specie").selectOption("");
    await expect(b(page)).toBeHidden();
    await sceglie(page, "Trota fario");
    await expect(b(page)).toHaveText("Mostra tutti i settori");
    await expect.poll(() => sigle(page)).toEqual(["VZ2"]);
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): tasto leggibile, alto almeno 44 px, niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await at(page); await sceglie(page, "Trota fario");
      await expect(b(page)).toBeVisible();
      const r = await b(page).boundingBox(); expect(r.height).toBeGreaterThanOrEqual(44);
      // come il tasto dei settori (0.61.1): sul fondo scuro della carta, spento e acceso
      const lum = c => { const [r, g, x] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * x; };
      const contrasto = (a, z) => { const [x, y] = [lum(a), lum(z)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      expect(contrasto(await b(page).evaluate(e => getComputedStyle(e).color), "rgb(17, 65, 77)")).toBeGreaterThanOrEqual(4.5);
      await b(page).click(); await page.mouse.move(0, 0);
      const [c, bg] = await b(page).evaluate(e => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]);
      expect(bg).toBe("rgb(120, 214, 206)"); expect(contrasto(c, bg)).toBeGreaterThanOrEqual(4.5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Elenco dei pesci: coregone unico, «tutte le specie» e persico trota a parte (0.71.0)", () => {
  // Richiesta di DaDo (18.12.2026): coregone lavarello e bondella sotto «Coregone»; «Trota» e «Salmerino» rinominati «(tutte le specie)»;
  // persico trota (black bass) separato da «Siluro e altre specie esotiche»; persico trota = boccalone = black bass = Micropterus salmoides.
  const P = {
    titolo: "x", fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-18T06:00:00Z",
    dataset: [{ key: "ds1", titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/ds1" }],
    r: [
      ["Salvelinus fontinalis", "Salmonidae", "Salmoniformes", 46.24, 8.846, 500, 2015, 5, 0, 1],      // sulla Verzasca
      ["Micropterus salmoides", "Centrarchidae", "Perciformes", 46.17, 9.005, 500, 2015, 5, 0, 1],     // sul Ticino
    ],
  };
  const at = async (page, opts = {}) => { await page.clock.setFixedTime(new Date("2026-07-15T10:00:00")); return open(page, { periodi: "reale", pesci: P, ...opts }); };
  const sceglie = async (page, n) => { await expect(page.locator("#specie")).toBeEnabled(); await page.locator("#specie").selectOption(n); };
  const voci = page => page.locator("#specie option").evaluateAll(o => o.map(x => [x.value, x.textContent]));

  test("l'elenco: un solo «Coregone», trote e salmerini «(tutte le specie)», persico trota a parte, il resto invariato", async ({ page }) => {
    const { errors } = await at(page);
    await expect(page.locator("#specie")).toBeEnabled();
    const v = await voci(page), val = v.map(x => x[0]);
    expect(val.filter(x => /^coregone/i.test(x))).toEqual(["Coregone"]);
    expect(v).toContainEqual(["Trota", "Trota (tutte le specie)"]);
    expect(v).toContainEqual(["Salmerino", "Salmerino (tutte le specie)"]);
    expect(v).toContainEqual(["Persico trota", "Persico trota (black bass)"]);
    for (const n of ["Trota fario", "Trota lacustre", "Trota iridea", "Salmerino alpino", "Salmerino fontinalis", "Siluro e altre specie esotiche"]) expect(val).toContain(n);
    expect(new Set(val).size).toBe(val.length);
    await sceglie(page, "Trota");
    expect(await page.locator("#specie option:checked").textContent()).toBe("Trota (tutte le specie)");
    expect(errors).toEqual([]);
  });

  test("coregone sul Lago Maggiore: valgono le regole di lavarello e bondella", async ({ page }) => {
    await at(page);
    await sceglie(page, "Coregone");
    await expect((await rg(page, "#tl", "Lago Maggiore")).locator(".sp")).toHaveText("Coregone lavarello: misura minima 30 cm · Coregone bondella: misura minima 25 cm");
  });

  test("salmerino (tutte le specie): conta anche il fontinalis trovato sulla Verzasca", async ({ page }) => {
    const { errors } = await at(page);
    await sceglie(page, "Salmerino");
    await expect(page.locator("#wst")).not.toContainText("non ci sono ritrovamenti collegati");
    await expect(page.locator("#tr .lnk")).toHaveText(["Verzasca"]);
    expect(errors).toEqual([]);
  });

  test("persico trota: collegato a Micropterus salmoides (fiumi) e al «boccalone» delle liste del Ceresio", async ({ page }) => {
    const lago = (n, x, y, g) => ({ t: "lago", n, g, p: [[[[x, y], [x + 0.005, y], [x + 0.005, y + 0.005], [x, y + 0.005], [x, y]]]] });
    const tlm = { generato: "2026-12-11", acque: [lago("Lago di Lugano", 9.03, 46.20, "L1"), lago("Lago Maggiore", 8.80, 46.15, "M1")] };
    const { errors } = await at(page, { tlm });
    await sceglie(page, "Persico trota");
    await expect(page.locator("#wst")).not.toContainText("non ci sono ritrovamenti collegati");
    await expect(page.locator("#tl .lnk")).toHaveText(["Lago di Lugano"]);
    expect(errors).toEqual([]);
  });

  test("persico trota: nel Ceresio le regole sono quelle della riga «Siluro e altre specie esotiche»", async ({ page }) => {
    const lago = (n, x, y, g) => ({ t: "lago", n, g, p: [[[[x, y], [x + 0.005, y], [x + 0.005, y + 0.005], [x, y + 0.005], [x, y]]]] });
    await at(page, { tlm: { generato: "2026-12-11", acque: [lago("Lago di Lugano", 9.03, 46.20, "L1")] } });
    await sceglie(page, "Persico trota");
    await expect((await rg(page, "#tl", "Lago di Lugano")).locator(".sp")).toHaveText("Siluro e altre specie esotiche: misura minima nessuna");
  });

  test("profilo salvato con «Coregone lavarello»: all'apertura è scelto «Coregone»", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("herefishy-profilo-v1", JSON.stringify({ specie: "Coregone lavarello" })));
    const { errors } = await at(page);
    await expect(page.locator("#specie")).toHaveValue("Coregone");
    expect(errors).toEqual([]);
  });
});

test.describe("Pagina più corta e «Come funziona» (0.72.0)", () => {
  // Richiesta di DaDo (18.12.2026): togliere dalla pagina le frasi che la allungano; spiegazioni, basi scientifiche e fonti
  // in una pagina «Come funziona» (scelta di DaDo sulla scheda), senza la formula della valutazione.
  const TOLTE = [
    "Orari per orizzonte libero", "Più avanti calcoleremo anche i tempi in auto", "nomi comuni scelti dall'app", "Non sono nell'elenco: reti e bilancino",
    "include dati da keepfishwet.org", "perché lì non è mai stato trovato", "Se sono più di uno vale il settore del punto dove peschi",
    "Settore da marcare nella patente secondo", "Distanza dal punto più vicino", "Solo acque in territorio ticinese", "Servono a capire, in futuro",
  ];
  const T = require("../data/tecniche-pesca.json"), S = require("../data/settori-pesca.json"), R = require("../data/rilascio-pesce.json");
  const cf = async page => { await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); await page.goto("/come-funziona.html"); };

  test("la pagina principale non mostra più le frasi della lista, anche con pesce e tecnica scelti", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-07-15T10:00:00"));
    const { errors } = await open(page, { periodi: "reale" });
    await expect(page.locator("#specie")).toBeEnabled(); await page.locator("#specie").selectOption("Trota fario");
    await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("mosca");
    await page.locator("#riltog").click();
    await expect(page.locator("#rilc ol")).toBeVisible();
    const vis = await page.evaluate(() => document.body.innerText);
    for (const t of TOLTE) expect(vis, t).not.toContain(t);
    for (const x of T.tecniche) expect(vis).not.toContain(x.descrizione);
    await expect(page.getByText("Le uscite restano solo su questo telefono.")).toBeAttached();
    expect(errors).toEqual([]);
  });

  test("acque nel raggio: a schermo solo il conteggio; il dettaglio dei filtri resta per i lettori di schermo", async ({ page }) => {
    const { errors } = await open(page);
    const b = page.locator("#wbrev"), w = page.locator("#wst");
    await expect(b).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona");
    await expect(b).toBeVisible();
    await expect(w).toHaveText("2 laghi e 3 fiumi entro 20 km da Bellinzona.");
    await expect(w).toHaveClass("vh");
    await page.locator("#tecnica").selectOption("spinning");
    await expect(w).toContainText('Tecnica "Spinning (esche artificiali)"');
    expect(errors).toEqual([]);
  });

  test("con acque tolte il conteggio dice quante sono chiuse e quante tolte dai filtri", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2027-01-15T10:00:00"));
    await open(page, { periodi: "reale" });
    await expect(page.locator("#wbrev")).toContainText(/ · \d+ chius[ae] oggi/);
    await page.clock.setFixedTime(new Date("2026-07-15T10:00:00"));
    await open(page, { periodi: "reale" });
    await page.locator("#specie").selectOption("Temolo");
    await expect(page.locator("#wbrev")).toContainText(/ · \d+ tolt[ae] dai filtri$/);
  });

  test("in caso di errore il messaggio resta visibile e il conteggio breve sparisce", async ({ page }) => {
    let fail = true;
    await mockNet(page);
    await page.route("**/api3.geo.admin.ch/**/identify**", r => fail ? r.fulfill({ status: 500, body: "x" }) : r.fallback());
    await page.goto("/");
    await avvia(page);
    await expect(page.locator("#wst")).toHaveText("Dati su laghi e fiumi non raggiungibili in questo momento.");
    await expect(page.locator("#wst")).toBeVisible();
    await expect(page.locator("#wbrev")).toBeHidden();
    fail = false;
    await page.locator("#wretry").click();
    await expect(page.locator("#wbrev")).toBeVisible();
  });

  test("piè di pagina: «Come funziona» apre la pagina, che torna all'app", async ({ page }) => {
    const { errors } = await open(page);
    const l = page.locator("#comef");
    await expect(l).toHaveText("Come funziona");
    expect((await l.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await l.click();
    await expect(page).toHaveURL(/come-funziona\.html$/);
    await expect(page.locator("h1")).toHaveText("Come funziona");
    await expect(page.locator("#torna")).toHaveAttribute("href", "./");
    expect(errors).toEqual([]);
  });

  test("«Come funziona» contiene le spiegazioni tolte, con i testi e i link dei file di dati", async ({ page }) => {
    await cf(page);
    const m = page.locator("main");
    for (const t of ["Il raggio è in linea d'aria.", "Solo acque in territorio ticinese.", "Tocca un nome per vederlo sulla carta.",
      "in valle il sole può arrivare più tardi e sparire prima", "non vuol dire che non ci sia", "Se sono più di uno vale il settore del punto dove peschi",
      "Come maneggiare il pesce include dati da keepfishwet.org (in inglese, tradotti dall'app).", "Servono a capire, in futuro, con quali condizioni si prende di più. Salva anche le uscite senza catture.",
      "Fonte: Amministrazione cantonale – Canton Ticino", "© swisstopo", T.avviso, T.escluse, S.avviso]) await expect(m).toContainText(t);
    for (const x of T.tecniche) await expect(page.locator("#tecn")).toContainText(x.descrizione);
    await expect(page.locator(`#tecn a[href="${T.fonte}"]`)).toHaveCount(1);
    await expect(page.locator(`#cart a[href="${S.fonte}"]`)).toHaveCount(1);
    for (const f of Object.values(R.fonti)) await expect(page.locator(`#rilf a[href="${f.url}"]`)).toHaveCount(1);
    await expect(page.locator("#fatt")).toContainText(require("../data/temperature-specie.json").fonti.bafu.traduzione);
    await expect(page.locator("#fatt")).toContainText(require("../data/torbidita-fonte.json").citazioni[0].traduzione);
    await expect(page.locator("#att li")).toHaveCount(require("../data/attivita-specie.json").fasce.length);
    await expect(m).toContainText("non è pubblicato"); // la formula della valutazione non si mostra
  });

  test("«Come funziona» senza i file di dati: messaggio chiaro, niente pagina vuota", async ({ page }) => {
    await page.route("**/data/*.json", r => r.fulfill({ status: 500, body: "x" }));
    await cf(page);
    await expect(page.locator("#tecn")).toContainText("non è disponibile in questo momento");
    await expect(page.locator("#att")).toContainText("non è disponibile in questo momento");
    await expect(page.locator("#cosa")).toContainText("Il raggio è in linea d'aria.");
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [1200, "dark"]]) {
    test(`«Come funziona» a ${w}px (${cs}): niente scorrimento orizzontale, testo leggibile`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await cf(page);
      await expect(page.locator("#tecn li").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await page.evaluate(() => Math.min(...[...document.querySelectorAll("main p, main li")].map(e => parseFloat(getComputedStyle(e).fontSize))))).toBeGreaterThanOrEqual(15);
      expect((await page.locator("#torna").boundingBox()).height).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("Icone dei riquadri al posto del triangolo (0.73.0)", () => {
  // Richiesta di DaDo (18.12.2026): un'icona lineare, semplice e non invasiva per ogni riquadro espandibile, al posto del triangolo.
  const IDS = ["pattog", "dovetog", "cartog", "acqtog", "tltog", "trtog", "giotog", "dettog", "htog", "ltog", "mtog", "ptog", "ztog", "pestog", "instog", "diatog", "riltog", "fbtn"];
  const dati = page => page.evaluate(ids => ids.map(id => { const b = document.getElementById(id), i = b.querySelectorAll(":scope > svg.tic, :scope > svg.ricon");
    return { id, n: i.length, col: !!(i[0] && i[0].classList.contains("ricon")), hid: i[0] && i[0].getAttribute("aria-hidden"), primo: b.firstElementChild === i[0], prima: getComputedStyle(b, "::before").content,
      fill: i[0] && getComputedStyle(i[0]).fill, w: i[0] && i[0].getBoundingClientRect().width }; }), IDS);

  test("ogni riquadro espandibile ha un'icona a linee, nascosta ai lettori di schermo, e niente triangolo", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    for (const d of await dati(page)) {
      expect(d.n, d.id).toBe(1); expect(d.hid, d.id).toBe("true"); expect(d.primo, d.id).toBe(true);
      expect(d.prima, d.id).toBe("none");
      // 0.77.0 (scelta di DaDo): nelle righe del dettaglio della valutazione, dato il giudizio, l'icona colorata prende il posto di quella a linee
      if (d.col) expect(["htog", "ltog", "mtog", "ptog", "ztog", "pestog", "instog"], d.id).toContain(d.id); else expect(d.fill, d.id).toBe("none");
    }
    await expect(page.getByRole("button", { name: "Acque nel raggio" })).toBeVisible(); // il nome letto resta il titolo
    await expect(page.locator("#fbtn")).toHaveText("Da dove arrivano i dati?");
    expect(errors).toEqual([]);
  });

  test("la freccina sottile a destra cambia verso quando il riquadro si apre, anche da tastiera", async ({ page }) => {
    await open(page);
    const b = page.locator("#riltog"), rot = () => b.evaluate(x => getComputedStyle(x, "::after").transform);
    await expect(b).toHaveAttribute("aria-expanded", "false");
    const chiuso = await rot();
    await b.focus(); await page.keyboard.press("Enter");
    await expect(b).toHaveAttribute("aria-expanded", "true");
    await expect.poll(rot).not.toBe(chiuso);
    await page.keyboard.press("Enter");
    await expect.poll(rot).toBe(chiuso);
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [720, "light"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): icone di 24 px con il colore dell'app, titoli alti almeno 44 px, niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await open(page);
      await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
      for (const d of await dati(page)) if (d.w) expect(d.w, d.id).toBe(24);
      const col = await page.locator("#acqtog .tic").evaluate(i => getComputedStyle(i).color);
      expect(col).toBe(cs === "dark" ? "rgb(120, 214, 206)" : "rgb(13, 110, 116)");
      for (const id of ["acqtog", "riltog", "diatog"]) expect((await page.locator("#" + id).boundingBox()).height, id).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Icone al posto del testo nell'elenco delle acque (0.74.0)", () => {
  // Richiesta di DaDo (18.12.2026): togliere il lungo paragrafo sotto ogni acqua e mostrare i parametri come piccole icone.
  const H = wt => ({
    stazioni: [{ no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 }],
    live: [{ stationNo: "2020", parameterName: "WT", timestamp: "2026-07-15T07:50:00Z", value: wt }, { stationNo: "2020", parameterName: "W", timestamp: "2026-07-15T07:50:00Z", value: 226.8 }],
    ore: [], mesi: [],
  });
  const at = async (page, wt) => { await page.clock.setFixedTime(new Date("2026-07-15T10:00:00")); const r = await open(page, { periodi: "reale", hydro: H(wt) }); await page.locator("#specie").selectOption("Trota fario");
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".tc")).toHaveCount(1); await page.waitForTimeout(300); return r; };
  const ticino = page => page.locator("#tr .lnk", { hasText: "Ticino" });
  const fill = l => expect.poll(() => l.locator("svg.pic").evaluate(s => getComputedStyle(s).fill));

  test("sotto il nome niente testo dei parametri: solo icone, con il testo per i lettori di schermo e al passaggio del puntatore", async ({ page }) => {
    const { errors } = await at(page, 15);
    const t = ticino(page);
    await expect(t.locator(".hs svg.pic")).toHaveCount(1);
    await expect(t.locator(".hs")).toContainText("Stazione UFAM Bellinzona"); // testo per i lettori di schermo
    await expect(t.locator(".hs .vh")).toHaveCount(1);
    await expect(t.locator(".hs")).toHaveAttribute("title", /^Stazione UFAM Bellinzona: .*ore /);
    // il testo c'è solo fuori dallo schermo (classe vh), come per i lettori di schermo
    expect(await t.locator(".pi .vh").evaluateAll(v => v.length > 0 && v.every(x => x.getBoundingClientRect().right < 0))).toBe(true);
    expect(await t.locator("svg.pic").evaluateAll(s => s.every(x => x.getAttribute("aria-hidden") === "true"))).toBe(true);
    expect(errors).toEqual([]);
  });

  test("colorate solo le icone con un giudizio: verde con l'acqua adatta, rosso oltre i 25 °C; la stazione resta grigia", async ({ page }) => {
    await at(page, 15);
    const t = ticino(page);
    await fill(t.locator(".tc")).toBe("rgb(46, 158, 91)");
    await fill(t.locator(".hs")).toBe("none");
    await at(page, 26);
    await fill(ticino(page).locator(".tc")).toBe("rgb(232, 62, 40)");
    await fill(ticino(page).locator(".gv")).toBe("rgb(232, 62, 40)");
  });

  test("i testi dei dati restano testo anche nel titolo dell'icona", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-07-15T10:00:00"));
    const h = H(15); h.stazioni[0].name = '"><img src=x onerror="window.__p=1">';
    await open(page, { periodi: "reale", hydro: h });
    await expect(ticino(page).locator(".hs")).toHaveAttribute("title", /<img src=x/);
    expect(await page.locator("#tr img").count()).toBe(0);
    expect(await page.evaluate(() => window.__p)).toBeUndefined();
  });

  for (const [w, cs] of [[360, "light"], [360, "dark"], [1200, "dark"]]) {
    test(`a ${w}px (${cs}): icone di 22 px in riga, niente scorrimento orizzontale`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 });
      await at(page, 15);
      const b = await ticino(page).locator(".hs svg.pic").boundingBox({ timeout: 5000 });
      expect(b.width).toBe(22); expect(b.height).toBe(22);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe("Fonti solo nelle loro sezioni (0.75.0)", () => {
  // Richiesta di DaDo (18.12.2026): togliere le fonti sparse nella pagina; restano in «Da dove arrivano i dati» e in «Come funziona».
  // Nell'angolo della carta restano «© swisstopo» e la fonte del Cantone, chieste dalle condizioni d'uso.
  test("con un'acqua scelta e tutti i riquadri aperti, fuori dalle fonti e dalla carta non c'è nessuna riga «Fonte»", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await page.locator("#dettog").click();
    for (const id of ["htog", "ltog", "mtog", "ptog", "ztog", "pestog", "riltog", "pattog"]) { const b = page.locator("#" + id); if (await b.isVisible() && await b.getAttribute("aria-expanded") !== "true") await b.click(); }
    await page.waitForTimeout(300);
    const t = await page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll("#fonti, .leaflet-control-attribution, .vh, script, style, template").forEach(x => x.remove()); return c.textContent; });
    expect(t).not.toMatch(/Fonte:|Fonti:|Data: Alplakes|GBIF\.org/);
    await expect(page.locator(".leaflet-control-attribution")).toContainText("swisstopo");
    await expect(page.locator(".leaflet-control-attribution")).toContainText("Fonte: Amministrazione cantonale – Canton Ticino");
    expect(errors).toEqual([]);
  });

  test("«Come funziona» elenca le raccolte GBIF di pesci e insetti con la licenza e le note tolte", async ({ page }) => {
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto("/come-funziona.html");
    const P = require("../data/pesci-ti.json"), I = require("../data/insetti-ti.json");
    const fs = require("fs"), pch = require("path").join(__dirname, "..", "data", "insetti-ch.json"), C = fs.existsSync(pch) ? JSON.parse(fs.readFileSync(pch, "utf8")) : { dataset: [] }; // 0.86.0
    await expect(page.locator("#ds li")).toHaveCount(P.dataset.length + I.dataset.length + C.dataset.length + 3); // + statistica 2024, studio del Ceresio, Lista Rossa
    await expect(page.locator('#dsdoc a[href="https://www4.ti.ch/fileadmin/DT/temi/pesca/rapporti/Statistica_pesca_2024.pdf"]')).toHaveCount(1);
    await expect(page.locator("#dsdoc a", { hasText: "Lista Rossa" })).toHaveAttribute("href", require("../data/pesci-laghi.json").fonti_nomi["lista-rossa"].url);
    await expect(page.locator(`#ds a[href="${I.dataset[0].url}"]`).first()).toBeVisible();
    await expect(page.locator("#ds")).toContainText(`(${I.dataset[0].licenza})`);
    for (const t of ["Data: Alplakes, Eawag (CC BY 4.0)", "non la usiamo nei consigli", "Il tempo in montagna può cambiare in fretta.", "medie mensili UFAM"]) await expect(page.locator("#dati")).toContainText(t);
  });
});

test.describe("Pesce della valutazione secondo il pesce scelto (0.76.0)", () => {
  const fs = require("fs"), path = require("path");
  const leggiPIC = () => { const s = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8"); return JSON.parse(s.match(/const PIC=(\{.*?\});\n/)[1]); };
  test("ogni pesce del menu ha la sua icona, anche quelli dei periodi di pesca; con «Tutti i pesci» c'è il pesce generico", async () => {
    const PIC = leggiPIC(), nz = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "'");
    const SPE = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "specie-pesca.json"), "utf8"));
    const PP = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "periodi-pesca.json"), "utf8"));
    const n = new Set(), add = x => { const k = nz(x); if (["coregone bondella", "coregone lavarello"].includes(k)) return add("coregone"); n.add(k); if (k === "siluro e altre specie esotiche") n.add("persico trota"); };
    SPE.art22.filter(r => r.protetta !== "ovunque").forEach(r => add(r.specie));
    [...Object.values(PP.laghi), ...Object.values(PP.fiumi || {})].forEach(c => c.specie.filter(x => !x.protetta).forEach(x => add(x.specie)));
    expect(n.size).toBeGreaterThan(15);
    for (const k of n) expect(PIC[k], k).toBeTruthy();
    expect(PIC[""]).toBeTruthy();
    // icone diverse tra loro: ogni pesce si riconosce
    expect(new Set(Object.values(PIC)).size).toBe(Object.keys(PIC).length);
  });

  test("scelto un pesce nel filtro l'icona cambia e prende il colore del giudizio; tornando a «Tutti i pesci» torna il generico", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#gbox")).toBeVisible();
    const g = page.locator("#gfish");
    await expect(g).toHaveAttribute("data-p", "");
    const PIC = leggiPIC();
    const opts = await page.$$eval("#specie option", o => o.map(x => x.value).filter(Boolean));
    expect(opts.length).toBeGreaterThan(5);
    for (const v of opts) {
      await page.locator("#specie").selectOption(v);
      const k = v.toLowerCase();
      await expect(g).toHaveAttribute("data-p", k);
      expect(await g.evaluate(n => n.querySelectorAll(".f").length)).toBeGreaterThan(2);
      expect(await g.evaluate((n, h) => { const t = document.createElementNS("http://www.w3.org/2000/svg", "svg"); t.innerHTML = h; return n.innerHTML === t.innerHTML; }, PIC[k])).toBe(true);
    }
    await page.evaluate(() => giornata({ h: { c: "r", t: "x" } }));
    // corpo e pinne col colore del giudizio, tratti nell'inchiostro
    expect(await g.evaluate(n => getComputedStyle(n.querySelector(".f")).fill)).toBe("rgb(232, 62, 40)");
    expect(await g.evaluate(n => getComputedStyle(n.querySelector(".l")).fill)).toBe("none");
    expect(await g.evaluate(n => getComputedStyle(n.querySelector(".f")).stroke)).toBe(await g.evaluate(n => getComputedStyle(n).color));
    expect(await g.getAttribute("aria-hidden")).toBe("true");
    await page.locator("#specie").selectOption("");
    await expect(g).toHaveAttribute("data-p", "");
    expect(errors).toEqual([]);
  });

  test("tema scuro: i tratti chiari restano visibili sul pesce", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    const g = page.locator("#gfish");
    await expect(g).toBeVisible();
    const st = await g.evaluate(n => getComputedStyle(n.querySelector(".f")).stroke);
    expect(st).not.toBe("rgb(11, 33, 40)");
  });
});

test.describe("Icona colorata al posto di quella a linee (0.77.0)", () => {
  const apri = async page => { const b = page.locator("#dettog"); if ((await b.getAttribute("aria-expanded")) !== "true") await b.click(); };
  test("nel dettaglio della valutazione ogni riga ha una sola icona, colorata, accanto al titolo; sotto solo lo stato", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await apri(page);
    for (const k of ["h", "l", "m", "p", "z", "pes"]) {
      const b = page.locator(`#${k}tog`);
      await expect(b.locator("svg")).toHaveCount(1);
      await expect(b.locator(":scope > svg.ricon")).toHaveAttribute("aria-hidden", "true");
      await expect(b.locator(":scope > svg.tic")).toHaveCount(0);
      await expect(page.locator(`#${k}val svg`)).toHaveCount(0);
      expect((await page.locator(`#${k}val`).textContent()).length).toBeGreaterThan(0);
      // l'icona è prima del titolo, sulla stessa riga
      const i = await b.locator(":scope > svg").boundingBox(), t = await b.locator(".rtit").boundingBox();
      expect(i.x).toBeLessThan(t.x);
      expect(Math.abs((i.y + i.height / 2) - (t.y + t.height / 2))).toBeLessThan(14);
    }
    expect(errors).toEqual([]);
  });

  test("il colore segue il giudizio anche quando cambia, senza aggiungere icone", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await apri(page);
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    for (const k of ["h", "p", "z"]) {
      await expect(page.locator(`#${k}tog svg`)).toHaveCount(1);
      const c = (await page.locator(`#${k}val`).getAttribute("class")).match(/rv-(\w)/)[1];
      const col = { v: "rgb(46, 158, 91)", g: "rgb(242, 194, 48)", r: "rgb(232, 62, 40)", n: "rgb(138, 154, 160)" }[c];
      expect(await page.locator(`#${k}tog > svg.ricon`).evaluate(n => getComputedStyle(n).fill)).toBe(col);
    }
    expect(errors).toEqual([]);
  });

  test("telefono 360 px in tema scuro: niente scorrimento orizzontale", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await apri(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test.describe("Al massimo 5 informazioni per elenco nel dettaglio (0.78.0)", () => {
  const apri = async page => { const b = page.locator("#dettog"); if ((await b.getAttribute("aria-expanded")) !== "true") await b.click(); };
  const vis = loc => loc.evaluateAll(n => n.filter(x => !x.hidden && x.offsetParent !== null).length);
  test("periodi del Lago Maggiore: 5 righe, le specie in divieto sempre visibili, «Mostra di più» apre e richiude", async ({ page }) => {
    const { errors } = await open(page, { periodi: "reale" });
    await page.locator(".lnk", { hasText: "Lago Maggiore" }).first().click(); await apri(page);
    await page.locator("#ptog").click();
    const R = page.locator("#plist table.pt tbody tr"), n = await R.count();
    expect(n).toBeGreaterThan(5);
    await expect.poll(() => vis(R)).toBe(5);
    const on = await page.locator("#plist table.pt tbody tr.on").count();
    expect(await page.locator("#plist table.pt tbody tr.on").evaluateAll(x => x.filter(r => r.hidden).length)).toBe(Math.max(0, on - 5));
    const b = page.locator("#plist .p5");
    await expect(b).toHaveText(`Mostra di più (altre ${n - 5})`);
    await expect(b).toHaveAttribute("aria-expanded", "false");
    expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await b.focus(); await page.keyboard.press("Enter");
    await expect.poll(() => vis(R)).toBe(n);
    await expect(b).toHaveText("Mostra di meno"); await expect(b).toHaveAttribute("aria-expanded", "true");
    await b.click();
    await expect.poll(() => vis(R)).toBe(5);
    expect(errors).toEqual([]);
  });

  test("zone di protezione con più di 5 punti: 5 riquadri e «Mostra di più» con gli altri", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator(".lnk", { hasText: "Lago Maggiore" }).first().click(); await apri(page);
    await page.locator("#ztog").click();
    const Z = page.locator("#zlist > .zi"), n = await Z.count();
    expect(n).toBeGreaterThan(5);
    await expect.poll(() => vis(Z)).toBe(5);
    const b = page.locator("#zlist .p5");
    await expect(b).toHaveText(`Mostra di più (${n - 5 === 1 ? "un'altra" : "altre " + (n - 5)})`);
    await b.click();
    await expect.poll(() => vis(Z)).toBe(n);
    // un'altra acqua: di nuovo chiuso
    await page.locator("#tr .lnk", { hasText: "Ticino" }).first().click();
    const Z2 = page.locator("#zlist > .zi"), n2 = await Z2.count();
    await expect.poll(() => vis(Z2)).toBe(Math.min(5, n2));
    await expect(page.locator("#zlist .p5")).toHaveCount(n2 > 5 ? 1 : 0);
    expect(errors).toEqual([]);
  });

  test("elenchi di 5 o meno: nessun «Mostra di più»", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click(); await apri(page);
    for (const id of ["hlist", "llist", "mlist", "plist", "zlist"]) {
      const t = await page.locator(`#${id} table tbody tr`).count(), z = await page.locator(`#${id} > .zi`).count();
      if (t <= 5 && z <= 5) await expect(page.locator(`#${id} .p5`)).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });

  test("telefono 360 px in tema scuro: il pulsante sta nello schermo, niente scorrimento orizzontale", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page, { periodi: "reale" });
    await page.locator(".lnk", { hasText: "Lago Maggiore" }).first().click(); await apri(page);
    await page.locator("#ptog").click();
    await expect(page.locator("#plist .p5")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test.describe("Icona della riga «Pesci» secondo il pesce scelto (0.79.0)", () => {
  const apri = async page => { const b = page.locator("#dettog"); if ((await b.getAttribute("aria-expanded")) !== "true") await b.click(); };
  test("la riga «Pesci» mostra il pesce scelto nel filtro, grigio, come nella valutazione; cambia con il filtro", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click(); await apri(page);
    const r = page.locator("#pestog > svg.rpes");
    await expect(r).toHaveCount(1);
    await expect(r).toHaveAttribute("aria-hidden", "true");
    await expect(r).toHaveAttribute("data-p", "");
    await expect(page.locator("#pestog svg")).toHaveCount(1);
    for (const v of ["Temolo", "Luccio"]) {
      await page.locator("#specie").selectOption(v);
      await expect(page.locator("#gfish")).toHaveAttribute("data-p", v.toLowerCase());
      await expect(page.locator("#pestog > svg.rpes")).toHaveAttribute("data-p", v.toLowerCase());
      // stesso disegno del pesce della valutazione
      expect(await page.locator("#pestog > svg.rpes").innerHTML()).toBe(await page.locator("#gfish").innerHTML());
      await expect(page.locator("#pestog svg")).toHaveCount(1);
    }
    // grigio: i pesci non entrano nella valutazione
    expect(await page.locator("#pestog > svg.rpes .f").first().evaluate(n => getComputedStyle(n).fill)).toBe("rgb(138, 154, 160)");
    await page.locator("#specie").selectOption("");
    await expect(page.locator("#pestog > svg.rpes")).toHaveAttribute("data-p", "");
    expect(errors).toEqual([]);
  });

  test("telefono 360 px in tema scuro: icona e titolo sulla stessa riga, niente scorrimento orizzontale", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click(); await apri(page);
    const i = await page.locator("#pestog > svg.rpes").boundingBox(), t = await page.locator("#pestog .rtit").boundingBox();
    expect(i.x + i.width).toBeLessThanOrEqual(t.x + 1);
    expect(Math.abs((i.y + i.height / 2) - (t.y + t.height / 2))).toBeLessThan(14);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test.describe("Sagoma del pescatore nel profilo (0.80.0)", () => {
  const leggi = () => { const s = require("fs").readFileSync(require("path").join(__dirname, "..", "index.html"), "utf8"); return JSON.parse(s.match(/const PFIC=(\{.*?\});\n/)[1]); };
  test("ogni tecnica delle Normative ha la sua sagoma, tutte diverse, più «Nessuna preferenza»", async () => {
    const PFIC = leggi(), TQ = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "data", "tecniche-pesca.json"), "utf8"));
    for (const t of TQ.tecniche) expect(PFIC[t.id], t.id).toBeTruthy();
    expect(PFIC[""]).toBeTruthy();
    expect(new Set(Object.values(PFIC)).size).toBe(Object.keys(PFIC).length);
  });

  test("senza profilo: sagoma «Nessuna preferenza»; salvata una tecnica, la sagoma cambia; niente triangolo", async ({ page }) => {
    const { errors } = await open(page);
    const ic = page.locator("#pfbox > summary > svg.pfic");
    await expect(ic).toHaveCount(1);
    await expect(ic).toHaveAttribute("aria-hidden", "true");
    await expect(ic).toHaveAttribute("data-t", "");
    expect(await page.locator("#pfbox > summary").evaluate(n => getComputedStyle(n, "::before").content)).toBe("none");
    const PFIC = leggi();
    for (const t of ["mosca", "traina"]) {
      if (!(await page.locator("#pfform").isVisible())) await page.locator("#pfmod").click();
      await page.locator("#pftq").selectOption(t);
      await page.locator("#pfform button[type=submit]").click();
      await expect(page.locator("#dmsg")).toContainText("Profilo salvato.");
      await expect(ic).toHaveAttribute("data-t", t);
      expect(await ic.evaluate((n, h) => { const x = document.createElementNS("http://www.w3.org/2000/svg", "svg"); x.innerHTML = h; return n.innerHTML === x.innerHTML; }, PFIC[t])).toBe(true);
    }
    const b = await ic.boundingBox(); expect(b.width).toBeGreaterThanOrEqual(40);
    // la sagoma resta dopo una nuova apertura dell'app
    await page.reload();
    await expect(page.locator("#pfic")).toHaveAttribute("data-t", "traina");
    expect(errors).toEqual([]);
  });

  test("la freccina a destra gira quando il profilo si apre e si chiude", async ({ page }) => {
    await open(page);
    const s = page.locator("#pfbox > summary"), rot = () => s.evaluate(x => getComputedStyle(x, "::after").transform);
    const a = await rot();
    await s.click();
    await expect.poll(rot).not.toBe(a);
  });

  test("telefono 360 px in tema scuro: sagoma chiara, niente scorrimento orizzontale", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page);
    expect(await page.locator("#pfic").evaluate(n => getComputedStyle(n).color)).toBe("rgb(228, 239, 237)");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test.describe("Allarme se il fiume sale, ad app aperta (0.81.0)", () => {
  const AP = require("../data/allarme-piena.json");
  const T = "2026-12-19T10:00:00+01:00", Z = m => new Date(new Date(T).getTime() - m * 60e3).toISOString().replace(".000", "");
  // Ticino da nord a sud, nel senso della corrente come i tratti swissTLM3D; Bellinzona (punto di partenza) sul secondo tratto.
  const TLM = { generato: "2026-12-11", acque: [
    { t: "corso", n: "Ticino | Le Tessin | Tessin", g: "CH0000560000", l: [[[9.017, 46.19], [9.00, 46.15]], [[9.00, 46.30], [9.005, 46.25]], [[9.005, 46.25], [9.01, 46.22], [9.017, 46.19]]] },
  ] };
  const MONTE = { no: "2001", name: "Monte", riverName: "Ticino", latitude: 46.25, longitude: 9.005 };
  const VALLE = { no: "2002", name: "Valle", riverName: "Ticino", latitude: 46.15, longitude: 9.00 };
  const H = (st = [MONTE]) => ({ stazioni: st, live: st.map(s => ({ stationNo: s.no, parameterName: "Q", timestamp: Z(20), value: 10 })), ore: [], mesi: [] });
  const HD = q => ({ fonte: "UFAM", url: "https://www.hydrodaten.admin.ch/", avviso: "x", generato: "2026-12-19T08:00:00Z",
    stazioni: { "2001": { nome: "Monte", acqua: "Ticino", ora: "19.12.2026 09:00", parametri: [{ p: "Q", nome: "Abfluss", unita: "m³/s", ultimo: q }],
      pericolo: { p: "Q", nome: "Abfluss", unita: "m³/s", soglie: [{ livello: 5, testo: "> 1800" }, { livello: 4, testo: "1450 - 1800" }, { livello: 3, testo: "1100 - 1450" }, { livello: 2, testo: "700 - 1100" }, { livello: 1, testo: "< 700" }] } } } });
  // Risposte della stazione durante il controllo: ogni lettura prende la serie successiva (l'ultima resta).
  async function serie(page, ...gruppi) {
    const q = [];let i = 0;
    await page.route("**/data.bafu.admin.ch/api", r => {
      const s = JSON.parse(r.request().postData() || "{}").query || "";
      if (!s.includes("data_live") || !s.includes('_in:["2001"]')) return r.fallback();
      q.push(s);const g = gruppi[Math.min(i++, gruppi.length - 1)];
      if (g === "errore") return r.fulfill({ status: 500, body: "errore" });
      return r.fulfill({ json: { data: { water: { observations: { data_live: g.map(([m, v]) => ({ stationNo: "2001", parameterName: "Q", timestamp: Z(m), value: v })) } } } }, headers: { "access-control-allow-origin": "*" } });
    });
    return q;
  }
  const at = async (page, opts = {}) => { await page.clock.install({ time: new Date(T) }); return open(page, { tlm: TLM, hydro: H(), hd: HD(300), ...opts }); };
  const scegli = (page, n = "Ticino") => page.locator("#tr .lnk", { hasText: n }).click();

  test("i valori sono quelli scelti da DaDo e modificabili nel file", async () => {
    expect(AP).toMatchObject({ controllo_minuti: 5, aumento: { parametro: "Q", percentuale: 20, minuti: 15 }, pericolo: { da_grado: 2 } });
    expect(AP.aumento.origine).toContain("Valore scelto da DaDo il 19.12.2026");
    expect(AP.aumento.origine).toContain("Non è una soglia ufficiale");
  });

  test("stazione a monte del punto di partenza: si può attivare", async ({ page }) => {
    const { errors } = await at(page);
    await scegli(page);
    await expect(page.locator("#apbox")).toBeVisible();
    await expect(page.locator("#aptxt")).toContainText("Stazione UFAM Monte, a monte del punto di partenza");
    await expect(page.locator("#aptxt")).toContainText("la portata sale del 20% o più in 15 minuti oppure il fiume arriva al grado di pericolo di piena 2 su 5 o più");
    await expect(page.locator("#aptxt")).toContainText("Non è un sistema di allerta ufficiale");
    await expect(page.locator("#apbtn")).toHaveText("Sono in acqua: avvisami se il fiume sale");
    expect(errors).toEqual([]);
  });

  test("solo una stazione a valle: allarme non disponibile", async ({ page }) => {
    await at(page, { hydro: H([VALLE]) });
    await scegli(page);
    await expect(page.locator("#aptxt")).toHaveText("Su Ticino non c'è una stazione UFAM a monte del punto di partenza: qui l'allarme non è disponibile.");
    await expect(page.locator("#apbtn")).toBeHidden();
  });

  test("con una stazione a monte e una a valle si usa quella a monte", async ({ page }) => {
    await at(page, { hydro: H([VALLE, MONTE]) });
    await scegli(page);
    await expect(page.locator("#aptxt")).toContainText("Stazione UFAM Monte");
  });

  test("lago: nessun allarme; senza dati dettagliati dei fiumi lo dice", async ({ page }) => {
    await at(page);
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(page.locator("#apbox")).toBeHidden();
    await page.unrouteAll({ behavior: "ignoreErrors" });
    const p2 = await page.context().newPage();
    await p2.clock.install({ time: new Date(T) });
    await open(p2, { hydro: H(), hd: HD(300) });
    await scegli(p2);
    await expect(p2.locator("#aptxt")).toContainText("Mancano i dati dettagliati dei fiumi");
  });

  test("aumento del 20% in 15 minuti: sirena e finestra, si invia solo il numero della stazione", async ({ page }) => {
    const { errors } = await at(page);
    const q = await serie(page, [[15, 10], [10, 10.4], [5, 12.5]]);
    await scegli(page);
    await page.locator("#apbtn").click();
    await expect(page.locator("#appop")).toBeVisible();
    await expect(page.locator("#appop")).toHaveAttribute("data-sirena", "1");
    await expect(page.locator("#apptx")).toContainText("Alla stazione UFAM Monte la portata è salita del 25% in 15 minuti (da 10,0 a 12,5 m³/s, misura delle 09:55).");
    await expect(page.locator("#apptx")).toContainText("Fai attenzione e valuta se uscire dall'acqua.");
    expect(q[0]).not.toMatch(/46\.19|9\.017|latitude|longitude/);
    await page.locator("#appx").click();
    await expect(page.locator("#appop")).toBeHidden();
    await expect(page.locator("#appop")).toHaveAttribute("data-sirena", "");
    await expect(page.locator("#apbox")).toHaveClass(/on/);
    await expect(page.locator("#apst")).toContainText("Ultima misura delle 09:55 (5 minuti fa): portata 12,5 m³/s.");
    expect(errors).toEqual([]);
  });

  test("sotto il 20% niente; dopo 5 minuti si rilegge e se sale suona; lo stesso aumento non suona due volte", async ({ page }) => {
    await at(page);
    const q = await serie(page, [[15, 10], [5, 11.5]], [[15, 10], [5, 11.5], [0, 12.4]], [[10, 11.5], [5, 12.4], [0, 12.6]]);
    await scegli(page);
    await page.locator("#apbtn").click();
    await expect(page.locator("#apst")).toContainText("portata 11,5 m³/s");
    await expect(page.locator("#appop")).toBeHidden();
    await page.clock.runFor(AP.controllo_minuti * 60e3);
    await expect(page.locator("#appop")).toBeVisible();
    await expect(page.locator("#apptx")).toContainText("salita del 24%");
    await page.locator("#appx").click();
    await page.clock.runFor(AP.controllo_minuti * 60e3);
    await expect.poll(() => q.length).toBe(3);
    await expect(page.locator("#appop")).toBeHidden();
  });

  test("grado di pericolo 2: suona con il testo ufficiale; non risuona allo stesso grado, risuona al grado 3", async ({ page }) => {
    const PG = require("../data/pericolo-piena.json");
    await at(page);
    const q = await serie(page, [[5, 750]], [[5, 760]], [[5, 1200]]);
    await scegli(page);
    await page.locator("#apbtn").click();
    await expect(page.locator("#apptx")).toContainText(`La stazione UFAM Monte è al grado di pericolo di piena 2 su 5 (${PG.gradi["2"].nome}). «${PG.gradi["2"].consiglio}»`);
    await page.locator("#appx").click();
    await page.clock.runFor(AP.controllo_minuti * 60e3);
    await expect.poll(() => q.length).toBe(2);
    await expect(page.locator("#appop")).toBeHidden();
    await page.clock.runFor(AP.controllo_minuti * 60e3);
    await expect(page.locator("#apptx")).toContainText("grado di pericolo di piena 3 su 5");
  });

  test("stazione che non risponde: lo dice e riprova; spento il controllo non legge più", async ({ page }) => {
    const { errors } = await at(page);
    const q = await serie(page, "errore", [[5, 10]]);
    await scegli(page);
    await page.locator("#apbtn").click();
    await expect(page.locator("#apst")).toContainText("Non riesco a leggere la stazione. Riprovo tra 5 minuti.");
    await page.clock.runFor(AP.controllo_minuti * 60e3);
    await expect(page.locator("#apst")).toContainText("Ultima misura delle 09:55");
    await expect(page.locator("#apbtn")).toHaveText("Ho finito: spegni il controllo");
    await page.locator("#apbtn").click();
    await expect(page.locator("#apbox")).not.toHaveClass(/on/);
    await expect(page.locator("#apbtn")).toHaveText("Sono in acqua: avvisami se il fiume sale");
    const n = q.length;
    await page.clock.runFor(3 * AP.controllo_minuti * 60e3);
    expect(q.length).toBe(n);
    expect(errors).toEqual([]);
  });

  test("telefono stretto e tema scuro: niente scorrimento orizzontale, pulsanti grandi", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await at(page);
    await serie(page, [[15, 10], [5, 13]]);
    await scegli(page);
    expect((await page.locator("#apbtn").boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.locator("#apbtn").click();
    await expect(page.locator("#appop")).toBeVisible();
    expect((await page.locator("#appx").boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test.describe("Tag automatici delle versioni (strumento, 19.12.2026)", () => {
  const fs = require("fs"), path = require("path");
  const { versioni, note } = require("../scripts/tag-versioni.js");
  const R = path.join(__dirname, "..");
  test("ogni versione del CHANGELOG ha il suo commit, in ordine, e la versione attuale è l'ultima", async () => {
    const cl = fs.readFileSync(path.join(R, "CHANGELOG.md"), "utf8");
    const nel = [...cl.matchAll(/^## \[(\d+\.\d+\.\d+)\]/gm)].map(m => m[1]).reverse();
    const V = versioni();
    expect(V.map(x => x.v)).toEqual(nel);
    expect(V.every(x => /^[0-9a-f]{40}$/.test(x.c))).toBe(true);
    expect(V[V.length - 1].v).toBe(require("../package.json").version);
    expect(V.slice(0, 2).map(x => x.v)).toEqual(["0.1.0", "0.2.0"]);
  });
  test("le note della Release sono il testo della versione nel CHANGELOG", async () => {
    const cl = "# C\n\n## [1.2.0] - 2026-12-19\n### Aggiunto\n- uno\n\n## [1.1.0] - 2026-12-18\n- due\n";
    expect(note(cl, "1.2.0")).toBe("### Aggiunto\n- uno");
    expect(note(cl, "1.1.0")).toBe("- due");
    expect(note(cl, "9.9.9")).toBe("");
  });
  test("l'automazione parte su main quando cambia package.json, con il permesso di scrivere e le versioni attuali delle azioni", async () => {
    const y = fs.readFileSync(path.join(R, ".github", "workflows", "tag-versioni.yml"), "utf8");
    expect(y).toContain("branches: [main]");
    expect(y).toContain("paths: [package.json]");
    expect(y).toContain("contents: write");
    expect(y).toContain("fetch-depth: 0");
    expect(y).toContain("actions/checkout@v7");
    expect(y).toContain('node-version: "24"');
    expect(y).toContain("node scripts/tag-versioni.js");
  });
});

test.describe("Avviso della giornata buona all'apertura (0.82.0)", () => {
  const fs = require("fs"), path = require("path");
  const AGD = require("../data/avviso-giornata.json");
  const H = { stazioni: [{ no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 }],
    live: [{ stationNo: "2020", parameterName: "Q", timestamp: "2026-12-19T13:50:00Z", value: 17 }], ore: [], mesi: [] };
  const HD = q => ({ fonte: "UFAM", url: "https://www.hydrodaten.admin.ch/", avviso: "x", generato: "2026-12-19T13:20:00Z",
    stazioni: { "2020": { nome: "Bellinzona", acqua: "Ticino", ora: "19.12.2026 14:00", parametri: [{ p: "Q", nome: "Abfluss", unita: "m³/s", ultimo: q }],
      pericolo: { p: "Q", nome: "Abfluss", unita: "m³/s", soglie: [{ livello: 5, testo: "> 1800" }, { livello: 4, testo: "1450 - 1800" }, { livello: 3, testo: "1100 - 1450" }, { livello: 2, testo: "700 - 1100" }, { livello: 1, testo: "< 700" }] } } } });
  const FOCE = { formato: 1, corsi: { Ticino: { foce: "lago", in: "Lago Maggiore" }, Moesa: { foce: "corso", in: "Ticino" }, Maggia: { foce: null } } };
  async function at(page, { profilo = { acqua: "fiume" }, q = 300, foce = FOCE, cfg = null, pesi = null, consenso = "si", decreto = null } = {}) {
    await page.clock.setFixedTime(new Date("2026-12-19T15:05:00+01:00"));
    if (profilo) await page.addInitScript(v => localStorage.setItem("herefishy-profilo-v1", v), JSON.stringify(profilo));
    await page.route("**/data/foce-ti.json", r => r.fulfill({ json: foce }));
    if (cfg) await page.route("**/data/avviso-giornata.json", r => r.fulfill({ json: { ...AGD, ...cfg } }));
    if (pesi) await page.route("**/data/pesi-giornata.json", r => r.fulfill({ json: pesi }));
    return open(page, { hydro: H, hd: HD(q), decreto, consenso });
  }
  const P = (v, g, r, peso) => ({ peso, percentuale: { v, g, r } });

  test("i valori sono quelli di DaDo e si possono cambiare nel file", async () => {
    expect(AGD.probabilita_minima).toBe(80);
    expect(AGD.tipo_da_foce).toEqual({ lago: "fiume", fuori: "fiume", corso: "torrente" });
    expect(AGD.tolleranze_foce_m).toEqual({ buco: 200, lago: 60, corso: 200 });
    expect(AGD.probabilita_origine).toContain("Valore di DaDo");
  });

  test("fiume preferito con valutazione verde e misura: avviso con l'acqua, che si apre con un tocco", async ({ page }) => {
    const { errors } = await at(page);
    await expect(page.locator("#agbox")).toBeVisible();
    await expect(page.locator("#agtit")).toHaveText("Oggi nessun limite nei dati");
    await expect(page.locator("#agtxt")).toHaveText("Per tutti i pesci: 1 fiume entro 20 km. Non vuol dire che il pesce c'è: controlla sempre le regole.");
    await expect(page.locator("#agacq button")).toHaveCount(1);
    await expect(page.locator("#agacq button")).toContainText("Ticino");
    await page.locator("#agacq button").click();
    await expect(page.locator("#msg")).toContainText("Ticino");
    await page.locator("#agx").click();
    await expect(page.locator("#agbox")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("il mulinello suona dopo il primo tocco sulla pagina", async ({ page }) => {
    await at(page);
    await expect(page.locator("#agbox")).toBeVisible();
    await page.locator("#agtxt").click();
    await expect(page.locator("#agbox")).toHaveAttribute("data-suono", "1");
  });

  for (const [nome, o] of [["grado di pericolo 2", { q: 750 }], ["torrente preferito senza misura", { profilo: { acqua: "torrente" } }], ["senza acqua preferita", { profilo: { specie: "" } }], ["senza consenso", { consenso: "no" }]])
    test(`niente avviso: ${nome}`, async ({ page }) => {
      const { errors } = await at(page, o);
      await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toContainText("Stazione UFAM");
      await page.waitForTimeout(500);
      await expect(page.locator("#agbox")).toBeHidden();
      expect(errors).toEqual([]);
    });

  test("parametri dal file: senza l'obbligo della misura il torrente preferito compare", async ({ page }) => {
    await at(page, { profilo: { acqua: "torrente" }, cfg: { serve_misura: false }, decreto: "reale" });
    await expect(page.locator("#agacq button")).toContainText("Moesa");
    await expect(page.locator("#agacq button", { hasText: "Ticino" })).toHaveCount(0);
  });

  test("con la percentuale dell'algoritmo vale la soglia dell'80%", async ({ page }) => {
    const pesi = v => ({ formato: 1, parametri: { h: P(v, 50, 10, 1), l: P(null, null, null, null), p: P(null, null, null, null), z: P(null, null, null, null) } });
    await at(page, { pesi: pesi(85) });
    await expect(page.locator("#agtit")).toHaveText("Oggi una buona giornata: 85%");
    await expect(page.locator("#agacq button")).toContainText("85%");
    const p2 = await page.context().newPage();
    await at(p2, { pesi: pesi(70) });
    await expect(p2.locator("#tr .lnk", { hasText: "Ticino" })).toContainText("Stazione UFAM");
    await p2.waitForTimeout(500);
    await expect(p2.locator("#agbox")).toBeHidden();
    await p2.close();
  });

  test("telefono stretto: niente scorrimento orizzontale, pulsanti grandi", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await at(page);
    await expect(page.locator("#agbox")).toBeVisible();
    expect((await page.locator("#agacq button").boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await page.locator("#agx").boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("dove sfocia: rete con un buco e un lago di mezzo; il file è aggiornato e i fiumi noti sono giusti", async () => {
    const { foce, calcola } = require("../scripts/build-foce.js");
    // tre tratti verso sud con un buco di 50 m, e un ramo laterale corto: la foce è la fine del tratto più a valle
    const f = foce([[[9, 46.3], [9, 46.29]], [[9, 46.2895], [9, 46.28]], [[9.01, 46.29], [9.005, 46.2905]]]);
    expect(f.p[1]).toBeLessThan(f.p[0] === 0 ? 0 : 1e12);
    const { out } = calcola();
    const file = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "foce-ti.json"), "utf8"));
    expect(file.corsi).toEqual(out);
    for (const [n, x] of [["Ticino", "lago"], ["Maggia", "lago"], ["Verzasca", "lago"], ["Vedeggio", "lago"], ["Cassarate", "lago"], ["Brenno", "corso"], ["Moesa", "corso"], ["Melezza", "corso"], ["Morobbia", "corso"]])
      expect(file.corsi[n].foce, n).toBe(x);
  });
});

test.describe("Deflussi discontinui nella valutazione (0.83.0)", () => {
  const fs = require("fs"), path = require("path");
  const DD = require("../data/deflussi-discontinui.json");
  const H = { stazioni: [{ no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 }],
    live: [{ stationNo: "2020", parameterName: "Q", timestamp: "2026-12-11T15:50:00Z", value: 17 }], ore: [], mesi: [] };
  const HD = (min24, max24) => ({ fonte: "UFAM, Dati idrologici e previsioni (hydrodaten.admin.ch)", url: "https://www.hydrodaten.admin.ch/", avviso: "x", generato: "2026-12-11T16:20:00Z",
    stazioni: { "2020": { nome: "Bellinzona", acqua: "Ticino", ora: "11.12.2026 17:00",
      parametri: [{ p: "Q", nome: "Abfluss", unita: "m³/s", ultimo: 17, media24: 20, max24, min24 }],
      pericolo: { p: "Q", nome: "Abfluss", unita: "m³/s", soglie: [{ livello: 5, testo: "> 1800" }, { livello: 4, testo: "1450 - 1800" }, { livello: 3, testo: "1100 - 1450" }, { livello: 2, testo: "700 - 1100" }, { livello: 1, testo: "< 700" }] } } } });
  const at = async (page, min24, max24, opts = {}) => { await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00")); return open(page, { hydro: H, hd: HD(min24, max24), ...opts }); };
  const lnk = page => page.locator("#tr .lnk", { hasText: "Ticino" });
  const gv = page => lnk(page).locator(".gv");

  test("la citazione è quella della guida UFAM, parola per parola, con l'impronta del PDF", async () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "data", "deflussi-discontinui-ufam.txt"), "utf8").replace(/-\n\s*/g, "").replace(/\s+/g, " ");
    expect(src).toContain("Risanamento deflussi discontinui");
    expect(src).toContain(DD.citazione);
    expect(DD.citazione).toContain("supera di almeno 1,5 volte la portata ridotta");
    expect(DD.soglia_rapporto).toBe(1.5);
    expect(DD.sha256_pdf).toMatch(/^[0-9a-f]{64}$/);
    expect(DD.url).toMatch(/^https:\/\/www\.bafu\.admin\.ch\//);
  });

  test("portata 3,6 volte in 24 ore: attenzione, con il motivo nell'elenco e la citazione nel dettaglio", async ({ page }) => {
    const { errors } = await at(page, 10, 36);
    await expect(gv(page)).toHaveText("Giudizio: attenzione (portata cambiata di 3,6 volte in 24 ore (deflussi discontinui))");
    await expect(gv(page)).toHaveClass(/l1/);
    await expect(lnk(page).locator(".hs")).toContainText("portata cambiata di 3,6 volte in 24 ore");
    await lnk(page).click();
    await expect(page.locator("#hlist")).toContainText("Portata cambiata di 3,6 volte nelle ultime 24 ore (da 10,0 a 36,0 m³/s; soglia 1,5 volte). «Secondo l’articolo 41e");
    await expect(page.locator("#hlist")).toContainText("Può dipendere anche da una piena naturale.");
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpl li").first()).toHaveClass("gp-g");
    await expect(page.locator("#gpl li").first().locator("span")).toHaveText("attenzione");
    expect(errors).toEqual([]);
  });

  test("soglia esatta: 1,5 volte è attenzione, 1,4 volte no", async ({ page }) => {
    await at(page, 10, 15);
    await expect(gv(page)).toHaveText("Giudizio: attenzione (portata cambiata di 1,5 volte in 24 ore (deflussi discontinui))");
    await at(page, 10, 14);
    await expect(gv(page)).toHaveText("Giudizio: nessun limite nei dati disponibili");
    await expect(lnk(page).locator(".hs")).not.toContainText("portata cambiata");
    await lnk(page).click();
    await expect(page.locator("#hlist")).toContainText("Pericolo piena");
    await expect(page.locator("#hlist")).not.toContainText("Portata cambiata");
  });

  test("minimo o massimo mancanti, minimo zero: nessun giudizio dai deflussi", async ({ page }) => {
    for (const [a, b] of [[null, 36], [10, null], [0, 36]]) {
      const { errors } = await at(page, a, b);
      await expect(gv(page)).toHaveText("Giudizio: nessun limite nei dati disponibili");
      expect(errors).toEqual([]);
    }
  });

  test("file della soglia assente o giorno diverso da oggi: nessun effetto, nessun errore", async ({ page }) => {
    await page.route("**/data/deflussi-discontinui.json", r => r.fulfill({ status: 404, body: "" }));
    const { errors } = await at(page, 10, 36);
    await expect(gv(page)).toHaveText("Giudizio: nessun limite nei dati disponibili");
    expect(errors).toEqual([]);
    await page.unroute("**/data/deflussi-discontinui.json");
    await at(page, 10, 36);
    await expect(gv(page)).toHaveClass(/l1/);
    await page.locator("#giorno").fill("2026-12-13"); await page.locator("#giorno").dispatchEvent("change");
    await expect(lnk(page)).toBeVisible();
    await expect(page.locator("#tr .gv")).toHaveCount(0);
  });

  test("avviso della giornata buona: con deflussi discontinui il fiume non è più verde", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00"));
    await page.addInitScript(() => localStorage.setItem("herefishy-profilo-v1", JSON.stringify({ acqua: "fiume" })));
    await page.route("**/data/foce-ti.json", r => r.fulfill({ json: { formato: 1, corsi: { Ticino: { foce: "lago", in: "Lago Maggiore" } } } }));
    const { errors } = await open(page, { hydro: H, hd: HD(10, 14), decreto: null, consenso: "si" });
    await expect(page.locator("#agbox")).toBeVisible();
    await expect(page.locator("#agacq button")).toContainText("Ticino");
    await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00"));
    await open(page, { hydro: H, hd: HD(10, 36), decreto: null, consenso: "si" });
    await expect(lnk(page)).toBeVisible();
    await expect(gv(page)).toHaveClass(/l1/);
    await page.waitForTimeout(1500); // nel caso verde l'avviso compare prima di questo tempo
    await expect(page.locator("#agbox")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("«Come funziona» spiega la soglia con la citazione e la fonte", async ({ page }) => {
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto("/come-funziona.html");
    const f = page.locator("#fatt");
    await expect(f.locator("h3", { hasText: "Deflussi discontinui" })).toHaveCount(1);
    await expect(f).toContainText(DD.citazione);
    await expect(f).toContainText("non distingue un'ondata artificiale da una piena naturale");
    await expect(f.locator(`a[href="${DD.url}"]`)).toHaveCount(1);
  });
});

test.describe("Criteri della valutazione modificabili (0.84.0)", () => {
  const VA = require("../data/valutazione.json");
  const H = { stazioni: [{ no: "2020", name: "Bellinzona", riverName: "Ticino", latitude: 46.194, longitude: 9.009 }],
    live: [{ stationNo: "2020", parameterName: "Q", timestamp: "2026-12-11T15:50:00Z", value: 17 }], ore: [], mesi: [] };
  const HD = (q, ntu) => ({ fonte: "UFAM", url: "https://www.hydrodaten.admin.ch/", avviso: "x", generato: "2026-12-11T16:20:00Z",
    stazioni: { "2020": { nome: "Bellinzona", acqua: "Ticino", ora: "11.12.2026 17:00",
      parametri: [{ p: "Q", nome: "Abfluss", unita: "m³/s", ultimo: q }, ...(ntu != null ? [{ p: "NTU", nome: "Trübung", unita: "NTU", ultimo: ntu }] : [])],
      pericolo: { p: "Q", nome: "Abfluss", unita: "m³/s", soglie: [{ livello: 5, testo: "> 1800" }, { livello: 4, testo: "1450 - 1800" }, { livello: 3, testo: "1100 - 1450" }, { livello: 2, testo: "700 - 1100" }, { livello: 1, testo: "< 700" }] } } } });
  const at = async (page, q, ntu, va, opts = {}) => {
    if (va !== undefined) await page.route("**/data/valutazione.json", r => va === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: va }));
    await page.clock.setFixedTime(new Date("2026-12-11T17:05:00+01:00"));
    return open(page, { hydro: H, hd: HD(q, ntu), ...opts });
  };
  const gv = page => page.locator("#tr .lnk", { hasText: "Ticino" }).locator(".gv");
  const mod = (k, v) => ({ ...VA, [k]: { ...VA[k], ...v } });

  test("il file contiene i valori di oggi, solo v, g o r", async () => {
    expect(VA.formato).toBe(1);
    expect(VA.combinazione).toBe("peggiore");
    expect(VA.pericolo_piena).toEqual({ "1": "v", "2": "g", "3": "g", "4": "r", "5": "r" });
    expect(VA.torbidita).toEqual({ sotto: "v", sopra: "g" });
    expect(VA.deflussi).toEqual({ sotto: "v", sopra: "g" });
    expect(VA.temperatura).toEqual({ ok: "v", freddo: "v", att: "g", no: "r" });
    expect(VA.periodi).toEqual({ aperta: "v", dubbio: "g", temolo: "g", chiusa: "r" });
    expect(VA.zone).toEqual({ nessuna: "v", presente: "g" });
    expect(VA.ibch).toEqual({ periodo: "v", margine: "g", fuori: "n", fuori_mosca: "r", fuori_mosca_tecniche: ["mosca", "moschette"] }); // 0.88.0 (scelte di DaDo del 20.12.2026); 0.90.0 moschette
    // 0.88.0: «n» (grigio, nessun giudizio) è ammesso, per ora solo per l'IBCH fuori dal periodo
    // 0.92.0: la qualità biologica (ibch_moca) ha anche vs (verde scuro) e a (arancione); interni è l'elenco dei parametri nascosti
    for (const [k, m] of Object.entries(VA)) if (m && typeof m === "object" && k !== "interni") for (const c of Object.values(m)) if (!Array.isArray(c)) expect(k === "ibch" ? ["v", "g", "r", "n"] : k === "ibch_moca" || k === "colori_giornata" ? ["vs", "v", "g", "a", "r"] : ["v", "g", "r"], k).toContain(c);
  });

  test("cambiando il file cambia il giudizio: grado 2 rosso, torbidità verde", async ({ page }) => {
    await at(page, 750, 3, mod("pericolo_piena", { "2": "r" }));
    await expect(gv(page)).toHaveText("Giudizio: sconsigliato (grado di pericolo di piena 2 su 5, pericolo moderato)");
    await at(page, 300, 45, mod("torbidita", { sopra: "v" }));
    await expect(gv(page)).toHaveText("Giudizio: nessun limite nei dati disponibili");
  });

  test("cambiando il file cambia la valutazione della giornata: zona presente verde, periodo da verificare verde", async ({ page }) => {
    const va = { ...VA, zone: { nessuna: "v", presente: "v" }, periodi: { ...VA.periodi, dubbio: "v", temolo: "v" } };
    await at(page, 300, 3, undefined, { zgeo: null }); // senza i tratti vale il nome: la Moesa è nominata nel decreto, gialla
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpl li").nth(3)).toHaveClass("gp-g");
    await at(page, 300, 3, va, { zgeo: null });
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await page.locator("#gbtn").click();
    const z = page.locator("#gpl li").nth(3);
    await expect(z).toHaveClass("gp-v");
    await expect(page.locator("#gpl li").nth(2)).not.toHaveClass("gp-g");
  });

  test("file assente o non valido: i parametri restano senza giudizio, nessun errore", async ({ page }) => {
    for (const va of [null, { ...VA, combinazione: "media" }, { ...VA, formato: 2 }]) {
      const { errors } = await at(page, 1500, 50, va);
      await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
      await expect(page.locator("#tr .gv")).toHaveCount(0);
      await page.locator("#tr .lnk", { hasText: "Ticino" }).click();
      await page.locator("#gbtn").click();
      await expect(page.locator("#gpl li").first()).toHaveClass("gp-n");
      expect(errors).toEqual([]);
    }
  });

  test("un valore che non è v, g o r vale come assente", async ({ page }) => {
    await at(page, 1500, null, mod("pericolo_piena", { "4": "rosso" }));
    await expect(page.locator("#tr .lnk", { hasText: "Ticino" })).toBeVisible();
    await expect(page.locator("#tr .gv")).toHaveCount(0);
  });
});

test.describe("Periodi di sfarfallamento osservati (0.85.0)", () => {
  const IP = require("../data/insetti-periodi.json");
  const D = {
    fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-12T17:00:00Z",
    filtro: { ordini: [{ k: "E", it: "Effimere" }, { k: "P", it: "Plecotteri" }, { k: "T", it: "Tricotteri" }] },
    stadi: { a: "adulto", l: "larva", p: "pupa" },
    dataset: [{ titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/d" }],
    r: [
      ["E", "Baetis rhodani", "Baetidae", 46.24, 8.846, 500, 2001, 9, "a", 0, 2],
      ["E", "Baetis rhodani", "Baetidae", 46.24, 8.846, 500, 2003, 4, "a", 0, 4],
      ["E", "Baetis rhodani", "Baetidae", 46.00, 8.95, 100, 2004, 5, "a", 0],    // lontano: conta per il periodo del Ticino
      ["E", "Ecdyonurus venosus", "Heptageniidae", 46.24, 8.846, 500, 2010, 6, "a", 0, 2],
      ["T", "Hydropsyche sp", null, 46.24, 8.846, 500, 2015, 6, "l", 0],         // solo larve
    ],
  };
  const at = async (page, ip) => {
    if (ip !== undefined) await page.route("**/data/insetti-periodi.json", r => ip === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: ip }));
    const o = await open(page, { insetti: D });
    await page.locator("#giorno").fill("2026-06-15");
    await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("mosca");
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await apriDet(page);
    return o;
  };
  const li = (page, f) => page.locator("#ilist li", { hasText: f });

  test("il file ha la soglia approvata", async () => {
    expect(IP.formato).toBe(1);
    expect(IP.pochi_dati_sotto).toBe(5);
  });

  test("mesi in ordine con le raccolte di tutto il Ticino; «pochi dati» sotto la soglia", async ({ page }) => {
    const { errors } = await at(page);
    await expect(li(page, "Baetidae").locator(".iper")).toHaveText("Adulti raccolti in Ticino (periodo di volo osservato): aprile 4, maggio 1, settembre 2.");
    await expect(li(page, "Heptageniidae").locator(".iper")).toHaveText("Adulti raccolti in Ticino (periodo di volo osservato): giugno 2 pochi dati.");
    await expect(li(page, "Hydropsyche").locator(".iper")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("cambiando la soglia nel file cambia l'etichetta", async ({ page }) => {
    await at(page, { ...IP, pochi_dati_sotto: 10 });
    await expect(li(page, "Baetidae").locator(".ipoco")).toHaveText("pochi dati");
    await at(page, { ...IP, pochi_dati_sotto: 2 });
    await expect(li(page, "Heptageniidae").locator(".ipoco")).toHaveCount(0);
  });

  test("file assente o non valido: mesi e raccolte restano, senza «pochi dati», nessun errore", async ({ page }) => {
    for (const ip of [null, { formato: 2, pochi_dati_sotto: 5 }, { formato: 1, pochi_dati_sotto: "5" }]) {
      const { errors } = await at(page, ip);
      await expect(li(page, "Heptageniidae").locator(".iper")).toHaveText("Adulti raccolti in Ticino (periodo di volo osservato): giugno 2.");
      await expect(page.locator("#ilist .ipoco")).toHaveCount(0);
      expect(errors).toEqual([]);
    }
  });
});

test.describe("Periodo di volo in Svizzera e niente CC BY-NC (0.86.0)", () => {
  const D = {
    fonte: "https://www.gbif.org", avviso: "x", generato: "2026-12-12T17:00:00Z",
    filtro: { ordini: [{ k: "E", it: "Effimere" }, { k: "T", it: "Tricotteri" }] },
    stadi: { a: "adulto", l: "larva", p: "pupa" },
    dataset: [{ titolo: "D", licenza: "CC BY 4.0", url: "https://www.gbif.org/dataset/d" }],
    r: [
      ["E", "Baetis rhodani", "Baetidae", 46.24, 8.846, 500, 2003, 4, "a", 0, 4],
      ["T", "Hydropsyche siltalai", "Hydropsychidae", 46.24, 8.846, 500, 2015, 6, "l", 0], // in Ticino solo larve
    ],
  };
  const CH = { formato: 1, fonte: "https://www.gbif.org", dataset: [{ key: "x", titolo: "T", licenza: "CC0 1.0", url: "https://www.gbif.org/dataset/x" }],
    specie: { "Baetis rhodani": { o: "E", mesi: { 3: 10, 4: 25, 13: 9, 5: 0 } }, "Hydropsyche siltalai": { o: "T", mesi: { 7: 2, 6: 1 } }, "Altra specie": { o: "E", mesi: { 1: 1 } } } };
  const at = async (page, ch) => {
    const o = await open(page, { insetti: D, insettiCh: ch });
    await page.locator("#giorno").fill("2026-06-15");
    await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("mosca");
    await page.locator("#tr .lnk", { hasText: "Verzasca" }).click();
    await apriDet(page);
    return o;
  };
  const li = (page, f) => page.locator("#ilist li", { hasText: f });

  test("sotto la riga del Ticino c'è quella della Svizzera, mesi validi in ordine e «pochi dati» con la stessa soglia", async ({ page }) => {
    const { errors } = await at(page, CH);
    const b = li(page, "Baetidae");
    await expect(b.locator(".iper")).toHaveText([
      "Adulti raccolti in Ticino (periodo di volo osservato): aprile 4 pochi dati.",
      "Adulti raccolti in Svizzera (Ticino compreso) (periodo di volo osservato): marzo 10, aprile 25.",
    ]);
    // Specie con sole larve in Ticino: la riga svizzera compare lo stesso
    await expect(li(page, "Hydropsychidae").locator(".iperch")).toHaveText("Adulti raccolti in Svizzera (Ticino compreso) (periodo di volo osservato): giugno 1, luglio 2 pochi dati.");
    await expect(page.locator("#ilist")).not.toContainText("Altra specie"); // solo le specie vicine all'acqua
    expect(errors).toEqual([]);
  });

  test("file svizzero assente o non valido: resta solo la riga del Ticino, nessun errore", async ({ page }) => {
    for (const ch of [null, { formato: 2, specie: CH.specie }, { formato: 1, specie: "x" }]) {
      const { errors } = await at(page, ch);
      await expect(page.locator("#ilist .iperch")).toHaveCount(0);
      await expect(li(page, "Baetidae").locator(".iper")).toHaveText("Adulti raccolti in Ticino (periodo di volo osservato): aprile 4 pochi dati.");
      expect(errors).toEqual([]);
    }
  });

  test("telefono 360 px: niente scorrimento orizzontale con le due righe", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await at(page, CH);
    await apriIns(page); await page.evaluate(() => document.querySelectorAll("#ilist details").forEach(d => d.open = true));
    await expect(page.locator("#ilist .iperch").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("lo script svizzero chiede solo adulti in Svizzera con CC0 o CC BY, somma per specie e mese e cita i dataset", async () => {
    const { spawn, execFileSync } = require("child_process"), fs = require("fs"), os = require("os"), p = require("path");
    const out = p.join(os.tmpdir(), "insetti-ch-test-" + process.pid + ".json"), port = String(4800 + (process.pid % 100));
    const srv = spawn(process.execPath, [p.join(__dirname, "fixtures", "gbif-ch-mock.js")], { env: { ...process.env, PORT: port } });
    try {
      await new Promise(r => srv.stdout.once("data", r));
      execFileSync(process.execPath, [p.join(__dirname, "..", "scripts", "build-insetti-ch.js")], { env: { ...process.env, GBIF_API: "http://localhost:" + port, DELAY_MS: "0", OUT: out }, stdio: "pipe" });
    } finally { srv.kill(); }
    const J = JSON.parse(fs.readFileSync(out, "utf8")); fs.unlinkSync(out);
    expect(J.formato).toBe(1);
    expect(J.filtro.licenze).toEqual(["CC0_1_0", "CC_BY_4_0"]);
    // Il server simulato risponde solo se la richiesta ha paese CH, stadio Adult e licenza CC BY (una richiesta per licenza): le specie ci sono quindi solo con quel filtro
    expect(J.specie).toEqual({ "Baetis rhodani": { o: "E", mesi: { 5: 4, 6: 2 } }, "Ephemera <b>danica</b>": { o: "E", mesi: { 5: 1 } }, "Rhyacophila dorsalis": { o: "T", mesi: { 7: 3 } } });
    // ds2 ha licenza generale CC BY-NC (come iNaturalist), ma i record usati sono CC BY: si cita la licenza dei record e quella del dataset a parte
    expect(J.dataset.map(x => [x.key, x.licenza, x.licenza_dataset, x.url])).toEqual([["ds1", "CC BY 4.0", undefined, "https://www.gbif.org/dataset/ds1"], ["ds2", "CC BY 4.0", "CC BY-NC 4.0", "https://www.gbif.org/dataset/ds2"]]);
  });

  test("nessuno script GBIF accetta più la licenza CC BY-NC", async () => {
    const fs = require("fs"), p = require("path");
    for (const f of ["build-insetti.js", "build-pesci.js", "storico-lungo.js", "build-insetti-ch.js"]) {
      const s = fs.readFileSync(p.join(__dirname, "..", "scripts", f), "utf8");
      const lic = s.split("\n").filter(l => /^const (LIC_OK|LICENZE)\b/.test(l));
      expect(lic.length, f).toBeGreaterThan(0);
      for (const l of lic) expect(l, f).not.toMatch(/by-nc|BY_NC/i);
    }
  });

  test("file reale dei pesci: le raccolte citate hanno solo licenze CC0 e CC BY", async () => {
    const D = require("../data/pesci-ti.json");
    for (const x of D.dataset) expect(["CC0 1.0", "CC BY 4.0"], x.titolo).toContain(x.licenza);
  });

  test("file svizzero reale, se presente: struttura valida, solo CC0 e CC BY", async () => {
    const fs = require("fs"), p = require("path").join(__dirname, "..", "data", "insetti-ch.json");
    test.skip(!fs.existsSync(p), "file non ancora generato dall'automazione");
    const J = JSON.parse(fs.readFileSync(p, "utf8"));
    expect(J.formato).toBe(1);
    expect(Object.keys(J.specie).length).toBeGreaterThan(0);
    for (const x of J.dataset) { expect(["CC0 1.0", "CC BY 4.0"]).toContain(x.licenza); expect(x.url).toMatch(/^https:\/\/www\.gbif\.org\/dataset\//); }
    const male = Object.entries(J.specie).filter(([n, x]) => !["E", "P", "T"].includes(x.o) || !Object.entries(x.mesi).every(([m, c]) => +m >= 1 && +m <= 12 && c > 0));
    expect(male.slice(0, 5)).toEqual([]);
  });
});

test.describe("Aggiornamento mensile di insetti e pesci (scelta di DaDo, 20.12.2026)", () => {
  test("le due automazioni GBIF partono il 1° del mese, una dopo l'altra, restano avviabili a mano e riprendono main prima di pubblicare", async () => {
    const fs = require("fs"), p = require("path"), W = f => fs.readFileSync(p.join(__dirname, "..", ".github", "workflows", f), "utf8");
    const ins = W("dati-insetti.yml"), pes = W("dati-pesci.yml");
    for (const y of [ins, pes]) { expect(y).toMatch(/workflow_dispatch:/); expect(y).toMatch(/git pull --rebase && git push/); }
    expect(ins).toMatch(/cron: "0 2 1 \* \*"/);
    expect(pes).toMatch(/cron: "30 3 1 \* \*"/);
    expect(ins).toMatch(/timeout-minutes: 90/);
  });
});

test.describe("Divieto dei laghi che cambia alle ore 12.00 (0.86.1)", () => {
  // Allegati 1 e 2 del regolamento RL 923.110: «I periodi di divieto iniziano e terminano alle ore 12.00 dei giorni indicati.»
  // Segnalato da DaDo il 20.12.2026: alle 12.00 apre la trota nei laghi, ma l'app teneva il divieto tutto il giorno.
  const names = sel => sel.locator(".lnk").evaluateAll(b => b.map(x => x.firstChild.textContent));
  const at = async (page, quando) => { await page.clock.setFixedTime(new Date(quando)); return open(page, { periodi: "reale" }); };
  const trota = page => page.locator("#plist tr", { hasText: /^Trota/ }).first();
  const maggiore = async page => { await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click(); await apriDet(page); };

  test("il file dei periodi ha l'ora del cambio letta dal regolamento", async () => {
    const P = require("../data/periodi-pesca.json");
    expect(P.ora_cambio).toBe(12);
    expect(P.ore12).toContain("alle ore 12.00");
  });

  test("ultimo giorno di divieto: prima delle 12.00 la trota è in divieto, dopo è aperta e il lago resta con la trota lacustre", async ({ page }) => {
    const { errors } = await at(page, "2026-12-20T11:30:00");
    await page.locator("#specie").selectOption("Trota lacustre");
    await expect(page.locator("#wst")).toContainText("Filtro");
    expect(await names(page.locator("#tl"))).not.toContain("Lago Maggiore");
    await at(page, "2026-12-20T12:05:00");
    await page.locator("#specie").selectOption("Trota lacustre");
    await expect(page.locator("#wst")).toContainText("Filtro");
    expect(await names(page.locator("#tl"))).toContain("Lago Maggiore");
    await page.locator("#specie").selectOption("");
    await expect((await rg(page, "#tl", "Lago Maggiore")).locator(".ps")).toHaveText("Aperto tutto l'anno. Specie in divieto oggi: Salmerino, Coregone lavarello, Coregone bondella; alcune specie sono sempre protette.");
    await chiudi(page);
    await maggiore(page);
    await expect(trota(page)).not.toHaveClass("on");
    await expect(trota(page)).not.toContainText("in divieto");
    expect(errors).toEqual([]);
  });

  test("primo giorno di divieto: prima delle 12.00 aperta, dopo in divieto", async ({ page }) => {
    await at(page, "2026-09-26T11:00:00");
    await maggiore(page);
    await expect(trota(page)).not.toContainText("in divieto");
    await at(page, "2026-09-26T13:00:00");
    await maggiore(page);
    await expect(trota(page)).toContainText("Trota (in divieto)");
  });

  test("un altro giorno scelto: primo e ultimo giorno sono in divieto solo per mezza giornata e il lago non si toglie", async ({ page }) => {
    await at(page, "2026-12-18T09:00:00");
    await page.locator("#giorno").fill("2026-12-20");
    await page.locator("#specie").selectOption("Trota lacustre");
    await expect(page.locator("#wst")).toContainText("Filtro");
    expect(await names(page.locator("#tl"))).toContain("Lago Maggiore");
    await maggiore(page);
    await expect(trota(page)).toContainText("Trota (in divieto fino alle ore 12.00)");
    await page.locator("#giorno").fill("2026-09-26");
    await page.locator("#specie").selectOption("");
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(trota(page)).toContainText("Trota (in divieto dalle ore 12.00)");
    await page.locator("#giorno").fill("2026-12-19");
    await page.locator("#specie").selectOption("");
    await page.locator("#tl .lnk", { hasText: "Lago Maggiore" }).click();
    await expect(trota(page)).toContainText("Trota (in divieto)");
  });

  test("senza l'ora nel file il divieto vale tutto il giorno, come prima", async ({ page }) => {
    const P = JSON.parse(JSON.stringify(require("../data/periodi-pesca.json"))); delete P.ora_cambio;
    await page.route("**/data/periodi-pesca.json", r => r.fulfill({ json: P }));
    await page.clock.setFixedTime(new Date("2026-12-20T15:00:00"));
    await open(page, { periodi: "reale" });
    await maggiore(page);
    await expect(trota(page)).toContainText("Trota (in divieto)");
  });
});

test.describe("Contorni dei settori verdi (0.87.0)", () => {
  // Richiesta di DaDo del 20.12.2026: i contorni rossi si confondevano con le zone di protezione.
  test("i contorni e le etichette dei settori sono verdi, nessun settore è rosso come le zone di protezione", async ({ page }) => {
    const { errors } = await open(page);
    await settori(page, true);
    await expect(page.locator('#map path[stroke-dasharray="10 6"][stroke="#2fa89c"]')).toHaveCount(139);
    await expect(page.locator('#map path[stroke-dasharray="10 6"][stroke="#e83e28"]')).toHaveCount(0);
    const lab = page.locator(".leaflet-tooltip.sglab").first();
    if (await lab.count()) expect(await lab.evaluate(e => getComputedStyle(e).borderTopColor)).toBe("rgb(47, 168, 156)");
    expect(errors).toEqual([]);
  });
});

test.describe("Ceresio nei dati swissTLM3D e cerchio blu (0.87.1)", () => {
  // Bug segnalato da DaDo il 20.12.2026: niente zone di protezione né settore CS. Nei dati swissTLM3D il lago
  // si chiama «Ceresio | Lago di Lugano | …»: il nome «Ceresio» non era riconosciuto (lago trattato come alpino, chiuso).
  const tlm = () => require("fs").readFileSync(require("path").join(__dirname, "..", "data", "acque-ti.json"), "utf8");
  async function partenza(page, pesci) {
    await page.clock.setFixedTime(new Date("2026-12-20T16:00:00"));
    const r = await open(page, { periodi: "reale", insetti: "reale", pesci: pesci ? "reale" : undefined, tlm: tlm() });
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click();
    await page.locator("#lat").fill("46.00"); await page.locator("#lon").fill("8.95");
    await page.locator("#setc").click();
    return r;
  }
  test("il lago «Ceresio» dei dati swissTLM3D è in elenco una volta sola, aperto, con le sue zone di protezione", async ({ page }) => {
    const { errors } = await partenza(page);
    const ces = page.locator("#tl .lnk", { hasText: "Ceresio" });
    await expect(ces).toHaveCount(1);
    await expect(page.locator("#tl .lnk", { hasText: "Lago di Lugano" })).toHaveCount(0);
    await ces.click();
    await expect(page.locator("#zlist")).toContainText("zone toccano quest'acqua");
    await expect(page.locator(".leaflet-overlay-pane path[stroke='#e83e28'][stroke-width='5']").first()).toBeVisible();
    expect(errors).toEqual([]);
  });
  test("con la trota lacustre restano Ceresio e i settori CN e CS, con la sigla CS sulla carta", async ({ page }) => {
    const { errors } = await partenza(page, true);
    await page.locator("#specie").selectOption("Trota lacustre");
    await expect(page.locator("#tl .lnk", { hasText: "Ceresio" })).toHaveCount(1);
    const sig = page.locator(".leaflet-tooltip.sglab");
    await expect(sig.filter({ hasText: /^CS$/ })).toHaveCount(1);
    await expect(sig.filter({ hasText: /^CN$/ })).toHaveCount(1);
    expect(errors).toEqual([]);
  });
  test("i settori con il baricentro fuori (Ceresio Sud, Tresa) hanno la sigla dentro il settore", async ({ page }) => {
    const { errors } = await partenza(page);
    const sig = page.locator(".leaflet-tooltip.sglab");
    await expect(sig.filter({ hasText: /^CS$/ })).toHaveCount(1);
    await expect(sig.filter({ hasText: /^T$/ })).toHaveCount(1);
    expect(errors).toEqual([]);
  });
  test("il cerchio del raggio è blu, non rosso come le zone di protezione", async ({ page }) => {
    const { errors } = await open(page);
    await expect(page.locator(".leaflet-overlay-pane path[stroke='#1e40af'][stroke-width='3']")).toHaveCount(1);
    await expect(page.locator(".leaflet-overlay-pane path[stroke='#e83e28'][stroke-width='3']")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("Periodi di raccolta IBCH dal modulo UFAM", () => {
  // Richiesta di DaDo del 20.12.2026: salvare i periodi di raccolta dei macroinvertebrati per l'indice IBCH.
  const fs = require("fs"), path = require("path"), crypto = require("crypto");
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "ibch-periodi.json"), "utf8"));
  const T = fs.readFileSync(path.join(__dirname, "..", "data", "ibch-modulo-ufam.txt"), "utf8").split("\n");
  test("la Tabella 3 del file coincide con l'estratto del PDF (colonne Z e P)", () => {
    const i = T.findIndex(l => l.startsWith("Zeitfenster /     01."));
    expect(i).toBeGreaterThan(0);
    const cols = [...T[i].matchAll(/\d\d\.–\d\d\./g)].map(m => m.index);
    const meta = c => { const m = Math.floor(c / 2) + 1, mm = String(m).padStart(2, "0"); return c % 2 ? [`${mm}-16`, `${mm}-${String(new Date(2026, m, 0).getDate()).padStart(2, "0")}`] : [`${mm}-01`, `${mm}-15`]; };
    const righe = T.slice(i + 2, i + 7);
    expect(righe.map(r => r.slice(0, 12).trim())).toEqual(["200–600 m", "601–1000 m", "1001–1400 m", "1401–1800 m", "> 1800 m"]);
    righe.forEach((r, k) => {
      const seg = [...r.slice(12).matchAll(/\b([PZ])\b/g)].map(m => { const pos = m.index + 12; const c = cols.reduce((b, x, j) => Math.abs(x + 3 - pos) < Math.abs(cols[b] + 3 - pos) ? j : b, 0); return [m[1], c]; });
      expect(seg.map(s => s[0]).join("")).toBe("PZZP");
      const f = D.fasce[k];
      expect(f.periodo).toEqual([meta(seg[1][1])[0], meta(seg[2][1])[1]]);
      expect(f.margine).toEqual([meta(seg[0][1])[0], meta(seg[3][1])[1]]);
    });
    expect(D.fasce.map(f => [f.da_m, f.a_m])).toEqual([[200, 600], [601, 1000], [1001, 1400], [1401, 1800], [1801, null]]);
  });
  test("Tabella 4, Tabella 8, citazione e SHA-256 coincidono con l'estratto", () => {
    const t = T.join("\n");
    const r4 = T.find(l => l.startsWith("Kampagne II"));
    const date = [...r4.matchAll(/(\d\d)\.(\d\d)\.–(\d\d)\.(\d\d)\./g)].map(m => [`${m[2]}-${m[1]}`, `${m[4]}-${m[3]}`]);
    expect(D.campagna_facoltativa.fasce.map(f => f.periodo)).toEqual(date);
    for (const [cl, riga] of [["Sehr gut", "≥ 0.8"], ["Gut", "0.6 – < 0.8"], ["Mässig", "0.4 – < 0.6"], ["Unbefriedigend", "0.2 – < 0.4"], ["Schlecht", "< 0.2"]]) {
      expect(t).toMatch(new RegExp("\\n" + cl + "\\s+" + riga.replace(/[.<>≥]/g, "\\$&")));
      expect(D.classi.limiti.some(x => x.classe === cl)).toBe(true);
    }
    expect(t.replace(/\s+/g, " ")).toContain(D.citazione.replace(/\s+/g, " "));
    expect(D.sha256_pdf).toMatch(/^[0-9a-f]{64}$/);
    expect(t).toContain("Ein Vorschlag der Verteilung solcher Zeitfenster in Abhängigkeit der Meereshöhe");
  });
});

test.describe("Periodo IBCH nella valutazione della giornata (0.88.0)", () => {
  // Richiesta di DaDo del 20.12.2026 (in prova con degli scienziati): verde nel periodo di raccolta IBCH per la quota del fiume,
  // giallo nei 15 giorni di margine, grigio fuori (rosso fuori con la mosca). Solo fiumi. Pesi della giornata tutti a 1.
  const fs = require("fs"), path = require("path"), crypto = require("crypto");
  const dati = f => path.join(__dirname, "..", "data", f);
  async function fiume(page, giorno, nome, tecnica) {
    await page.clock.setFixedTime(new Date("2026-12-20T10:00:00"));
    const r = await open(page, { periodi: "reale", tlm: fs.readFileSync(dati("acque-ti.json"), "utf8") });
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click();
    await page.locator("#lat").fill("46.19"); await page.locator("#lon").fill("9.02");
    await page.locator("#setc").click();
    await page.locator("#giorno").fill(giorno);
    if (tecnica) { await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption(tecnica); }
    await expect(page.locator("#wst")).toContainText(/fiumi entro/);
    const l = page.locator("#tr .lnk", { hasText: new RegExp("^" + nome) }).first();
    await expect(l).toBeVisible(); await l.click();
    await expect(page.locator("#msg")).toContainText(nome);
    return r;
  }
  test("nel margine di 15 giorni il parametro è giallo, con quota, fascia e periodo nel riquadro", async ({ page }) => {
    const { errors } = await fiume(page, "2027-04-10", "Ticino");
    await expect(page.locator("#qval")).toHaveClass("rval rv-g");
    await expect(page.locator("#qval")).toHaveText("nel margine di 15 giorni");
    await expect(page.locator("#qlist")).toContainText("Ticino: punto più vicino alla partenza a 218 m s.l.m. (fascia 200–600 m)");
    await expect(page.locator("#qlist")).toContainText("Periodo di raccolta: dal 1° marzo al 31 marzo. Margine: dal 16 febbraio al 15 aprile.");
    await expect(page.locator("#qlist")).toContainText("Il 10 aprile 2027: nel margine di 15 giorni.");
    await expect(page.locator("#qlist")).toContainText("un'ipotesi da verificare");
    expect(errors).toEqual([]);
  });
  test("in pianura i fiumi aprono il 15 marzo: dal 15 al 31 marzo il Ticino è aperto e nel periodo, quindi verde (0.88.1)", async ({ page }) => {
    // Segnalato da DaDo il 20.12.2026: sotto i 1200 m i fiumi si pescano dal 15 marzo, quindi a 200–600 m il verde c'è.
    const { errors } = await fiume(page, "2027-03-20", "Ticino");
    await expect(page.locator("#qval")).toHaveClass("rval rv-v");
    await expect(page.locator("#qval")).toHaveText("nel periodo di raccolta");
    expect(errors).toEqual([]);
  });
  test("la fonte obbligatoria di swissALTIRegio è citata parola per parola nelle fonti e in «Come funziona» (0.88.1)", async ({ page }) => {
    const Q = require("../data/quote-acque.json");
    expect(Q.citazione).toMatch(/^Bundesamt für Landestopografie swisstopo; Tarquini S\./);
    await open(page);
    await page.locator("#fbtn").click();
    await expect(page.locator("#fcorpo .fon", { hasText: "Periodo IBCH" })).toContainText(Q.citazione);
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto("/come-funziona.html");
    await expect(page.locator("#fatt")).toContainText(Q.citazione);
  });
  test("nel periodo di raccolta il parametro è verde (fiume in quota, maggio)", async ({ page }) => {
    const { errors } = await fiume(page, "2027-05-05", "Vedeggio");
    await expect(page.locator("#qlist")).toContainText("(fascia 1001–1400 m)");
    await expect(page.locator("#qval")).toHaveClass("rval rv-v");
    await expect(page.locator("#qval")).toHaveText("nel periodo di raccolta");
    expect(errors).toEqual([]);
  });
  test("fuori dal periodo è grigio e non conta; con la mosca diventa rosso", async ({ page }) => {
    const { errors } = await fiume(page, "2027-07-15", "Ticino");
    await expect(page.locator("#qval")).toHaveClass("rval rv-n");
    await expect(page.locator("#qval")).toHaveText("fuori dal periodo");
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpl li", { hasText: "Periodo IBCH" })).toHaveClass("gp-n");
    expect(errors).toEqual([]);
  });
  test("fuori dal periodo con la tecnica «mosca» il parametro è rosso e la giornata è sconsigliata", async ({ page }) => {
    const { errors } = await fiume(page, "2027-07-15", "Ticino", "mosca");
    await expect(page.locator("#qval")).toHaveClass("rval rv-r");
    await expect(page.locator("#gtit")).toHaveText("Molto sfavorevole");
    await expect(page.locator("#gmot")).toContainText("Periodo IBCH: fuori dal periodo");
    expect(errors).toEqual([]);
  });
  test("per un lago il parametro è grigio e il riquadro dice che vale solo per i corsi d'acqua", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-20T10:00:00"));
    const { errors } = await open(page, { periodi: "reale", tlm: fs.readFileSync(dati("acque-ti.json"), "utf8") });
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click();
    await page.locator("#lat").fill("46.00"); await page.locator("#lon").fill("8.95");
    await page.locator("#setc").click();
    await page.locator("#tl .lnk", { hasText: "Ceresio" }).click();
    await expect(page.locator("#qval")).toHaveClass("rval rv-n");
    await expect(page.locator("#qlist")).toContainText("il periodo IBCH vale solo per i corsi d'acqua");
    expect(errors).toEqual([]);
  });
  test("senza quote adatte ai dati delle acque il parametro resta senza giudizio, senza errori", async ({ page }) => {
    const { errors } = await open(page);
    await page.locator("#tr .lnk", { hasText: "Moesa" }).click();
    await expect(page.locator("#qval")).toHaveClass("rval rv-n");
    await expect(page.locator("#qval")).toHaveText("nessun dato");
    expect(errors).toEqual([]);
  });
  test("file delle quote allineato ai dati delle acque, colori e pesi modificabili nei file di dati", () => {
    const raw = fs.readFileSync(dati("acque-ti.json")), A = JSON.parse(raw).acque, Q = JSON.parse(fs.readFileSync(dati("quote-acque.json"), "utf8"));
    expect(Q.formato).toBe(1);
    expect(Q.acque_sha256).toBe(crypto.createHash("sha256").update(raw).digest("hex"));
    expect(Q.z.length).toBe(A.length);
    A.forEach((a, i) => {
      if (a.t === "lago" || !Array.isArray(a.l)) { expect(Q.z[i]).toBeNull(); return; }
      expect(Q.z[i].map(l => l.length)).toEqual(a.l.map(l => l.length));
    });
    const tutte = Q.z.flat(3).filter(v => v !== null);
    expect(tutte.every(v => Number.isInteger(v) && v > 150 && v < 3500)).toBe(true);
    expect(JSON.parse(fs.readFileSync(dati("valutazione.json"), "utf8")).ibch).toEqual({ periodo: "v", margine: "g", fuori: "n", fuori_mosca: "r", fuori_mosca_tecniche: ["mosca", "moschette"] });
    const P = JSON.parse(fs.readFileSync(dati("pesi-giornata.json"), "utf8")).parametri;
    expect(Object.keys(P)).toEqual(["h", "l", "p", "z", "q", "b"]); // 0.92.0: + qualità biologica (IBCH), parametro interno
    expect(Object.values(P).map(x => x.peso)).toEqual([1, 1, 1, 1, 1, 1]);
  });
  test("«Come funziona» spiega il periodo IBCH con le fasce e la fonte", async ({ page }) => {
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto("/come-funziona.html");
    const f = page.locator("#fatt");
    await expect(f).toContainText("Periodo IBCH (in prova)");
    await expect(f).toContainText("200–600 m: 03-01 / 03-31 (margine 02-16 / 04-15, mese-giorno)");
    await expect(f.locator("a", { hasText: "Makrozoobenthos" })).toHaveAttribute("href", require("../data/ibch-periodi.json").url);
  });
});

test.describe("Regole nuove dalla data di entrata in vigore (0.89.0)", () => {
  const fs = require("fs"), path = require("path");
  const { dataVigore, DOCS } = require("../scripts/controlla-regole.js");
  const doc = id => DOCS.find(d => d.id === id);
  const leggi = f => fs.readFileSync(path.join(__dirname, "..", "data", f), "utf8");

  test("la data di entrata in vigore si legge dal testo, mai supposta", () => {
    expect(dataVigore(doc("regolamento"), "1 Art. modificato dal R 9.10.2024; in vigore dal 1.1.2025 - BU\n2 Cpv. modificato; in vigore dal 1.1.2027 - BU\n3 in vigore dal 11.3.2022")).toBe("2027-01-01");
    expect(dataVigore(doc("decreto"), "Il presente decreto esecutivo entra in\nvigore il 1° gennaio 2031.")).toBe("2031-01-01");
    expect(dataVigore(doc("normative"), "Normative di pesca 2027, in vigore dal 1.1.2027")).toBeNull(); // le Normative non hanno una regola di lettura: data da confermare
    expect(dataVigore(doc("regolamento"), "nessuna nota")).toBeNull();
    // Sui documenti in uso: regolamento stato 3 ottobre 2025, decreto 2025–2030, legge stato 1° dicembre 2024.
    expect(dataVigore(doc("regolamento"), leggi("regolamento-pesca-923.110.txt"))).toBe("2025-10-03");
    expect(dataVigore(doc("decreto"), leggi("decreto-zone-protezione-2025-2030.txt"))).toBe("2025-01-01");
    expect(dataVigore(doc("legge"), leggi("legge-pesca-923.100.txt"))).toBe("2024-12-01");
  });

  test("ogni documento controllato ha la sua fonte con lo SHA-256 e il testo in uso", () => {
    expect(DOCS.map(d => d.id)).toEqual(["regolamento", "normative", "cartina", "decreto", "legge"]);
    for (const d of DOCS) {
      const f = leggi(d.fonte), i = f.indexOf(d.url);
      expect(i, d.id).toBeGreaterThanOrEqual(0);
      expect(f.slice(i), d.id).toMatch(/[0-9a-f]{64}/);
      expect(fs.existsSync(path.join(__dirname, "..", "data", d.testo)), d.testo).toBe(true);
      for (const s of d.build) expect(fs.existsSync(path.join(__dirname, "..", "scripts", s)), s).toBe(true);
    }
  });

  test("il registro delle regole nuove è valido e le citazioni di ogni versione sono nel suo testo", () => {
    const M = JSON.parse(leggi("regole-in-vigore.json"));
    expect(M.formato).toBe(1);
    expect(Array.isArray(M.versioni)).toBe(true);
    const N = s => s.replace(/[’‘]/g, "'").replace(/[-­]\s*\n\s*/g, "").replace(/\s+/g, " ");
    for (const v of M.versioni) {
      expect(v.cartella).toMatch(/^data\/regole\/[\w-]+\/$/);
      if (v.dal !== null) expect(v.dal).toMatch(/^\d{4}-\d\d-\d\d$/);
      const dir = path.join(__dirname, "..", v.cartella);
      for (const f of v.file) expect(fs.existsSync(path.join(dir, f)), v.cartella + f).toBe(true);
      if (fs.existsSync(path.join(dir, "normative-pesca-ti.txt")) && v.file.includes("settori-regole.json")) {
        const src = N(fs.readFileSync(path.join(dir, "normative-pesca-ti.txt"), "utf8")).replace(/ \d (?=[A-Z])/g, " ");
        const R = JSON.parse(fs.readFileSync(path.join(dir, "settori-regole.json"), "utf8"));
        for (const r of [...Object.values(R.principali).flat(), ...R.speciali_settori, ...R.speciali_acque, ...R.speciali_laghi]) expect(src, r.titolo).toContain(N(r.testo));
      }
    }
  });

  const prova = async (page, versioni) => {
    const chiesti = [];
    await page.clock.setFixedTime(new Date("2027-01-01T08:00:00"));
    await page.route("**/data/regole-in-vigore.json", r => r.fulfill({ json: { formato: 1, versioni } }));
    await page.route("**/data/regole/**", r => { const u = new URL(r.request().url()).pathname; chiesti.push(u.slice(u.indexOf("/data/") + 1)); return r.fulfill({ body: leggi(u.split("/").pop()), contentType: "application/json" }); });
    page.on("request", q => { const u = new URL(q.url()).pathname; if (/\/data\/(periodi-pesca|specie-pesca|settori-pesca|settori-regole|decreto-zone-protezione)\.json$/.test(u)) chiesti.push(u.slice(u.indexOf("/data/") + 1)); });
    const { errors } = await open(page, { periodi: "reale", specie: "reale", decreto: "reale", settori: "reale" });
    await expect(page.locator("#wst")).toContainText("entro");
    await page.waitForTimeout(300);
    expect(errors).toEqual([]);
    return chiesti;
  };

  test("dal giorno di entrata in vigore l'app legge i file della nuova cartella", async ({ page }) => {
    const c = await prova(page, [{ dal: "2027-01-01", cartella: "data/regole/2027-01-01/", file: ["periodi-pesca.json", "specie-pesca.json", "decreto-zone-protezione.json"] }]);
    expect(c).toContain("data/regole/2027-01-01/periodi-pesca.json");
    expect(c).toContain("data/regole/2027-01-01/specie-pesca.json");
    expect(c).toContain("data/regole/2027-01-01/decreto-zone-protezione.json");
    expect(c).not.toContain("data/periodi-pesca.json");
    expect(c).toContain("data/settori-pesca.json"); // file non nella versione: resta quello in uso
  });

  test("prima della data, senza data o con una cartella non valida restano le regole in uso", async ({ page }) => {
    const c = await prova(page, [
      { dal: "2027-01-02", cartella: "data/regole/2027-01-02/", file: ["periodi-pesca.json"] },
      { dal: null, cartella: "data/regole/senza-data/", file: ["specie-pesca.json"] },
      { dal: "2026-01-01", cartella: "../altro/", file: ["decreto-zone-protezione.json"] },
    ]);
    expect(c.filter(u => u.startsWith("data/regole/"))).toEqual([]);
    expect(c).toEqual(expect.arrayContaining(["data/periodi-pesca.json", "data/specie-pesca.json", "data/decreto-zone-protezione.json"]));
  });

  test("con più versioni in vigore vale la più recente", async ({ page }) => {
    const c = await prova(page, [
      { dal: "2026-01-01", cartella: "data/regole/2026-01-01/", file: ["periodi-pesca.json"] },
      { dal: "2026-12-15", cartella: "data/regole/2026-12-15/", file: ["periodi-pesca.json"] },
    ]);
    expect(c).toContain("data/regole/2026-12-15/periodi-pesca.json");
    expect(c).not.toContain("data/regole/2026-01-01/periodi-pesca.json");
  });

  test("senza il registro l'app usa i file di sempre", async ({ page }) => {
    await page.route("**/data/regole-in-vigore.json", r => r.fulfill({ status: 404, body: "" }));
    const { errors } = await open(page, { periodi: "reale" });
    await expect(page.locator("#wst")).toContainText("entro");
    expect(errors).toEqual([]);
  });
});

test.describe("Moschette per i coregoni (0.90.0)", () => {
  // Richiesta di DaDo del 21.12.2026: nuova tecnica «moschette»; il periodo IBCH vale come per la mosca.
  const fs = require("fs"), path = require("path");
  const dati = f => path.join(__dirname, "..", "data", f);
  const T = require("../data/tecniche-pesca.json");
  async function fiume(page, giorno, nome, tecnica, opts = {}) {
    await page.clock.setFixedTime(new Date("2026-12-20T10:00:00"));
    const r = await open(page, { periodi: "reale", tlm: fs.readFileSync(dati("acque-ti.json"), "utf8"), ...opts });
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click();
    await page.locator("#lat").fill("46.19"); await page.locator("#lon").fill("9.02");
    await page.locator("#setc").click();
    await page.locator("#giorno").fill(giorno);
    if (tecnica) { await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption(tecnica); }
    await expect(page.locator("#wst")).toContainText(/fiumi entro/);
    if (nome) { const l = page.locator("#tr .lnk", { hasText: new RegExp("^" + nome) }).first(); await expect(l).toBeVisible(); await l.click(); await expect(page.locator("#msg")).toContainText(nome); }
    return r;
  }
  test("la tecnica è nel menu dopo la mosca, con le citazioni ufficiali dell'art. 2 e 3", async ({ page }) => {
    const m = T.tecniche.find(t => t.id === "moschette");
    expect(m.nome).toBe("Moschette (coregoni)");
    expect(m.cit).toEqual(["canna", "fondo", "temolo"]);
    expect(T.citazioni.fondo.testo).toContain("con moschette");
    expect(T.citazioni.temolo.testo).toContain("tre moschette");
    const { errors } = await open(page);
    await expect(page.locator("#tecnica")).toBeEnabled();
    const o = await page.locator("#tecnica option").allTextContents();
    expect(o.indexOf("Moschette (coregoni)")).toBe(o.indexOf("Pesca a mosca (secca, ninfe, streamer)") + 1);
    expect(errors).toEqual([]);
  });
  test("dal 15 marzo al 31 maggio nel tratto basso resta con «Da verificare»; nei tratti del temolo al massimo tre moschette", async ({ page }) => {
    const at = async iso => { await page.clock.setFixedTime(new Date(iso + "T10:00:00")); return open(page, { periodi: "reale" }); };
    const { errors } = await at("2026-04-20");
    await expect(page.locator("#tecnica")).toBeEnabled(); await page.locator("#tecnica").selectOption("moschette");
    await expect(page.locator("#wst")).toContainText('Tecnica "Moschette (coregoni)": 0 acque tolte');
    await expect((await rg(page, "#tr", "Ticino")).locator(".rdo .tq.dub")).toHaveText("Da verificare: dal 15 marzo al 31 maggio, nel tratto basso, è vietata la pesca di fondo con moschette o camole."); await chiudi(page);
    await page.locator("#giorno").fill("2026-10-07");
    await expect((await rg(page, "#tr", "Ticino")).locator(".rdo .tq")).toHaveText("Solo pesca di superficie, al massimo tre moschette."); await chiudi(page);
    expect(errors).toEqual([]);
  });
  test("le regole sulle moschette dell'art. 3 si vedono con questa tecnica", async () => {
    const R = require("../data/settori-regole.json");
    for (const t of ["Fondo con moschette o camole vietato dal 15 marzo al 31 maggio", "Da giugno, al massimo tre fili laterali"])
      expect(R.speciali_acque.find(r => r.titolo === t).tecniche).toContain("moschette");
  });
  test("fuori dal periodo IBCH con le moschette il parametro è rosso, come con la mosca", async ({ page }) => {
    const { errors } = await fiume(page, "2027-07-15", "Ticino", "moschette");
    await expect(page.locator("#qval")).toHaveClass("rval rv-r");
    await expect(page.locator("#gtit")).toHaveText("Molto sfavorevole");
    expect(errors).toEqual([]);
  });
  test("le tecniche del rosso fuori periodo si cambiano nel file dei criteri", async ({ page }) => {
    const VA = JSON.parse(fs.readFileSync(dati("valutazione.json"), "utf8"));
    VA.ibch.fuori_mosca_tecniche = ["mosca"];
    await page.route("**/data/valutazione.json", r => r.fulfill({ json: VA }));
    const { errors } = await fiume(page, "2027-07-15", "Ticino", "moschette");
    await expect(page.locator("#qval")).toHaveClass("rval rv-n");
    expect(errors).toEqual([]);
  });
  test("nel profilo la tecnica ha la sua sagoma del pescatore", async ({ page }) => {
    const s = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8"), PFIC = JSON.parse(s.match(/const PFIC=(\{.*?\});\n/)[1]);
    expect(PFIC.moschette).toBeTruthy();
    expect(PFIC.moschette).not.toBe(PFIC.mosca);
  });
});

test.describe("Archivio storico lungo: file orari MeteoSvizzera per la pressione (22.12.2026)", () => {
  test("la fonte «orario» salva i file orari historical e recent così come pubblicati, non gli altri", async () => {
    const fs = require("fs"), p = require("path"), os = require("os"), http = require("http"), zlib = require("zlib"), { execFile } = require("child_process");
    const CSV = "station_abbr;reference_timestamp;prestah0;pp0qffh0;pp0qnhh0\nLUG;01.01.2020 00:00;957.8;993.8;992.9\nLUG;01.01.2020 01:00;957.6;993.5;992.7\n";
    const chieste = [];
    const srv = http.createServer((q, r) => {
      chieste.push(q.url);
      const m = q.url.match(/^\/items\/([a-z]+)$/);
      if (m) { const b = `http://localhost:${srv.address().port}/f/${m[1]}`; const a = {}; for (const k of [`ogd-smn_${m[1]}_h_historical_2020-2029.csv`, `ogd-smn_${m[1]}_h_recent.csv`, `ogd-smn_${m[1]}_h_now.csv`, `ogd-smn_${m[1]}_d_recent.csv`, `ogd-smn_${m[1]}_t_now.csv`]) a[k] = { href: `${b}/${k}` }; r.writeHead(200, { "Content-Type": "application/json" }); return r.end(JSON.stringify({ assets: a })); }
      if (q.url.startsWith("/f/")) { r.writeHead(200); return r.end(CSV); }
      r.writeHead(404); r.end();
    });
    await new Promise(ok => srv.listen(0, ok));
    const dir = fs.mkdtempSync(p.join(os.tmpdir(), "storico-"));
    try {
      await new Promise((ok, ko) => execFile(process.execPath, [p.join(__dirname, "..", "scripts", "storico-lungo.js"), "orario"], { env: { ...process.env, OUT_DIR: dir, PAUSA_MS: "0", METEO_STAC: `http://localhost:${srv.address().port}` } }, (e, so, se) => e ? ko(new Error(se || e.message)) : ok()));
    } finally { srv.close(); }
    const st = require("../data/meteo-stazioni-ti.json").stazioni.map(s => s.id.toLowerCase());
    const files = fs.readdirSync(p.join(dir, "storico-lungo", "meteo")).sort();
    expect(files).toEqual(st.flatMap(id => [`ogd-smn_${id}_h_historical_2020-2029.csv.gz`, `ogd-smn_${id}_h_recent.csv.gz`]).sort());
    expect(zlib.gunzipSync(fs.readFileSync(p.join(dir, "storico-lungo", "meteo", files[0]))).toString("latin1")).toBe(CSV);
    expect(chieste.some(u => /_h_now|_d_|_t_now/.test(u))).toBe(false);
    const idx = JSON.parse(fs.readFileSync(p.join(dir, "storico-lungo", "indice.json"), "utf8"));
    expect(idx.fonti.orario).toMatchObject({ fonte: "Fonte: MeteoSvizzera", licenza: "CC BY 4.0" });
    expect(idx.orario.contenuto.length).toBe(st.length * 2);
    expect(idx.orario.contenuto[0]).toMatchObject({ ore: 2, dal: "01.01.2020 00:00", al: "01.01.2020 01:00" });
    expect(idx.meteo).toBeUndefined();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test("l'automazione dell'archivio storico lungo elenca la fonte «orario»", async () => {
    const s = require("fs").readFileSync(require("path").join(__dirname, "..", ".github", "workflows", "storico-lungo.yml"), "utf8");
    expect(s).toMatch(/Fonti da scaricare \(.*\borario\b.*\)/);
  });
});

test.describe("Qualità biologica IBCH della campagna MOCA, parametro interno (0.92.0)", () => {
  // Scelte di DaDo del 22.12.2026: parametro interno (conta nella giornata, non si vede); colori per classe molto buono = verde
  // scuro, buono = verde, medio = giallo, mediocre = arancione, cattivo = rosso; vale per il fiume della stazione con ±200 m di
  // dislivello; con l'arancione come colore peggiore il pesce della giornata diventa arancione.
  const fs = require("fs"), path = require("path"), crypto = require("crypto");
  const dati = f => path.join(__dirname, "..", "data", f);
  const VA = JSON.parse(fs.readFileSync(dati("valutazione.json"), "utf8"));
  async function ticino(page, va, crit) {
    await page.clock.setFixedTime(new Date("2026-12-20T10:00:00"));
    if (va) await page.route("**/data/valutazione.json", r => r.fulfill({ json: va }));
    if (crit) await page.route("**/data/ibch-moca-criteri.json", r => r.fulfill({ json: crit }));
    const r = await open(page, { periodi: "reale", tlm: fs.readFileSync(dati("acque-ti.json"), "utf8") });
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click();
    await page.locator("#lat").fill("46.19"); await page.locator("#lon").fill("9.02");
    await page.locator("#setc").click();
    await page.locator("#giorno").fill("2027-03-20"); // Ticino aperto e nel periodo IBCH: gli altri parametri non peggiorano la giornata
    await expect(page.locator("#wst")).toContainText(/fiumi entro/);
    const l = page.locator("#tr .lnk", { hasText: /^Ticino/ }).first();
    await expect(l).toBeVisible(); await l.click();
    await expect(page.locator("#msg")).toContainText("Ticino");
    await expect(page.locator("#gbox")).toBeVisible();
    return r;
  }

  test("i dati vengono dalla tabella: 42 stazioni, testo con la sua impronta, file rigenerato uguale", () => {
    const { build } = require("../scripts/build-ibch-moca.js");
    const J = JSON.parse(fs.readFileSync(dati("ibch-moca.json"), "utf8")), txt = fs.readFileSync(dati("ibch-moca-2016-2018.txt"), "utf8");
    expect(build()).toEqual(J);
    expect(J.stazioni.length).toBe(42);
    expect(J.testo_sha256).toBe(crypto.createHash("sha256").update(txt).digest("hex"));
    expect(J.acque_sha256).toBe(crypto.createHash("sha256").update(fs.readFileSync(dati("acque-ti.json"))).digest("hex"));
    expect(fs.readFileSync(dati("ibch-moca.fonte.txt"), "utf8")).toContain("b1adbad40817bd7592c0c801933ebcdba300fa5047e57751b572ee62e21eb062");
    expect(J.citazione).toBe("Campagna finanziata dall'Ufficio della protezione delle acque e dell'approvvigionamento idrico");
    expect(J.url).toBe("https://www4.ti.ch/dt/da/spaas/upaai/ufficio");
    // ogni riga della tabella è nel file, con classe e valore IBCH come scritti
    for (const s of J.stazioni) { const r = txt.split("\n").find(x => x.startsWith(s.stazione + " ")); expect(r, s.stazione).toBeTruthy(); expect(r).toMatch(new RegExp(`\\s${s.ibch}\\s+${s.classe}\\s*$`)); }
    const n = {}; J.stazioni.forEach(s => n[s.classe] = (n[s.classe] || 0) + 1);
    expect(n).toEqual({ "molto buono": 2, buono: 22, medio: 13, mediocre: 5 });
    // stazioni legate al fiume con il nome della tabella; senza un corso d'acqua con quel nome nessun legame
    const S = Object.fromEntries(J.stazioni.map(s => [s.stazione, s]));
    expect(S["MOCA 25"].acqua).toMatch(/^Ticino/);
    expect(S["MOCA 31"].acqua).toBe("Brenno del Lucomagno");
    expect(S["MOCA_42"].acqua).toBe("Verzasca");
    expect(S["MOCA 2"].gid).toBeNull(); // Roncaglia: non c'è nei dati swissTLM3D, non va alla Faloppia vicina
    expect(J.stazioni.filter(s => s.gid).length).toBe(39);
  });

  test("criteri e colori sono nei file di dati (scelte di DaDo)", () => {
    const C = JSON.parse(fs.readFileSync(dati("ibch-moca-criteri.json"), "utf8"));
    expect(C.dislivello_m).toBe(200);
    expect(VA.ibch_moca).toEqual({ "molto buono": "vs", buono: "v", medio: "g", mediocre: "a", cattivo: "r" });
    expect(VA.interni).toEqual(["b"]);
    expect(VA.colori_giornata).toEqual({ vs: "vs", a: "a" });
    const P = JSON.parse(fs.readFileSync(dati("pesi-giornata.json"), "utf8")).parametri.b;
    expect(P.peso).toBe(1);
    expect(P.percentuale).toEqual({ vs: null, v: null, g: null, a: null, r: null });
  });

  // Il parametro non si vede: si controlla dal pesce della giornata, dando alla classe «buono» un colore diverso dal verde.
  const ARANCIO = "rgb(240, 127, 26)", VERDE = "rgb(46, 158, 91)", VSCURO = "rgb(27, 107, 58)";
  // Gli altri parametri tutti verdi, così il colore della giornata dipende solo dalla qualità biologica.
  const V = o => Object.fromEntries(Object.keys(o).map(k => [k, "v"]));
  const BASE = { ...VA, pericolo_piena: V(VA.pericolo_piena), torbidita: V(VA.torbidita), deflussi: V(VA.deflussi), temperatura: V(VA.temperatura), periodi: V(VA.periodi), zone: V(VA.zone), ibch: { ...VA.ibch, margine: "v", fuori_mosca: "v" } };
  const buono = (c, extra) => ({ ...BASE, ibch_moca: { ...VA.ibch_moca, buono: c }, ...extra });

  test("Ticino a 218 m: con i colori di DaDo (buono = verde) la giornata resta «Favorevole» e il parametro non compare da nessuna parte", async ({ page }) => {
    const { errors } = await ticino(page, BASE);
    await expect(page.locator("#gtit")).toHaveText("Favorevole");
    await expect(page.locator("#gfish")).toHaveCSS("fill", VERDE);
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpl li")).toHaveCount(5);
    await expect(page.locator("#gpop")).not.toContainText("biologica");
    await expect(page.locator("#gmot")).not.toContainText("biologica");
    await expect(page.locator("#bval")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("vale la stazione del Ticino a Claro (214 m, buono): se buono fosse arancione, pesce arancione senza motivo a schermo", async ({ page }) => {
    const { errors } = await ticino(page, buono("a"));
    await expect(page.locator("#gfish")).toHaveCSS("fill", ARANCIO);
    await expect(page.locator("#gmot li")).toHaveCount(0);
    await page.locator("#gbtn").click();
    await expect(page.locator("#gpl li")).toHaveCount(5);
    expect(errors).toEqual([]);
  });

  test("con colori_giornata l'arancione può contare come rosso", async ({ page }) => {
    await ticino(page, buono("a", { colori_giornata: { vs: "vs", a: "r" } }));
    await expect(page.locator("#gtit")).toHaveText("Molto sfavorevole");
  });

  test("verde scuro conta meno del verde; se è il colore peggiore il pesce è verde scuro", async ({ page }) => {
    await ticino(page, buono("vs"));
    await expect(page.locator("#gfish")).toHaveCSS("fill", VERDE); // gli altri parametri sono verdi: vale il verde
    const SOLO = { ...buono("vs"), pericolo_piena: {}, torbidita: {}, deflussi: {}, temperatura: {}, periodi: {}, zone: {}, ibch: {} }; // altri senza giudizio
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await ticino(page, SOLO);
    await expect(page.locator("#gfish")).toHaveCSS("fill", VSCURO);
  });

  test("oltre il dislivello scelto la stazione non vale: nessun giudizio, la giornata resta verde", async ({ page }) => {
    await ticino(page, buono("a"), { formato: 1, dislivello_m: 2 }); // Claro è 4 m più in basso, Riazzino 21 m
    await expect(page.locator("#gfish")).toHaveCSS("fill", VERDE);
  });

  test("senza il file della tabella il parametro non dà giudizio e la pagina funziona", async ({ page }) => {
    await page.route("**/data/ibch-moca.json", r => r.fulfill({ status: 404, body: "" }));
    const { errors } = await ticino(page, buono("a"));
    await expect(page.locator("#gfish")).toHaveCSS("fill", VERDE);
    expect(errors).toEqual([]);
  });

  test("la fonte è in «Da dove arrivano i dati» con la citazione e il link dell'ufficio", async ({ page }) => {
    await open(page);
    const f = page.locator("details.fon", { hasText: "Qualità biologica dei corsi d'acqua" });
    await expect(f).toHaveCount(1);
    await expect(f).toContainText("Campagna finanziata dall'Ufficio della protezione delle acque e dell'approvvigionamento idrico.", { useInnerText: false });
    await expect(f.locator("a")).toHaveAttribute("href", "https://www4.ti.ch/dt/da/spaas/upaai/ufficio");
  });
});

test.describe("Titoli del pesce della giornata per cinque colori (0.92.0)", () => {
  const scegli = async (page, n) => { await page.locator("#tr .lnk", { hasText: n }).click(); await expect(page.locator("#msg")).toContainText(n); };
  // Titoli dati da DaDo il 22.12.2026: verde scuro molto favorevole, verde favorevole, giallo neutro, arancione sfavorevole, rosso molto sfavorevole.
  test("ogni colore ha il suo titolo", async ({ page }) => {
    await open(page);
    await scegli(page, "Moesa");
    for (const [c, t] of [["vs", "Molto favorevole"], ["v", "Favorevole"], ["g", "Neutro"], ["a", "Sfavorevole"], ["r", "Molto sfavorevole"]]) {
      await page.evaluate(c => giornata({ h: { c, t: "x" }, l: { c: "n", t: "x" }, p: { c: "n", t: "x" }, z: { c: "n", t: "x" }, q: { c: "n", t: "x" } }), c);
      await expect(page.locator("#gtit")).toHaveText(t);
    }
  });
});

test.describe("Avviso rosso dei divieti per il pesce cercato (0.93.0)", () => {
  // Richiesta di DaDo del 22.12.2026: cercando un pesce, se nel giorno scelto ci sono divieti (zone di protezione o chiusura
  // del pesce) compare sopra laghi e fiumi un avviso rosso; nei laghi anche gli altri pesci in divieto nello stesso periodo.
  const fs = require("fs"), path = require("path");
  async function locarno(page, giorno, pesce) {
    await page.clock.setFixedTime(new Date("2026-12-10T10:00:00"));
    const r = await open(page, { periodi: "reale", tlm: fs.readFileSync(path.join(__dirname, "..", "data", "acque-ti.json"), "utf8") });
    await page.locator("summary", { hasText: "Inserisci coordinate" }).click();
    await page.locator("#lat").fill("46.17"); await page.locator("#lon").fill("8.79");
    await page.locator("#setc").click();
    await expect(page.locator("#wst")).toContainText(/fiumi entro/);
    if (giorno) await page.locator("#giorno").fill(giorno);
    await expect(page.locator("#specie")).toBeEnabled();
    if (pesce) await page.locator("#specie").selectOption(pesce);
    return r;
  }

  test("trota in dicembre: il lago dice il divieto della trota e gli altri pesci in divieto; i fiumi chiusi con il periodo di apertura", async ({ page }) => {
    const { errors } = await locarno(page, null, "Trota");
    const l = page.locator("#dvl"), f = page.locator("#dvf");
    await expect(l).toBeVisible();
    await expect(l.locator(".dvt")).toHaveText("Divieti oggi (pesce cercato: trota)");
    await expect(l).toContainText("Lago Maggiore: trota (dal 26 settembre al 20 dicembre) in divieto. In divieto anche: salmerino (dal 15 novembre al 24 gennaio), coregone lavarello (dal 1° novembre al 31 gennaio), coregone bondella (dal 1° novembre al 31 gennaio).");
    await expect(l).toContainText("Laghi chiusi oggi:");
    await expect(f).toBeVisible();
    await expect(f).toContainText("Tresa: trota (dal 30 settembre al 15 marzo) in divieto.");
    await expect(f).toContainText(/Fiumi chiusi oggi: .*Pesca aperta: dal 15 marzo all’ultima domenica di settembre/);
    // l'avviso sta sopra i titoli di laghi e fiumi, fuori dagli elenchi che si aprono e chiudono
    expect((await l.boundingBox()).y).toBeLessThan((await page.locator("#tltog").boundingBox()).y);
    expect((await f.boundingBox()).y).toBeLessThan((await page.locator("#trtog").boundingBox()).y);
    expect(errors).toEqual([]);
  });

  test("nei laghi anche un pesce non in divieto mostra gli altri pesci in divieto", async ({ page }) => {
    await locarno(page, null, "Luccio");
    await expect(page.locator("#dvl")).toContainText("Lago Maggiore: luccio non in divieto. In divieto: trota (dal 26 settembre al 20 dicembre), salmerino (dal 15 novembre al 24 gennaio)");
  });

  test("in estate: zone di protezione nel raggio, e l'ultimo giorno di un divieto dei laghi fino alle ore 12.00", async ({ page }) => {
    await locarno(page, "2027-06-15", "Trota");
    await expect(page.locator("#dvl")).toContainText("agone (dal 15 maggio al 15 giugno, fino alle ore 12.00)");
    await expect(page.locator("#dvl")).toContainText("Zone di protezione con pesca vietata nel raggio: Lago Maggiore (1)");
    await expect(page.locator("#dvf")).toContainText(/Zone di protezione con pesca vietata nel raggio: .*Ticino \(3\)/);
    await expect(page.locator("#dvf")).not.toContainText("Fiumi chiusi");
  });

  test("senza un pesce scelto non c'è nessun avviso; tornando a «Tutti i pesci» sparisce", async ({ page }) => {
    await locarno(page, null, null);
    await expect(page.locator("#dvl")).toBeHidden(); await expect(page.locator("#dvf")).toBeHidden();
    await page.locator("#specie").selectOption("Trota");
    await expect(page.locator("#dvl")).toBeVisible();
    await page.locator("#specie").selectOption("");
    await expect(page.locator("#dvl")).toBeHidden(); await expect(page.locator("#dvf")).toBeHidden();
  });

  for (const [w, sch] of [[360, "light"], [360, "dark"], [1200, "light"]]) {
    test(`a ${w}px in tema ${sch === "dark" ? "scuro" : "chiaro"}: niente scorrimento orizzontale, testo di almeno 16 px, bordo rosso`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 }); await page.emulateMedia({ colorScheme: sch });
      await locarno(page, null, "Trota");
      const l = page.locator("#dvl");
      await expect(l).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      expect(parseFloat(await l.locator("li").first().evaluate(n => getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
      await expect(l).toHaveCSS("border-left-color", "rgb(232, 62, 40)");
    });
  }
});
