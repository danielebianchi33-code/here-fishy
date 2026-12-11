# Here Fishy! (PWA)

App per scegliere dove pescare in Ticino: punto di partenza, raggio in km, carta swisstopo.

- Sito: https://danielebianchi33-code.github.io/here-fishy/
- Linee guida di sviluppo: [CLAUDE.md](CLAUDE.md) · Storico: [CHANGELOG.md](CHANGELOG.md)

## Test di regressione

```
npm install
npx playwright install chromium
npm test
```

Prova manuale in locale: `npm run serve`, poi apri http://localhost:4173 (GPS e installazione richiedono localhost o HTTPS).
