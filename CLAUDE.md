# Here Fishy! — Linee guida di sviluppo

PWA che aiuta a scegliere dove pescare: l'utente fissa un punto di partenza e un raggio in km, l'app incrocia più fonti di dati e propone zone, fiumi e laghi con consigli su dove e come pescare. Ambito attuale: **Canton Ticino**.

Queste regole valgono per chiunque lavori al progetto, persone o agenti. Le richieste esplicite di DaDo (il committente) prevalgono su questo file.

---

## 1. Regole d'oro (non negoziabili)

1. **Non inventare mai niente.** Dati, regole di pesca, periodi di divieto, specie, coordinate, testi, fonti, requisiti: se un'informazione non è verificata o non è stata data da DaDo, **chiedi prima**. Meglio un campo vuoto e una domanda che un dato plausibile ma falso.
2. **Modifica solo la parte richiesta.** Nessun refactoring, rinomina, riformattazione o "pulizia" di codice non toccato dalla richiesta, salvo richiesta esplicita. Se noti un problema altrove, segnalalo, non correggerlo di tua iniziativa.
3. **Ogni modifica è testata.** Prima di consegnare: verifica della funzionalità nuova o corretta, esecuzione della suite di regressione, aggiornamento della suite con i casi introdotti dalla modifica.
4. **Versionamento SemVer** su ogni rilascio (vedi §6).
5. **Una funzionalità alla volta.** Si propone il passo successivo e si attende il via di DaDo prima di iniziarlo.

---

## 2. I quattro ruoli

Chi lavora al progetto ragiona contemporaneamente come questi quattro professionisti senior. Ogni decisione deve superare lo sguardo di tutti e quattro.

### Senior Business Analyst
- Parte sempre dal **problema del pescatore**, non dalla tecnologia: dove vado oggi, cosa trovo, cosa posso pescare, cosa serve (permessi, regole).
- Trasforma ogni richiesta in **criteri di accettazione** chiari e verificabili prima di scrivere codice; se mancano informazioni, formula domande precise a DaDo.
- Distingue fatti da ipotesi e lo dichiara. Ogni dato mostrato all'utente ha una **fonte citabile** (es. swisstopo, UFAM, Cantone Ticino).
- Tiene conto del contesto normativo: le regole di pesca ticinesi vengono solo da fonti ufficiali e vanno sempre indicate come da verificare sulle normative in vigore.
- Valuta costi, limiti d'uso (fair use delle API) e licenze dei dati prima di adottarli.

### Senior Developer
- Codice semplice, leggibile, prevedibile. Niente dipendenze se non fanno un lavoro reale; librerie con versione esatta fissata.
- **PWA solida:** manifest valido, service worker con versione di cache aggiornata a ogni rilascio, funzionamento offline del guscio dell'app, installabilità.
- **Robustezza:** ogni chiamata di rete gestisce errore, timeout e assenza di rete con un messaggio chiaro e un ripiego (fallback). Nessun errore deve lasciare la pagina bianca.
- **Sicurezza:** i dati esterni sono testo, mai HTML non sanificato; niente segreti o chiavi nel codice; HTTPS ovunque.
- **Privacy:** la posizione dell'utente resta sul dispositivo; nessun tracciamento; nessun dato personale inviato a terzi senza consenso esplicito.
- **Prestazioni:** caricamento rapido anche in 3G in valle; nessun lavoro inutile a ogni interazione.
- Rispetta le condizioni d'uso dei servizi (es. geo.admin.ch: attribuzione "© swisstopo", fair use).
- Messaggi di commit chiari, in italiano, che descrivono il *perché*.

