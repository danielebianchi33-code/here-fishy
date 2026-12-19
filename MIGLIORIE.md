# Here Fishy! — Migliorie da fare in seguito

Idee approvate o proposte, da riprendere più avanti. Ogni voce indica chi l'ha chiesta e quando.
Quando una voce viene realizzata, si toglie da qui e si scrive nel `CHANGELOG.md`.

## Promemoria per il server definitivo

- **Quando l'app passa sul server definitivo di DaDo, sistemare le notifiche** (richiesta di DaDo, 19.12.2026): ricordarglielo
  appena lo dice. Sono le due voci qui sotto: «Notifiche dell'allarme piena anche ad app chiusa» e «Notifica della
  giornata buona anche ad app chiusa». Sullo stesso server c'è anche il login con Google e Apple per il profilo.

## Rinviate da DaDo

- **Ora della schiusa dalla temperatura** (richiesta di DaDo, 12.12.2026). Incrociare gli insetti con la temperatura
  dell'acqua per stimare l'ora della schiusa. Rinviata: gli studi trovati (per esempio Andrews Forest, Oregon) legano la
  temperatura al periodo dell'anno, non all'ora; gli orari del giorno sono studiati solo per singole specie fuori dalla
  Svizzera. Dalla 0.29.0 il calendario mostra la temperatura misurata dalle stazioni UFAM (solo in poche stazioni), senza calcolare un orario. Da riprendere se si trovano studi adatti
  o con le schiuse annotate nel diario.

- **Login con Google e Apple per il profilo del pescatore** (richiesta di DaDo, 16.12.2026). Rinviato finché l'app non
  passa su un server suo: DaDo lo dirà. Oggi il profilo resta solo sul telefono. Cosa servirà: un servizio di accesso
  (valutati Firebase, gratis fino a 50'000 utenti al mese con profili salvabili a Zurigo, e Supabase, gratis fino a
  50'000 utenti al mese con dati a Francoforte ma il progetto gratuito va in pausa dopo una settimana senza uso),
  l'iscrizione ad Apple Developer (circa 99 USD l'anno) per «Accedi con Apple», nome ed email del responsabile dei dati,
  un testo sulla privacy e un nuovo consenso, perché sarebbe il primo dato personale che lascia il telefono.

- **Notifiche dell'allarme piena anche ad app chiusa** (richiesta di DaDo, 19.12.2026). Da fare quando l'app passa
  sul server di DaDo: ricordarglielo. Un servizio sul server controlla ogni 5 minuti le stazioni UFAM e manda una notifica
  push a chi l'ha chiesta; il telefono comunica solo il numero della stazione, mai la posizione. Su iPhone funziona solo
  con l'app aggiunta alla schermata Home e con il suono normale delle notifiche; su Android si può far vibrare. Servono
  chiavi VAPID tenute segrete sul server, un nuovo consenso e l'aggiornamento di «Cookie e dati» e di «Da dove arrivano
  i dati». Le automazioni di GitHub non vanno bene: partono con ore di ritardo.

- **Notifica della giornata buona anche ad app chiusa** (richiesta di DaDo, 19.12.2026). Da fare quando l'app passa
  sul server di DaDo, insieme alle notifiche dell'allarme piena: ricordarglielo. Il server dovrebbe conoscere pesce,
  tecnica e acqua preferiti e la zona del punto di partenza, che oggi restano solo sul telefono: serve un nuovo consenso
  e l'aggiornamento di «Cookie e dati» e di «Da dove arrivano i dati». Prima si fa l'avviso nell'app, all'apertura.

## Proposte non ancora decise

- Salvare nel diario anche la tecnica di pesca scelta.
- Vento previsto (solo nei file orari di MeteoSvizzera, 33 MB).
- Rendere più stabile il test «elenchi lunghi», che a volte fallisce da solo.
