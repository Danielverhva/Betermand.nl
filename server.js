'use strict';
/* =====================================================================
   server.js – Betermand.nl: serveert de website uit /public en biedt de API onder /api.
   Alle regels (voorraad, limieten, unieke e-mail, wachtwoorden) worden HIER afgedwongen.
   Geheimen staan alleen in omgevingsvariabelen (.env), nooit in de frontend.

   Onderdelen: configuratie · database · hulpfuncties · app en beveiliging · routes · starten
   API:  GET  /api/producten          lijst met prijs en voorraad
         GET  /api/ik                 de ingelogde gebruiker (of null)
         POST /api/registreren        account maken        POST /api/inloggen   inloggen
         POST /api/uitloggen          uitloggen            PATCH/DELETE /api/ik profiel wijzigen/verwijderen
         POST /api/bestellen          bestelling plaatsen  GET /api/bestellingen eigen bestellingen
         POST /api/herroepen          herroepen (zonder account)   POST /api/contact  bericht sturen
   ===================================================================== */
require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const { MongoClient } = require('mongodb');

const { DATABASE_URL, DB_NAME = 'betermand', PORT = 3000, NODE_ENV } = process.env;
if (!DATABASE_URL) { console.error('DATABASE_URL ontbreekt. Zie .env.example.'); process.exit(1); }
const PROD = NODE_ENV === 'production';
const MAX_REGEL = 5, MAX_TOTAAL = 10, SESSIE_DAGEN = 7, DAG = 864e5;

const SEED = [
  {_id:1,naam:'Fluwelen Fien',stof:'fluweel',maat:'M',prijsCent:5400,kg:1.8,uren:3,voorraad:3,bron:'Roze bankkussen uit 1974',tekst:'Superzacht en rond. Voor katten die de hele dag in een wolk willen liggen.'},
  {_id:2,naam:'Tweed Tom',stof:'tweed',maat:'L',prijsCent:6200,kg:3.2,uren:4,voorraad:2,bron:'Clubfauteuil uit Utrecht',tekst:'Stevige rand en een dikke vulling. Voor katten die graag tegen iets aan leunen.'},
  {_id:3,naam:'Denim Dolly',stof:'denim',maat:'S',prijsCent:3900,kg:1.5,uren:2.5,voorraad:4,bron:'Zitzak en oude spijkerbroeken',tekst:'Stoer en goed wasbaar, met zakjes om speeltjes in te verstoppen.'},
  {_id:4,naam:'Rib Rik',stof:'rib',maat:'M',prijsCent:4500,kg:2,uren:3,voorraad:3,bron:'Mosterdgele ribfluwelen bankhoes',tekst:'Warme kleur en grof geribbeld. Kattenpoten kneden er heerlijk op.'},
  {_id:5,naam:'Leren Lou',stof:'leer',maat:'L',prijsCent:7900,kg:4,uren:5,voorraad:1,bron:'Leren eetkamerstoel',tekst:'Gaat jaren mee, veegt schoon af en krijgt met de tijd een mooie glans.'},
  {_id:6,naam:'Wollige Wies',stof:'wol',maat:'M',prijsCent:4800,kg:2.2,uren:3,voorraad:2,bron:'Wollen plaid en twee sierkussens',tekst:'Dikke, warme mand voor koudegevoelige katten en koude winteravonden.'}
];

/* ---------- database ---------- */
const client = new MongoClient(DATABASE_URL, { serverSelectionTimeoutMS: 8000 });
let db;
async function initDb() {
  await client.connect();
  db = client.db(DB_NAME);
  const bestaand = (await db.listCollections({}, { nameOnly: true }).toArray()).map(c => c.name);
  if (!bestaand.includes('producten')) {
    // De database zelf weigert een voorraad onder 0 (naast de controle in de code).
    await db.createCollection('producten', { validator: { $jsonSchema: { bsonType: 'object', required: ['naam','prijsCent','voorraad'],
      properties: { voorraad: { bsonType: 'number', minimum: 0 }, prijsCent: { bsonType: 'number', minimum: 0 } } } }, validationAction: 'error' });
  }
  await db.collection('gebruikers').createIndex({ email: 1 }, { unique: true });          // uniek e-mailadres
  await db.collection('sessies').createIndex({ verloopt: 1 }, { expireAfterSeconds: 0 });  // sessies ruimen zichzelf op
  await db.collection('berichten').createIndex({ verloopt: 1 }, { expireAfterSeconds: 0 });// berichten max. 12 maanden
  await db.collection('bestellingen').createIndex({ gebruikerId: 1, datum: -1 });
  await db.collection('bestellingen').createIndex({ nr: 1 }, { unique: true });
  if (!(await db.collection('producten').countDocuments())) await db.collection('producten').insertMany(SEED);
}

