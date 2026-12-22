# Changelog

Formato basato su [Keep a Changelog](https://keepachangelog.com/it/1.1.0/), versioni secondo [SemVer](https://semver.org/lang/it/).

## [Non rilasciato]
### Strumenti
- File orari MeteoSvizzera nell'archivio storico lungo (richiesta di DaDo, 22.12.2026): la nuova fonte `orario` di `scripts/storico-lungo.js` salva nel ramo `storico-lungo` i file orari ufficiali delle 13 stazioni (historical per decennio e recent, così come pubblicati, CC BY 4.0), per l'andamento della pressione ora per ora (QFE `prestah0`, QFF `pp0qffh0`, QNH `pp0qnhh0`) e degli altri parametri. Si avvia a mano dall'automazione «Archivio storico lungo» con la fonte «orario». Due nuovi test. L'app non cambia: nessuna nuova versione; la pressione resta fuori dai consigli.
- Aggiornamento mensile di insetti e pesci (scelta di DaDo, 20.12.2026): le automazioni «Dati insetti d'acqua» e «Dati pesci» partono da sole il 1° di ogni mese (02:00 e 03:30 UTC) e si possono ancora avviare a mano. Prima di pubblicare riprendono le modifiche arrivate nel frattempo. Nuovo test sulle due pianificazioni. L'app non cambia: nessuna nuova versione.
- Licenze nelle citazioni GBIF (19.12.2026): in raccolte con licenza generale CC BY-NC, come iNaturalist, i singoli ritrovamenti possono essere CC0 o CC BY e restano. Gli script di insetti, pesci e periodo di volo in Svizzera citano ora la licenza dei ritrovamenti usati e, se diversa, quella generale della raccolta (`licenza_dataset`). L'automazione «Dati insetti d'acqua» ha 90 minuti di tempo invece di 30 e prima di pubblicare riprende le modifiche arrivate nel frattempo (come «Dati tragitti»). Test aggiornati: i server GBIF simulati hanno una raccolta CC BY-NC con ritrovamenti CC0 o CC BY; nuovo test sul file reale dei pesci. L'app non cambia: nessuna nuova versione.
- Tag automatici delle versioni (richiesta di DaDo, 19.12.2026): l'automazione «Tag delle versioni» (`scripts/tag-versioni.js`) crea il tag `vX.Y.Z` e la Release di GitHub, con il testo del CHANGELOG, a ogni nuova versione di `package.json` su `main`. Avviata a mano con «tutte», crea anche quelli delle versioni passate: il commit di una versione è il primo in cui `package.json` porta quel numero; passo 1 e passo 2 dal messaggio del commit. L'app non cambia: nessuna nuova versione.
- Archivio storico lungo (scelta di DaDo): `scripts/storico-lungo.js` e l'automazione manuale «Archivio storico lungo» salvano nel ramo `storico-lungo` i valori giornalieri dal primo anno disponibile: UFAM (livello, portata, temperatura dell'acqua: media, minimo, massimo), MeteoSvizzera (file giornalieri ufficiali delle 13 stazioni), Alplakes (temperatura dei laghi a 1–50 m dal 1981). L'app non cambia: nessuna nuova versione.
- Prova sullo sfarfallamento (scelta di DaDo, 15.12.2026): la fonte `insetti` dell'archivio storico lungo salva gli adulti di effimere, plecotteri e tricotteri ritrovati nel Ticino con la data completa (GBIF, stesse licenze ammesse dell'app). L'app non cambia.

## [0.93.0] - 2026-12-22

### Aggiunto
- Avviso rosso dei divieti (richiesta di DaDo, 22.12.2026): con un pesce scelto, sopra «Laghi» e sopra «Fiumi» nelle acque nel raggio compare un riquadro rosso se nel giorno scelto ci sono divieti. Dice:
  - il pesce cercato in divieto nelle tabelle delle specie del regolamento (Verbano, Ceresio, Tresa), con il periodo e l'ora 12.00 del primo o dell'ultimo giorno;
  - nei laghi anche gli altri pesci in divieto nello stesso lago quel giorno, anche se non sono il pesce cercato;
  - le acque chiuse quel giorno dai periodi del regolamento, con il periodo di apertura;
  - le zone di protezione con pesca vietata nel raggio sulle acque dell'elenco.
- Solo dati già usati dall'app; nessuna nuova fonte. Senza pesce scelto l'avviso non c'è.

### Test
- Nuovi test sull'avviso (dicembre e giugno, pesce in divieto e no, senza pesce, 360 px chiaro e scuro, 1200 px). Nessun test esistente cambiato.

## [0.92.0] - 2026-12-22

### Aggiunto
- Qualità biologica dei corsi d'acqua (IBCH) dalla tabella della campagna MOCA 2016-2018 (Monitoraggio qualità biologica dei corsi d'acqua in Ticino – Macrozoobenthos, Tabella 1), ricevuta da DaDo il 22.12.2026. Citazione indicata da DaDo: «Campagna finanziata dall'Ufficio della protezione delle acque e dell'approvvigionamento idrico», con il link alla pagina dell'ufficio, in «Da dove arrivano i dati».
- `scripts/build-ibch-moca.js` legge il testo estratto (`data/ibch-moca-2016-2018.txt`, SHA-256 del PDF in `data/ibch-moca.fonte.txt`), converte le coordinate LV03 con le formule approssimate di swisstopo e lega ogni stazione al corso d'acqua swissTLM3D con il nome della tabella entro 1000 m: 39 stazioni su 42. Non legate: Roncaglia e Vecchio Vedeggio (non ci sono nei dati swissTLM3D) e il Ticino ad Airolo (a quasi 4 km dal Ticino dei dati).
- Parametro interno della valutazione della giornata (scelta di DaDo): conta nel giudizio ma non compare nel dettaglio. Vale la stazione dello stesso fiume con al massimo 200 m di dislivello dal punto più vicino alla partenza (`data/ibch-moca-criteri.json`). Colori per classe in `data/valutazione.json` (`ibch_moca`): molto buono verde scuro, buono verde, medio giallo, mediocre arancione, cattivo rosso; parametri interni in `interni`.
- Pesce della giornata con cinque colori e nuovi titoli (DaDo, 22.12.2026): verde scuro «Molto favorevole», verde «Favorevole», giallo «Neutro», arancione «Sfavorevole», rosso «Molto sfavorevole». Il verde scuro conta meno del verde: il pesce è verde scuro solo se è il colore peggiore. Come conta ogni colore in `colori_giornata` di `data/valutazione.json`.
- `data/pesi-giornata.json`: nuovo parametro `b` con peso 1 e percentuali vuote anche per verde scuro e arancione.

### Test
- Nuovi test sui dati della tabella, sui criteri, sul parametro interno, sul dislivello, sui colori e sui titoli.
- Test cambiati: titoli del pesce della giornata (nuove parole), numero delle fonti (+1), elenco dei parametri dei pesi (+ `b`) e colori ammessi in `data/valutazione.json` (verde scuro e arancione per `ibch_moca` e `colori_giornata`).

## [0.91.0] - 2026-12-21

### Aggiunto
- Con le moschette, come con la mosca (scelta di DaDo, 21.12.2026): il riquadro «Insetti d'acqua», l'etichetta degli insetti sui fiumi e, con le moschette come tecnica preferita del profilo, la domanda del diario sulle schiuse. Le tecniche sono nell'elenco `INS_TEC`.
- Due nuovi test. Nessun test esistente cambiato.

## [0.90.0] - 2026-12-21

### Aggiunto
- Nuova tecnica «Moschette (coregoni)» nel menu, dopo la pesca a mosca (richiesta di DaDo, 21.12.2026). È collegata alle citazioni ufficiali sulle moschette: art. 3 RALCSP (pesca di fondo con moschette vietata dal 15 marzo al 31 maggio nel tratto basso di Ticino, Brenno, Moesa e Maggia, poi al massimo tre fili laterali) e art. 2 cpv. 2 (nei tratti del temolo solo pesca di superficie, al massimo tre moschette). Come per la mosca, nessuna acqua viene tolta: nei casi dubbi resta «Da verificare». Le due regole dell'art. 3 si vedono anche con questa tecnica.
- Periodo IBCH: fuori dal periodo il parametro è rosso anche con le moschette, come con la mosca. Le tecniche che rendono rosso il fuori periodo sono nel nuovo campo `fuori_mosca_tecniche` di `data/valutazione.json`.
- Sagoma del pescatore nel profilo per le moschette: canna, lenza in acqua con tre moschette laterali e piombo (approvata da DaDo il 21.12.2026).
- Nome e descrizione della tecnica sono scritti per l'app e approvati da DaDo il 21.12.2026.
- Test cambiati: l'elenco delle tecniche include «moschette» e i criteri IBCH hanno il nuovo campo. Nuovi test sulla tecnica, sulle regole, sul periodo IBCH e sulla sagoma.

## [0.89.0] - 2026-12-21

### Aggiunto
- Controllo annuale delle regole di pesca (richiesta di DaDo, 21.12.2026). L'automazione «Controllo regole di pesca» (`scripts/controlla-regole.js`, `.github/workflows/controllo-regole.yml`) parte ogni 15 dicembre alle 06:00 e si può avviare a mano. Riscarica regolamento RL 923.110, Normative di pesca, cartina, decreto sulle zone di protezione e legge RL 923.100, e confronta lo SHA-256 con quello salvato.
- Se un documento è cambiato, estrae il testo come la prima volta e rigenera i dati con gli stessi script in una copia temporanea. Salva testo, fonte e dati in `data/regole/<data>/` e li registra in `data/regole-in-vigore.json`. Poi apre una proposta di modifica su GitHub con il resoconto: cosa è cambiato, la data di entrata in vigore, gli script che non hanno letto il nuovo testo e le citazioni dell'app che non si trovano più.
- La data di entrata in vigore si legge dal testo: la nota «in vigore dal» più recente per regolamento e legge, «entra in vigore il» per il decreto. Se non c'è (per esempio nelle Normative) resta vuota e i nuovi file non si usano finché DaDo non la conferma.
- L'app usa i file di una cartella nuova solo dal giorno di entrata in vigore, secondo la data del telefono (`regUrl`). Vale per periodi, specie, regole del popup, settori della cartina e zone del decreto. Senza il registro restano i file di sempre.
- I titoli brevi delle regole, le tecniche e la guida alla patente sono scritti a mano: se cambiano i testi, il resoconto lo segnala e vanno aggiornati a mano.
- Nuovi test: lettura della data, fonti dei documenti, registro delle versioni con le citazioni, scelta dei file prima, dal e dopo la data.

## [0.88.1] - 2026-12-20

