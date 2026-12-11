# Changelog

Formato basato su [Keep a Changelog](https://keepachangelog.com/it/1.1.0/), versioni secondo [SemVer](https://semver.org/lang/it/).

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