/* ---------- hulpfuncties ---------- */
class Fout extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const h = fn => (req, res, next) => fn(req, res, next).catch(next);
// Alleen strings toelaten (voorkomt NoSQL-injectie als {"$gt":""}) en lengtes begrenzen.
const tekst = (v, min, max) => { if (typeof v !== 'string') return null; const t = v.trim(); return t.length >= min && t.length <= max ? t : null; };
const mail = v => { const t = tekst(v, 3, 254); return t && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t) ? t.toLowerCase() : null; };
const heelGetal = v => Number.isInteger(v) ? v : null;
const hashToken = t => crypto.createHash('sha256').update(t).digest('hex');
const DUMMY_HASH = bcrypt.hashSync('geen-echt-wachtwoord', 12);   // gelijke rekentijd voor onbekende e-mailadressen
const cookieToken = req => { const m = (req.headers.cookie || '').match(/(?:^|;\s*)bm_sessie=([\w-]{20,100})/); return m ? m[1] : null; };
const cookieOpties = { httpOnly: true, secure: PROD, sameSite: 'lax', path: '/' };
const toGebruiker = u => ({ naam: u.naam, email: u.email, adres: u.adres || '' });

async function maakSessie(req, res, gebruikerId) {
  const oud = cookieToken(req); if (oud) await db.collection('sessies').deleteOne({ _id: hashToken(oud) });
  const token = crypto.randomBytes(32).toString('base64url');
  await db.collection('sessies').insertOne({ _id: hashToken(token), gebruikerId, verloopt: new Date(Date.now() + SESSIE_DAGEN * DAG) });
  res.cookie('bm_sessie', token, { ...cookieOpties, maxAge: SESSIE_DAGEN * DAG });
}
const metGebruiker = h(async (req, res, next) => {
  const token = cookieToken(req);
  if (token) {
    const s = await db.collection('sessies').findOne({ _id: hashToken(token), verloopt: { $gt: new Date() } });
    if (s) req.gebruiker = await db.collection('gebruikers').findOne({ _id: s.gebruikerId });
  }
  next();
});
const inloggen = (req, res, next) => req.gebruiker ? next() : res.status(401).json({ fout: 'Log eerst in.' });
const limiet = (minuten, max) => rateLimit({ windowMs: minuten * 60e3, limit: max, standardHeaders: true, legacyHeaders: false, message: { fout: 'Te veel pogingen. Probeer het later opnieuw.' } });

/* ---------- app ---------- */
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);                               // achter Render/Railway/Vercel-proxy
app.use(helmet({
  contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], objectSrc: ["'none'"],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], fontSrc: ['https://fonts.gstatic.com'],
    imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"], baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"],
    upgradeInsecureRequests: PROD ? [] : null } },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));
app.use(express.json({ limit: '20kb' }));
app.use('/api', limiet(15, 300));
// CSRF: wijzigende verzoeken moeten van onze eigen site komen en JSON zijn (plus SameSite-cookie).
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const o = req.headers.origin;
  if (o) { try { if (new URL(o).host !== req.headers.host) throw 0; } catch { return res.status(403).json({ fout: 'Verzoek geweigerd.' }); } }
  if (!req.is('application/json')) return res.status(415).json({ fout: 'Ongeldig verzoek.' });
  next();
});
app.use('/api', metGebruiker);

app.get('/api/producten', h(async (req, res) => {
  const lijst = await db.collection('producten').find().sort({ _id: 1 }).toArray();
  res.json({ producten: lijst.map(p => ({ id: p._id, naam: p.naam, stof: p.stof, maat: p.maat, prijs: p.prijsCent / 100, kg: p.kg, uren: p.uren, voorraad: Math.max(0, p.voorraad), bron: p.bron, tekst: p.tekst })) });
}));

app.get('/api/ik', (req, res) => res.json({ gebruiker: req.gebruiker ? toGebruiker(req.gebruiker) : null }));

