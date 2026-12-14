# Betermand.nl

Een Node.js-server (Express + MongoDB) die de website uit `public/` uitlevert en een API onder `/api` biedt.

```
betermand/
├─ server.js        backend: alle regels en de databaseverbinding
├─ package.json
├─ .env.example     voorbeeld; echte waarden komen in ".env" (niet in git)
└─ public/          de website: index.html, style.css, app.js (geen geheimen!)
```

## Starten
1. **MongoDB Atlas**
   - *Database Access*: maak een eigen gebruiker met alleen de rol `readWrite` op de database `betermand`.
   - *Network Access*: laat alleen het IP-adres van je hosting toe (niet `0.0.0.0/0`).
   - Atlas-clusters ondersteunen transacties; die gebruikt de server voor bestellingen. Een losse lokale `mongod` zonder replica set doet dat niet.
2. Kopieer `.env.example` naar `.env` en vul `DATABASE_URL` in. Staan er speciale tekens in je wachtwoord (`@ : / ?`), dan moet je die URL-encoden.
3. `npm install` en daarna `npm start`. Open http://localhost:3000.
   De eerste start maakt de collecties en indexen aan en vult de zes manden.

## Online zetten (Render, Railway, Fly.io, enzovoort)
Build-commando `npm install`, start-commando `npm start`. Zet `DATABASE_URL`, `DB_NAME` en `NODE_ENV=production` bij de omgevingsvariabelen van de hostingdienst. Zet de geheimen nooit in de code. Gebruik HTTPS; de sessiecookie is dan `Secure`.

## Wat de server afdwingt
| Onderwerp | Hoe |
|---|---|
| Geheimen | Alleen in `.env` op de server. De frontend bevat geen enkele sleutel. |
| Voorraad nooit onder 0 | Atomaire update `voorraad >= n` binnen een transactie, plus een validator in de database (`minimum: 0`). |
| Bestellimiet | Max. 5 per mand en 10 per bestelling (`MAX_REGEL`, `MAX_TOTAAL` bovenaan `server.js`). Prijzen komen uit de database, nooit uit de browser. |
| Uniek e-mailadres | Unieke index op `gebruikers.email`; e-mail wordt in kleine letters opgeslagen. |
| Wachtwoorden | bcrypt (kosten 12), 8 tot 72 tekens. Onbekende e-mailadressen kosten dezelfde rekentijd. |
| Sessies | Willekeurig token in een `HttpOnly`, `SameSite=Lax` cookie. In de database staat alleen de hash. Verlopen na 7 dagen. |
| Misbruik | Rate limiting op inloggen, registreren, bestellen, herroepen en contact. CSRF-controle op Origin en JSON. |
| Invoer | Alleen strings met lengtegrenzen (geen NoSQL-injectie), JSON maximaal 20 kB. |
| Headers | Helmet met strikte Content-Security-Policy. |
| Data minimalisatie | Account: naam, e-mail, adres (pas bij bestellen). Contactberichten verlopen na 12 maanden. Bij account verwijderen blijven bestellingen anoniem bewaard voor de administratie. |

## Nog niet gedaan (jij of een volgende stap)
- **Betaling.** Een bestelling wordt nu opgeslagen met status `nieuw`, maar er wordt nog niet betaald. Koppel een betaalprovider (bijvoorbeeld Mollie of Stripe) op de server. De geheime sleutel komt in `.env`.
- **E-mail.** De bevestiging na herroepen en bij bestellen wordt nog niet verstuurd. Koppel een mailprovider op de server (haak in `/api/herroepen` en `/api/bestellen`).
- **Beheer.** Er is nog geen beheerscherm voor bestellingen, voorraad of berichten. Ze staan wel in de database.
- **Bedrijfsgegevens.** Vul `BEDRIJF` bovenaan `public/app.js` in (KvK, btw, adres, telefoon) en de rechte haken in de juridische teksten.
- **Fonts.** Host de lettertypen zelf in plaats van via Google Fonts, dan kan de CSP strenger en vervalt de opmerking in de privacytekst.