### Corretto
- Fonte di swissALTIRegio: swisstopo chiede di allegare il riferimento di fonte completo (edizioni dal 2025). Ora è citato parola per parola in «Da dove arrivano i dati» e in «Come funziona» e salvato in `data/quote-acque.json` (campo `citazione`, con le condizioni d'uso); le quote non cambiano.
- Nessun cambiamento nel calcolo: sotto i 1200 m i fiumi aprono il 15 marzo (RL 923.110), quindi a 200–600 m dal 15 al 31 marzo il periodo IBCH è verde (segnalato da DaDo). Nuovo test che lo verifica, e nuovo test sulla fonte.

## [0.88.0] - 2026-12-20

### Aggiunto
- Periodo IBCH nella valutazione della giornata (richiesta di DaDo, 20.12.2026, in prova con degli scienziati). L'UFAM raccoglie i macroinvertebrati per l'indice IBCH una volta l'anno, in un periodo che dipende dalla quota (modulo «Makrozoobenthos – Stufe F, Stand 2019», Tabella 3, con 15 giorni di margine prima e dopo). Per il fiume scelto l'app prende la quota del punto più vicino alla partenza: giorno nel periodo = verde, nel margine = giallo, fuori = grigio (non conta), fuori con la tecnica «mosca» = rosso (scelte di DaDo). Solo corsi d'acqua. Nuovo riquadro «Periodo IBCH» nel dettaglio della valutazione, con quota, fascia, periodo e margine; l'app dice che il legame con le schiuse è un'ipotesi da verificare.
- Dati: `data/ibch-periodi.json` (Tabelle 3, 4 e 8 del modulo UFAM, estratto in `data/ibch-modulo-ufam.txt` con SHA-256 del PDF); `data/quote-acque.json` con la quota di ogni punto dei corsi d'acqua swissTLM3D, dal modello del terreno swissALTIRegio (10 m, © swisstopo), preparato da `scripts/build-quote.js` (a mano; legge dal file COG solo i blocchi del Ticino; nuova dipendenza di sviluppo `geotiff` 3.0.5). Il telefono non contatta swisstopo.
- Colori del parametro in `data/valutazione.json` (campo `ibch`, «n» = grigio); pesi della giornata tutti a 1 in `data/pesi-giornata.json` (DaDo: «per il momento usa lo stesso peso»); le percentuali per colore restano vuote, quindi il totale non si mostra ancora.
- Fonte aggiunta in «Da dove arrivano i dati» e spiegazione in «Come funziona».
- Nuovi test: margine giallo, periodo verde, fuori grigio, fuori con la mosca rosso, lago senza giudizio, dati non allineati senza errori, file delle quote allineato alle acque, «Come funziona»; confronto delle tabelle con l'estratto del PDF.
- Test modificati: il popup della giornata ha 5 parametri invece di 4; i pesi del file sono 1 invece di vuoti; le fonti sono 24 (23 link); il dettaglio ha il riquadro «Periodo IBCH» dopo le zone; nei criteri della valutazione «n» è ammesso per l'IBCH.

## [0.87.1] - 2026-12-20

### Corretto
- Ceresio, zone di protezione e settore CS (bug segnalato da DaDo, 20.12.2026). Nei dati swissTLM3D il lago si chiama «Ceresio | Lago di Lugano | …» e l'app ne usa il primo nome, «Ceresio», che non riconosceva: il lago veniva trattato come un lago alpino (chiuso in dicembre), senza settori CN e CS e senza zone di protezione. Ora «Ceresio» e «Verbano» valgono come «Lago di Lugano» e «Lago Maggiore», e il lago non compare due volte quando arriva anche dai dati VEC25.
- Sigle dei settori a forma curva. Se il baricentro cade fuori dal settore (Ceresio Sud, Tresa, alcuni laghi alpini) la sigla non compariva: ora va al centro del tratto interno più largo del settore.

### Modificato
- Cerchio del raggio blu (richiesta di DaDo, 20.12.2026, `#1e40af`) invece che rosso: il rosso resta solo alle zone di protezione.
- Nuovi test: Ceresio dei dati swissTLM3D in elenco una volta, aperto e con le zone; con la trota lacustre restano i settori CN e CS; sigle CS e T sulla carta; cerchio blu. Nessun test esistente modificato.

## [0.87.0] - 2026-12-20

### Modificato
- Contorni dei settori verdi (richiesta di DaDo, 20.12.2026). Sulla carta i contorni tratteggiati e le etichette dei settori erano rossi e si confondevano con le zone di protezione. Ora sono verdi, nello stesso tono del settore scelto ma più marcati (`#2fa89c`); il rosso resta per le zone di protezione e il cerchio del raggio.
- Test modificato: «Contorni dei settori ed evidenziazione (0.35.0)» cerca i contorni verdi invece di quelli rossi. Nuovo test: nessun contorno dei settori è rosso.

## [0.86.1] - 2026-12-20

### Corretto
- Divieti dei laghi alle ore 12.00 (segnalato da DaDo, 20.12.2026: alle 12.00 apriva la trota nei laghi ma l'app non mostrava le acque). Negli allegati del regolamento RL 923.110 per Verbano, Ceresio e Tresa «I periodi di divieto iniziano e terminano alle ore 12.00 dei giorni indicati»: l'app teneva il divieto per tutto il primo e l'ultimo giorno. Ora, per oggi, decide l'ora del telefono; per un altro giorno il primo e l'ultimo giorno contano come in divieto solo per mezza giornata, il lago resta in elenco e la tabella dei periodi dice «in divieto dalle ore 12.00» o «fino alle ore 12.00». L'ora è letta dal regolamento in `data/periodi-pesca.json` (`ora_cambio`).
- Nuovi test per l'ultimo e il primo giorno di divieto, prima e dopo le 12.00, per un altro giorno scelto e senza l'ora nel file.

## [0.86.0] - 2026-12-19

### Modificato
- Periodo di volo in tutta la Svizzera (richiesta di DaDo, 19.12.2026). Nel riquadro degli insetti, sotto la riga del Ticino, ogni specie ha una seconda riga «Adulti raccolti in Svizzera (Ticino compreso)» con le raccolte di adulti per mese in tutta la Svizzera, anche per le specie che in Ticino hanno solo larve. Stessa soglia dei «pochi dati». Dati GBIF contati per specie e mese da `scripts/build-insetti-ch.js` (nuovo passo dell'automazione «Dati insetti d'acqua») in `data/insetti-ch.json`; senza il file la riga non compare. Le raccolte usate sono elencate in «Come funziona».
- Niente dati con licenza CC BY-NC (scelta di DaDo, 19.12.2026: l'app potrà avere un uso commerciale). Gli script di insetti, pesci e archivio storico lungo tengono solo CC0 e CC BY; i file degli insetti e dei pesci vanno rigenerati con le automazioni GBIF. Nei pesci spariscono 2 specie trovate solo in dati CC BY-NC (alburno, Alburnus alburnus, e trota del Doubs, Salmo rhodanensis).
- Test modificati: i test con il file reale degli insetti e dei pesci accettano solo CC0 e CC BY; i server GBIF simulati hanno un ritrovamento CC BY-NC in più, che deve essere scartato; «Come funziona» conta anche le raccolte del file svizzero.

## [0.85.0] - 2026-12-19

### Modificato
- Periodi di sfarfallamento osservati (richiesta di DaDo, 19.12.2026). Nel riquadro degli insetti ogni specie mostra i mesi in cui sono stati raccolti adulti in Ticino con il numero di raccolte per mese (dati GBIF già in uso), per esempio «aprile 4, maggio 1, settembre 2». Con meno di 5 raccolte in tutto compare «pochi dati». La soglia è in `data/insetti-periodi.json`, modificabile; senza il file l'etichetta non compare.
- Test modificato: «Calendario degli adulti (0.27.0)» controlla il nuovo testo della riga della specie.

## [0.84.0] - 2026-12-19

### Modificato
- Criteri della valutazione in un file modificabile (richiesta di DaDo, 19.12.2026: i parametri devono restare sempre modificabili per il futuro algoritmo della giornata). `data/valutazione.json` dice di che colore diventa ogni parametro: gradi di pericolo di piena, torbidità e deflussi sopra o sotto la soglia, temperatura per la specie (fiume e lago), periodi di pesca, zone di protezione, e come si combinano (per ora «peggiore»). I valori sono quelli di prima: l'app mostra gli stessi giudizi.
- Senza il file, o con un valore che non è v, g o r, quel parametro resta senza giudizio invece di usare un valore scritto nel codice.

## [0.83.0] - 2026-12-19

### Aggiunto
- Deflussi discontinui nella valutazione (scelta di DaDo, 19.12.2026, «Giallo da 1,5 : 1»). Se nelle ultime 24 ore la portata massima della stazione UFAM è almeno 1,5 volte la minima, il giudizio dell'acqua e la riga «Livello e temperatura» della valutazione della giornata diventano «attenzione», con il motivo.
  - Soglia dell'art. 41e OPAc, citata parola per parola dalla guida UFAM «Risanamento deflussi discontinui – Pianificazione strategica» (2012): estratto in `data/deflussi-discontinui-ufam.txt`, dati e SHA-256 in `data/deflussi-discontinui.json` (un test confronta la citazione).
  - Massimo e minimo delle 24 ore da hydrodaten (già scaricati ogni ora). Il rapporto non distingue un'ondata artificiale da una piena naturale: l'app lo dice.
  - Le velocità di salita e discesa del livello della guida «Deflussi discontinui – Misure» (2017) non si usano: si fissano fiume per fiume e i valori del documento sono un esempio generico.
- Spiegazione in «Come funziona» e fonte in «Da dove arrivano i dati». Nessun nuovo dato salvato e nessun nuovo servizio.

### Modificato
- Avviso della giornata buona: `serve_misura` confermato da DaDo.

## [0.82.0] - 2026-12-19

### Aggiunto
- Avviso della giornata buona all'apertura (richiesta di DaDo, 19.12.2026). Se il profilo ha l'acqua preferita, l'app cerca nel raggio le acque di quel tipo dove oggi la valutazione, con pesce e tecnica scelti, è verde; mostra fino a 3 acque, che si aprono con un tocco, e suona un mulinello che sfriziona (al primo tocco sulla pagina, perché il telefono non lascia suonare una pagina appena aperta).
  - Con la percentuale dell'algoritmo, quando ci sarà, vale la soglia dell'80% (valore di DaDo).
  - Il verde deve venire anche da una misura dell'acqua (stazione UFAM o lago), non solo da periodi e zone: scelta da confermare con DaDo, modificabile.
  - Fiume o torrente da dove sfocia (scelta di DaDo «Dove sfocia»): lago o fuori dal Ticino = fiume, altro corso d'acqua = torrente. `scripts/build-foce.js` lo ricava dai tratti swissTLM3D e dai territori dei Comuni e scrive `data/foce-ti.json` (25 nel lago, 5 fuori dal Ticino, 294 in un altro corso, 21 non sicuri).
  - Tutti i valori sono in `data/avviso-giornata.json` (richiesta di DaDo: parametrizzabili).
- Spiegazione in «Come funziona». Nessun nuovo dato salvato e nessun nuovo servizio. La notifica ad app chiusa è in `MIGLIORIE.md`.

### Test
- 11 test nuovi: valori del file, avviso con il fiume preferito, mulinello, quattro casi senza avviso, parametri dal file, soglia dell'80%, telefono stretto, foce dei fiumi noti e file aggiornato.

## [0.81.0] - 2026-12-19

### Aggiunto
- Allarme se il fiume sale, ad app aperta (richiesta di DaDo, scelte del 19.12.2026). Nella «Valutazione della giornata» di un fiume:
  - l'app cerca la stazione UFAM sullo stesso fiume più vicina a monte del punto di partenza, seguendo i tratti swissTLM3D nel senso della corrente;
  - con «Sono in acqua: avvisami se il fiume sale» rilegge ogni 5 minuti le misure dell'ultima ora di quella stazione (si invia solo il suo numero) e tiene lo schermo acceso dove il telefono lo permette;
  - la sirena suona, con una finestra che dice cosa è successo e «Fai attenzione e valuta se uscire dall'acqua», se la portata sale del 20% o più in 15 minuti (valore fisso di DaDo, non ufficiale) o se la stazione arriva al grado di pericolo di piena UFAM 2 o più, con il consiglio ufficiale del grado; vibra dove si può (non su iPhone);
  - i valori sono in `data/allarme-piena.json` e si possono cambiare senza toccare il codice;
  - senza stazione a monte, per i laghi o senza i dati dettagliati dei fiumi l'app lo dice; se la stazione non risponde lo dice e riprova.
- Spiegazione e limiti nella pagina «Come funziona» (sezione «Allarme se il fiume sale»); «Da dove arrivano i dati» dice che le misure UFAM servono anche all'allarme. Nessun nuovo dato salvato e nessun nuovo servizio: «Cookie e dati» non cambia.

### Test
- 10 test nuovi: valori del file, stazione a monte o a valle, lago, dati dettagliati assenti, aumento del 20%, nuova lettura dopo 5 minuti, gradi di pericolo, errore della stazione e spegnimento, telefono stretto in tema scuro.

## [0.80.1] - 2026-12-19

### Cambiato
- Automazioni di GitHub aggiornate (richiesta di DaDo), perché GitHub sta ritirando Node.js 20. Riguarda i 9 file in `.github/workflows`:
  - `actions/checkout` e `actions/setup-node` passano dalla v4 alla v7, la versione più recente, che gira su Node.js 24;
  - gli script girano con Node.js 24 (LTS) al posto di 20 e 22.
- L'app non cambia.

### Test
- Gli script controllati con Node.js 24.24.0. Provati davvero `build-hydrodaten.js` (22 stazioni su 23) e `build-laghi.js`.
- Suite di regressione completa passata. Nessun test modificato.

## [0.80.0] - 2026-12-18

### Cambiato
- Profilo del pescatore (richiesta di DaDo, disegni approvati il 18.12.2026): accanto al titolo c'è la sagoma del pescatore con la tecnica preferita, al posto del triangolo.
  - Le sagome sono 7, una per tecnica: galleggiante, fondo, spinning, pesciolino, mosca, traina, notturna.
  - Senza preferenza c'è la figura con la canna in verticale, nello stile del pittogramma dato da DaDo.
  - La sagoma cambia quando si salva il profilo.
  - Una freccina sottile a destra dice se il profilo è aperto o chiuso, come negli altri riquadri.

### Test
- 4 test nuovi. Nessun test vecchio modificato.

## [0.79.0] - 2026-12-18

### Cambiato
- Riga «Pesci» del dettaglio della valutazione (richiesta di DaDo): l'icona è il pesce scelto nel filtro, lo stesso della valutazione della giornata. Con «Tutti i pesci» c'è il pesce generico. Resta grigia perché i pesci non entrano nella valutazione, e cambia quando si sceglie un altro pesce.

### Test
- 2 test nuovi. Nessun test vecchio modificato.

## [0.78.0] - 2026-12-18

### Cambiato
- Dettaglio della valutazione: al massimo 5 informazioni per elenco (richiesta di DaDo). Il resto si apre con «Mostra di più (altre N)» e si richiude con «Mostra di meno».
- Vale per le righe delle tabelle (periodi di pesca, temperature del lago, meteo, previsioni) e per i punti del decreto nelle zone di protezione.
- Nei periodi di pesca le specie in divieto nel giorno scelto restano sempre visibili.
- I pesci mostrano 5 specie invece di 8. Pesci e insetti usano la stessa scritta «Mostra di più».

### Test
- 4 test nuovi.
- 2 test vecchi aggiornati per la nuova scritta e per le 5 specie:
  - insetti (0.26.0);
  - pesci (0.65.0).

## [0.77.0] - 2026-12-18

### Cambiato
- Dettaglio della valutazione con una sola icona per riga (scelta di DaDo «B: colorata al posto della vuota»). L'icona colorata con il giudizio prende il posto di quella a linee accanto al titolo. Sotto il titolo resta solo lo stato, scritto in grigio.

### Test
- 3 test nuovi.
- 3 test vecchi aggiornati perché cercavano l'icona sotto il titolo o solo icone a linee:
  - «Icone a tema nei riquadri» (0.31.3);
  - livello e temperatura (0.31.0);
  - «Icone dei riquadri al posto del triangolo» (0.73.0).

## [0.76.0] - 2026-12-18

### Aggiunto
- Pesce della valutazione secondo il pesce scelto (richiesta di DaDo). Nella «Valutazione della giornata» il pesce colorato è quello scelto nel filtro, con un'icona per ognuno dei 20 pesci del menu. Ogni icona ha un segno che lo riconosce, per esempio i punti della fario, la pinna del temolo o i barbigli del siluro. Disegni approvati da DaDo il 18.12.2026.
- Con «Tutti i pesci» c'è un pesce generico nello stesso stile, con le squame.
- Corpo e pinne prendono il colore del giudizio. I tratti usano il colore del testo e restano visibili anche con il tema scuro.

### Test
- 3 test nuovi. Nessun test vecchio modificato.

## [0.75.0] - 2026-12-18

### Cambiato
- Fonti solo nelle loro sezioni (richiesta di DaDo): dalla pagina principale sono tolte le righe con le fonti. Riguarda stazioni UFAM, meteo, previsioni, temperatura del lago, periodi, zone di protezione, regole, temperatura per il pesce, attività della trota, settori, guida alla patente, insetti, pesci, popup della valutazione e della carta. Le fonti restano in «Da dove arrivano i dati» e in «Come funziona».
- Restano a schermo le avvertenze («fanno stato le descrizioni del decreto», «valori di un modello, non misure», «Verifica sempre sul sito del Cantone»), i messaggi di errore e le citazioni parola per parola delle norme e degli studi.
- Nell'angolo della carta restano «© swisstopo» e «Fonte: Amministrazione cantonale – Canton Ticino», chieste dalle condizioni d'uso.

### Aggiunto
- «Come funziona»: elenco delle raccolte GBIF di pesci e insetti con la licenza, documenti del Cantone e Lista Rossa per i pesci dei laghi, note su stazioni, modello Alplakes («Data: Alplakes, Eawag (CC BY 4.0)»), pressione e previsioni.

### Test
- 2 test nuovi.
- 21 test vecchi aggiornati perché controllavano le fonti tolte (0.6.0, 0.7.0, 0.9.0, 0.11.0, 0.12.0, 0.13.0, 0.14.0, 0.15.0, 0.16.0, 0.26.0, 0.33.0, 0.34.0, 0.40.0, 0.41.0, 0.42.0, 0.65.0).

## [0.74.0] - 2026-12-18

### Cambiato
- Acque nel raggio (richiesta di DaDo): sotto il nome di ogni acqua non c'è più il paragrafo con giudizio, temperatura per il pesce, attività della trota, stazione UFAM, temperatura del lago, meteo e previsione. Al suo posto ci sono piccole icone di 22 px: pesce (giudizio), termometro (temperatura per il pesce), luna (attività della trota), goccia (stazione), lago (modello Alplakes), nuvola (meteo), calendario (previsione).
- Sono colorate solo le icone con un giudizio con fonte (verde, giallo, rosso, come nella valutazione della giornata); le altre sono grigie. Il testo completo resta per i lettori di schermo e al passaggio del puntatore; i dati per esteso sono nei riquadri dell'acqua scelta.

### Test
- 6 test nuovi; nessun test vecchio modificato.

## [0.73.0] - 2026-12-18

### Cambiato
- Icone dei riquadri (richiesta di DaDo): ogni riquadro che si apre e si chiude ha un'icona a linee, semplice, al posto del triangolo (18 riquadri, dalla patente alle fonti). Le icone dei dati dell'acqua riprendono quelle a tema della 0.31.3. Una freccina sottile a destra dice se il riquadro è aperto o chiuso. Le icone sono nascoste ai lettori di schermo; il nome letto resta il titolo.
- I piccoli elenchi interni (profilo, categorie della patente, singole fonti, regole) tengono il loro triangolo.

### Test
- 6 test nuovi.
- Il test 0.59.0 sul titolo «Carta» confronta il colore dell'icona invece di quello del triangolo.

## [0.72.0] - 2026-12-18

### Cambiato
- Pagina più corta (richiesta di DaDo): tolte le note che allungavano la pagina. Sono la nota sull'orizzonte libero sotto alba e tramonto, «In linea d'aria…» sotto il raggio, la descrizione e l'avviso delle tecniche, la nota di Keep Fish Wet e le fonti del rilascio, la nota dei settori dei fiumi, la nota sotto l'elenco delle acque e due frasi del diario.
- Acque nel raggio: a schermo solo il conteggio (es. «12 laghi e 30 fiumi entro 20 km da Bellinzona · 149 chiuse oggi · 3 tolte dai filtri»); il testo completo dei filtri resta per i lettori di schermo.
- Settori: una riga sola, «Verifica sempre le normative in vigore: la cartina della pesca (PDF) è solo indicativa per i divieti.»
- Le fonti di swisstopo e del Cantone (settori) sono ora nell'angolo della carta.
- Diario: resta solo «Le uscite restano solo su questo telefono.»

### Aggiunto
- Pagina «Come funziona» (`come-funziona.html`, scelta di DaDo), dal piè di pagina e disponibile anche offline. Spiega l'app, i filtri, i settori, i fattori della valutazione con le loro fonti (senza la formula), la luce e l'attività della trota, il diario e il rilascio. Raccoglie i testi tolti. Le citazioni e i link vengono dai file di dati, senza riscriverli.

### Test
- 10 test nuovi.
- 11 test vecchi aggiornati perché controllavano le frasi tolte (0.4.0, 0.5.0, 0.8.0, 0.12.0, 0.20.0, 0.21.3, 0.33.0, 0.38.0, 0.47.0). Il test sui testi dei settori trattati come testo ora controlla la pagina «Come funziona».

## [0.71.0] - 2026-12-18

### Cambiato
- Elenco «Che pesce cerchi?» (richiesta di DaDo): coregone lavarello e bondella sono uniti in «Coregone» (sul Lago Maggiore valgono le regole di tutti e due); «Trota» e «Salmerino» si chiamano «Trota (tutte le specie)» e «Salmerino (tutte le specie)», anche nel profilo e nel diario. Un profilo salvato con un coregone di prima passa da solo a «Coregone».
- «Salmerino (tutte le specie)» conta anche i ritrovamenti di salmerino fontinalis e namaycush (prima solo il salmerino alpino), così il nome dice il vero.

### Aggiunto
- Voce «Persico trota (black bass)» separata da «Siluro e altre specie esotiche»: regole della stessa riga del regolamento (va ucciso al momento della cattura), ritrovamenti di *Micropterus salmoides* e «boccalone» delle liste del Ceresio (nomi e nome latino confermati da DaDo).

### Test
- 6 test nuovi; il test 0.67.0 sul coregone sceglie «Coregone» invece di «Coregone lavarello» (comportamento cambiato su richiesta).

## [0.70.0] - 2026-12-17

### Aggiunto
- Sulla carta, con un pesce scelto, il tasto «Mostra tutti i settori» disegna tutti i settori della patente; toccato di nuovo («Mostra solo i settori pescabili») torna ai soli settori delle acque in elenco dove il pesce è stato trovato (richiesta di DaDo). Senza pesce scelto la carta mostra già tutti i settori e il tasto non c'è; si nasconde anche con i settori spenti.

### Test
- 6 test nuovi: tasto assente senza pesce, tutti e pescabili anche da tastiera, tasto nascosto con i settori spenti e stato di base togliendo il pesce, larghezze 360 e 1200 px in tema chiaro e scuro con il contrasto sul fondo della carta. Nessun test esistente modificato.

## [0.69.0] - 2026-12-17

### Aggiunto
- Con i nomi latini confermati da DaDo (17.12.2026) il filtro per pesce collega anche salmerino fontinalis (*Salvelinus fontinalis*), salmerino namaycush (*Salvelinus namaycush*) e carpa indigena (*Cyprinus carpio*) ai ritrovamenti. Per la carpa indigena nelle liste dei laghi vale solo il nome «carpa» della Lista Rossa (oggi nello studio del Ceresio; nella statistica del pescato 2024 la carpa non c'è).

### Test
- 3 test nuovi: salmerino fontinalis sulla Verzasca, salmerino namaycush sul Ticino, carpa indigena tiene il Lago di Lugano e toglie il Lago Maggiore.

## [0.68.0] - 2026-12-17

### Modificato
- «Dettaglio della valutazione» è chiuso all'avvio e resta chiuso quando si sceglie un'acqua: lo apre l'utente con il titolo (richiesta di DaDo). Se l'utente l'ha aperto, resta aperto scegliendo un'altra acqua. Il pesce della valutazione e i giudizi dei riquadri sono calcolati come prima.

### Test
- 4 test nuovi (dettaglio chiuso con un'acqua scelta, apertura da tastiera, larghezze 360 e 1200 px in tema chiaro e scuro).
- Test esistenti modificati: i due test della 0.57.0 sul dettaglio (prima aperto e riaperto scegliendo un'acqua, ora chiuso) e quello della 0.58.0 che lo chiudeva; i test che aprono i riquadri interni (livello, lago, meteo, periodi, zone, pesci, insetti) ora aprono prima il dettaglio, con l'aiuto `apriDet`.

## [0.67.0] - 2026-12-17

### Aggiunto
- Con un pesce scelto i settori sulla carta seguono anche le regole (conferma di DaDo, 17.12.2026): restano solo i settori delle acque ancora in elenco dopo i filtri di giorno, pesce e tecnica, e fra questi solo quelli dove il pesce è stato trovato. Se il pesce non ha ritrovamenti collegati, sulla carta restano comunque solo i settori delle acque in elenco.
- Coregone bondella e coregone lavarello usano il «coregone» generico delle liste del Cantone (scelta di DaDo).
- «Siluro e altre specie esotiche» usa le specie della nota del regolamento cantonale (RL 923.110, allegati di Verbano e Ceresio: siluro, persico trota, pesce gatto, rodeo amaro, acerina, carassio, pesce rosso, carpa d'allevamento, persico sole, pseudorasbora, umbridi), lette da `data/regolamento-pesca-923.110.txt` da `scripts/build-pesci-laghi.js` (campo `gruppi` di `data/pesci-laghi.json`).
- Restano senza collegamento salmerino fontinalis, salmerino namaycush e carpa indigena: servono i nomi latini da DaDo.

### Test
- 6 test nuovi: settore della Verzasca tenuto a luglio e tolto a gennaio (fiumi chiusi), settori ridotti anche senza ritrovamenti collegati, coregone lavarello sul Lago Maggiore, persico sole sul Ticino per le specie esotiche, nomi delle specie esotiche confrontati con il regolamento. Adattato «i due conteggi sono separati» (il messaggio ora parla anche dei settori sulla carta).

## [0.66.0] - 2026-12-17

### Aggiunto
- Con un pesce scelto in «Che pesce cerchi?» l'elenco delle acque e i settori sulla carta mostrano solo dove quel pesce è stato trovato (scelta di DaDo, 17.12.2026: «Settori e acque dell'elenco»). Un'acqua resta se un ritrovamento del pesce la tocca entro la sua precisione (stessa regola del riquadro «Pesci»), o se è il Lago Maggiore o il Lago di Lugano con il pesce nelle liste del Cantone. Sulla carta restano i settori che toccano il raggio e dove cade un ritrovamento entro la sua precisione. Il messaggio sotto l'elenco conta le acque tolte e ricorda che «non vuol dire che non ci sia».
- Collegamento tra i nomi del filtro e i ritrovamenti: nomi italiani della Lista Rossa UFAM e dello studio del Ceresio, solo se uguali o più precisi del pesce scelto (una «trota» generica non vale per la trota fario). Trota fario e trota lacustre sono forme di *Salmo trutta* nella Lista Rossa (f. fario, f. lacustris), che i ritrovamenti non distinguono: l'app lo dice. Se il pesce non si collega a nessun ritrovamento (oggi salmerino fontinalis, salmerino namaycush, carpa indigena, coregone bondella e lavarello, siluro e altre specie esotiche), o se il file dei ritrovamenti manca, le acque non vengono filtrate e il messaggio lo spiega.

### Test
- 8 test nuovi: trota fario con acque tolte e contate e ritorno all'elenco completo, Lago Maggiore tenuto dalla statistica del pescato, settori sulla carta filtrati e ripristinati, pesce senza collegamento, file mancante, larghezze 360 e 1200 in tema scuro e chiaro.
- `tests/helpers.js`: di base il file dei ritrovamenti dei pesci è assente (opzione `pesci`, come insetti e tragitti), così i test esistenti del filtro per specie non dipendono dai dati reali; i test dei pesci (0.65.0) lo passano con l'opzione. Adattato «Tecnica di pesca: i due conteggi sono separati» (il messaggio ora dice anche che i ritrovamenti non ci sono).

## [0.65.0] - 2026-12-17

### Aggiunto
- Riquadro «Pesci» tra i risultati (scelta di DaDo, 17.12.2026: «Banca nazionale più liste laghi»): toccando un fiume o un lago mostra quali pesci sono stati trovati in quell'acqua o nei dintorni, pescabili o no, dalle specie più trovate (le prime 8, «Mostra tutte» per le altre), con numero di ritrovamenti, anni, distanza e precisione del punto. L'icona resta grigia: il riquadro non dà giudizi e non entra nella valutazione della giornata.
- Fonte dei ritrovamenti: GBIF.org, soprattutto la «Swiss National Fish Databank» di info fauna (CC BY 4.0); `scripts/build-pesci.js` e l'automazione manuale «Dati pesci» scrivono `data/pesci-ti.json` (60 specie, 3933 ritrovamenti al 17.12.2026). Come per gli insetti, un ritrovamento vale per un'acqua solo se l'acqua passa entro la precisione del dato (di solito 3,5 km): per i fiumi vuol dire «nei dintorni», non «in questo tratto».
- Lago Maggiore e Lago di Lugano: specie dai documenti dell'Ufficio della caccia e della pesca, letti con `scripts/build-pesci-laghi.js` in `data/pesci-laghi.json`: per il Ceresio la Tabella 3.1 dello «Studio della fauna ittica del lago Ceresio 2020» (campagne 2020 e Projet Lac 2011, con le determinazioni incerte segnate); per entrambi le specie con un pescato nel 2024 nella «Statistica sul pescato 2024», con citazione parola per parola.
- Nomi italiani dalla «Lista Rossa dei Pesci e Ciclostomi» UFAM/CSCF 2022 e, per le specie che non valuta, dallo studio del Ceresio; le specie senza nome in queste fonti restano con il solo nome latino. Per la trota (Salmo trutta) si mostrano le forme della Lista Rossa.
- «Da dove arrivano i dati»: nuova voce «Pesci». L'avviso «Cookie e dati» non cambia: nessun dato salvato in più e nessun servizio esterno nuovo (i file stanno sul sito dell'app).

### Test
- 13 test nuovi: specie entro la precisione e in ordine, nome italiano e forme della trota, specie senza nome italiano, Lago Maggiore con le liste del Cantone, file mancante, nessun ritrovamento, nomi come testo, «Mostra tutte» da tastiera, larghezze 360/720/1200 in tema chiaro e scuro, script dei ritrovamenti con GBIF simulato (anche chiave d'ordine cambiata), file dei laghi uguale a quello ricavato dai testi ufficiali (totali della tabella, citazioni, nomi), SHA-256 delle fonti.
- Adattati: «Da dove arrivano i dati» e «Riquadri chiusi» (22 voci e 21 link, con lo studio del Ceresio tra i link noti), «Dettaglio della valutazione» (il riquadro «Pesci» sta lì, prima degli insetti).

## [0.64.0] - 2026-12-17

### Modificato
- Sportelli della patente: anche le Cancellerie dei Comuni senza un municipio sicuro su OpenStreetMap sono ora in ordine di tragitto in auto (scelta di DaDo «Siti ufficiali dei Comuni»). Per 35 dei 41 Comuni l'arrivo è l'indirizzo della Cancelleria letto sul sito ufficiale del Comune il 17.12.2026 e ritrovato nel registro ufficiale degli indirizzi degli edifici (swisstopo); per Collina d'Oro e Tresa, che hanno due sedi, la sede elencata per prima. Gli stessi indirizzi servono da partenza per quei Comuni. Restano in linea d'aria Bedretto, Bosco/Gurin, Cerentino, Lavertezzo, Lavizzara e Linescio: il loro sito non dà via e numero.
- local.ch non si usa: le condizioni d'uso di localsearch vietano robot ed estrazione di elenchi di indirizzi.

### Aggiunto
- `data/cancellerie-ti.json` (da `scripts/build-cancellerie.js`, a mano, con il file del registro da data.geo.admin.ch e il suo SHA-256): indirizzo, sito letto, identificativo dell'indirizzo e posizione; per i 6 Comuni senza indirizzo, il motivo.
- `scripts/build-tragitti.js` usa questi indirizzi dove il municipio manca; `data/tragitti-ti.json` ricalcolato.

### Test
- 2 test nuovi: file degli indirizzi (ogni posizione dentro il territorio del suo Comune) e scelta dell'indirizzo nello script.
- Test esistente dello script dei tragitti: ora gira senza gli indirizzi (variabile `CANCELLERIE=-`), così controlla ancora solo la scelta dei municipi di OpenStreetMap.

## [0.63.0] - 2026-12-17

### Modificato
- Nella guida alla patente gli sportelli sono in ordine di tragitto in auto e non più in linea d'aria (richiesta di DaDo, scelte «Tabella pronta da OpenStreetMap» e «Municipio da OpenStreetMap»). La partenza è il centro del Comune del punto scelto (il suo municipio, o il centro del territorio se manca): la posizione resta sul telefono. Gli sportelli senza tragitto vengono dopo, in linea d'aria, e lo dicono.

### Aggiunto
- `data/tragitti-ti.json`: tragitti in auto calcolati con OSRM sui dati © OpenStreetMap contributors (ODbL), dall'automazione «Dati tragitti» (`scripts/build-tragitti.js`, `.github/workflows/dati-tragitti.yml`, avvio a mano). Per le Cancellerie l'arrivo è il municipio di OpenStreetMap, solo se è sicuro: oggi 59 Comuni su 100; i municipi doppi contano una volta e si scartano quelli con il nome di un altro Comune, anche aggregato (elenco ufficiale del Registro di commercio in `data/elenco-comuni-ti.txt`, con SHA-256).
- Fonte nuova nel riquadro «Da dove arrivano i dati»: «Tragitti verso gli sportelli». Il telefono non contatta nessun servizio nuovo: «Cookie e dati» non cambia.

### Test
- 9 test nuovi (ordine per tragitto, Comune senza riga, file assente o rovinato, valori non trasformati in HTML, scelta del municipio nello script con un OSRM finto, file reale, larghezze 360/1200 in tema chiaro e scuro).
- `tests/helpers.js`: di base il file dei tragitti è assente, così i test esistenti degli sportelli restano in linea d'aria. Fonti: 21 riquadri e 20 link (0.22.0 e 0.53.0).

## [0.62.0] - 2026-12-17

### Modificato
- I settori della patente sono accesi all'apertura della carta; il pulsante «Nascondi i settori della patente» li toglie e li rimette come prima (richiesta di DaDo). Con i settori accesi, toccare la carta apre la scheda del settore: per spostare la partenza si trascina il galleggiante, come già diceva il suggerimento sotto la carta.
- Corretto: in tema chiaro il pulsante acceso aveva il testo scuro su fondo trasparente e non si leggeva; ora è verde sonar con testo scuro. Il test della 0.61.1 misurava il colore con il mouse sopra il pulsante e non se ne accorgeva: ora lo misura senza.

### Test
- 7 test nuovi (accesi all'apertura, spegni e riaccendi anche da tastiera, restano spenti cambiando acqua, senza file dei confini, larghezze 360/720/1200 in tema chiaro e scuro).
- Adattati: Carta (tocco che sposta la partenza a settori spenti), 0.3.0 e 0.34.0 (conteggio dei tratti a settori spenti), 0.33.0, 0.35.0, 0.38.1 e 0.45.0 (settori già accesi), 0.61.1 (contrasto prima da spento).

## [0.61.1] - 2026-12-17

### Corretto
- In tema chiaro il pulsante «Mostra i settori della patente» aveva il testo scuro sul fondo scuro della carta e non si leggeva: ora il testo è bianco con il bordo verde sonar (via libera di DaDo).

### Test
- 2 test nuovi: contrasto di almeno 4,5:1 del pulsante, spento e acceso, in tema chiaro e scuro.

## [0.61.0] - 2026-12-17

### Modificato
- «Acque nel raggio» sta dentro «Dove andiamo a pescare?», dopo la carta (richiesta di DaDo); il popup delle regole resta subito sotto l'elenco. Sul computer l'elenco è quindi nella colonna di sinistra; scelta un'acqua la pagina va ancora alla valutazione.

### Test
- 6 test nuovi (posizione nel gruppo, nascosto prima della ricerca, regole sotto l'elenco, chiusura del gruppo, cornice uguale agli altri riquadri a 360/720/1200 in tema chiaro e scuro).
- Adattati alla nuova posizione: 0.22.1, 0.30.0, 0.32.2 e 0.60.0 (sul computer l'elenco è nella colonna dei filtri), 0.48.0 e 0.55.0 (nel gruppo ci sono ora anche l'elenco e le regole).

## [0.60.0] - 2026-12-17

### Modificato
- Scelta un'acqua, «Valutazione della giornata» (con il dettaglio) viene dopo «Acque nel raggio» e prima del diario (richiesta di DaDo). La pagina va ancora alla valutazione.

### Test
- 5 test nuovi (ordine e arrivo alla valutazione a 360/720/1200 in tema chiaro e scuro, ritorno all'elenco).
- Aggiornato 0.30.0: l'ordine atteso dopo la scelta ora mette l'elenco prima dei dati dell'acqua.

## [0.59.0] - 2026-12-17

### Modificato
- La carta sta dentro «Dove andiamo a pescare?», sotto il pulsante «Andiamo a pesca!» e fuori da «I tuoi filtri» (richiesta di DaDo). Dopo la ricerca viene subito sotto il riepilogo; sul computer sta quindi nella colonna di sinistra.
- Il titolo «Carta» è come quello degli altri riquadri: da chiuso non ha più il fondo scuro e ha la stessa freccia e lo stesso colore (segnalazione di DaDo). Il fondo scuro della carta resta solo da aperta.

### Test
- 6 test nuovi (posizione nel gruppo, nascosta prima della ricerca, chiusura annidata anche da tastiera, titolo chiuso uguale agli altri a 360/720/1200 in tema chiaro e scuro).
- Adattati alla nuova posizione: Carta (si scorre fino alla carta prima di toccarla), 0.22.1 e 0.30.0 (sul computer la carta è nella colonna dei filtri), 0.48.0 (dopo il pulsante c'è la carta), 0.55.0 (dopo la ricerca nel gruppo si vedono riepilogo e carta).

## [0.58.0] - 2026-12-17

### Modificato
- «Dettaglio della valutazione» sta dentro «Valutazione della giornata», sotto il pesce, ed è comprimibile come prima (richiesta di DaDo). Compare quindi insieme alla valutazione, dopo aver scelto un'acqua; chiudendo la valutazione si chiude anche il dettaglio.

### Test
- 6 test nuovi (posizione dentro la valutazione, nascosto prima della scelta, chiusura annidata anche da tastiera, larghezze 360/720/1200 in tema chiaro e scuro).
- Adattati alla nuova posizione: insetti 0.26.0, 0.29.0 e 0.53.0 (il riquadro si apre dopo la scelta dell'acqua), 0.30.0 (prima della scelta i dati dell'acqua sono nascosti), 0.39.0 e 0.39.1 (il riquadro contiene ora anche il titolo del dettaglio), 0.57.0 (si sceglie prima un'acqua).

## [0.57.0] - 2026-12-17
### Modificato
- «Livello e temperatura», «Temperatura del lago», «Meteo vicino all'acqua», «Periodi di pesca», «Zone di protezione» e «Insetti d'acqua» stanno dentro un riquadro comprimibile «Dettaglio della valutazione» (richiesta di DaDo), aperto quando compare; scegliendo un'acqua si riapre. Ogni riquadro interno resta chiuso con la sua icona e il suo giudizio, come prima.
### Test
- 7 test nuovi (contenuto e ordine, chiusura anche da tastiera, riapertura con una nuova acqua, posizione, 360/720/1200 px in tema chiaro e scuro).

## [0.56.0] - 2026-12-17
### Modificato
- Anche i riquadri dei risultati si chiudono e si riaprono toccando il titolo (richiesta di DaDo): «Carta», «Acque nel raggio», «Valutazione della giornata» e «Diario delle uscite». Sono aperti quando compaiono; scegliendo un'altra acqua carta e valutazione si riaprono per mostrare il nuovo risultato. Riaperta, la carta si ridisegna alla misura giusta.
### Test
- 8 test nuovi (apertura e chiusura anche da tastiera, carta riaperta con le tessere, riapertura con una nuova acqua, elenco delle acque, 360/720/1200 px in tema chiaro e scuro). Nessun test esistente modificato.

## [0.55.0] - 2026-12-17
### Modificato
- Dopo «Andiamo a pesca!» il riquadro «Dove andiamo a pescare?» resta, aperto, e contiene solo il riepilogo «I tuoi filtri» con «Cambia i filtri» (richiesta di DaDo: prima il riepilogo compariva in un riquadro a parte e il gruppo spariva). Il gruppo si può chiudere e riaprire anche dopo la ricerca.
### Test
- 4 test nuovi (360/720/1200 px in tema chiaro e scuro).
- Modificati 2 test della 0.48.0: l'elenco dei filtri esclude il riepilogo (nascosto all'avvio); il test «dopo Andiamo a pesca!» ora si aspetta il gruppo visibile con il riepilogo, e non più il gruppo nascosto.

## [0.54.0] - 2026-12-17
### Modificato
- La carta parte con le foto aeree (swissimage) come sfondo (richiesta di DaDo); «Carta» e «Grigia» restano da scegliere. Lo sfondo salvato vale solo se l'ha scelto l'utente: prima si salvava sempre «Carta» anche senza sceglierlo, quindi chi aveva già usato l'app riparte anche lui dalle foto.
### Test
- 3 test nuovi (foto all'avvio, vecchio sfondo salvato ignorato, scelta dell'utente ricordata).
- Modificato 1 test esistente: «mostra la carta swisstopo» (base) ora si aspetta le tessere delle foto aeree invece della carta a colori.

## [0.53.0] - 2026-12-17
### Modificato
- Riquadri chiusi con un riassunto, aperti con un tocco (richiesta di DaDo):
  - Diario: «Il tuo profilo di pescatore» è chiuso e mostra il riassunto (pesce, tecnica, acqua); senza profilo resta aperto per invitare a crearlo. «Uscite salvate (N)» è chiuso; dopo aver salvato un'uscita si apre, e resta come l'ha lasciato l'utente quando l'elenco si ridisegna. «Esporta il diario» resta a vista.
  - «Da dove arrivano i dati»: di ogni fonte si vede solo il titolo; toccandolo si aprono descrizione e link.
  - Insetti d'acqua: ogni gruppo (effimere, plecotteri, tricotteri) è chiuso con il numero di specie; il calendario degli adulti resta a vista. Cambiando acqua i gruppi si richiudono.
### Test
- 8 test nuovi (profilo, uscite salvate, fonti, insetti, 360/720/1200 px in tema chiaro e scuro).
- Modificati 2 test esistenti per aprire il riquadro prima di usarlo: profilo che si modifica dopo aver riaperto l'app (0.37.0) e «più di 5 specie» degli insetti (0.26.0).
- Modificati 8 test esistenti (coordinate manuali e altri che le usano) solo nel selettore: cliccavano «il» `summary` della pagina, che ora non è più l'unico; ora cliccano quello di «Inserisci coordinate». Il comportamento verificato non cambia.

## [0.52.0] - 2026-12-17
### Modificato
- Guida alla patente (richiesta di DaDo): anche il riquadro «Non hai ancora l'attestato SaNa?» è chiuso come le categorie; toccandolo si aprono corso, iscrizione, prezzi e contatti. Resta aperto quando si sceglie come comprare la patente.
### Test
- 1 test nuovo (chiuso, apertura anche da tastiera, resta aperto).
- Modificati 3 test esistenti perché il SaNa ora è chiuso: riquadro SaNa a 360 px (0.42.0) lo apre prima di misurare i link; dilettantistica (0.51.0) esclude il SaNa dalle categorie e controlla il suo titolo invece del vecchio `h4`.

## [0.51.0] - 2026-12-17
### Modificato
- Guida alla patente (richiesta di DaDo): le categorie T1, T2, D1, D2, D3 sono chiuse, con il codice e una descrizione corta («tutte le acque pubbliche», «Verbano e Ceresio», «pesca del temolo»). Toccandone una si aprono le acque complete e i prezzi. Le categorie aperte restano aperte quando si sceglie come comprare la patente. Il riquadro del corso SaNa non cambia.
### Test
- 7 test nuovi (turistica, dilettantistica, tastiera, 360/720/1200 px in tema chiaro e scuro).
- Modificati 3 test esistenti perché il codice della categoria ora è nel titolo da toccare e non più in un titolo `h4`: turistica allo sportello (0.41.0), dilettantistica (0.41.0), apertura da tastiera della guida (0.44.0).

## [0.50.0] - 2026-12-17
### Modificato
- Guida alla patente, acquisto nell'app (richiesta di DaDo): si vede solo lo store del sistema del telefono, App Store su iPhone e iPad, Google Play su Android. Da computer, o se il sistema non si riconosce, restano entrambi. Il riconoscimento usa l'identificativo del browser, lo stesso già usato per l'app delle mappe; niente viene inviato.
### Test
- 5 test nuovi (iPhone, Android, iPad, Mac, Windows). Nessun test esistente modificato.

## [0.49.0] - 2026-12-17
### Modificato
- La guida «Come fare la patente di pesca» è il primo riquadro della pagina, sopra «Dove andiamo a pescare?» (richiesta di DaDo), e resta visibile anche dopo «Andiamo a pesca!». «Da dove arrivano i dati» resta l'ultima sezione; il suo testo ora dice che la guida è «in cima alla pagina».
### Test
- 5 test nuovi (posizione a 360/720/1200 px in tema chiaro e scuro, guida usabile dopo «Andiamo a pesca!», testo delle fonti).
- Modificati 2 test esistenti perché cambia l'ordine richiesto: «la guida viene subito prima delle fonti» (0.44.0) ora verifica guida prima e fonti ultime; il test di apertura del rilascio del pesce (0.47.0) ora verifica guida sopra il rilascio e rilascio sopra le fonti.

## [0.48.0] - 2026-12-17
### Aggiunto
- I filtri («Quando vai a pescare?», «Punto di partenza», «Raggio d'azione», «Che pesce cerchi?», «Come vuoi pescare?») e il pulsante «Andiamo a pesca!» sono raggruppati nel riquadro comprimibile «Dove andiamo a pescare?» (richiesta di DaDo). All'apertura è aperto; dopo «Andiamo a pesca!» lascia il posto al riepilogo come prima, e «Cambia i filtri» lo riapre sempre aperto.
### Test
- 7 test nuovi (gruppo aperto all'avvio con i filtri in ordine, chiusura e apertura anche da tastiera, riepilogo e «Cambia i filtri», 360/720/1200 px in tema chiaro e scuro). Nessun test esistente modificato.

## [0.47.1] - 2026-12-17
### Modificato
- «Come rilasciare il pesce» (richiesta di DaDo, più facile da leggere): sotto le frasi tradotte da Keep Fish Wet non compaiono più la fonte e il testo originale inglese; una nota sola sotto i punti dice «Come maneggiare il pesce include dati da keepfishwet.org (in inglese, tradotti dall'app).». Gli originali restano in `data/rilascio-pesce.json` e nell'estratto.

### Test
- Modificato il test «chiuso all'avvio; aperto mostra l'obbligo…» (0.47.0): ora verifica che sotto le frasi di Keep Fish Wet non ci siano fonte e originale e che ci sia la nota sotto i punti.

## [0.47.0] - 2026-12-17
### Aggiunto
- «Come rilasciare il pesce» (richiesta di DaDo): riquadro comprimibile prima della guida alla patente. Mostra l'obbligo di rilascio dell'Art. 21 cpv. 1 RALCSP e 10 punti con titoli brevi (scritti per l'app, da rivedere da DaDo). Toccando un punto si apre il testo della fonte parola per parola: opuscolo UFAM «Informazioni pratiche sulla pesca» (2011, sul sito della pesca del Cantone), Art. 21 cpv. 2 e 3 RALCSP e, su indicazione di DaDo, Keep Fish Wet (www.keepfishwet.org/principles, in inglese: frasi brevi originali con una traduzione scritta per l'app; nessuna licenza indicata dal sito; testo letto il 17.12.2026 in `data/rilascio-pesce-kfw.txt` con SHA-256). Da Keep Fish Wet vengono i punti «Il meno possibile fuori dall'acqua» e «Nuota via? Non vuol dire che stia bene» e una frase in più nei punti delle mani bagnate e dello slamare in acqua. I dati sono in `data/rilascio-pesce.json`, l'estratto in `data/rilascio-pesce-ufam.txt` e la fonte con lo SHA-256 in `data/rilascio-pesce.fonte.txt`. Se il file non si carica, c'è un messaggio con il link all'opuscolo.
- Nuova voce «Rilascio del pesce» in «Da dove arrivano i dati», con i link all'opuscolo e a Keep Fish Wet.
- Video: nessun video ufficiale trovato (UFAM, Cantone, rete di formazione SaNa, anche in tedesco e francese); per scelta di DaDo per ora solo i testi.

### Test
- 11 test nuovi (citazioni e fonte, riquadro chiuso e aperto, posizione, schermata dei filtri, file non raggiungibile, tastiera, 360 e 1200 px chiaro e scuro).
- Modificato: il test delle fonti (0.22.0) conta 20 voci e 19 link, con i link dell'opuscolo UFAM e di Keep Fish Wet tra quelli noti.

## [0.46.0] - 2026-12-17
### Modificato
- Regole per pesce (scelta di DaDo): «Temolo: solo patente D3, ottobre e novembre» e «Temolo: al massimo 2 al giorno e 10 a stagione» si vedono con il temolo o senza un pesce scelto; con un altro pesce vanno in «Mostra di più» («Riguarda un altro pesce»). «Temolo: solo pesca di superficie con tre moschette» resta sempre visibile, perché nei periodi e tratti del temolo vieta ogni altra pesca. Il temolo era già nell'elenco dei pesci dalla 0.10.0.
- `data/settori-regole.json`: nuovo campo `specie`, scritto da `scripts/build-regole-filtri.js`.

### Test
- 1 test nuovo (regole del temolo con trota fario, senza pesce e con il temolo in ottobre). Nessun test esistente modificato.

## [0.45.0] - 2026-12-17
### Modificato
- Regole del settore e dell'acqua (richiesta di DaDo): si vedono solo le regole che valgono lì, nel giorno e per la tecnica scelti; le altre sono in «Mostra di più», ognuna con il motivo.
  - Settore: la regola degli affluenti dei laghi alpini sopra i 1200 m compare solo se nel settore (o a meno di 60 m dal confine) c'è un lago alpino numerato da 1 a 83, cioè sopra i 1200 m secondo l'art. 2 cpv. 1 lett. c RALCSP. Nei laghi alpini compare solo il periodo della loro quota (numeri 1–83 sopra, 84–93 sotto i 1200 m).
  - Orario: si vede solo quello del mese del giorno scelto, spostato di un'ora se quel giorno vige l'ora estiva (fuso orario svizzero del telefono); se il telefono non lo sa dire resta il testo completo.
  - Tecnica: le regole che parlano solo di pesciolino vivo, traina («cane», 25 esche), pesca notturna nella Tresa e pesca di fondo con moschette o camole (anche per la mosca) compaiono solo con quelle tecniche, come in `data/tecniche-pesca.json`.
  - Ordine: quello delle Normative di pesca 2026 (capitoli del libretto). L'importanza chiesta da DaDo non ha una fonte su cui basarsi.
- `data/settori-regole.json`: nuovi campi `ordine`, `orari`, `estiva_testo`, `estiva_art`, `estiva_di`, `vale`, `tecniche`, scritti da `scripts/build-regole-filtri.js`.

### Test
- 10 test nuovi (dati confrontati con le Normative, ora estiva e cambio d'ora, dicembre senza orari, Lago Maggiore a gennaio, tecniche, settori con e senza laghi sopra i 1200 m, laghi alpini sopra e sotto, ordine, telefono senza fuso orario, 360 px chiaro e scuro).
- Modificato: il test «fiume: stato del giorno, regole principali…» (0.21.0) ora si aspetta le regole nell'ordine delle Normative, senza quelle in «Mostra di più» e con l'orario del giorno.

## [0.44.0] - 2026-12-16
### Modificato
- Guida alla patente (richiesta di DaDo): il riquadro «Come fare la patente di pesca» è chiuso all'avvio e si apre toccando il titolo, come gli altri riquadri. Sta subito prima di «Da dove arrivano i dati», che torna a essere sempre l'ultima sezione. Le scelte fatte restano quando si richiude.

### Test
- 7 test nuovi (guida chiusa all'avvio, apertura con il tocco e con la tastiera, scelte che restano, posizione sopra le fonti anche nella schermata dei filtri, 360 e 1200 px in tema chiaro e scuro).
- Modificati: il test «la guida è l'ultima sezione» ora verifica che la guida venga subito prima delle fonti e che le fonti siano l'ultima; nei test della guida (0.41.0–0.43.0) si apre prima il riquadro; il test dell'avviso «Cookie e dati» della 0.43.0 parte dalla schermata dei filtri, come gli altri test dell'avviso (con la guida chiusa la pagina è più corta e l'avviso copre il pulsante «Andiamo a pesca!»).

## [0.43.0] - 2026-12-16
### Aggiunto
- Tragitto in auto (richiesta di DaDo): toccando uno sportello della guida alla patente si apre l'app delle mappe con il percorso in auto dalla posizione attuale (Mappe di Apple su iPhone e iPad, altrimenti Google Maps). L'app passa solo la destinazione: per le Cancellerie la ricerca «Cancelleria comunale, Comune, Ticino», per gli uffici turistici la posizione del loro indirizzo ufficiale. La partenza la decide l'app delle mappe. L'avviso «Cookie e dati» lo dice.
### Modificato
- Elenco degli sportelli più corto (richiesta di DaDo): si vedono i 3 più vicini; gli altri si aprono con «Mostra di più» e si richiudono con «Mostra di meno».
### Test
- 6 test nuovi; modificati 2 test della 0.41.0 e 0.42.0 (l'elenco chiuso mostra 3 sportelli invece di 8); 351 in totale.

## [0.42.0] - 2026-12-16
### Aggiunto
- Corso SaNa (richiesta di DaDo): con la patente dilettantistica compare «Non hai ancora l'attestato SaNa?» con il corso di introduzione alla pesca della FTAP (Rivera, in italiano), tasse, come iscriversi e i pulsanti «Iscriviti sul sito», «Chiama 079 250 63 37» e «Scrivi una email» (pagina www.ftap.ch/corsi.php letta due volte il 16.12.2026; date e posti liberi non si mostrano perché cambiano).
- Sportelli in ordine di distanza (richiesta di DaDo, scelta «Ordinati per Comune»): allo sportello le Cancellerie comunali (100 Comuni, swissBOUNDARIES3D 2026 di swisstopo) e, per la turistica, i 13 uffici turistici (posizione dal registro ufficiale degli indirizzi degli edifici di swisstopo) sono in un unico elenco dal più vicino al punto di partenza, in linea d'aria, con la distanza. Si vedono i primi 8, «Mostra tutti» apre l'elenco intero. Per le Cancellerie conta il territorio del Comune: nessuna fonte ufficiale dà i loro indirizzi. Cambiando il punto di partenza l'ordine si aggiorna.
- `scripts/build-sportelli.js` (a mano) prepara `data/comuni-ti.json` e le posizioni degli uffici in `data/patente-pesca.json`.
### Test
- 7 test nuovi; modificati 4 test della 0.41.0 (l'elenco allo sportello mostra i primi 8 sportelli invece di 13; la dilettantistica ora ha un elenco; il riquadro SaNa è escluso dal conteggio delle categorie; i link non cantonali FTAP e swisstopo sono ammessi tra le fonti); 345 in totale.

## [0.41.0] - 2026-12-16
### Aggiunto
- «Come fare la patente di pesca» (richiesta di DaDo): ultima sezione della pagina, una guida a bottoni. 1) Turistica (2 o 7 giorni, per prima) o dilettantistica (tutto l'anno); 2) online con l'app Pesca TI o cartacea allo sportello; 3) dove comprarla: link agli store e 5 passi nell'app, oppure Cancellerie comunali e i 13 uffici turistici del 2026 con indirizzo e telefono. Prezzi, condizioni (14 anni e attestato SaNa per la dilettantistica), luoghi e passi presi dalla legge cantonale sulla pesca (RL 923.100, stato 1° dicembre 2024), dal regolamento (RL 923.110, art. 12), dall'elenco dei punti di rilascio 2026 e dal volantino dell'app (luglio 2026) dell'Ufficio della caccia e della pesca; estratti con SHA-256 in `data/patente-pesca.fonte.txt`. Patente professionale esclusa.
- La guida si vede anche prima di «Andiamo a pesca!» e resta in fondo dopo la scelta di un'acqua. Se il file non si carica, un messaggio rimanda al Cantone.
- «Da dove arrivano i dati»: nuova fonte «Patente di pesca». Nessun dato salvato e nessun servizio esterno nuovo: l'avviso «Cookie e dati» non cambia.
### Test
- 8 test nuovi (testi e prezzi confrontati con gli estratti ufficiali, percorsi della guida, file mancante, posizione, 360 px chiaro e scuro); modificati 2 test della 0.22.0 (le fonti passano da 18 a 19 e i link da 16 a 17); 338 in totale.

## [0.40.1] - 2026-12-16
### Modificato
- Popup dei parametri della giornata (richiesta di DaDo): nella nota restano solo le parole «Ogni giudizio viene da una fonte citata in «Da dove arrivano i dati»». Tolte «Vale il più sfavorevole. Non è una probabilità di cattura.».
### Test
- 1 controllo aggiunto al test del popup (0.40.0); nessun altro test modificato; 330 in totale.

## [0.40.0] - 2026-12-16
### Aggiunto
- Toccando il pesce della «Valutazione della giornata» si apre un popup (richiesta di DaDo) con i parametri usati: livello e temperatura, temperatura del lago, periodi di pesca, zone di protezione, ognuno con la sua icona colorata e il suo giudizio. Si chiude con «Chiudi», con Esc o toccando fuori. Il pulsante «Chiudi» è pieno (verde sonar in tema scuro) per distinguersi dal fondo.
- Percentuali dinamiche (richiesta di DaDo): nuovo file `data/pesi-giornata.json` dove DaDo potrà inserire, senza toccare il codice, la percentuale di ogni giudizio (verde, giallo, rosso) e il peso di ogni parametro. Con i valori il popup mostra la percentuale di ogni parametro e la «Valutazione totale» (media pesata dei parametri con un giudizio; il grigio non conta). Il totale compare solo se ci sono tutti i valori che servono. Oggi il file è vuoto: nessuna percentuale.
### Test
- 9 test nuovi; modificati 2 test della 0.39.1 (non contano più il testo dentro il popup chiuso); 330 in totale.

## [0.39.1] - 2026-12-16
### Modificato
- Valutazione della giornata più semplice da leggere (richiesta di DaDo): a schermo restano solo il titolo e il pesce colorato. Tolti il giudizio scritto, i motivi e la nota; giudizio e motivi restano leggibili dai lettori di schermo.
### Test
- 1 test nuovo; modificati 2 test della 0.39.0 (non cercano più la nota e controllano la dimensione del titolo invece del giudizio scritto); 321 in totale.

## [0.39.0] - 2026-12-16
### Aggiunto
- Valutazione della giornata (richiesta di DaDo, scelta «Pesce colorato riassuntivo»): quando scegli un'acqua, prima dei dati compare un pesce verde, giallo o rosso che riassume i giudizi con una fonte (livello e temperatura, temperatura del lago, periodi di pesca, zone di protezione). Vale il più sfavorevole, con il motivo scritto accanto. Meteo e insetti non entrano: non hanno un giudizio con fonte. Nessuna percentuale di riuscita finché DaDo non dà parametri e pesi; l'app dice che non è una probabilità di cattura.
- Toccando un'acqua la pagina scorre alla valutazione della giornata (prima scorreva al riquadro del livello).
### Test
- 5 test nuovi; modificato 1 test esistente (0.22.x): ora controlla che la pagina scorra alla valutazione della giornata invece che al riquadro del livello; 320 in totale.

## [0.38.1] - 2026-12-16
### Corretto
- Riquadro di un settore sulla carta (segnalazione di DaDo): in tema scuro il pulsante «Regole del settore» aveva testo chiaro su fondo bianco e sembrava disattivato. Ora è pieno (acqua profonda con testo bianco) da fermo e diventa chiaro quando lo tocchi, in tutti e due i temi.
### Test
- 2 test nuovi (tema chiaro e scuro, con il contrasto); nessun test esistente modificato; 315 in totale.

## [0.38.0] - 2026-12-16
### Aggiunto
- All'apertura dell'app il pesce e la tecnica preferiti del profilo sono già scelti nei filtri (scelta di DaDo). Succede una volta sola: se poi cambi un filtro, resta la tua scelta. Non succede senza consenso o se il valore non è più negli elenchi. L'acqua preferita per ora non filtra: i dati non distinguono fiume e torrente.
### Test
- 4 test nuovi; nessun test esistente modificato; 313 in totale.

## [0.37.0] - 2026-12-16
### Aggiunto
- Profilo del pescatore (scelta di DaDo) nel riquadro del diario: pesce preferito, tecnica preferita (dagli elenchi dell'app) e acqua preferita (fiume, torrente, lago, laghetto alpino). Resta solo sul telefono (`localStorage`, chiave `herefishy-profilo-v1`) e solo con il consenso; «Rifiuta» lo cancella. Per ora il profilo non cambia i filtri.
### Modificato
- La domanda sulle schiuse del diario compare solo se la tecnica preferita del profilo è la pesca a mosca; altrimenti l'uscita si salva con `schiusa: null`.
- Avviso «Cookie e dati»: aggiunto il profilo tra i dati salvati sul telefono.
### Test
- 6 test nuovi. Modificati i test della 0.36.0 «Schiusa nel diario»: ora partono con un profilo che ha la mosca come tecnica preferita, perché la domanda compare solo così; 309 in totale.

## [0.36.0] - 2026-12-15
### Aggiunto
- Diario (scelta di DaDo): domanda «Hai visto insetti uscire dall'acqua e volare via?» con «Non ho fatto caso» (di base), «Sì» e «No, ho guardato e non c'era». Con «Sì» si possono aggiungere l'ora (dentro l'uscita) e il gruppo di insetti. Si salva nel campo `schiusa` dell'uscita (`null`, `{vista:false}` o `{vista:true, ora, insetti}`), compare nell'elenco ed entra nel file esportato (formato 1, campo in più compatibile). Serve a raccogliere osservazioni proprie, anche dei giorni senza schiusa, per una futura previsione. L'avviso «Cookie e dati» non cambia: la schiusa fa parte del diario, già indicato.
### Test
- 7 test nuovi; nessun test esistente modificato; 303 in totale.

## [0.35.0] - 2026-12-15
### Modificato
- Carta dei settori (richiesta di DaDo): contorni rossi tratteggiati più spessi (3 px fino a zoom 10, poi 1 px in più a ogni livello, al massimo 7), su un bordo bianco che li stacca dalla carta.
### Aggiunto
- Il settore toccato si colora di verde tenue finché la sua scheda è aperta.
- Il fiume o lago scelto nell'elenco resta evidenziato sulla carta con un alone verde tenue sotto il tratto blu; resta anche quando l'elenco si aggiorna e sparisce se l'acqua esce dal raggio.
### Test
- 4 test nuovi; nessun test esistente modificato; 296 in totale.

## [0.34.0] - 2026-12-15
### Aggiunto
- Tratti ufficiali delle zone di protezione dal geodato cantonale «Zone di protezione ittica» (AC-064.1), con lo stesso permesso di CCGeo. `scripts/build-zone-geo.js` scrive `data/zone-geo.json` (circa 38 KB): le 49 zone dove la pesca è vietata (art. 2, 3 e 4 del decreto 2025–2030), ognuna legata al suo punto del decreto; tutti i punti hanno il loro tratto. Le zone di solo divieto delle reti non si tengono.
- Riquadro «Zone di protezione»: prima le zone il cui tratto tocca l'acqua scelta (a meno di 60 m), con «Nel raggio» o «Fuori dal raggio» e il pulsante «Mostra sulla carta»; poi gli altri punti del decreto che la nominano. I tratti sono disegnati in rosso sulla carta, con un popup.
- Giudizio del riquadro: «tratto vietato nel raggio» (giallo) se una zona in vigore nel giorno scelto tocca l'acqua entro il raggio, altrimenti «nessuna zona nel raggio» (verde). Senza il file dei tratti resta il confronto per nome.
- Come dice l'art. 7 del decreto, l'app avvisa che fanno stato le descrizioni ufficiali e il disegno è indicativo. Riquadro delle fonti aggiornato; l'avviso «Cookie e dati» non cambia.
### Test
- 8 test nuovi. Modificato il test della 0.31.0 «periodi e zone seguono lo stato mostrato nei riquadri»: ora simula il file dei tratti mancante, perché con i tratti reali il giudizio è cambiato come richiesto; 292 in totale.

## [0.33.0] - 2026-12-15
### Aggiunto
- Confini ufficiali dei settori di pesca dal geodato cantonale «Settori di pesca» (TI-035.1), dopo il via di CCGeo del 15.12.2026 (condizioni di utilizzo cantonali, «Fonte: Amministrazione cantonale – Canton Ticino», fair use). `scripts/build-settori-geo.js` fa due richieste al WFS del Cantone e scrive `data/settori-geo.json` (139 settori semplificati a 10 m, circa 315 KB). Il telefono legge solo il file dal sito: non contatta il Cantone.
- Tabella dei fiumi: la colonna «Settore» mostra i settori del tratto entro il raggio (più di uno se il fiume li attraversa). Controllo dello script: 8187 tratti di fiume ufficiali su 8242 cadono nel settore del loro codice.
- Carta: pulsante «Mostra i settori della patente». Con i settori accesi un tocco su un settore apre nome, tipo e osservazioni ufficiali, con «Regole del settore»; la partenza si sposta trascinando il galleggiante.
- Regole di un fiume: indicano il settore e tengono solo le regole di settore che riguardano il tratto nel raggio.
- Riquadro «Da dove arrivano i dati»: nuova voce «Confini dei settori di pesca». L'avviso «Cookie e dati» non cambia: nessun dato nuovo salvato e nessun servizio nuovo contattato dal telefono.
### Test
- 9 test nuovi. Modificati: il test della 0.20.1 (ora simula il file dei confini mancante, testi aggiornati) e i due del riquadro delle fonti (18 riquadri e 16 link, nuovo link alle condizioni d'uso cantonali); 284 in totale.

## [0.32.2] - 2026-12-14
### Modificato
- Il riquadro delle regole (pulsante «Regole») compare subito sotto «Acque nel raggio», non più sopra sotto la carta (richiesta di DaDo); anche dopo aver scelto un'acqua resta sotto l'elenco e prima del diario.
### Test
- 2 test nuovi (360 e 1280 px). Modificato il test della 0.21.2: ora controlla che le regole vengano dopo «Acque nel raggio» invece che dopo la didascalia della carta; 275 in totale.

## [0.32.1] - 2026-12-13
### Corretto
- Il pulsante «Oggi» non si sovrappone più alla casella del giorno sul telefono (segnalato da DaDo): la casella può stringersi e, se non c'è posto, il pulsante va a capo sotto di essa.
### Test
- 3 test nuovi (320, 360 e 400 px, anche con una casella che non si stringe, come su Safari); 273 in totale.

## [0.32.0] - 2026-12-13
### Modificato
- Dopo la ricerca le sezioni «Laghi» e «Fiumi» dell'elenco sono chiuse, con il numero di acque nel titolo; si aprono e si richiudono toccando il titolo, ciascuna per conto suo, e restano come le ha lasciate l'utente quando l'elenco si aggiorna (richiesta di DaDo).
### Test
- 4 test nuovi. Nei test esistenti l'aiuto `avvia` (tests/helpers.js) ora apre le due sezioni e torna in cima alla pagina, così le prove precedenti restano uguali; 270 in totale.

## [0.31.3] - 2026-12-13
### Modificato
- Al posto del pesce, ogni riquadro ha un'icona a tema con gli stessi colori e la stessa parola accanto (richiesta di DaDo): goccia per «Livello e temperatura», termometro per «Temperatura del lago», nuvola per il meteo, calendario per i periodi, scudo per le zone di protezione, insetto per gli insetti d'acqua.
### Test
- 1 test nuovo; nel test della 0.31.0 l'icona attesa è `svg.ricon` (prima `svg.rfish`); 266 in totale.

## [0.31.2] - 2026-12-13
### Modificato
- Anche il riquadro «Insetti d'acqua» è chiuso e ha il pesce colorato accanto al titolo (richiesta di DaDo), con la regola dell'etichetta sui fiumi: verde se almeno una specie trovata vicino all'acqua ha adulti raccolti in Ticino nel mese scelto, giallo se no, grigio senza ritrovamenti vicini o senza dati.
### Test
- 2 test nuovi. I test degli insetti (0.26.0) e della temperatura nel calendario (0.29.0) ora aprono il riquadro prima di leggerlo; 265 in totale.

## [0.31.1] - 2026-12-13
### Corretto
- «Cambia i filtri» non apre più subito il calendario sul telefono (segnalato da DaDo): il cursore va sul titolo «Quando vai a pescare?» invece che sulla casella del giorno.
### Test
- 1 test nuovo; nei due test della 0.24.0 il cursore atteso è ora sul titolo (prima sulla casella del giorno); 263 in totale.

## [0.31.0] - 2026-12-13
### Modificato
- I riquadri «Livello e temperatura», «Temperatura del lago», «Meteo vicino all'acqua», «Periodi di pesca» e «Zone di protezione» sono chiusi: si apre il contenuto toccando il titolo (richiesta di DaDo).
### Aggiunto
- Scelta un'acqua, accanto a ogni titolo compare un pesce colorato con una parola che lo spiega (scelta di DaDo: tre colori, nessun punteggio numerico). Si usano solo giudizi con fonte già presenti nell'app: pericolo di piena, torbidità e temperatura per specie (verde «nessun limite», giallo «attenzione», rosso «sconsigliato»); temperatura del lago dal modello Alplakes per la specie scelta; periodi di pesca (aperta, da verificare, solo temolo, chiusa); zone del decreto (nominata o non nominata). Grigio quando i dati non permettono un giudizio; il meteo è sempre grigio, perché per il meteo non c'è un giudizio con fonte.
### Test
- 6 test nuovi; 262 in totale.

## [0.30.0] - 2026-12-13
### Modificato
- Quando si tocca un fiume o un lago, i suoi dati (livello, laghi, meteo, periodi, zone, insetti) vengono subito dopo la carta e l'elenco delle acque scende sotto di loro, prima del diario e delle fonti (richiesta di DaDo). La pagina scorre all'inizio dei dati dell'acqua scelta. Prima della scelta l'ordine resta quello di prima.
### Test
- 4 test nuovi (ordine a 360, 720 e 1280 px; seconda scelta dall'elenco). Modificato il test della 0.22.2: ora controlla che la pagina vada ai dati dell'acqua e non alla carta, invece di restare ferma; 256 in totale.

## [0.29.0] - 2026-12-12
### Aggiunto
- Temperatura dell'acqua nel calendario degli adulti (scelta di DaDo): mostra l'ultima misura di oggi della stazione UFAM più vicina che misura la temperatura sullo stesso corso d'acqua o lago, con l'ora e il nome della stazione. Se le stazioni non la misurano o non ce ne sono, lo dice. Non si calcola l'ora della schiusa: gli studi trovati legano la temperatura al periodo dell'anno, non all'ora del giorno (annotato in `MIGLIORIE.md`).
### Test
- 3 test nuovi (misura mostrata come testo, stazione senza temperatura e fiume senza stazione, servizio UFAM assente); 252 in totale.

## [0.28.0] - 2026-12-12
### Aggiunto
- Etichetta degli insetti sui fiumi con la pesca a mosca (scelta di DaDo): pallino verde se almeno una specie trovata vicino al fiume ha adulti raccolti in Ticino nel mese del giorno scelto, giallo se ci sono specie ma nessuna con adulti in quel mese, grigio se vicino al fiume non ci sono ritrovamenti. Il testo accanto al pallino dice sempre cosa significa. Niente rosso, perché "nessun dato" non vuol dire "niente insetti". Solo per i fiumi; con le altre tecniche non compare.
### Test
- 3 test nuovi (colori e cambio di giorno, nessuna etichetta senza la mosca, file assente); 249 in totale.

## [0.27.0] - 2026-12-12
### Aggiunto
- "Calendario degli adulti" nel riquadro degli insetti (scelta di DaDo): per il mese del giorno scelto dice quante specie trovate vicino all'acqua hanno adulti già raccolti in Ticino in quel mese, e per ogni gruppo quante raccolte di adulti ci sono in quel mese, su quante in tutto l'anno, e il mese con più raccolte. Le specie con adulti nel mese scelto vanno in cima con l'etichetta "adulti a {mese}"; ogni specie mostra i mesi in cui sono stati raccolti adulti. Solo conteggi dei dati GBIF: niente percentuali, e l'app avverte che non è una previsione di schiusa. Cambiando giorno il calendario si aggiorna.
### Test
- 3 test nuovi (calendario, cambio di giorno, mese senza adulti; 246 in totale). Modificato il test "più di 5 specie": ora conta solo la lista delle specie, perché il calendario ha una sua lista.

## [0.26.1] - 2026-12-12
### Modificato
- Il riquadro "Insetti d'acqua" compare solo se la tecnica scelta è la pesca a mosca (richiesta di DaDo); con le altre tecniche il file degli insetti non si scarica nemmeno. I test degli insetti ora scelgono prima la mosca; 1 test nuovo (243 in totale).

## [0.26.0] - 2026-12-12
### Aggiunto
- Riquadro "Insetti d'acqua" (richiesta di DaDo, per la pesca a mosca): toccando un fiume o un lago mostra le effimere, i plecotteri e i tricotteri ritrovati nei dintorni (le 5 più trovate per gruppo, con un pulsante per vederle tutte), con numero di ritrovamenti, anni, mesi divisi per stadio (larva, adulto) quando il dato lo dice, distanza e precisione del punto. Fonte: GBIF.org, soprattutto le banche dati nazionali di info fauna (CC BY 4.0); ogni raccolta è citata con licenza e link. Un ritrovamento vale per un'acqua solo se l'acqua passa entro la precisione del dato. L'app avverte che i dati non dicono se l'insetto c'è oggi né prevedono schiuse.
- `scripts/build-insetti.js` e l'automazione "Dati insetti d'acqua" (avvio manuale) preparano `data/insetti-ti.json`.
- Nuova scheda "Insetti d'acqua" in "Da dove arrivano i dati?".
- 9 test nuovi (uno controlla il file vero, uno lo script con un GBIF simulato, uno il pulsante "Mostra tutte"): 242 in totale.
### Modificato (test)
- I test delle fonti contano 17 schede e 15 link invece di 16 e 14, e accettano il link di GBIF.

## [0.25.1] - 2026-12-12
### Modificato
- "Da dove arrivano i dati?" è ora un'informativa discreta (richiesta di DaDo): titolo con il punto di domanda, più piccolo e grigio, senza riquadro, solo una linea sopra. Il contenuto non cambia. Aggiornato il test che leggeva il titolo senza "?"; 1 test nuovo sull'aspetto (233 in totale).

## [0.25.0] - 2026-12-12
### Aggiunto
- Avviso "Cookie e dati" con Accetta e Rifiuta (richiesta di DaDo, scelta "Rifiuta = niente salvato"). Compare alla prima apertura e si riapre con "Cookie e dati" nel piè di pagina. Spiega che l'app non usa cookie, pubblicità o tracciamento, cosa salva sul telefono e quali servizi esterni ricevono l'indirizzo IP. Con Accetta l'app salva partenza, raggio, sfondo e diario; con Rifiuta o senza scelta non salva niente e il diario è spento (resta salvata solo la scelta). Rifiutare dopo aver accettato cancella i dati salvati; se c'è un diario chiede prima conferma e invita a esportarlo. Riferimento: promemoria IFPDT sui cookie, marzo 2026 (art. 45c LTC).
- 8 test nuovi (232 in totale).
### Modificato (test)
- La simulazione dei test parte con la scelta "Accetta" già fatta, così i test esistenti continuano a verificare il salvataggio come prima.

## [0.24.1] - 2026-12-12
### Modificato
- Sotto "Usa la mia posizione" la frase è ora "oppure cerca una località ticinese": tolto "o tocca la carta", perché all'apertura la carta non si vede ancora (richiesta di DaDo). 1 test nuovo (224 in totale).

## [0.24.0] - 2026-12-12
### Aggiunto
- Pulsante "Andiamo a pesca!" sotto i filtri (richiesta di DaDo). All'apertura si vedono solo i filtri, le fonti e il piè di pagina; carta, acque nel raggio, riquadri di dettaglio e diario compaiono dopo il pulsante. I filtri si riducono a un riepilogo ("I tuoi filtri": giorno, partenza, raggio, specie, tecnica) con il pulsante "Cambia i filtri", che li riapre lasciando visibili i risultati, aggiornati a ogni cambio; "Andiamo a pesca!" li richiude. Su computer, prima del pulsante, i filtri stanno in una colonna centrale. La carta viene ridimensionata quando compare.
- 8 test nuovi (avvio, riepilogo, Cambia i filtri, tastiera, 360 px chiaro e scuro, 1200 px, senza carta): 223 in totale.
### Modificato (test)
- Il comando `open` dei test preme "Andiamo a pesca!" e poi "Cambia i filtri", così i test esistenti trovano filtri e risultati visibili come prima; tre test che aprivano la pagina da soli (due "Riprova" e il diario dopo il ricaricamento) fanno lo stesso.

## [0.23.1] - 2026-12-12
### Modificato
- Nel piè di pagina c'è l'anno corrente accanto al ©, preso dalla data del telefono, così cambia da solo ogni anno (richiesta di DaDo). Aggiornato il test del piè di pagina e aggiunto un test con la data spostata al 2027 (215 in totale).

## [0.23.0] - 2026-12-12
### Aggiunto
- Piè di pagina con il marchio "Pess, Grapin e Capott", "© Diritti riservati" e la versione dell'app (richiesta di DaDo). La versione viene da `APP_VER`, che un test confronta già con `package.json`. 3 test nuovi (214 in totale).

## [0.22.3] - 2026-12-12
### Modificato
- Nell'elenco delle tecniche la pesca a mosca si chiama ora "Pesca a mosca (secca, ninfe, streamer)" invece di "(moschette, ninfe, streamer)" (richiesta di DaDo). Le regole citate restano con le parole ufficiali delle Normative ("moschette"). Il test che leggeva il vecchio nome è stato aggiornato (211 test).

## [0.22.2] - 2026-12-12
### Corretto
- Toccando il nome di un fiume o di un lago nell'elenco la pagina non salta più alla carta (segnalazione di DaDo): resti dove sei, la carta si centra comunque sull'acqua scelta e i riquadri di dettaglio sotto l'elenco si aggiornano. 1 test nuovo che riproduce il problema a 360 px (211 in totale).

## [0.22.1] - 2026-12-12
### Modificato
- Nuovo ordine della pagina chiesto da DaDo: Quando vai a pescare, Punto di partenza, Raggio d'azione, Che pesce cerchi, Come vuoi pescare, carta, Acque nel raggio (con i riquadri di dettaglio dell'acqua toccata), Diario, Da dove arrivano i dati. Sul telefono la carta non sta più in cima ma dopo le scelte; sul computer le scelte restano nella colonna di sinistra e carta, elenco, diario e fonti in quella di destra.
- Il test "sul telefono la carta viene prima dei comandi" ora verifica il contrario, perché il comportamento richiesto è cambiato; 2 test nuovi sull'ordine a 360 e 1200 px (210 in totale).

## [0.22.0] - 2026-12-12
### Aggiunto
- Riquadro espandibile "Da dove arrivano i dati" in fondo alla pagina (richiesta di DaDo), chiuso all'avvio: 16 schede, una per fonte, con a cosa serve, chi la fornisce, licenza o frequenza di aggiornamento e link ufficiale. I link sono gli stessi già usati dai dati dell'app (un test lo verifica). Si apre e si chiude con un pulsante, anche da tastiera.
- Le note sulle fonti nei singoli riquadri restano dove sono, perché lì compaiono anche i messaggi di errore e di assenza di rete.
- 5 test nuovi (208 in totale).

## [0.21.3] - 2026-12-12
### Rimosso
- Su richiesta di DaDo: i quattro riquadri dei numeri (superficie coperta, località nel raggio, confine nord/sud, confine ovest/est) e il riquadro "Località e laghi nel raggio". Le località di riferimento restano per la ricerca offline, il nome della posizione GPS e il disco di riserva senza carta.
- L'attribuzione "Carte e ricerca: © swisstopo" con il link alle condizioni d'uso è passata nella nota sotto "Acque nel raggio".
- Test: tolte le verifiche della superficie, dell'elenco delle località e delle caselle dei numeri (0.3.1); aggiunto un test che verifica la rimozione e l'attribuzione (203 in totale).

## [0.21.2] - 2026-12-12
### Modificato
- Su richiesta di DaDo le regole aperte con il pulsante "Regole" compaiono sotto la didascalia della carta ("Tocca la carta o trascina il galleggiante…") invece che in una finestra sopra la pagina. La pagina resta utilizzabile; "Chiudi le regole" o Esc le chiudono e il fuoco torna sul pulsante.
- Test della tastiera aggiornato al nuovo comportamento e test nuovo sulla posizione (209 in totale); tolto il limite di altezza della finestra, che non vale più per un riquadro nella pagina.

## [0.21.1] - 2026-12-12
### Modificato
- Su richiesta di DaDo le regole non compaiono più nelle righe dell'elenco: ogni acqua ha un pulsante "Regole" che apre una finestra con lo stato del giorno scelto (periodo di pesca, regola della specie, nota della tecnica, zone di protezione nominate nel decreto), le regole principali e speciali (titolo breve e testo ufficiale da aprire) e i link al regolamento e alle Normative. Si chiude con "Chiudi" (sempre visibile) o con Esc. Toccare il nome porta ancora sulla carta e ai dettagli, senza popup sulla carta.
- Nelle righe restano i dati sulle condizioni dell'acqua (giudizio, temperatura per specie, misure, meteo, previsione).
- I test che leggevano periodo, specie, tecnica e zone nella riga ora aprono il pulsante "Regole" e leggono la finestra; i test del popup sulla carta (0.21.0) sono sostituiti da quelli della finestra. 1 test in più (208 in totale).

## [0.21.0] - 2026-12-12
### Aggiunto
- Popup con le regole quando si tocca un'acqua dell'elenco (richiesta di DaDo): titolo breve di ogni regola e testo ufficiale da aprire con un tocco (scelta di DaDo), articolo e link al regolamento RL 923.110 e alle Normative 2026. Regole principali secondo il tipo d'acqua (corsi d'acqua, laghi numerati nella cartina, Verbano e Ceresio, Tresa) e regole speciali solo di quell'acqua; le regole che valgono per tratti lo dicono. I laghi non numerati nella cartina hanno solo le regole di tutte le acque e un avviso.
- Il popup si apre sulla carta nel punto più vicino dell'acqua; senza carta le stesse regole compaiono sotto "Periodi di pesca". Se il file delle regole manca, un messaggio rimanda al sito della pesca del Cantone.
- `data/settori-regole.json`: 42 regole citate parola per parola dalle Normative 2026 (un test le confronta con il testo del PDF), preparate anche per il futuro popup dei settori della cartina. La regola dei settori BD2, BD3, BN1, BN2 (massimo 3 trote e salmerini) si mostra per Ticino e Moesa, le acque della misura di 30 cm a cui il testo stesso rimanda.
- 9 test nuovi (207 in totale).

## [0.20.1] - 2026-12-12
### Modificato
- Tabella dei fiumi: la terza colonna ora si chiama "Settore" come per i laghi e non mostra più la direzione (richiesta di DaDo). Il settore dei fiumi non è ancora indicato (trattino con spiegazione per i lettori di schermo e nota sotto la tabella): un fiume attraversa più settori e servono i confini ufficiali dello strato cantonale dei settori, che richiede il permesso di ccgeo@ti.ch. La direzione resta nel messaggio quando si tocca il nome.
- Il test 0.8.0 che si aspettava "Direzione" nell'intestazione dei fiumi ora si aspetta "Settore", perché il comportamento richiesto è cambiato. 1 test nuovo (198 in totale).

## [0.20.0] - 2026-12-12
### Aggiunto
- Nuova scelta "Come vuoi pescare?" con 7 tecniche per acque dolci, con nomi comuni legati al testo ufficiale che le regola (scelta di DaDo): galleggiante con esca naturale, pesca a fondo con esca naturale, spinning, pesciolino da esca, pesca a mosca, traina dalla barca, pesca notturna dalla riva. Escluse reti e bilancino, pesca con pasturazione, sul ghiaccio, subacquea e a strappo.
- Citazioni parola per parola dalle Normative di pesca 2026 (RALCSP e allegati per Verbano, Ceresio e Tresa) in `data/tecniche-pesca.json`; un test le confronta con il testo estratto dal PDF.
- Il filtro toglie solo le acque dove la tecnica è vietata di sicuro: traina fuori dai laghi (fiumi), pesca notturna fuori da Verbano, Ceresio e Tresa, esca naturale e spinning nei tratti del temolo in ottobre e novembre. Negli altri casi l'acqua resta con una nota (per esempio "Da verificare" per la pesca di fondo nel basso Ticino, Brenno, Moesa e Maggia dal 15 marzo al 31 maggio, o "Pasturazione vietata"). Nel dettaglio dell'acqua si vedono i testi ufficiali con l'articolo.
- 11 test nuovi (197 in totale).
### Modificato
- Due test del diario (0.19.0) leggevano la versione scritta a mano ("0.19.0"): ora la leggono da `package.json`, così non vanno toccati a ogni rilascio. Il comportamento verificato non cambia.

## [0.19.0] - 2026-12-12
### Aggiunto
- Nuova sezione "Diario delle uscite" (versione completa scelta da DaDo): acqua (dall'elenco nel raggio), giorno, ora di inizio e fine, specie cercata, catture per specie con numero e misure facoltative in cm, esca o tecnica, note. Si salvano anche le uscite senza catture, necessarie per stimare in futuro il peso di ogni parametro.
- Tutto resta nel telefono (memoria del browser): nessun dato viene inviato. Per le uscite registrate il giorno stesso si salvano anche i dati mostrati dall'app per quell'acqua (giudizio, misure UFAM e hydrodaten, meteo, previsione, temperatura del lago, alba e tramonto); per i giorni passati no, perché le misure del momento non li descrivono.
- Elenco delle uscite salvate, eliminazione solo dopo conferma, esportazione volontaria in un file JSON.
- Controlli con messaggi chiari: ore mancanti o invertite, giorno futuro, numeri e misure non validi. Se il diario salvato è danneggiato non viene sovrascritto.
- 8 test nuovi (186 in totale).

## [0.18.0] - 2026-12-12
### Aggiunto
- Archivio giornaliero dei dati che a ogni aggiornamento si perdono (hydrodaten, previsioni MeteoSvizzera, temperatura dei laghi Alplakes), per poter in futuro stimare il peso di ogni parametro (scelta di DaDo). Ogni sera alle 22:50 (ora invernale) `.github/workflows/archivio.yml` esegue `scripts/archivia.js` e aggiunge `storico/AAAA/AAAA-MM-GG.json.gz` (circa 35 KB) al ramo `storico`, senza sovrascrivere i giorni precedenti. Nessun dato degli utenti. Le misure UFAM e MeteoSvizzera hanno già un archivio ufficiale e non si copiano.
- L'app non cambia.
- 3 test nuovi (178 in totale).

## [0.17.0] - 2026-12-12
### Aggiunto
- Sotto ogni acqua un giudizio: "nessun limite nei dati disponibili", "attenzione" o "sconsigliato", con i motivi. L'ordine dell'elenco resta per distanza.
- Criteri scelti da DaDo, tutti con fonte: grado di pericolo di piena attuale dalla stazione hydrodaten (2–3: attenzione, 4–5: sconsigliato; testi ufficiali UFAM dei 5 gradi in `data/pericolo-piena.json`, estratti con SHA-256 in `data/pericolo-piena-fonte.txt`); torbidità da 20 NTU: attenzione (riassunto Oregon DEQ 2014, citazioni in `data/torbidita-fonte.json`; soglia indiretta, riferita a esposizioni di 2–3 settimane); temperatura dell'acqua per la specie scelta, misurata o dal modello dei laghi ("Meglio evitare": attenzione, "Sconsigliato": sconsigliato).
- Nel dettaglio "Livello e temperatura": il consiglio di comportamento ufficiale del grado di pericolo e, con acqua torbida, la citazione della fonte con la traduzione.
- Pericolo e torbidità sono misure attuali: il giudizio li usa solo per oggi.
- 7 test nuovi (175 in totale).

## [0.16.0] - 2026-12-12
### Aggiunto
- Con una specie scelta, sul Lago Maggiore e sul Lago di Lugano il consiglio sulla temperatura ("Sconsigliato", "Meglio evitare", nella norma, troppo fredda) usa anche la temperatura del modello Alplakes a 1 m, per il giorno scelto fino a dove arriva il modello. Quando a 1 m l'acqua non va bene, si dice a quali profondità (5–50 m) è adatta, oppure che non lo è a nessuna. Per il Ceresio un consiglio per bacino.
- Stesse soglie con fonte del consiglio dalle stazioni (UFAM gwa 3/2010; Souchon e Tissot 2012). Il testo dice "secondo il modello" e il dettaglio avvisa che le temperature sono calcolate, non misurate.
- Se una stazione UFAM misura la temperatura del lago, vale la misura e non il modello.
- 6 test nuovi (168 in totale).

## [0.15.0] - 2026-12-12
### Aggiunto
- Temperatura dell'acqua del Lago Maggiore e del Lago di Lugano (bacini nord e sud) per il giorno scelto, dal modello Simstrat di Alplakes (Eawag), scelta di DaDo. Sotto il lago: media del giorno a 1 m di profondità.
- Nuova sezione "Temperatura del lago": profilo a 1, 5, 10, 20, 30 e 50 m, profondità del termoclino, intervallo dovuto all'incertezza della previsione meteo (se almeno 0,1 °C), fino a quale giorno arriva il modello. Avviso chiaro: valori calcolati da un modello, non misurati.
- Fonte: Alplakes, Eawag (CC BY 4.0, "Data: Alplakes, Eawag"). L'API non accetta richieste dal sito dell'app: `scripts/build-laghi.js`, eseguito ogni 6 ore da `.github/workflows/dati-laghi.yml` (7 richieste con pausa e User-Agent del progetto, come chiede Alplakes), pubblica `laghi-ti.json` (circa 4 KB) nel ramo `dati-laghi`. Il file si scarica solo se nel raggio c'è uno dei due laghi; la posizione non viene inviata.
- Se il file manca o si è offline: avviso e l'elenco resta. Per gli altri laghi il dettaglio dice che il modello non li copre.
- 9 test nuovi (162 in totale).

## [0.14.0] - 2026-12-12
### Aggiunto
- Previsione meteo per il giorno scelto sotto ogni fiume e lago: il tempo (descrizione ufficiale del simbolo di MeteoSvizzera, valida per le ore del giorno), temperatura minima e massima dell'aria e precipitazioni della giornata, nel punto di previsione MeteoSvizzera più vicino all'acqua (stazione o centro del codice postale).
- Nella sezione "Meteo vicino all'acqua": nome, distanza e altitudine del punto di previsione (per i laghi anche la quota del lago), l'intervallo delle precipitazioni (8 casi su 10) e l'ora di calcolo della previsione.
- Scelta di DaDo: oltre 7 giorni da oggi la previsione non si mostra e non si considera; per i giorni passati non c'è. Previsione più vecchia di 12 ore: segnalata.
- Fonte: previsioni locali MeteoSvizzera (ogd-local-forecasting su data.geo.admin.ch, "Fonte: MeteoSvizzera"). I file nazionali pesano circa 1,3 MB per parametro: `scripts/build-previsioni.js`, eseguito ogni 3 ore da `.github/workflows/dati-previsioni.yml`, tiene solo i punti del Ticino e pubblica `previsioni-ti.json` (circa 30 KB compresso) nel ramo `dati-previsioni`. La posizione non viene inviata.
- Descrizioni dei simboli: testi ufficiali in italiano dal repository MeteoSwiss `opendata-localforecast-demos` (copia identica con SHA-256 in `data/meteo-simboli.fonte.json`, estratto in `data/meteo-simboli.json`). Le grafiche di MeteoSvizzera sono proprietarie e non si usano.
- Se il file manca o si è offline: avviso e l'elenco delle acque resta.
- 10 test nuovi (153 in totale).

## [0.13.0] - 2026-12-11
### Aggiunto
- Sotto ogni fiume e lago: le ultime misure della stazione meteorologica automatica di MeteoSvizzera più vicina al punto dell'acqua (nome e altitudine della stazione): temperatura dell'aria, vento medio con direzione e raffiche, pressione ridotta al livello del mare con la variazione delle ultime 3 ore, ora della misura (segnalata se ha più di 2 ore). Scelta di DaDo: prima le misure, poi le previsioni.
- Nuova sezione "Meteo vicino all'acqua": toccando un'acqua si vedono anche pioggia e sole dell'ultima ora, umidità e il link alla stazione sul sito di MeteoSvizzera. La pressione è mostrata come dato ma non entra nei consigli: non ci sono studi che la colleghino all'appetito dei pesci.
- Fonte: dati aperti MeteoSvizzera (data.geo.admin.ch, CC BY 4.0, "Fonte: MeteoSvizzera"). Si scaricano solo i file del giorno delle stazioni usate (circa 15 KB l'uno), al massimo una volta ogni 10 minuti; la posizione non viene inviata.
- Elenco delle 13 stazioni nel riquadro del Ticino (compresa Grono) dai metadati ufficiali (`data/meteo-stazioni-meta.csv`), preparato da `scripts/build-meteo.js` in `data/meteo-stazioni-ti.json`.
- Se MeteoSvizzera non risponde o si è offline: avviso e l'elenco delle acque resta.
- 11 test nuovi (143 in totale), tra cui quello per le stazioni che non misurano tutti i parametri (errore trovato durante le prove e corretto prima del rilascio).

## [0.12.0] - 2026-12-11
### Aggiunto
- Nel riquadro "Quando vai a pescare?": alba e tramonto per il giorno scelto e il punto di partenza, calcolati sul telefono (nessuna richiesta in rete, la posizione non esce dal dispositivo). Orari per orizzonte libero, con l'avviso che in valle il sole può arrivare più tardi; scarto massimo 2 minuti rispetto alla libreria astronomica astral, verificato su tutto il 2026.
- Con la trota fario scelta: le finestre di maggiore attività, crepuscolo e alba (un'ora prima e dopo tramonto e alba, come nello studio), e sotto le acque con la temperatura misurata oggi quanto la trota è attiva: meno del 10% del tempo sotto 4 °C, circa 28% tra 8 e 12 °C, oltre 40% da 12 °C. Fonte: Ovidio e altri (2002), Hydrobiologia 470, scelta di DaDo ("solo fattori con studi"). Oltre 17,2 °C (fuori dall'intervallo studiato) e per le altre specie nessuna frase.
- Estratti dello studio con impronta SHA-256 in `data/attivita-fonti.txt`; dati in `data/attivita-specie.json`. Se il file manca restano alba e tramonto.
- 15 test nuovi (132 in totale).

## [0.11.0] - 2026-12-11
### Aggiunto
- Con una specie scelta, sotto ogni acqua con la temperatura misurata dalla stazione UFAM compare un consiglio: "Sconsigliato", "Meglio evitare", temperatura nella norma oppure acqua troppo fredda con il pesce che può essere poco attivo. Il consiglio vale solo per oggi, perché usa l'ultima misura.
- Soglie per trote, coregoni e temolo: da circa 18 °C sintomi di stress, sopra 25 °C può essere mortale (UFAM, "Temperaturen in Schweizer Fliessgewässern", gwa 3/2010). Per luccio, pesce persico, lucioperca e barbo: intervallo ottimale degli adulti e limite di resistenza dallo studio Souchon e Tissot 2012 (scelta di DaDo). Per le altre specie nessun consiglio: non c'è una fonte verificata.
- Nel dettaglio: la frase originale della fonte con la traduzione, il link e, per l'acqua fredda, il passo del rapporto dell'Ufficio della caccia e della pesca (2020) sul pesce che smette di alimentarsi fuori dalla finestra ottimale.
- Estratti testuali delle fonti con impronta SHA-256 in `data/temperature-fonti.txt`; soglie in `data/temperature-specie.json`. Se il file manca, nessun consiglio e nessun errore.
- 10 test nuovi (117 in totale).
### Corretto
- Due test del filtro per specie (0.10.0) leggevano l'elenco prima che fosse aggiornato e a volte fallivano: ora aspettano l'elenco aggiornato. Il comportamento verificato non cambia.

## [0.10.0] - 2026-12-11
### Aggiunto
- Nuovo campo "Che pesce cerchi?": scegliendo una specie restano in elenco solo le acque dove le regole la ammettono e dove non è in divieto nel giorno scelto (scelta di DaDo: "per regole, con avviso"). Avviso visibile: il filtro dice dove una specie si può pescare, non se è presente in quell'acqua.
- Elenco delle specie dalle Normative di pesca dell'Ufficio della caccia e della pesca (gennaio 2026, Art. 22 RALCSP) e dalle tabelle di Verbano, Ceresio e Tresa del regolamento. L'anguilla (protetta ovunque) non compare; la trota marmorata è tolta solo dai corsi d'acqua; il temolo resta solo nei tratti e nel periodo ammessi (1° ottobre – 30 novembre, patente D3).
- Sotto ogni acqua la misura minima della specie scelta; nel dettaglio le righe dell'art. 22 e le catture massime, copiate dal testo ufficiale. Specie senza misura nell'art. 22 fuori dai grandi laghi: l'acqua resta con "da verificare".
- Testo ufficiale estratto con `pdftotext -layout` in `data/normative-pesca-ti.txt` (con impronta SHA-256) e strutturato da `scripts/build-specie.js` in `data/specie-pesca.json`. Se il file manca il campo è disattivato e l'elenco resta com'è.
- 10 test nuovi (107 in totale).

## [0.9.0] - 2026-12-11
### Aggiunto
- Sotto ogni fiume e lago con una stazione di misura attiva dell'UFAM sullo stesso corso d'acqua o lago: la stazione più vicina al punto di partenza con le ultime misure (livello, portata, temperatura dell'acqua) e l'ora. Se la misura ha più di 2 ore l'app lo segnala.
- Nuova sezione "Livello e temperatura": toccando un'acqua si vedono la stazione, l'ultima misura, l'intervallo delle ultime 24 ore (medie orarie) e la media dello stesso mese negli anni disponibili, calcolata dalle medie mensili UFAM.
- Da hydrodaten.admin.ch (scelta di DaDo): torbidità e ossigeno dove misurati, livello di pericolo piena (1–5) calcolato dal valore attuale e dalle soglie della stazione, previsioni di portata o livello per i prossimi giorni. Lo script `scripts/build-hydrodaten.js` le prepara ogni ora con l'automazione GitHub "Dati hydrodaten" nel ramo `dati-hydrodaten`; se il file manca restano le misure UFAM.
- Fonti: servizio dati UFAM `data.bafu.admin.ch/api` (licenza "Open use. Must provide the source") e hydrodaten.admin.ch. Alle richieste vanno solo il riquadro fisso del Ticino e i numeri delle stazioni, mai la posizione dell'utente.
- 10 test nuovi dell'app e 2 dello script (97 in totale).

## [0.8.0] - 2026-12-11
### Aggiunto
- Nella tabella dei laghi la colonna "Direzione" diventa "Settore": il settore da marcare nella patente secondo la cartina ufficiale della pesca del Cantone (ottobre 2024). Verbano = V; Ceresio = CN, CS o GA (dipende dalla parte del lago); laghi alpini e bacini = numero da 1 a 93, quando il nome coincide con quello della cartina. Se il nome non c'è o compare due volte l'app lo dice ("–" oppure "9 o 45"), senza indovinare.
- Toccando un lago il messaggio dice anche il settore; la direzione resta nel messaggio.
- Legenda della cartina ricavata dal PDF ufficiale (`data/cartina-pesca-ti.txt`, con impronta SHA-256) e strutturata da `scripts/build-settori.js` in `data/settori-pesca.json` (93 laghi alpini, 5 settori dei laghi, 37 settori dei corsi d'acqua).
- 6 test nuovi (85 in totale).
### Modificato
- Il test "toccare un nome lo mostra sulla carta" ora si aspetta anche "Settore 93." nel messaggio.
### In attesa
- Settori dei fiumi: i confini come dati sono solo nello strato cantonale "settori pesca" (richiesta formale a ccgeo@ti.ch); finché non arriva il permesso i fiumi mostrano la direzione.

## [0.7.0] - 2026-12-11
### Aggiunto
- Campo "Quando vai a pescare?" (di serie oggi, pulsante "Oggi"): l'elenco delle acque toglie solo quelle chiuse di sicuro in quel giorno secondo il Regolamento cantonale sulla pesca (RL 923.110, stato 3 ottobre 2025, art. 24 e allegati 1–3). Lo stato dice quante acque sono state tolte.
- Sotto ogni lago e fiume: "Pesca aperta", "Da verificare" (quando la regola dipende dalla quota del lago o dagli affluenti dei laghi alpini sopra i 1200 m, dati che la carta non contiene) oppure, per Verbano, Ceresio e Tresa, le specie in divieto nel giorno scelto.
- Ottobre–novembre: Ticino e Moesa restano in elenco per la pesca del temolo (patente D3), con il testo dell'art. 24 cpv. 2.
- Sezione "Periodi di pesca": toccando un'acqua si leggono il testo del regolamento e, per i laghi principali e la Tresa, la tabella delle specie con periodo di divieto e misura minima.
- Le zone di protezione del decreto indicano se sono in vigore nel giorno scelto.
- Testo del regolamento ricavato dal PDF ufficiale (`data/regolamento-pesca-923.110.txt`, con impronta SHA-256) e strutturato senza riscritture da `scripts/build-periodi.js` in `data/periodi-pesca.json`.
- 11 test nuovi (79 in totale). Nei test delle versioni precedenti il file dei periodi è assente, così il loro esito non dipende dalla data di esecuzione.

## [0.6.0] - 2026-12-11
### Aggiunto
- Sezione "Zone di protezione": per i fiumi e laghi nel raggio l'app indica quanti punti del Decreto esecutivo sulle zone di protezione pesca 2025–2030 (RL 923.250) li nominano; toccando il nome si legge il testo ufficiale di ogni punto, il tipo di divieto, il periodo e se è in vigore oggi.
- Testo del decreto ricavato dal PDF ufficiale (`data/decreto-zone-protezione-2025-2030.txt`, con impronta SHA-256) e strutturato senza riscritture da `scripts/build-decreto.js` in `data/decreto-zone-protezione.json` (57 punti).
- Avvisi: fanno stato le descrizioni ufficiali (art. 7); dopo il 31.12.2030 l'app segnala che il decreto è scaduto; se il decreto non nomina un'acqua l'app non dice che la pesca è libera.
- Lago Maggiore e Lago di Lugano collegati ai punti del decreto per "Verbano" e "Ceresio".
- 8 test nuovi (68 in totale), tra cui il confronto di ogni punto con il testo del PDF.
### In attesa
- Strato cantonale "Zone di protezione ittica": serve la richiesta formale a ccgeo@ti.ch.

## [0.5.0] - 2026-12-11
### Aggiunto
- Dati dettagliati swissTLM3D: lo script `scripts/build-acque.js` e l'automazione GitHub "Dati corsi d'acqua" preparano `data/acque-ti.json` con i corsi d'acqua (codice 4) e i laghi (codice 101) con nome in territorio ticinese, semplificati a 10 m.
- Codici documentati come scelto da DaDo: etichette dal servizio geo.admin, definizioni dal catalogo swissTLM3D 2.4.
- L'app usa il file se presente: fiumi swissTLM3D al posto della rete 1:2 Mio., laghi piccoli aggiunti a quelli VEC25 senza doppioni; senza file restano i dati VEC25.
- Elenchi lunghi: si vedono i 15 più vicini, con un pulsante per mostrarli tutti.
- Test: 5 nuovi (60 in totale), compreso il test dello script con geo.admin simulato.

## [0.4.0] - 2026-12-11
### Modificato
- "Acque nel raggio" mostra solo laghi e fiumi in territorio ticinese: si esclude ciò che sta nei Grigioni, in Italia o nell'enclave di Campione, usando il confine ufficiale swissBOUNDARIES3D (scaricato una volta e conservato offline).
### Corretto
- Il riquadro del Ticino usato per validare la partenza tagliava circa 700 m a ovest e 300 m a est: ora segue il confine ufficiale (8,37°–9,18° E, 45,82°–46,63° N).
### Test
- 3 test nuovi (55 in totale); aggiornato il test del riquadro di download con i nuovi limiti.

## [0.3.1] - 2026-12-11
### Corretto
- Le quattro caselle dei numeri non si dispongono più 3 + 1: una colonna sul telefono, due o quattro in base allo spazio, senza testo che esce dalla casella. Test di regressione aggiunto (5 larghezze).

## [0.3.0] - 2026-12-11
### Aggiunto
- Sezione "Acque nel raggio": laghi (UFAM VEC25) e fiumi (rete idrografica UFAM 1:2 Mio.) entro il raggio, con distanza dal punto più vicino e direzione; per i laghi superficie, quota e profondità quando disponibili.
- Laghi e fiumi nel raggio evidenziati sulla carta; toccando un nome la carta lo inquadra.
- I dati si scaricano una sola volta per l'intero Ticino (riquadro fisso, la posizione non viene inviata) e il service worker li conserva per l'uso offline.
- Messaggi per servizio non raggiungibile (con "Riprova") e assenza di rete.
- 11 test di regressione nuovi (47 in totale).
### Modificato
- Nota sotto "Località e laghi nel raggio" aggiornata: non annuncia più fiumi e laghi come passo futuro.

## [0.2.1] - 2026-12-11
### Aggiunto
- Suite di regressione automatica (Playwright, 36 test) con rete esterna simulata: avvio, raggio, ricerca, coordinate, GPS, carta e riserva, persistenza, layout, accessibilità, PWA.
### Modificato
- Nome della cache del service worker legato alla versione (`herefishy-0.2.1`).

## [0.2.0] - 2026-12-11
### Aggiunto
- Carta nazionale swisstopo (Leaflet + WMTS geo.admin.ch) con cerchio del raggio; sfondi Carta, Foto, Grigia.
- Spostamento della partenza toccando la carta o trascinando il galleggiante.
- Ricerca località tramite SearchServer di geo.admin.ch, limitata al Ticino, più elenco locale offline.
- Disco radar di riserva quando la carta non è raggiungibile.
### Modificato
- Ambito limitato al Canton Ticino; partenza predefinita Bellinzona; raggio 1–60 km.

## [0.1.0] - 2026-12-11
### Aggiunto
- Scheletro PWA: manifest, service worker, icone, installazione.
- Punto di partenza da GPS, ricerca o coordinate; raggio in km con slider e preset; disco radar con località vicine.