app.post('/api/registreren', limiet(60, 5), h(async (req, res) => {
  const naam = tekst(req.body.naam, 1, 80), email = mail(req.body.email), pw = req.body.pw;
  if (!naam || !email) return res.status(400).json({ fout: 'Vul je naam en een geldig e-mailadres in.' });
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 72) return res.status(400).json({ fout: 'Kies een wachtwoord van 8 tot 72 tekens.' });
  const hash = await bcrypt.hash(pw, 12);
  try {
    const r = await db.collection('gebruikers').insertOne({ naam, email, hash, adres: '', aangemaakt: new Date() });
    await maakSessie(req, res, r.insertedId);
    res.status(201).json({ gebruiker: { naam, email, adres: '' } });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ fout: 'Dit e-mailadres heeft al een account. Log in of gebruik een ander adres.' });
    throw e;
  }
}));

app.post('/api/inloggen', limiet(15, 10), h(async (req, res) => {
  const email = mail(req.body.email), pw = typeof req.body.pw === 'string' ? req.body.pw.slice(0, 72) : '';
  const u = email ? await db.collection('gebruikers').findOne({ email }) : null;
  const ok = await bcrypt.compare(pw, u ? u.hash : DUMMY_HASH);
  if (!u || !ok) return res.status(401).json({ fout: 'E-mailadres of wachtwoord klopt niet.' });
  await maakSessie(req, res, u._id);
  res.json({ gebruiker: toGebruiker(u) });
}));

app.post('/api/uitloggen', h(async (req, res) => {
  const t = cookieToken(req); if (t) await db.collection('sessies').deleteOne({ _id: hashToken(t) });
  res.clearCookie('bm_sessie', cookieOpties); res.json({ ok: true });
}));

app.patch('/api/ik', inloggen, h(async (req, res) => {
  const naam = tekst(req.body.naam, 1, 80);
  const adres = req.body.adres === '' ? '' : tekst(req.body.adres, 5, 200);
  if (!naam || adres === null) return res.status(400).json({ fout: 'Controleer je naam en adres.' });
  await db.collection('gebruikers').updateOne({ _id: req.gebruiker._id }, { $set: { naam, adres } });
  res.json({ gebruiker: { naam, email: req.gebruiker.email, adres } });
}));

app.delete('/api/ik', inloggen, h(async (req, res) => {
  const id = req.gebruiker._id;
  // Bestellingen blijven anoniem bewaard voor de administratie (7 jaar), de koppeling met het account verdwijnt.
  await db.collection('bestellingen').updateMany({ gebruikerId: id }, { $set: { gebruikerId: null } });
  await db.collection('sessies').deleteMany({ gebruikerId: id });
  await db.collection('gebruikers').deleteOne({ _id: id });
  res.clearCookie('bm_sessie', cookieOpties); res.json({ ok: true });
}));

// Leest de regels uit het verzoek en geeft een Map {productId: aantal}. Gooit een Fout bij ongeldige invoer.
function leesRegels(invoer) {
  if (!Array.isArray(invoer) || invoer.length < 1 || invoer.length > 20) throw new Fout(400, 'Je mand is leeg.');
  const perMand = `Per mand kun je maximaal ${MAX_REGEL} bestellen.`;
  const regels = new Map(); let totaalAantal = 0;
  for (const r of invoer) {
    const id = r && heelGetal(r.id), n = r && heelGetal(r.n);
    if (!id || !n || n < 1 || n > MAX_REGEL) throw new Fout(400, perMand);
    regels.set(id, (regels.get(id) || 0) + n);
  }
  for (const n of regels.values()) { if (n > MAX_REGEL) throw new Fout(400, perMand); totaalAantal += n; }
  if (totaalAantal > MAX_TOTAAL) throw new Fout(400, `Je kunt maximaal ${MAX_TOTAAL} manden per bestelling kopen.`);
  return regels;
}