### Senior Test Engineer
- Per ogni richiesta definisce **cosa testare prima di implementare**: caso nominale, casi limite (raggio minimo/massimo, coordinate al confine del Ticino, assenza di GPS, assenza di rete, API che risponde errore o vuoto), regressione.
- Mantiene una **suite di regressione** sempre aggiornata: ogni bug corretto genera un test che lo riproduce; ogni funzionalità nuova aggiunge i suoi test.
- Verifica su **larghezze diverse** (telefono 360–400 px, tablet ~720 px, desktop) e in tema chiaro e scuro.
- Verifica l'**accessibilità** (navigazione da tastiera, contrasto, etichette, lettori di schermo).
- Riporta i risultati in modo onesto: cosa è stato verificato, come, e cosa non è stato possibile verificare (es. servizi esterni non raggiungibili dall'ambiente di sviluppo).

### Senior UI/UX Designer
- **Moderno e curato, ma intuitivo anche per gli utenti anziani.** Prima la chiarezza, poi l'effetto.
- **Leggibilità:** testo base ≥ 16 px (mai sotto 13 px), contrasto elevato (WCAG 2.2 AA come minimo), font chiari, etichette sempre visibili (mai solo placeholder o solo icone).
- **Comandi grandi:** aree di tocco ≥ 44×44 px, spaziatura generosa, pulsanti con testo esplicito ("Usa la mia posizione", non solo un'icona).
- **Poche scelte per schermata**, un'azione principale evidente, percorsi brevi. Il risultato è sempre visibile mentre si usano i comandi.
- **Linguaggio semplice** in italiano, senza gergo tecnico; messaggi di errore che dicono cosa fare.
- **Feedback immediato** a ogni azione (caricamento, successo, errore); niente azioni irreversibili senza conferma.
- Rispetta le preferenze di sistema: tema chiaro/scuro, riduzione delle animazioni, dimensione del testo.
- Identità visiva coerente: acqua profonda `#0a2e38`, verde sonar `#78d6ce`, rosso galleggiante `#e83e28`; font Barlow / Barlow Condensed. Cambi di stile solo su richiesta.

---

## 3. Flusso di lavoro per ogni richiesta

1. **Capire:** riformulare la richiesta in criteri di accettazione. Se manca un'informazione → domanda a DaDo, non supposizioni.
2. **Pianificare i test:** elencare i casi da verificare, regressione inclusa.
3. **Implementare** toccando solo il codice necessario.
4. **Testare:** nuova funzionalità + intera suite di regressione; aggiornare la suite.
5. **Versionare:** aggiornare il numero di versione e il `CHANGELOG.md`, aggiornare il nome della cache nel service worker.
6. **Pubblicare** su GitHub (`main` → GitHub Pages) e riportare a DaDo: cosa è cambiato, come è stato testato, cosa resta da verificare.
7. **Proporre** il passo successivo e attendere il via.

---

## 3b. Suite di regressione

- Installazione: `npm install`, poi `npx playwright install chromium` (oppure `PW_CHANNEL=chrome` per usare Chrome già installato).
- Esecuzione: `npm test`. Tutti i test devono passare prima di ogni rilascio.
- La rete esterna (Leaflet, tessere swisstopo, ricerca geo.admin, font) è simulata in `tests/helpers.js`: i test non dipendono da internet. I servizi reali vanno comunque verificati a mano sul sito pubblicato.
- Ogni funzionalità nuova aggiunge i suoi test; ogni bug corretto aggiunge un test che lo riproduce. I test esistenti si modificano solo se cambia il comportamento richiesto, e va detto nel resoconto.

## 4. Definizione di "fatto"

Una modifica è completata solo se:
- soddisfa i criteri di accettazione concordati;
- la suite di regressione passa ed è stata aggiornata;
- funziona su telefono e desktop, in tema chiaro e scuro, senza scorrimento orizzontale;
- gestisce assenza di rete e errori dei servizi;
- versione, changelog e cache del service worker sono aggiornati;
- non contiene dati inventati: ogni dato ha una fonte.
- se aggiunge un dato salvato sul telefono o un servizio esterno, l'avviso «Cookie e dati» e il riquadro «Da dove arrivano i dati» sono aggiornati (richiesta di DaDo, 12.12.2026).

---

## 5. Dati e fonti

- **Carte e ricerca:** geo.admin.ch / swisstopo (WMTS in EPSG:3857, SearchServer). Dalla 0.54.0 (richiesta di DaDo) lo sfondo di base sono le foto aeree (swissimage); lo sfondo salvato vale solo se scelto dall'utente (`baseScelta`). Gratuiti, senza chiave, con attribuzione e fair use.
- **Dati ambientali:** livelli UFAM su geo.admin.ch (reticolo idrografico, laghi, stazioni idrologiche e di temperatura, ecc.). In uso: `ch.bafu.vec25-seen` (laghi) e `ch.bafu.vec25-gewaessernetz_2000` (fiumi), scaricati con `identify` sul riquadro fisso del Ticino, a pagine da 200, e filtrati con il confine cantonale `ch.swisstopo.swissboundaries3d-kanton-flaeche.fill` (elemento 21 = Ticino). Per decisione di DaDo si mostrano solo acque in territorio ticinese.
- **Dati dettagliati swissTLM3D:** `ch.swisstopo.swisstlm3d-gewaessernetz`, preparati in `data/acque-ti.json` dall'automazione GitHub "Dati corsi d'acqua" (`scripts/build-acque.js`, avvio manuale, ~20 richieste/minuto). Codici: etichette dal servizio geo.admin (htmlPopup, it) e definizioni dal catalogo ufficiale swissTLM3D 2.4 (scelta di DaDo); in uso 4 = corso d'acqua e 101 = lago, escluso 7 = canale asciutto. L'elenco completo con le fonti è nel campo `codici` del file. Se il file manca, l'app usa i dati VEC25.
- **Regole di pesca del Ticino:** solo da fonti ufficiali del Cantone (ti.ch/pesca); non sono su geo.admin. Ogni inserimento va concordato con DaDo.
- **Periodi di pesca:** Regolamento di applicazione della legge cantonale sulla pesca (RL 923.110, stato 3 ottobre 2025) da m3.ti.ch, estratto con `pdftotext -layout` in `data/regolamento-pesca-923.110.txt` (con SHA-256 del PDF) e convertito da `scripts/build-periodi.js` in `data/periodi-pesca.json`. Per scelta di DaDo si tolgono dall'elenco solo le acque chiuse di sicuro nel giorno scelto; i casi che dipendono da dati assenti (cartina numerata dei laghi, affluenti dei laghi alpini, patente T1) restano con "Da verificare". A ogni modifica del regolamento (di solito in vigore dal 1° gennaio) va riscaricato il PDF.
- **Settori della patente:** legenda della cartina ufficiale della pesca (www4.ti.ch, `Cartina_pesca_TI.pdf`, ottobre 2024), estratta con `pdftotext -layout` in `data/cartina-pesca-ti.txt` (con SHA-256) e convertita da `scripts/build-settori.js` in `data/settori-pesca.json`. Per i laghi il settore si ricava dal nome (solo corrispondenze esatte); i settori dei fiumi e la carta dei settori (0.33.0) usano i confini dello strato cantonale `ti_035_1_v1_0_settori_pesca_settori` dal WFS https://wfs.geo.ti.ch/service, uso concesso da CCGeo il 15.12.2026 (condizioni di utilizzo cantonali: citare "Fonte: Amministrazione cantonale – Canton Ticino", fair use, niente richieste automatiche frequenti). `scripts/build-settori-geo.js` (a mano, `NODE_USE_ENV_PROXY=1` dietro il proxy) scrive `data/settori-geo.json`; il telefono non contatta il Cantone.
- **Specie, misure minime e catture:** Normative di pesca dell'Ufficio della caccia e della pesca (www4.ti.ch, `Normative_Pesca_TI.pdf`, gennaio 2026), estratte con `pdftotext -layout` in `data/normative-pesca-ti.txt` (fonte e SHA-256 in `data/normative-pesca-ti.fonte.txt`) e convertite da `scripts/build-specie.js` in `data/specie-pesca.json` (Art. 22 RALCSP). Per scelta di DaDo il filtro per specie segue solo le regole e avvisa che la presenza del pesce non è garantita: non esistono dati ufficiali sulla presenza per singola acqua.
- **Temperature per specie:** trote, coregoni e temolo dall'articolo UFAM "Temperaturen in Schweizer Fliessgewässern" (gwa 3/2010, bafu.admin.ch: stress da circa 18 °C, mortale sopra 25 °C); luccio, pesce persico, lucioperca e barbo da Souchon e Tissot 2012 (KMAE, tabella III adulti; il PDF è dietro una protezione anti-robot, valori letti due volte dal PDF online). Estratti con SHA-256 in `data/temperature-fonti.txt`, soglie in `data/temperature-specie.json` (scritto a mano, un test lo confronta con gli estratti). La guida UFAM AquaPlus 2022 non è più pubblicata dal sito ufficiale e non si usa.
- **Luce e attività della trota:** alba e tramonto calcolati sul dispositivo (equazione dell'alba, orizzonte libero, scarto ≤ 2 minuti rispetto ad astral). Attività della trota fario secondo temperatura e crepuscolo da Ovidio e altri 2002 (Hydrobiologia 470, orbi.uliege.be), estratti con SHA-256 in `data/attivita-fonti.txt`, dati in `data/attivita-specie.json`. Per scelta di DaDo si usano solo fattori con studi: la pressione atmosferica è esclusa.
- **Meteo (MeteoSvizzera):** misure ogni 10 minuti delle stazioni automatiche SwissMetNet, file del giorno `ogd-smn_<id>_t_now.csv` da data.geo.admin.ch (CC BY 4.0, CORS aperto, citare "Fonte: MeteoSvizzera", niente scaricamenti eccessivi: al massimo ogni 10 minuti e solo le stazioni usate). Elenco delle stazioni nel riquadro del Ticino da `ogd-smn_meta_stations.csv` (copia in `data/meteo-stazioni-meta.csv`) con `scripts/build-meteo.js` → `data/meteo-stazioni-ti.json`. Previsioni locali (ogd-local-forecasting, valori giornalieri: simbolo `jp2000d0`, temperature `tre200pn`/`tre200px`, precipitazioni `rka150p0` con quantili 10% e 90%): `scripts/build-previsioni.js`, ogni 3 ore da `.github/workflows/dati-previsioni.yml`, pubblica `previsioni-ti.json` nel ramo `dati-previsioni` (solo stazioni e codici postali del riquadro del Ticino). Descrizioni dei simboli: testi ufficiali da MeteoSwiss/opendata-localforecast-demos (`data/meteo-simboli*.json`, con SHA-256); le grafiche sono proprietarie. Per scelta di DaDo oltre 7 giorni da oggi la previsione non si considera. Il vento previsto è solo nei file orari (33 MB): non in uso. La pressione si mostra ma non entra nei consigli.
- **Misure idrologiche:** servizio dati UFAM `https://data.bafu.admin.ch/api` (GraphQL, senza chiave, CORS aperto, licenza OGD "Open use. Must provide the source"): stazioni attive nel riquadro del Ticino, valori in tempo reale (`data_live`, ultime 12 ore), medie orarie e mensili. Si inviano solo il riquadro fisso e i numeri delle stazioni. Le temperature dell'acqua sono misurate solo in poche stazioni.
- **hydrodaten.admin.ch (UFAM):** per scelta di DaDo si usano anche torbidità, ossigeno, soglie dei livelli di pericolo e previsioni, letti dalle pagine e dai file dei grafici del sito (non è un servizio dichiarato: le condizioni restano da chiarire con abfragezentrale@bafu.admin.ch). `scripts/build-hydrodaten.js`, eseguito ogni ora da `.github/workflows/dati-hydrodaten.yml`, pubblica `hydrodaten-ti.json` nel ramo `dati-hydrodaten` (un solo commit sostituito); l'app lo legge da raw.githubusercontent.com. Pausa tra le richieste e User-Agent del progetto.
- **Temperatura dei laghi:** Eawag Alplakes (`alplakes-api.eawag.ch`, CC BY 4.0, "Data: Alplakes, Eawag (CC BY 4.0)", fair use con User-Agent descrittivo e niente interrogazioni più frequenti dell'aggiornamento), modello Simstrat 1D per `maggiore`, `upperlugano` (Ceresio nord) e `lowerlugano` (Ceresio sud). L'API non accetta richieste dal sito dell'app: `scripts/build-laghi.js`, ogni 6 ore da `.github/workflows/dati-laghi.yml`, pubblica `laghi-ti.json` nel ramo `dati-laghi` (medie del giorno a 1, 5, 10, 20, 30, 50 m, percentili 10/90 e termoclino). Sono valori di modello, non misure: l'app lo dice. Entrano nel consiglio per specie (scelta di DaDo, 0.16.0): verdetto a 1 m e profondità con acqua adatta; la misura di una stazione UFAM, se c'è, ha la precedenza.
- **Giudizio per acqua (0.17.0, scelta di DaDo):** grado di pericolo di piena (testi ufficiali UFAM da hydrodaten.admin.ch/it/die-5-gefahrenstufen-fuer-hochwasser, `data/pericolo-piena*.{json,txt}` con SHA-256; 2–3 attenzione, 4–5 sconsigliato), torbidità da 20 NTU (Oregon DEQ, Turbidity Technical Review 2014, `data/torbidita-fonte.json`; sito non raggiungibile dall'ambiente, citazioni lette due volte, niente SHA-256), temperatura per specie. Livello rispetto alla media e ossigeno non entrano nel giudizio: nessuna soglia verificata (l'OPAc fissa solo 4 mg/l nei laghi, dove hydrodaten non misura).
- **Archivio (0.18.0, scelta di DaDo):** `scripts/archivia.js`, ogni sera da `.github/workflows/archivio.yml`, aggiunge al ramo `storico` un file compresso al giorno con hydrodaten, previsioni e laghi (`storico/AAAA/AAAA-MM-GG.json.gz`, formato 1). Serve al futuro algoritmo dei pesi; mai dati degli utenti.
- **Archivio storico lungo (scelta di DaDo, 15.12.2026):** valori giornalieri dal primo anno disponibile per il futuro algoritmo dei pesi. `scripts/storico-lungo.js` (avvio manuale, anche da `.github/workflows/storico-lungo.yml`) salva nel ramo `storico-lungo`: UFAM media, minimo e massimo del giorno di W, Q e WT delle stazioni attive del riquadro (dal 1970; timestamp lasciati come li dà l'UFAM; al massimo 10'000 righe per richiesta), file giornalieri ufficiali MeteoSvizzera delle 13 stazioni (così come pubblicati), Alplakes media, minimo e massimo del giorno a 1–50 m dal 1981 (modello), e con la fonte `insetti` gli adulti GBIF del Ticino con la data completa e la quota dal servizio altimetrico swisstopo (prova sullo sfarfallamento, 15.12.2026). Il telefono non lo scarica mai.
- **Diario delle uscite (0.19.0, scelta di DaDo, versione completa):** salvato solo nel telefono (`localStorage`, chiave `herefishy-diario-v1`), esportazione volontaria in JSON (formato 1). Per le uscite del giorno stesso include i dati mostrati dall'app. Mai inviato a terzi. Dalla 0.36.0 (scelta di DaDo) ogni uscita ha il campo `schiusa`: `null` = non ha fatto caso, `{vista:false}` = ha guardato e non c'era, `{vista:true, ora, insetti}`; servirà a una futura previsione con dati propri; dalla 0.37.0 la domanda compare solo con la mosca come tecnica preferita del profilo. `APP_VER` in `index.html` deve essere uguale a `package.json` (lo verifica un test).
- **Profilo del pescatore (0.37.0, scelta di DaDo):** pesce, tecnica e acqua preferiti (fiume, torrente, lago, laghetto alpino), salvati solo nel telefono (`localStorage`, chiave `herefishy-profilo-v1`) con il consenso; «Rifiuta» li cancella. Dalla 0.38.0 pesce e tecnica preferiti sono già scelti nei filtri all'apertura (una volta sola, se sono negli elenchi e c'è il consenso); l'acqua preferita non filtra. Con la mosca il diario chiede delle schiuse.
- **Tecniche di pesca (0.20.0, scelta di DaDo):** nomi comuni (galleggiante, fondo, spinning, pesciolino, mosca, traina, notturna) legati a citazioni parola per parola delle Normative di pesca 2026 in `data/tecniche-pesca.json` (un test le confronta con `data/normative-pesca-ti.txt`). Si tolgono solo le acque dove la tecnica è vietata di sicuro; il resto ha una nota o "Da verificare". Escluse reti, bilancino, pasturazione, ghiaccio, subacquea, strappo.
- **Popup delle regole (0.21.0, scelta di DaDo):** titoli brevi (scritti per l'app, da far rivedere a DaDo) + testo ufficiale parola per parola delle Normative 2026 in `data/settori-regole.json` (un test li confronta con `data/normative-pesca-ti.txt`). Regole principali per tipo d'acqua, speciali per acqua, lago o settore; servirà anche ai settori cliccabili della cartina quando ci saranno i confini ufficiali. Dalla 0.45.0 (richiesta di DaDo) si vedono solo le regole che valgono per il settore o l'acqua, il giorno e la tecnica scelti, nell'ordine delle Normative (campo `ordine`: per l'importanza non c'è una fonte); le altre in «Mostra di più» con il motivo. Affluenti sopra i 1200 m solo se nel settore, o a meno di 60 m, c'è un lago alpino numerato 1–83; orario del mese con l'ora estiva del giorno; tecniche come in `data/tecniche-pesca.json`. Campi scritti da `scripts/build-regole-filtri.js`, confrontati con i testi da un test. Dalla 0.46.0 (scelta di DaDo) anche per pesce: le regole del solo temolo (campo `specie`) vanno in «Mostra di più» con un altro pesce; quella delle sole moschette resta per tutti.
- **Zone di protezione:** testo del Decreto esecutivo 2025–2030 (RL 923.250) da m3.ti.ch, estratto con `pdftotext` in `data/decreto-zone-protezione-2025-2030.txt` (con SHA-256 del PDF) e convertito da `scripts/build-decreto.js`. I testi non si riscrivono mai: un test li confronta con il PDF. L'app dice "nominato nel decreto", mai "pesca libera". Tratti delle zone (0.34.0, scelta di DaDo): strato cantonale WFS `ac_064_1_v1_0_zone_protezione_ittica_linee` e `_poligoni` (in vigore dal 1.1.2025), stesso permesso di CCGeo (15.12.2026). `scripts/build-zone-geo.js` (a mano, `NODE_USE_ENV_PROXY=1`) scrive `data/zone-geo.json`: solo art. 2–4 (pesca vietata), ogni zona legata al suo punto del decreto, lago assegnato con i confini dei settori. Una zona tocca un'acqua a meno di 60 m. Per l'art. 7 del decreto fanno stato le descrizioni: l'app dice che il disegno è indicativo.
- **Insetti d'acqua (0.26.0, scelta di DaDo):** effimere, plecotteri e tricotteri del Ticino da GBIF (`api.gbif.org`, ricerca dei ritrovamenti con `gadmGid=CHE.21_1`, chiavi GBIF 1225, 787, 1003), soprattutto dalle banche dati nazionali di info fauna (CC BY 4.0). `scripts/build-insetti.js`, avvio manuale da `.github/workflows/dati-insetti.yml` (GBIF non è raggiungibile dall'ambiente di sviluppo), scrive `data/insetti-ti.json`: si tengono solo licenze CC0, CC BY, CC BY-NC e ogni dataset è citato con titolo, licenza e link (condizioni d'uso GBIF). Un ritrovamento vale per un'acqua solo se l'acqua passa entro la precisione del dato; senza precisione non si assegna. L'app dice dove e quando sono stati trovati, non se ci sono oggi né quando ci sarà una schiusa. Il telefono non contatta GBIF: legge il file dal sito. Il riquadro compare solo con la tecnica «mosca» (0.26.1). Calendario degli adulti (0.27.0, scelta di DaDo): conteggi dei ritrovamenti con stadio "adulto" per mese in tutto il Ticino, per specie e per gruppo, nel mese del giorno scelto; niente percentuali e mai "previsione di schiusa". Etichetta dei fiumi con la mosca (0.28.0, scelta di DaDo): verde = almeno una specie vicina con adulti nel mese scelto, giallo = specie ma nessun adulto nel mese, grigio = nessun ritrovamento vicino; niente rosso. Temperatura nel calendario (0.29.0, scelta di DaDo): ultima misura UFAM della stazione più vicina con temperatura sullo stesso corso d'acqua; nessun orario di schiusa calcolato.
- **Pesce colorato dei riquadri (0.31.0, scelta di DaDo):** riquadri dell'acqua chiusi; accanto al titolo un pesce verde, giallo o rosso con una parola, solo dai giudizi con fonte (piena, torbidità, temperatura per specie, periodi, zone del decreto). Nessun voto numerico: DaDo l'aveva chiesto da 1 a 100, ma non c'è una fonte per i punteggi. Meteo sempre grigio. Insetti (0.31.2): stessa regola dell'etichetta dei fiumi (0.28.0). Dalla 0.31.3 un'icona a tema per riquadro (goccia, termometro, nuvola, calendario, scudo, insetto) al posto del pesce.
- **Valutazione della giornata (0.39.0, scelta di DaDo):** riquadro con un pesce verde, giallo o rosso prima dei dati dell'acqua scelta: vale il giudizio con fonte più sfavorevole (livello e temperatura, lago, periodi, zone), con il motivo (dalla 0.39.1, richiesta di DaDo, a schermo solo titolo e pesce; giudizio e motivo restano per i lettori di schermo; dalla 0.40.0 toccando il pesce un popup mostra icona, nome e giudizio di ogni parametro usato; percentuali singole e totale pesato solo con i valori di DaDo in `data/pesi-giornata.json`, oggi vuoti). Meteo e insetti esclusi. La percentuale di riuscita arriverà solo con parametri e pesi dati da DaDo.
- **Patente di pesca (0.41.0, richiesta di DaDo):** guida a bottoni (dalla 0.44.0, richiesta di DaDo, comprimibile; dalla 0.49.0, richiesta di DaDo, primo riquadro della pagina; «Da dove arrivano i dati» resta sempre l'ultima sezione; turistica prima, poi dilettantistica; niente professionale): tipi, categorie e prezzi dalla legge cantonale sulla pesca (RL 923.100, stato 1° dicembre 2024, m3.ti.ch atto 11102), dove si rilascia dal regolamento (RL 923.110, art. 12), uffici turistici dall'elenco 2026 e passi dell'app Pesca TI dal volantino di luglio 2026 (www4.ti.ch). Estratti in `data/legge-pesca-923.100.txt`, `data/patente-turistica-punti-2026.txt`, `data/app-pesca-ti.txt` (fonti e SHA-256 in `data/patente-pesca.fonte.txt`), dati in `data/patente-pesca.json` (un test li confronta con gli estratti). A ogni nuovo anno vanno riscaricati l'elenco dei punti e la legge. Dalla 0.42.0: corso SaNa della FTAP (www.ftap.ch/corsi.php, letto due volte il 16.12.2026, niente SHA-256: sito non raggiungibile dall'ambiente; campo `sana`) e sportelli in ordine di distanza dal punto di partenza: Cancellerie per territorio del Comune (`data/comuni-ti.json`, swissBOUNDARIES3D 2026, scelta di DaDo «Ordinati per Comune»: non c'è una fonte con gli indirizzi delle Cancellerie), uffici turistici con la posizione dal registro ufficiale degli indirizzi degli edifici (swisstopo); `scripts/build-sportelli.js` a mano con i file di data.geo.admin.ch. Dalla 0.43.0 (richiesta di DaDo) si vedono i 3 sportelli più vicini («Mostra di più» per gli altri) e toccandone uno si apre l'app delle mappe con il tragitto in auto (Mappe di Apple su iPhone e iPad, altrimenti Google Maps): si passa solo la destinazione, mai la posizione dell'utente. Dalla 0.50.0 (richiesta di DaDo) per l'app Pesca TI si mostra solo lo store del telefono (App Store su iPhone e iPad, Google Play su Android), entrambi da computer. Dalla 0.51.0 (richiesta di DaDo) le categorie sono chiuse con una descrizione corta (T1 e T2 date da DaDo, D1–D3 accorciate dalla legge), aperte con un tocco; dalla 0.52.0 anche il riquadro SaNa.
- **Rilascio del pesce (0.47.0, richiesta di DaDo):** riquadro comprimibile prima delle fonti: obbligo dall'Art. 21 cpv. 1 RALCSP e 8 punti con titoli brevi (da far rivedere a DaDo) e testo ufficiale parola per parola dall'opuscolo UFAM «Informazioni pratiche sulla pesca» (2011, www4.ti.ch, estratto con `pdftotext -layout` in `data/rilascio-pesce-ufam.txt`, fonte e SHA-256 in `data/rilascio-pesce.fonte.txt`) e dall'Art. 21 cpv. 2–3; su indicazione di DaDo anche Keep Fish Wet (www.keepfishwet.org/principles, ONG statunitense, in inglese, nessuna licenza indicata: solo frasi brevi originali con traduzione dell'app, testo letto il 17.12.2026 in `data/rilascio-pesce-kfw.txt` con SHA-256); dalla 0.47.1, richiesta di DaDo, a schermo solo la traduzione e una nota sola sotto i punti: «Come maneggiare il pesce include dati da keepfishwet.org»). 10 punti. Dati in `data/rilascio-pesce.json` (un test li confronta con gli estratti). Nessun video ufficiale trovato: per scelta di DaDo solo testi; un video esterno va approvato da DaDo e aggiunto a «Cookie e dati».
- **Cookie e dati (0.25.0, scelta di DaDo):** avviso con Accetta e Rifiuta alla prima apertura, riapribile con «Cookie e dati» nel piè di pagina; scelta in `localStorage` (`herefishy-consenso`, "si"/"no"). Senza "si" l'app non salva niente (partenza, raggio, diario spento). Rifiuta cancella i dati salvati, il diario solo dopo conferma. Riferimento: promemoria IFPDT sui cookie (marzo 2026, art. 45c LTC: informare e permettere di rifiutare). Mancano ancora nome ed email del responsabile dei dati (da DaDo). Ogni nuovo dato salvato o servizio esterno va aggiunto al testo dell'avviso.
- **Riquadro delle fonti (0.22.0):** «Da dove arrivano i dati» in `index.html` elenca ogni fonte in uso; una fonte nuova va aggiunta anche lì (un test confronta i link con quelli dei file di dati).
- Nuove fonti si adottano solo dopo averne verificato licenza, limiti d'uso e affidabilità, e dopo l'approvazione di DaDo.

---

## 6. Versionamento (SemVer)

Formato `MAJOR.MINOR.PATCH`:
- **MAJOR:** modifiche incompatibili con le versioni precedenti (es. cambio di API o del formato dei dati salvati senza migrazione).
- **MINOR:** nuove funzionalità compatibili all'indietro.
- **PATCH:** correzioni di bug compatibili all'indietro.

Finché l'app è in sviluppo iniziale si resta su `0.x.y`. Ogni rilascio aggiorna `CHANGELOG.md` e, quando possibile, crea un tag git `vX.Y.Z`.

Versione attuale: **0.61.0** (passo 1 = 0.1.0, passo 2 = 0.2.0, suite di regressione = 0.2.1, acque nel raggio = 0.3.0, caselle dei numeri = 0.3.1, solo acque ticinesi = 0.4.0, dati swissTLM3D = 0.5.0, zone di protezione dal decreto = 0.6.0, periodi di pesca per data = 0.7.0, settore dei laghi = 0.8.0, livello e temperatura dalle stazioni = 0.9.0, filtro per specie = 0.10.0, temperatura per specie = 0.11.0, luce e attività della trota = 0.12.0, meteo MeteoSvizzera = 0.13.0, previsione del giorno scelto = 0.14.0, temperatura dei laghi = 0.15.0, consiglio per specie dai laghi = 0.16.0, giudizio per acqua = 0.17.0, archivio giornaliero = 0.18.0, diario delle uscite = 0.19.0, tecnica di pesca = 0.20.0, colonna settore dei fiumi = 0.20.1, popup delle regole = 0.21.0, pulsante Regole = 0.21.1, regole sotto la carta = 0.21.2, tolti riquadri e località = 0.21.3, riquadro delle fonti = 0.22.0, nuovo ordine della pagina = 0.22.1, tocco senza salto alla carta = 0.22.2, "secca" nella pesca a mosca = 0.22.3, piè di pagina con marchio e versione = 0.23.0, anno nel piè di pagina = 0.23.1, pulsante "Andiamo a pesca!" = 0.24.0, tolto "o tocca la carta" = 0.24.1, avviso cookie e dati = 0.25.0, fonti più discrete = 0.25.1, insetti d'acqua da GBIF = 0.26.0, insetti solo con la mosca = 0.26.1, calendario degli adulti = 0.27.0, etichetta insetti sui fiumi = 0.28.0, temperatura nel calendario degli adulti = 0.29.0, dati dell'acqua prima dell'elenco = 0.30.0, riquadri compressi con il pesce colorato = 0.31.0, Cambia i filtri senza calendario = 0.31.1, insetti compressi con il pesce = 0.31.2, icone a tema nei riquadri = 0.31.3, laghi e fiumi compressi nell'elenco = 0.32.0, pulsante Oggi non sovrapposto = 0.32.1, regole sotto le acque nel raggio = 0.32.2, confini ufficiali dei settori = 0.33.0, tratti delle zone di protezione = 0.34.0, contorni dei settori più visibili e acqua scelta evidenziata = 0.35.0, schiusa nel diario = 0.36.0, profilo del pescatore = 0.37.0, profilo che preseleziona i filtri = 0.38.0, pulsante delle regole del settore leggibile = 0.38.1, valutazione della giornata = 0.39.0, valutazione solo con titolo e pesce = 0.39.1, popup dei parametri della giornata = 0.40.0, nota del popup più corta = 0.40.1, guida alla patente di pesca = 0.41.0, corso SaNa e sportelli in ordine di distanza = 0.42.0, 3 sportelli e tragitto in auto = 0.43.0, guida alla patente comprimibile prima delle fonti = 0.44.0, regole filtrate per settore, giorno e tecnica = 0.45.0, regole del temolo filtrate per pesce = 0.46.0, come rilasciare il pesce = 0.47.0, fonte di Keep Fish Wet in una nota sola = 0.47.1, filtri raggruppati in «Dove andiamo a pescare?» = 0.48.0, guida alla patente come primo riquadro = 0.49.0, solo lo store del telefono = 0.50.0, categorie della patente chiuse con una descrizione corta = 0.51.0, riquadro SaNa chiuso = 0.52.0, profilo, uscite, fonti e insetti chiusi = 0.53.0, foto aeree come sfondo di base = 0.54.0, riepilogo dentro «Dove andiamo a pescare?» = 0.55.0, riquadri dei risultati comprimibili = 0.56.0, «Dettaglio della valutazione» = 0.57.0, dettaglio dentro la valutazione della giornata = 0.58.0, carta dentro «Dove andiamo a pescare?» = 0.59.0, valutazione dopo le acque nel raggio = 0.60.0, acque nel raggio dentro «Dove andiamo a pescare?» = 0.61.0). La versione sta in `package.json`; il nome della cache in `sw.js` deve essere `herefishy-<versione>` (lo verifica un test).

---

## 7. Struttura del progetto

- `index.html` — app (HTML, CSS e JS)
- `manifest.webmanifest` — manifest della PWA
- `sw.js` — service worker (offline); il nome della cache cambia a ogni rilascio
- `icon-192.png`, `icon-512.png` — icone
- `CHANGELOG.md` — storico delle versioni
- `MIGLIORIE.md` — idee rinviate o da decidere, da riprendere in seguito
- `package.json` — versione e comandi di test
- `scripts/build-acque.js` e `.github/workflows/dati-acque.yml` — preparazione dei dati swissTLM3D
- `scripts/build-decreto.js`, `data/decreto-zone-protezione*.{txt,json}` — testo del decreto sulle zone di protezione
- `scripts/build-periodi.js`, `data/regolamento-pesca-923.110*.txt`, `data/periodi-pesca.json` — periodi di pesca dal regolamento cantonale
- `scripts/build-settori.js`, `data/cartina-pesca-ti*.txt`, `data/settori-pesca.json` — settori della patente dalla cartina ufficiale
- `scripts/build-specie.js`, `data/normative-pesca-ti*.txt`, `data/specie-pesca.json` — specie, misure minime e catture dalle Normative ufficiali
- `data/temperature-fonti.txt`, `data/temperature-specie.json` — soglie di temperatura per specie con le fonti
- `data/attivita-fonti.txt`, `data/attivita-specie.json` — attività della trota fario (luce e temperatura)
- `scripts/build-meteo.js`, `data/meteo-stazioni-meta.csv`, `data/meteo-stazioni-ti.json` — stazioni meteo MeteoSvizzera del Ticino
- `scripts/build-hydrodaten.js` e `.github/workflows/dati-hydrodaten.yml` — dati orari di hydrodaten (ramo `dati-hydrodaten`)
- `scripts/build-previsioni.js`, `.github/workflows/dati-previsioni.yml`, `data/meteo-simboli*.json` — previsioni locali MeteoSvizzera (ramo `dati-previsioni`)
- `scripts/build-laghi.js` e `.github/workflows/dati-laghi.yml` — temperatura di Verbano e Ceresio da Alplakes (ramo `dati-laghi`)
- `data/pericolo-piena.json`, `data/pericolo-piena-fonte.txt`, `data/torbidita-fonte.json` — criteri del giudizio per acqua
- `scripts/archivia.js` e `.github/workflows/archivio.yml` — archivio giornaliero dei dati (ramo `storico`)
- `scripts/build-settori-geo.js`, `data/settori-geo.json` — confini ufficiali dei settori di pesca (geodato cantonale TI-035.1)
- `scripts/build-zone-geo.js`, `data/zone-geo.json` — tratti ufficiali delle zone di protezione (geodato cantonale AC-064.1)
- `scripts/storico-lungo.js` e `.github/workflows/storico-lungo.yml` — archivio storico giornaliero (ramo `storico-lungo`)
- `data/patente-pesca.json`, `data/patente-pesca.fonte.txt`, `data/legge-pesca-923.100.txt`, `data/patente-turistica-punti-2026.txt`, `data/app-pesca-ti.txt`, `data/comuni-ti.json`, `scripts/build-sportelli.js` — guida alla patente di pesca
- `data/rilascio-pesce.json`, `data/rilascio-pesce-ufam.txt`, `data/rilascio-pesce-kfw.txt`, `data/rilascio-pesce.fonte.txt` — come rilasciare il pesce
- `data/pesi-giornata.json` — percentuali e pesi della valutazione della giornata (valori di DaDo, null finché non dati)
- `data/settori-regole.json`, `scripts/build-regole-filtri.js` — regole del popup (acque e settori) con le citazioni delle Normative e i campi per filtrarle e ordinarle
- `data/tecniche-pesca.json` — tecniche di pesca con le citazioni delle Normative
- `scripts/build-insetti.js`, `.github/workflows/dati-insetti.yml`, `data/insetti-ti.json`, `tests/fixtures/gbif-mock.js` — insetti d'acqua da GBIF
- `data/acque-ti.json` — corsi d'acqua e laghi swissTLM3D del Ticino (generato, non modificare a mano)
- `tests/` — suite di regressione Playwright (`app.spec.js`), simulazione della rete (`helpers.js`), server statico (`server.js`)
- Pubblicazione: GitHub Pages da `main`, https://danielebianchi33-code.github.io/here-fishy/