// Verlaagt de voorraad en slaat de bestelling op in één transactie: lukt iets niet, dan verandert er niets.
async function plaatsBestelling(klant, regels) {
  const session = client.startSession(); let order;
  try {
    await session.withTransaction(async () => {
      const lijst = []; let totaal = 0;
      for (const [id, n] of regels) {
        const p = await db.collection('producten').findOne({ _id: id }, { session });
        if (!p) throw new Fout(400, 'Een mand in je mandje bestaat niet meer.');
        // Atomair: alleen verlagen als er genoeg is. Zo kan de voorraad nooit onder 0 komen.
        const r = await db.collection('producten').updateOne({ _id: id, voorraad: { $gte: n } }, { $inc: { voorraad: -n } }, { session });
        if (r.modifiedCount !== 1) throw new Fout(409, `${p.naam} is niet meer in dit aantal beschikbaar.`);
        lijst.push({ productId: id, naam: p.naam, n, prijsCent: p.prijsCent });   // prijs komt uit de database, niet uit de browser
        totaal += p.prijsCent * n;
      }
      const teller = await db.collection('tellers').findOneAndUpdate({ _id: 'bestelling' }, { $inc: { n: 1 } }, { upsert: true, returnDocument: 'after', session });
      order = { nr: 'BM-' + (100000 + teller.n), gebruikerId: klant._id, klant: { naam: klant.naam, email: klant.email, adres: klant.adres }, regels: lijst, totaalCent: totaal, datum: new Date(), status: 'nieuw' };
      await db.collection('bestellingen').insertOne(order, { session });
    });
  } finally { await session.endSession(); }
  return order;
}

app.post('/api/bestellen', limiet(15, 20), inloggen, h(async (req, res) => {
  if (!req.gebruiker.adres) throw new Fout(400, 'Vul eerst je bezorgadres in.');
  const order = await plaatsBestelling(req.gebruiker, leesRegels(req.body.regels));
  res.status(201).json({ nr: order.nr });
}));

app.get('/api/bestellingen', inloggen, h(async (req, res) => {
  const l = await db.collection('bestellingen').find({ gebruikerId: req.gebruiker._id }).sort({ datum: -1 }).limit(100).toArray();
  res.json({ bestellingen: l.map(b => ({ nr: b.nr, datum: b.datum, regels: b.regels.map(r => ({ naam: r.naam, n: r.n })), totaal: b.totaalCent / 100 })) });
}));

app.post('/api/herroepen', limiet(60, 10), h(async (req, res) => {   // geen account nodig
  const naam = tekst(req.body.naam, 1, 80), email = mail(req.body.email), nr = typeof req.body.nr === 'string' ? req.body.nr.trim().toUpperCase() : '';
  if (!naam || !email || !/^BM-\d{6}$/.test(nr)) return res.status(400).json({ fout: 'Vul je naam, een geldig e-mailadres en je bestelnummer (BM-123456) in.' });
  const tijd = new Date();
  const gevonden = !!(await db.collection('bestellingen').findOne({ nr, 'klant.email': email }, { projection: { _id: 1 } }));
  await db.collection('herroepingen').insertOne({ naam, email, nr, tijd, gevonden });   // wettelijke bewaartermijn: niet automatisch wissen
  // Hier hoort de bevestigingsmail met datum en tijd (bijv. via je mailprovider, sleutel alleen in .env).
  res.status(201).json({ tijd });
}));

app.post('/api/contact', limiet(60, 5), h(async (req, res) => {
  const naam = tekst(req.body.naam, 1, 80), email = mail(req.body.email), bericht = tekst(req.body.bericht, 1, 2000);
  const onderwerp = ['bestelling', 'meubels', 'samen', 'anders'].includes(req.body.onderwerp) ? req.body.onderwerp : 'anders';
  if (!naam || !email || !bericht) return res.status(400).json({ fout: 'Vul je naam, een geldig e-mailadres en een bericht in.' });
  await db.collection('berichten').insertOne({ onderwerp, naam, email, bericht, tijd: new Date(), verloopt: new Date(Date.now() + 365 * DAG) });
  res.status(201).json({ ok: true });
}));

app.use('/api', (req, res) => res.status(404).json({ fout: 'Niet gevonden.' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use((err, req, res, next) => {
  if (err instanceof Fout) return res.status(err.status).json({ fout: err.message });
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') return res.status(400).json({ fout: 'Ongeldig verzoek.' });
  console.error('Fout:', err.message);
  res.status(500).json({ fout: 'Er ging iets mis. Probeer het later opnieuw.' });
});

initDb().then(() => app.listen(PORT, () => console.log('Betermand draait op poort ' + PORT)))
  .catch(e => { console.error('Geen verbinding met de database:', e.message); process.exit(1); });
