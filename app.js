'use strict';
/* Betermand.nl – frontend. Accounts, voorraad, prijzen en bestellingen komen van de server (server.js)
   en alle regels worden daar afgedwongen. Hier staat alleen de winkelmand (localStorage). Geen sleutels in dit bestand. */

const STOFFEN = {fluweel:'Fluweel',tweed:'Tweed',denim:'Denim',rib:'Ribfluweel',leer:'Leer',wol:'Wol'};
const MATEN = {S:{naam:'Klein',afm:'45 cm',kat:'kat tot 3,5 kg'},M:{naam:'Middel',afm:'55 cm',kat:'kat van 3,5 tot 5 kg'},L:{naam:'Groot',afm:'70 cm',kat:'kat vanaf 5 kg of twee katten'}};
let PRODUCTEN = [];   // komt uit /api/producten

/* Verplichte bedrijfsinformatie (ACM/KvK): vul hier jouw echte gegevens in. */
const BEDRIJF = {naam:'Betermand [rechtsvorm]',kvk:'[KvK-nummer]',btw:'[btw-nummer]',adres:'[straat en huisnummer], [postcode] Amsterdam',tel:'[telefoonnummer]',mail:'hallo@betermand.nl'};

/* ---------- hulpfuncties ---------- */
const $ = s => document.querySelector(s);
const eur = n => new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(n);
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load = (k,d) => { try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch{ return d; } };
const save = (k,v) => { try{ localStorage.setItem(k,JSON.stringify(v)); }catch{} };
const vind = id => PRODUCTEN.find(p=>p.id===id);

let mand = load('bm_mand',{}), gebruiker = null;
const huidige = () => gebruiker;
const MAX_REGEL = 5, MAX_TOTAAL = 10;          // max. per mand-model en per bestelling
const rest = p => Math.max(0, +p.voorraad||0);   // voorraad komt nooit onder 0
const maxVoor = p => Math.min(rest(p), MAX_REGEL);
const aantal = () => Object.values(mand).reduce((a,b)=>a+b,0);
/* Mand uit opslag opschonen: alleen bestaande producten, hele getallen, binnen de limieten */
function schoonMand(){ const s={}; let tot=0;
  Object.entries(mand&&typeof mand==='object'?mand:{}).forEach(([id,n])=>{
    const p=vind(+id); n=Math.floor(+n); if(!p||!(n>0)) return;
    n=Math.min(n,maxVoor(p),MAX_TOTAAL-tot); if(n>0){ s[p.id]=n; tot+=n; } });
  mand=s; save('bm_mand',mand); }
const F = {q:'',stof:'',maat:'',sort:'naam'};
let anker = null;

function toast(t){ const el=$('#toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(()=>el.classList.remove('show'),2800); }
function updateKop(){
  $('#cartCount').textContent = aantal();
  const u=huidige(); ['#navUser','#navUser2'].forEach(s=>{ const a=$(s); a.textContent = u ? 'Hallo, '+u.naam.split(' ')[0] : 'Inloggen'; a.href = u ? '#/profiel' : '#/login'; });
}

/* ---------- bouwstenen: elke pagina gebruikt dezelfde sjabloon ---------- */
const kop = (crumbs,eyebrow,titel,lead,toc) => `<header class="pagehead"><div class="wrap">
  <nav class="crumbs" aria-label="Kruimelpad">${crumbs.map(([t,h])=>h?`<a href="${h}">${t}</a>`:`<span aria-current="page">${t}</span>`).join('<i>›</i>')}</nav>
  <p class="eyebrow">${eyebrow}</p><h1>${titel}</h1>${lead?`<p class="lead">${lead}</p>`:''}
  ${toc?`<div class="toc"><span>Op deze pagina</span>${toc.map(([id,t],i)=>`<button class="link" data-go="${id}">${i+1}. ${t}</button>`).join('')}</div>`:''}
</div></header>`;
const blok = (nr,id,titel,inh,cls='') => `<section class="blok ${cls}" id="${id}"><div class="wrap grid12"><h2><small>${nr}</small>${titel}</h2><div>${inh}</div></div></section>`;
const HOME = ['Home','#/'];
const kat = `<svg viewBox="0 0 200 180" aria-hidden="true"><path d="M30 20l40 30-35 45z" fill="#1c2428"/><path d="M170 20l-40 30 35 45z" fill="#1c2428"/><ellipse cx="100" cy="105" rx="78" ry="65" fill="#1c2428"/><ellipse cx="72" cy="95" rx="12" ry="16" fill="#e8962e"/><ellipse cx="128" cy="95" rx="12" ry="16" fill="#e8962e"/><ellipse cx="72" cy="95" rx="4" ry="13" fill="#1c2428"/><ellipse cx="128" cy="95" rx="4" ry="13" fill="#1c2428"/><path d="M92 122h16l-8 9z" fill="#d9708a"/><path d="M100 131v8M100 139q-9 8-18 2M100 139q9 8 18 2" stroke="#fbfcfc" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M60 125l-38-6M60 133l-36 8M140 125l38-6M140 133l36 8" stroke="#fbfcfc" stroke-width="2" stroke-linecap="round"/></svg>`;

const voorraadTekst = p => rest(p)<=0 ? 'Uitverkocht' : rest(p)===1 ? 'Nog 1 beschikbaar' : `Nog ${rest(p)} beschikbaar`;
const kaart = p => `<article class="kaart"><a class="stof ${p.stof}" href="#/product/${p.id}" aria-label="Bekijk ${p.naam}"></a>
  <div class="body"><h3><a href="#/product/${p.id}">${p.naam}</a></h3>
  <p class="meta"><span class="badge">${p.maat}</span><span class="badge">${STOFFEN[p.stof]}</span> ${voorraadTekst(p)}</p>
  <p class="meta">Gemaakt van: ${p.bron}</p>
  <div class="prijsrij"><span class="prijs">${eur(p.prijs)} <small>incl. btw</small></span>
  <button class="btn small" data-add="${p.id}" ${rest(p)<=0?'disabled':''}>In de mand</button></div></div></article>`;

const lijst = () => {
  const q=F.q.toLowerCase();
  const r=PRODUCTEN.filter(p=>(!F.stof||p.stof===F.stof)&&(!F.maat||p.maat===F.maat)&&(!q||(p.naam+STOFFEN[p.stof]+p.bron+p.tekst).toLowerCase().includes(q)));
  r.sort(F.sort==='op'?(a,b)=>a.prijs-b.prijs:F.sort==='af'?(a,b)=>b.prijs-a.prijs:(a,b)=>a.naam.localeCompare(b.naam));
  return `<p class="telling" aria-live="polite">${r.length} van ${PRODUCTEN.length} manden${F.q?` voor “${esc(F.q)}”`:''}</p>`+
    (r.length?`<div class="grid">${r.map(kaart).join('')}</div>`:`<div class="leeg"><h3>Geen manden gevonden</h3><p>Pas je filter aan, of <a href="#/contact">vraag ons</a> naar een mand op maat.</p></div>`);
};
const opt = (o,w) => Object.entries(o).map(([k,v])=>`<option value="${k}" ${w===k?'selected':''}>${v}</option>`).join('');

/* ---------- pagina's ---------- */
const PAGINAS = {
  '': () => `
    <section class="hero"><div class="wrap two"><div>
      <p class="eyebrow">Nieuw uit Amsterdam · eerste collectie</p>
      <h1>Kattenmanden van meubels die anders waren weggegooid.</h1>
      <p class="lead">Elke mand is met de hand gemaakt van een oud kussen, bankhoes of stoel. Uniek, stevig en met 14 dagen bedenktijd.</p>
      <div class="actions"><a class="btn" href="#/producten">Bekijk de manden</a><a class="btn ghost" href="#/werkt">Zo werkt het</a></div></div>
      <div class="mand">${kat}</div></div></section>
    ${blok('01','samen','Kort samengevat',`<dl class="samen">
      <div><dt>Probleem</dt><dd>Goede kussens en meubelstoffen eindigen als afval, terwijl er voor katten steeds nieuw spul wordt gemaakt.</dd></div>
      <div><dt>Oplossing</dt><dd>Een stevige, handgemaakte kattenmand van tweedehands materiaal, in een eigen stijl en per stuk uniek.</dd></div>
      <div><dt>Voordeel voor jou</dt><dd>Een mand die bij je interieur past, zonder nieuw materiaal, met 2 jaar garantie op de naden.</dd></div>
      <div><dt>Voor wie</dt><dd>Kattenmensen met oog voor interieur en duurzaamheid, en mensen die hun oude meubels een tweede leven gunnen.</dd></div>
      <div><dt>Hoe wij verdienen</dt><dd>Wij verkopen rechtstreeks via deze webshop. Geen tussenhandel, dus een eerlijke prijs voor vakwerk.</dd></div></dl>`)}
    ${blok('02','voorwie','Voor wie wij maken',`<div class="cols3">
      <div class="seg"><h3>De interieurkenner</h3><p>Je kat mag een mand, maar die moet niet uit de toon vallen. Kies een stof die bij je bank past.</p><a href="#/producten">Naar de manden</a></div>
      <div class="seg"><h3>De bewuste koper</h3><p>Je koopt liever iets met een verhaal dan iets nieuws. Wij laten zien waar elke mand van gemaakt is.</p><a href="#/werkt">Zo werkt het</a></div>
      <div class="seg"><h3>De opruimer</h3><p>Ga je verhuizen of opruimen? Je oude kussens en meubels krijgen bij ons een tweede leven.</p><a href="#/contact?onderwerp=meubels">Meubels aanbieden</a></div></div>`,'band')}
    ${blok('03','uitgelicht','Uitgelicht',`<div class="grid">${PRODUCTEN.slice(0,3).map(kaart).join('')}</div><p style="margin-top:1.4rem"><a class="btn ghost" href="#/producten" style="color:var(--head)">Alle ${PRODUCTEN.length} manden</a></p>`)}
    ${blok('04','eerlijk','Nieuw, dus eerlijk',`<div class="cols3">
      <div class="feit"><strong>Kleine oplage</strong>Per model maar 1 tot 4 stuks. Op is op.</div>
      <div class="feit"><strong>14 dagen</strong>Past de mand niet bij je kat? Stuur hem terug.</div>
      <div class="feit"><strong>2 jaar</strong>Garantie op de naden. Wij repareren wat los gaat.</div></div>
      <p style="margin-top:1.4rem">We zijn een nieuw bedrijf en hebben nog geen jaren aan reviews. Daarom laten we je liever zien hoe we werken en wat er mis kan gaan. Lees <a href="#/werkt">Zo werkt het</a>.</p>`,'band')}`,

  producten: () => kop([HOME,['Manden']],'Assortiment','Alle manden',`Zes modellen, elk van een andere stof met een eigen verhaal. Dit is de eerste collectie: per model maken we maar een paar stuks.`,[['assortiment','Assortiment'],['prijs','Waarom deze prijs']])
    + blok('01','assortiment','Assortiment',`
      <form id="filters" class="filters" aria-label="Filter en sorteer">
        <label>Stof<select name="stof"><option value="">Alle stoffen</option>${opt(STOFFEN,F.stof)}</select></label>
        <label>Maat<select name="maat"><option value="">Alle maten</option>${Object.entries(MATEN).map(([k,v])=>`<option value="${k}" ${F.maat===k?'selected':''}>${k} · ${v.afm}</option>`).join('')}</select></label>
        <label>Sorteren<select name="sort">${opt({naam:'Naam',op:'Prijs laag naar hoog',af:'Prijs hoog naar laag'},F.sort)}</select></label>
        <button class="link" type="button" data-reset>Wis filters</button></form>
      <div id="lijst">${lijst()}</div>`)
    + blok('02','prijs','Waarom deze prijs?',`
      <p>Onze manden kosten meer dan een mand uit de massaproductie. Dat is bewust: elke mand is handwerk, in kleine oplage, van materiaal dat we zelf ophalen en selecteren. Met de marge betalen we de volgende partij materiaal, zodat we kunnen groeien zonder investeerders.</p>
      <p><strong>Indicatieve prijsopbouw van een mand van € 54</strong></p>
      <div class="prijsbalk" role="img" aria-label="Maakuren 45 procent, marge 30 procent, materiaal en ophalen 15 procent, verpakking en verzending 10 procent">
        <span style="width:45%;background:#12474a">45%</span><span style="width:30%;background:#2b7a7e">30%</span><span style="width:15%;background:#8a5a12">15%</span><span style="width:10%;background:#6b3a1d">10%</span></div>
      <div class="legenda"><span>45% maakuren</span><span>30% marge voor groei</span><span>15% materiaal en ophalen</span><span>10% verpakking en verzending</span></div>`,'band'),

  product: id => {
    const p=vind(+id), m=p&&MATEN[p.maat];
    if(!p) return kop([HOME,['Manden','#/producten'],['Niet gevonden']],'Fout','Deze mand bestaat niet','')+`<div class="wrap" style="padding-block:2rem"><a class="btn" href="#/producten">Naar alle manden</a></div>`;
    const ander = PRODUCTEN.filter(x=>x.id!==p.id).slice(0,3);
    return kop([HOME,['Manden','#/producten'],[p.naam]],`${STOFFEN[p.stof]} · maat ${p.maat}`,p.naam,p.tekst)
    + blok('01','details','Details',`<div class="two" style="align-items:start"><div class="stof stofgroot ${p.stof}" role="img" aria-label="Stofstaal ${STOFFEN[p.stof]}"></div><div>
      <p class="prijs" style="font-size:2.2rem">${eur(p.prijs)} <small>incl. btw, gratis verzending</small></p>
      <dl class="spec"><div><dt>Gemaakt van</dt><dd>${p.bron}</dd></div><div><dt>Maat</dt><dd>${p.maat} (${m.naam}), doorsnede ${m.afm}</dd></div><div><dt>Geschikt voor</dt><dd>${m.kat}</dd></div>
        <div><dt>Maakwerk</dt><dd>${String(p.uren).replace('.',',')} uur, met de hand</dd></div><div><dt>Hergebruikt</dt><dd>${String(p.kg).replace('.',',')} kg textiel en vulling</dd></div><div><dt>Beschikbaar</dt><dd>${voorraadTekst(p)}</dd></div></dl>
      <div class="actions"><button class="btn" data-add="${p.id}" ${rest(p)<=0?'disabled':''}>In de mand</button><a class="btn ghost" href="#/producten">Terug naar overzicht</a></div>
      <p style="margin-top:1rem" class="meta">14 dagen bedenktijd · 2 jaar garantie op de naden · gratis verzending in Nederland</p></div></div>`)
    + blok('02','meer','Andere manden',`<div class="grid">${ander.map(kaart).join('')}</div>`,'band');
  },

  werkt: () => kop([HOME,['Zo werkt het']],'Ons bedrijfsmodel','Van oud meubel tot nieuwe mand','In vier stappen maken we van wat anderen kwijt willen een mand waar jouw kat blij van wordt.',[['stappen','Vier stappen'],['vergelijk','Waarom Betermand'],['risico','Wat kan misgaan']])
    + blok('01','stappen','Vier stappen',`<ol class="stappen"><li><h3>Ophalen</h3><p>Mensen bieden ons kussens en meubels aan. Wij halen ze gratis op in de regio Amsterdam.</p></li>
      <li><h3>Selecteren</h3><p>We keuren op sterkte, geur en vulling. Wat goed genoeg is, gaat naar het atelier.</p></li>
      <li><h3>Maken</h3><p>Onze naaisters maken er een mand van, met de hand en met dubbele naden.</p></li>
      <li><h3>Bezorgen</h3><p>Je bestelt via de webshop en ontvangt de mand binnen 5 werkdagen. Daarna blijven wij bereikbaar.</p></li></ol>`)
    + blok('02','vergelijk','Waarom Betermand',`<p>Hoe wij ons onderscheiden van de alternatieven die je kat nu al heeft.</p><div class="tablewrap"><table><thead><tr><th></th><th>Webshop (massa)</th><th>Dierenwinkel</th><th>Betermand</th></tr></thead><tbody>
      <tr><th>Materiaal</th><td>Nieuw</td><td>Nieuw</td><td class="ja">Tweedehands</td></tr>
      <tr><th>Uniek</th><td>Nee</td><td>Nee</td><td class="ja">Per stuk</td></tr>
      <tr><th>Past bij je interieur</th><td>Beperkte keuze</td><td>Beperkte keuze</td><td class="ja">Kies je stof</td></tr>
      <tr><th>Prijs</th><td>Laag</td><td>Middel</td><td class="ja">Middel tot hoog</td></tr>
      <tr><th>Herstel</th><td>Weggooien</td><td>Weggooien</td><td class="ja">Wij repareren</td></tr></tbody></table></div>`,'band')
    + blok('03','risico','Wat kan misgaan, en wat doen wij dan',`<div class="tablewrap"><table><thead><tr><th>Risico</th><th>Onze aanpak</th></tr></thead><tbody>
      <tr><td>We vinden te weinig goed materiaal.</td><td>We werken met meerdere bronnen en nemen bestellingen aan op wachtlijst.</td></tr>
      <tr><td>Je kat vindt de mand niet fijn.</td><td>14 dagen bedenktijd en een maatgids bij elk product.</td></tr>
      <tr><td>Onze naaisters vallen uit.</td><td>Vaste patronen en een derde maker die wordt ingewerkt.</td></tr>
      <tr><td>Een groot concern kopieert ons idee.</td><td>Wij zijn uniek in verhaal, stijl en service. Dat is lastig te kopiëren.</td></tr></tbody></table></div>`),

  about: () => kop([HOME,['Over ons']],'Het bedrijf','Wij zijn nieuw en maken het verschil','Betermand is een startend bedrijf. We vertellen graag wie wij zijn, wat we willen en hoe we dat gaan doen.',[['missie','Missie'],['team','Team'],['waarden','Waarden'],['route','Route'],['geld','Financiering']])
    + blok('01','missie','Missie',`<p class="lead">Elke kat een mand, en geen enkel goed kussen naar de container.</p><p>Betermand begon met één doorgezeten bankkussen en een kat die er niet vanaf wilde. Wij willen laten zien dat hergebruik en mooi ontwerp samen kunnen gaan.</p>`)
    + blok('02','team','Team',`<p>Een nieuw bedrijf staat of valt met zijn mensen. Daarom hebben we drie oprichters met elk een eigen vak.</p><div class="cols3">
      <div class="seg"><h3>Maker</h3><p>Ontwerpt de manden en leidt het atelier. Kennis van stoffen en naaiwerk.</p><p class="meta">[Naam oprichter]</p></div>
      <div class="seg"><h3>Commercie</h3><p>Verantwoordelijk voor webshop, klantcontact en communicatie.</p><p class="meta">[Naam oprichter]</p></div>
      <div class="seg"><h3>Organisatie</h3><p>Zorgt voor inkoop, ophalen, planning en financiën.</p><p class="meta">[Naam oprichter]</p></div></div>`,'band')
    + blok('03','waarden','Waarden',`<div class="cols3"><div class="feit"><strong>Hergebruik</strong>Nieuw materiaal pas als er echt geen alternatief is.</div><div class="feit"><strong>Eerlijk</strong>We zeggen wat er mis kan gaan en lossen het op.</div><div class="feit"><strong>Vakwerk</strong>Liever een mand minder dan een mand die niet goed is.</div></div>`)
    + blok('04','route','Route',`<ol class="tijdlijn"><li class="nu"><b>Nu:</b> eerste collectie van zes modellen en deze webshop.</li><li><b>Voorjaar 2027:</b> gratis ophaalservice voor meubels in Amsterdam.</li><li><b>Zomer 2027:</b> samenwerking met asielen en dierenartsen als verkooppunt.</li><li><b>Eind 2027:</b> 500 manden gemaakt en een derde maker aangenomen.</li></ol>`,'band')
    + blok('05','geld','Financiering',`<p>We financieren onszelf uit eigen middelen en de marge op de verkoop. Daarom kiezen we voor een hogere prijs en een kleine oplage. Zo groeien we in ons eigen tempo, zonder druk van investeerders.</p>`),

  contact: (a,q) => { const o=q.get('onderwerp')||''; return kop([HOME,['Contact']],'Bereikbaar','Contact','Een vraag over een mand of een bestelling, of heb je meubels over? Kies je onderwerp, dan komt je bericht bij de juiste persoon terecht.',[['bericht','Bericht'],['vragen','Veelgestelde vragen']])
    + blok('01','bericht','Bericht',`<div class="two" style="align-items:start"><form id="contactForm" novalidate>
        <label>Waar gaat het over?<select name="onderwerp">${[['bestelling','Een mand of bestelling'],['meubels','Ik heb meubels of kussens over'],['samen','Samenwerking'],['anders','Iets anders']].map(([k,v])=>`<option value="${k}" ${o===k?'selected':''}>${v}</option>`).join('')}</select></label>
        <label>Naam <input name="naam" required maxlength="80" autocomplete="name"></label>
        <label>E-mailadres <input name="email" type="email" required maxlength="254" autocomplete="email"></label>
        <label>Bericht <textarea name="bericht" required maxlength="2000"></textarea></label>
        <p class="fout" id="fout" role="alert"></p><button class="btn" type="submit">Versturen</button></form>
      <div><p><strong>E-mail</strong><br>${BEDRIJF.mail}</p><p><strong>Telefoon</strong><br>${BEDRIJF.tel}</p><p><strong>Atelier</strong><br>${BEDRIJF.adres}<br>Open op afspraak</p><p><strong>Reactietijd</strong><br>Binnen twee werkdagen.</p></div></div>`)
    + blok('02','vragen','Veelgestelde vragen',`
      <details><summary>Hoe lang duurt de bezorging?</summary><p>Meestal 5 werkdagen. Is een mand uitverkocht, dan laten we weten wanneer er een nieuwe komt.</p></details>
      <details><summary>Welke maat past bij mijn kat?</summary><p>Maat S is voor katten tot 3,5 kg, M tot 5 kg en L voor grotere katten of twee katten samen.</p></details>
      <details><summary>Kan ik een mand retourneren?</summary><p>Ja, binnen 14 dagen na ontvangst. Stuur ons even een bericht.</p></details>
      <details><summary>Mijn mand gaat los. Wat nu?</summary><p>Je hebt 2 jaar garantie op de naden. Wij repareren hem gratis.</p></details>
      <details><summary>Nemen jullie meubels en kussens aan?</summary><p>Ja, graag. Kies hierboven "Ik heb meubels of kussens over". We halen gratis op in de regio Amsterdam.</p></details>`,'band'); },

  mand: () => {
    const regels = Object.entries(mand).map(([id,n])=>({p:vind(+id),n})).filter(r=>r.p);
    const k = kop([HOME,['Winkelmand']],'Bestellen','Winkelmand','');
    if(!regels.length) return k+`<div class="wrap" style="padding-block:2rem"><div class="leeg"><h3>Je mand is nog leeg</h3><p>Kies een mand die bij je kat past.</p><a class="btn" href="#/producten">Naar de manden</a></div></div>`;
    const totaal = regels.reduce((s,r)=>s+r.p.prijs*r.n,0);
    return k+`<div class="wrap" style="padding-block:2rem"><div class="tablewrap"><table class="cart"><thead><tr><th>Mand</th><th>Prijs</th><th>Aantal</th><th>Subtotaal</th><th></th></tr></thead><tbody>
      ${regels.map(r=>`<tr><td><a href="#/product/${r.p.id}"><strong>${r.p.naam}</strong></a></td><td data-label="Prijs">${eur(r.p.prijs)}</td>
      <td data-label="Aantal"><span class="qty"><button data-qty="${r.p.id}" data-d="-1" aria-label="Minder">−</button>${r.n}<button data-qty="${r.p.id}" data-d="1" aria-label="Meer" ${r.n>=maxVoor(r.p)||aantal()>=MAX_TOTAAL?'disabled':''}>+</button></span></td>
      <td data-label="Subtotaal">${eur(r.p.prijs*r.n)}</td><td><button class="link" data-del="${r.p.id}">Verwijderen</button></td></tr>`).join('')}</tbody></table></div>
      <div class="totaal"><span>Incl. btw en gratis verzending · 14 dagen bedenktijd</span><span>Totaal <strong>${eur(totaal)}</strong></span></div>
      <div class="totaal"><label style="display:flex;gap:.6rem;align-items:center;font-weight:400"><input type="checkbox" id="akkoord" style="width:1.2rem;height:1.2rem"> <span>Ik ga akkoord met de <a href="#/voorwaarden">algemene voorwaarden</a> en heb de <a href="#/privacy">privacyverklaring</a> gelezen.</span></label><button class="btn" data-checkout>Bestelling met betalingsverplichting</button></div></div>`;
  },

  login: (a,q) => {
    if(huidige()){ location.hash='#/profiel'; return ''; }
    const reg=q.has('registreren');
    return kop([HOME,['Account']],'Mijn account',reg?'Account maken':'Inloggen','Met een account zie je je bestellingen en reken je sneller af.')
    + `<div class="wrap" style="padding-block:2rem"><div class="tabs"><a class="btn small ${reg?'':'on'}" href="#/login">Inloggen</a><a class="btn small ${reg?'on':''}" href="#/login?registreren">Account maken</a></div>
      <form id="${reg?'regForm':'loginForm'}" novalidate>${reg?'<label>Naam <input name="naam" required maxlength="80" autocomplete="name"></label>':''}
      <label>E-mailadres <input name="email" type="email" required maxlength="254" autocomplete="email"></label>
      <label>Wachtwoord <input name="pw" type="password" required minlength="8" maxlength="72" autocomplete="${reg?'new-password':'current-password'}"></label>
      <p class="fout" id="fout" role="alert"></p><button class="btn" type="submit">${reg?'Account maken':'Inloggen'}</button></form></div>`;
  },

  profiel: () => {
    const u=huidige(); if(!u){ location.hash='#/login'; return ''; }
    return kop([HOME,['Mijn account']],'Mijn account','Hallo, '+esc(u.naam.split(' ')[0]),'')
    + blok('01','gegevens','Mijn gegevens',`<form id="profForm" novalidate><label>Naam <input name="naam" value="${esc(u.naam)}" required maxlength="80"></label>
      <label>E-mailadres <input value="${esc(u.email)}" disabled></label>
      <label>Bezorgadres <input name="adres" maxlength="200" value="${esc(u.adres||'')}" placeholder="Straat, huisnummer, postcode, plaats" autocomplete="street-address"></label><p class="fout" id="fout" role="alert"></p>
      <div class="actions"><button class="btn" type="submit">Opslaan</button><button class="btn ghost" type="button" data-logout>Uitloggen</button></div></form>
      <div id="delbox" style="margin-top:2rem"><button class="link" data-delacc>Account verwijderen</button></div>`)
    + blok('02','bestellingen','Mijn bestellingen','<div id="bestellijst"><p>Laden…</p></div>','band');
  },

  sitemap: () => kop([HOME,['Sitemap']],'Overzicht','Sitemap','Alle pagina’s van betermand.nl, per onderwerp.')
    + `<div class="wrap" style="padding-block:2.5rem"><div class="kaarten">
      <div><h3>Winkelen</h3><a href="#/producten">Alle manden</a><p class="meta">Filter op stof en maat</p>${PRODUCTEN.map(p=>`<a href="#/product/${p.id}">${p.naam}</a>`).join('')}<a href="#/mand">Winkelmand</a></div>
      <div><h3>Leren kennen</h3><a href="#/werkt">Zo werkt het</a><p class="meta">Stappen, vergelijking, risico’s</p><a href="#/about">Over ons</a><p class="meta">Missie, team, waarden, route</p></div>
      <div><h3>Hulp</h3><a href="#/contact">Contact</a><p class="meta">Bericht en veelgestelde vragen</p></div>
      <div><h3>Juridisch</h3>${JURNAV.map(([k,t])=>`<a href="#/${k}">${t}</a>`).join('')}</div>
      <div><h3>Mijn account</h3><a href="#/login">Inloggen</a><a href="#/login?registreren">Account maken</a><a href="#/profiel">Mijn bestellingen</a></div></div></div>`
};


/* ---------- juridisch ---------- */
const JURNAV = [['voorwaarden','Algemene voorwaarden'],['gebruik','Gebruiksvoorwaarden'],['privacy','Privacy'],['cookies','Cookies'],['copyright','Copyright'],['herroepen','Overeenkomst herroepen']];
const jurnav = a => `<nav class="jurnav" aria-label="Juridische documenten"><div class="wrap"><span>Juridisch</span>${JURNAV.map(([k,t])=>`<a href="#/${k}" ${k===a?'aria-current="page"':''}>${t}</a>`).join('')}</div></nav>`;
const P = (...x) => x.map(t=>`<p>${t}</p>`).join('');
const JUR = {
 voorwaarden:{t:'Algemene voorwaarden',e:'Juridisch · versie 7 december 2026',l:'De afspraken die gelden als je bij Betermand een mand koopt.',s:[
  ['Wie wij zijn',P('Deze voorwaarden zijn van ${BEDRIJF.naam}, KvK-nummer ${BEDRIJF.kvk}, btw-nummer ${BEDRIJF.btw}, gevestigd aan ${BEDRIJF.adres}. Bereikbaar via ${BEDRIJF.mail} en ${BEDRIJF.tel}.','Met “je” bedoelen we de consument: een persoon die niet handelt in de uitoefening van een beroep of bedrijf.')],
  ['Wanneer gelden ze',P('Deze voorwaarden gelden voor elk aanbod en elke overeenkomst op afstand tussen Betermand en jou. Je kunt ze lezen voordat je bestelt en je gaat er in de winkelmand uitdrukkelijk mee akkoord. Je kunt deze pagina opslaan of printen via je browser.')],
  ['Aanbod en prijzen',P('Alle prijzen zijn in euro’s, inclusief btw. Verzending binnen Nederland is gratis.','Elke mand is een uniek exemplaar, gemaakt van hergebruikt materiaal. Kleur en patroon kunnen licht afwijken van het stofstaal op de site. De voorraad is beperkt: op is op. Kennelijke fouten in prijs of omschrijving binden ons niet.')],
  ['De overeenkomst',P('De overeenkomst komt tot stand op het moment dat je op de knop “Bestelling met betalingsverplichting” klikt. Daarna sturen we een bevestiging per e-mail. Wij mogen een bestelling om een goede reden weigeren, bijvoorbeeld als de mand inmiddels is verkocht.')],
  ['Betaling',P('Je betaalt bij het bestellen, met de betaalmethoden die we bij het afrekenen tonen: [betaalmethoden invullen]. Pas na ontvangst van je betaling gaan we aan de slag.')],
  ['Levering',P('We leveren binnen 5 werkdagen na je betaling, tenzij we iets anders met je hebben afgesproken. Duurt het langer, dan laten we dat meteen weten. Levering duurt nooit langer dan 30 dagen; daarna kun je de overeenkomst zonder kosten ontbinden. Het risico voor de mand ligt bij ons tot je hem hebt ontvangen.')],
  ['Herroepingsrecht (14 dagen)',P('Je mag de overeenkomst binnen 14 dagen na ontvangst van de mand zonder opgave van reden herroepen. Dat doe je met de knop <a href="#/herroepen">Overeenkomst herroepen</a> op onze site (zonder account), of per e-mail. Je hoeft daarvoor niet in te loggen.','Stuur de mand binnen 14 dagen na je herroeping terug. De kosten van het terugsturen zijn voor jou. Wij betalen je binnen 14 dagen na je herroeping terug, met de betaalmethode die je gebruikte, en mogen wachten tot we de mand hebben ontvangen of je een bewijs van verzending hebt gestuurd.','Uitproberen met je kat mag. Is de mand door ander gebruik minder waard geworden, dan kunnen wij die waardevermindering op je terugbetaling in mindering brengen.')],
  ['Kwaliteit en garantie',P('Wij leveren een mand die voldoet aan wat je redelijkerwijs mag verwachten. Je wettelijke rechten blijven altijd gelden. Daarbovenop geven wij 2 jaar garantie op de naden: gaan die los door normaal gebruik, dan herstellen wij ze gratis.','Kleine sporen van eerder gebruik en verschillen in kleur of patroon horen bij hergebruikt materiaal en zijn geen gebrek. Zie je een gebrek, meld het dan binnen 2 maanden nadat je het hebt ontdekt. Wij herstellen, vervangen of betalen terug.')],
  ['Klachten',P('Klachten kun je mailen naar ${BEDRIJF.mail}. Je krijgt binnen 2 werkdagen een ontvangstbevestiging en binnen 14 dagen een inhoudelijke reactie. Komen we er samen niet uit, dan kun je het geschil voorleggen aan de bevoegde rechter.')],
  ['Aansprakelijkheid',P('Onze aansprakelijkheid is beperkt tot het bedrag van je bestelling, behalve bij opzet of bewuste roekeloosheid. Wij zijn niet aansprakelijk voor schade door gebruik van de mand voor iets anders dan een slaapplek voor een kat. Wat de wet niet toestaat te beperken, beperken wij ook niet.')],
  ['Toepasselijk recht en wijziging',P('Op deze voorwaarden en alle overeenkomsten is Nederlands recht van toepassing. Dwingende consumentenregels van het land waar je woont blijven gelden. Wij mogen deze voorwaarden wijzigen; voor een bestelling geldt de versie van het moment van bestellen.')]]},

 gebruik:{t:'Gebruiksvoorwaarden website',e:'Juridisch · versie 7 december 2026',l:'Spelregels voor het gebruik van betermand.nl. Over kopen gaan de algemene voorwaarden.',s:[
  ['Gebruik van de site',P('Je mag betermand.nl gebruiken om manden te bekijken, te kopen en contact met ons op te nemen. Door de site te gebruiken ga je akkoord met deze voorwaarden.')],
  ['Je account',P('Je zorgt dat je gegevens kloppen en kiest een wachtwoord dat je voor niemand anders gebruikt. Je bent verantwoordelijk voor wat er met je account gebeurt. Vermoed je misbruik, laat het ons dan direct weten.','Wij mogen een account blokkeren of verwijderen bij misbruik of onjuiste gegevens.')],
  ['Wat niet mag',P('Het is niet toegestaan om de site te hacken of te overbelasten, geautomatiseerd gegevens te verzamelen, nepbestellingen te plaatsen of de site te gebruiken voor iets wat de wet verbiedt of anderen schaadt.')],
  ['Informatie en beschikbaarheid',P('We maken de informatie op de site met zorg. We kunnen niet garanderen dat alles foutloos is of dat de site altijd beschikbaar is. Foto’s en kleuren kunnen per scherm verschillen.')],
  ['Links naar andere sites',P('Onze site kan linken naar sites van anderen. Wij zijn niet verantwoordelijk voor hun inhoud of hun omgang met je gegevens.')],
  ['Aansprakelijkheid en recht',P('Wij zijn niet aansprakelijk voor schade door het gebruik van, of het niet kunnen gebruiken van, de site, behalve bij opzet of bewuste roekeloosheid. Nederlands recht is van toepassing. Wij mogen deze voorwaarden wijzigen; de actuele versie staat op deze pagina.')]]},

 copyright:{t:'Copyright',e:'Juridisch · © 2026 Betermand',l:'Wie de rechten heeft op teksten, beelden en ontwerpen op deze site, en wat je ermee mag.',s:[
  ['Van wie is het',P('Alle teksten, afbeeldingen, het logo, de ontwerpen en patronen van onze manden en de programmacode van deze site zijn eigendom van ${BEDRIJF.naam}, of we mogen ze gebruiken. Ze zijn beschermd door de Auteurswet. De naam Betermand en het logo zijn ons merk.')],
  ['Wat mag je',P('Je mag de site bekijken, een link delen, een pagina printen voor eigen gebruik en kort citeren met vermelding van betermand.nl als bron.')],
  ['Wat mag je niet',P('Kopiëren, verspreiden of aanpassen van onze teksten, beelden, ontwerpen of patronen, en het nabouwen van onze manden voor verkoop, mag alleen met onze schriftelijke toestemming.')],
  ['Werk van anderen',P('De lettertypen Fredoka, Bricolage Grotesque en Figtree gebruiken wij onder de SIL Open Font License, via Google Fonts.')],
  ['Wat jij ons stuurt',P('Stuur je ons foto’s of teksten, bijvoorbeeld van meubels die je wilt aanbieden, dan blijf je eigenaar. Wij gebruiken ze alleen om je aanvraag te beoordelen. Voor ander gebruik, zoals op onze social media, vragen we eerst toestemming.')],
  ['Inbreuk melden',P('Denk je dat iets op onze site jouw rechten schendt? Mail ${BEDRIJF.mail} met de pagina en een toelichting. Wij reageren binnen 5 werkdagen.')]]},

 cookies:{t:'Cookieverklaring',e:'Juridisch · versie 7 december 2026',l:'Wij gebruiken alleen functionele opslag. Geen tracking en geen advertenties.',s:[
  ['In het kort',P('Betermand.nl plaatst alleen functionele cookies of vergelijkbare opslag in je browser, zodat de webshop werkt: je winkelmand onthouden en je ingelogd houden. Daarvoor is volgens de Telecommunicatiewet geen toestemming nodig, maar we vertellen je er wel over. Wij gebruiken geen tracking- of advertentiecookies en geen statistieken die je kunnen volgen.')],
  ['Wat we opslaan',`<div class="tablewrap"><table><thead><tr><th>Naam</th><th>Doel</th><th>Bewaartermijn</th></tr></thead><tbody>
    <tr><td>bm_mand</td><td>Onthoudt wat in je winkelmand zit</td><td>Tot je bestelt of de opslag wist</td></tr>
    <tr><td>bm_sessie (cookie)</td><td>Houdt je ingelogd. Scripts op de pagina kunnen dit cookie niet lezen</td><td>Maximaal 7 dagen of tot je uitlogt</td></tr></tbody></table></div>`],
  ['Externe lettertypen',P('Voor de lettertypen laden we bestanden van Google Fonts. Daarbij ontvangt Google je IP-adres. Meer daarover staat in <a href="#/privacy">de privacyverklaring</a>.')],
  ['Beheren en wissen',P('Je kunt cookies en opslag op elk moment verwijderen in de instellingen van je browser. Daarna is je winkelmand leeg en moet je opnieuw inloggen.')],
  ['Als dit verandert',P('Gaan we later statistieken of marketing gebruiken die toestemming vragen, dan zetten we eerst een cookiebanner neer waarin weigeren net zo makkelijk is als accepteren, en plaatsen we pas daarna die cookies.')]]},

 privacy:{t:'Privacyverklaring',e:'Juridisch · versie 7 december 2026',l:'Welke gegevens wij van je verwerken, waarom, en wat jij daarover kunt doen.',s:[
  ['Wie is verantwoordelijk',P('${BEDRIJF.naam}, ${BEDRIJF.adres}, is verantwoordelijk voor je persoonsgegevens. Vragen kun je mailen naar ${BEDRIJF.mail}.')],
  ['Wat we verwerken en waarom',`<div class="tablewrap"><table><thead><tr><th>Doel</th><th>Gegevens</th><th>Grondslag</th><th>Bewaartermijn</th></tr></thead><tbody>
    <tr><td>Account en bestellingen</td><td>Naam, e-mailadres, bezorgadres, bestelling</td><td>Uitvoering van de overeenkomst</td><td>Account tot je het opheft. Factuurgegevens 7 jaar (fiscale bewaarplicht)</td></tr>
    <tr><td>Herroepen</td><td>Naam, e-mailadres, bestelnummer</td><td>Wettelijke verplichting en overeenkomst</td><td>7 jaar, samen met de administratie</td></tr>
    <tr><td>Vragen en meubelaanbod</td><td>Naam, e-mailadres, bericht</td><td>Je verzoek, ons gerechtvaardigd belang</td><td>Maximaal 12 maanden</td></tr></tbody></table></div>`],
  ['Alleen wat nodig is',P('We vragen alleen gegevens die we nodig hebben om je bestelling te leveren en je te helpen. Je bezorgadres vragen we pas als je gaat bestellen. We gebruiken geen tracking en vragen niets wat we niet gebruiken. Je kunt je account altijd zelf verwijderen in je profiel.')],
  ['Met wie we delen',P('We delen gegevens alleen als dat nodig is voor je bestelling: met onze betaalprovider [naam], bezorger [naam] en hostingpartij [naam]. Met hen hebben we afspraken over de bescherming van je gegevens. We verkopen je gegevens niet.','Lettertypen laden we van Google Fonts; Google ontvangt daarbij je IP-adres.')],
  ['Beveiliging',P('Wachtwoorden slaan we niet leesbaar op, maar versleuteld (hash). We nemen passende technische en organisatorische maatregelen om je gegevens te beschermen.')],
  ['Jouw rechten',P('Je mag je gegevens inzien, laten corrigeren of laten verwijderen. Je mag de verwerking laten beperken, er bezwaar tegen maken en je gegevens laten overdragen. Mail ons, dan reageren we binnen één maand. Ben je het niet eens met hoe wij omgaan met je gegevens, dan kun je een klacht indienen bij de Autoriteit Persoonsgegevens.')],
  ['Wijzigingen',P('Wij kunnen deze verklaring aanpassen. De actuele versie staat altijd op deze pagina.')]]}
};
Object.entries(JUR).forEach(([k,j])=>{
  PAGINAS[k] = () => kop([HOME,['Juridisch','#/sitemap'],[j.t]],j.e,j.t,j.l) + jurnav(k)
    + j.s.map((s,i)=>blok(String(i+1).padStart(2,'0'),k+i,s[0],s[1].replace(/\$\{BEDRIJF\.(\w+)\}/g,(m,x)=>BEDRIJF[x]),i%2?'band':'')).join('');
});
let H = null;
PAGINAS.herroepen = (a,q) => kop([HOME,['Juridisch','#/sitemap'],['Overeenkomst herroepen']],'Herroepingsrecht','Overeenkomst herroepen','Binnen 14 dagen na ontvangst mag je je bestelling herroepen, zonder reden en zonder account.')
  + jurnav('herroepen')
  + `<div class="wrap" style="padding-block:2.5rem"><form id="herroepForm" novalidate><label>Je naam <input name="naam" required maxlength="80" autocomplete="name"></label>
    <label>E-mailadres <input name="email" type="email" required maxlength="254" autocomplete="email"></label>
    <label>Bestelnummer <input name="nr" value="${esc(q.get('nr')||'')}" placeholder="BM-123456" maxlength="9" required></label>
    <p class="fout" id="fout" role="alert"></p><button class="btn" type="submit">Overeenkomst herroepen</button></form>
    <p class="meta" style="margin-top:1.5rem">Na deze stap vragen we je nog om te bevestigen. Je krijgt daarna een bevestiging met datum en tijd. Zie ook onze <a href="#/voorwaarden">algemene voorwaarden</a>.</p></div>`;

PAGINAS.fout = () => kop([HOME,['Pagina niet gevonden']],'Fout 404','Deze pagina bestaat niet','Misschien is het adres veranderd. Kies hieronder een onderwerp of ga naar de sitemap.')
  + `<div class="wrap" style="padding-block:2rem"><div class="actions"><a class="btn" href="#/">Naar de homepage</a><a class="btn ghost" href="#/sitemap" style="color:var(--head)">Sitemap</a></div></div>`;

/* ---------- server ---------- */
async function api(pad,methode='GET',body){
  try{
    const o={method:methode,credentials:'same-origin',headers:{}};
    if(methode!=='GET'){ o.headers['Content-Type']='application/json'; o.body=JSON.stringify(body||{}); }
    const r=await fetch('/api'+pad,o);
    return {ok:r.ok,status:r.status,data:await r.json().catch(()=>({}))};
  }catch{ return {ok:false,status:0,data:{fout:'Geen verbinding met de server. Probeer het later opnieuw.'}}; }
}
const laadProducten = async () => { const r=await api('/producten'); if(r.ok&&Array.isArray(r.data.producten)){ PRODUCTEN=r.data.producten; return true; } return false; };
const laadGebruiker = async () => { const r=await api('/ik'); gebruiker=r.ok&&r.data.gebruiker?r.data.gebruiker:null; };
async function laadBestellingen(){
  if(!$('#bestellijst')) return;
  const r=await api('/bestellingen'), lijst=r.ok?r.data.bestellingen:null, el=$('#bestellijst');
  if(!el) return;   // pagina is intussen gewisseld
  el.innerHTML = !lijst ? '<p>Je bestellingen konden niet worden geladen.</p>' : lijst.length
    ? lijst.map(b=>`<div class="bestelling"><strong>Bestelling ${esc(b.nr)}</strong> · ${new Date(b.datum).toLocaleDateString('nl-NL')}<br>${b.regels.map(x=>`${x.n}× ${esc(x.naam)}`).join(', ')}<br><strong>${eur(b.totaal)}</strong> · <a href="#/herroepen?nr=${encodeURIComponent(b.nr)}">Overeenkomst herroepen</a></div>`).join('')
    : '<div class="leeg"><p>Je hebt nog niets besteld.</p><a class="btn small" href="#/producten">Naar de manden</a></div>';
}
const tijdTekst = iso => new Date(iso).toLocaleString('nl-NL',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Amsterdam'});

/* ---------- router ---------- */
let klaar = false;
function router(){
  if(!klaar) return;
  const [pad,qs=''] = location.hash.replace(/^#\/?/,'').split('?'), [naam,arg] = pad.split('/');
  const html = (Object.hasOwn(PAGINAS,naam)?PAGINAS[naam]:PAGINAS.fout)(arg,new URLSearchParams(qs));
  if(html==='') return;
  $('#app').innerHTML = html;
  document.querySelectorAll('.top nav a').forEach(a=>a.classList.toggle('on',a.dataset.nav.split(',').includes(naam)));
  const h1=$('h1'); document.title = (naam&&h1?h1.textContent+' – ':'')+'Betermand.nl';
  updateKop();
  $('.top').classList.remove('open'); $('#menuKnop').setAttribute('aria-expanded','false');
  if(naam==='profiel') laadBestellingen();
  if(anker){ const el=document.getElementById(anker); anker=null; if(el){ el.scrollIntoView(); return; } }
  window.scrollTo(0,0);
}
addEventListener('hashchange',router);

/* ---------- klikken en filters ---------- */
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-add],[data-qty],[data-del],[data-checkout],[data-logout],[data-go],[data-goto],[data-reset],[data-herroep],[data-menu],[data-delacc],[data-delacc2]');
  if(!t) return;
  const d=t.dataset;
  if('menu' in d){ const open=$('.top').classList.toggle('open'); t.setAttribute('aria-expanded',open); }
  else if('delacc' in d){ $('#delbox').innerHTML='<p><strong>Weet je het zeker?</strong> Je account wordt verwijderd. Bestelgegevens die wij wettelijk moeten bewaren (administratie) blijven zonder koppeling aan je account bewaard.</p><div class="actions"><button class="btn" data-delacc2>Ja, verwijder mijn account</button><a class="btn ghost" href="#/profiel" style="color:var(--head)">Annuleren</a></div>'; }
  else if('delacc2' in d){
    const r=await api('/ik','DELETE'); if(!r.ok) return toast(r.data.fout||'Verwijderen is niet gelukt');
    gebruiker=null; mand={}; save('bm_mand',mand); toast('Je account is verwijderd'); location.hash='#/'; updateKop();
  }
  else if('herroep' in d){
    t.disabled=true; const r=await api('/herroepen','POST',H);
    if(!r.ok){ t.disabled=false; return toast(r.data.fout||'Herroepen is niet gelukt'); }
    $('#bevestig').innerHTML=`<h3>Je herroeping is ontvangen</h3><p>Ontvangen op ${tijdTekst(r.data.tijd)}. Een bevestiging met deze datum en tijd sturen we naar ${esc(H.email)}.</p><p>Stuur de mand binnen 14 dagen terug naar ${BEDRIJF.adres}. Vermeld je bestelnummer ${esc(H.nr)}.</p>`;
  }
  else if(d.go){ const el=document.getElementById(d.go); if(el) el.scrollIntoView({behavior:'smooth'}); }
  else if(d.goto){ e.preventDefault(); anker=d.goto; if(location.hash==='#/about') router(); else location.hash='#/about'; }
  else if('reset' in d){ Object.assign(F,{q:'',stof:'',maat:'',sort:'naam'}); router(); }
  else if(d.add){
    const p=vind(+d.add);
    if(rest(p)<1) return toast('Deze mand is uitverkocht.');
    if(aantal()>=MAX_TOTAAL) return toast('Je kunt maximaal '+MAX_TOTAAL+' manden per bestelling kopen.');
    if((mand[p.id]||0)>=maxVoor(p)) return toast('Meer van deze mand kan niet: maximaal '+maxVoor(p)+' per bestelling of tot de voorraad op is.');
    mand[p.id]=(mand[p.id]||0)+1; save('bm_mand',mand); updateKop(); toast(p.naam+' zit in je mand');
  } else if(d.qty){
    const p=vind(+d.qty), nw=(mand[p.id]||0)+(+d.d);
    if(nw>maxVoor(p)||(+d.d>0&&aantal()>=MAX_TOTAAL)) return toast('Dit is het maximum voor deze bestelling.');
    if(nw<1) delete mand[p.id]; else mand[p.id]=nw;
    save('bm_mand',mand); router();
  } else if(d.del){ delete mand[d.del]; save('bm_mand',mand); router(); }
  else if('checkout' in d){
    const u=huidige(); if(!u){ toast('Log eerst in om af te rekenen'); location.hash='#/login'; return; }
    if(!$('#akkoord').checked) return toast('Ga akkoord met de algemene voorwaarden om te bestellen');
    if(!u.adres){ toast('Vul eerst je bezorgadres in'); location.hash='#/profiel'; return; }
    t.disabled=true;
    const r=await api('/bestellen','POST',{regels:Object.entries(mand).map(([id,n])=>({id:+id,n}))});
    t.disabled=false;
    if(!r.ok){ await laadProducten(); schoonMand(); toast(r.data.fout||'Bestellen is niet gelukt'); router(); return; }
    mand={}; save('bm_mand',mand); await laadProducten();
    toast('Bedankt! Je bestelling is geplaatst'); location.hash='#/profiel'; updateKop();
  } else if('logout' in d){ await api('/uitloggen','POST'); gebruiker=null; toast('Je bent uitgelogd'); location.hash='#/'; updateKop(); }
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ $('.top').classList.remove('open'); $('#menuKnop').setAttribute('aria-expanded','false'); } });
document.addEventListener('change',e=>{
  if(!e.target.closest('#filters')) return;
  F[e.target.name]=e.target.value; $('#lijst').innerHTML=lijst();
});

/* ---------- formulieren ---------- */
document.addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.target, d=Object.fromEntries(new FormData(f)), fout=m=>{ $('#fout').textContent=m; };
  const mailOk=/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((d.email||'').trim());
  const knop=f.querySelector('button[type=submit]'); const bezig=b=>{ if(knop) knop.disabled=b; };
  if(f.id==='zoek'){ F.q=(d.q||'').trim(); f.reset(); location.hash==='#/producten'?router():location.hash='#/producten'; }
  else if(f.id==='contactForm'){
    if(!d.naam.trim()||!mailOk||!d.bericht.trim()) return fout('Vul je naam, een geldig e-mailadres en een bericht in.');
    bezig(true); const r=await api('/contact','POST',d); bezig(false);
    if(!r.ok) return fout(r.data.fout||'Versturen is niet gelukt.');
    f.outerHTML=`<div class="leeg"><h3>Bedankt, ${esc(d.naam.split(' ')[0])}!</h3><p>We hebben je bericht ontvangen en reageren binnen twee werkdagen op ${esc(d.email)}.</p></div>`;
  } else if(f.id==='herroepForm'){
    if(!d.naam.trim()||!mailOk||!/^BM-\d{6}$/i.test(d.nr.trim())) return fout('Vul je naam, een geldig e-mailadres en je bestelnummer (BM-123456) in.');
    H={naam:d.naam.trim(),email:d.email.trim(),nr:d.nr.trim().toUpperCase()};
    f.outerHTML=`<div class="leeg" id="bevestig"><h3>Controleer en bevestig</h3><p>${esc(H.naam)} · ${esc(H.email)} · bestelling ${esc(H.nr)}</p><div class="actions"><button class="btn" data-herroep>Bevestig herroeping</button><a class="btn ghost" href="#/herroepen">Wijzig gegevens</a></div></div>`;
  } else if(f.id==='regForm'){
    if(!d.naam.trim()) return fout('Vul je naam in.'); if(!mailOk) return fout('Vul een geldig e-mailadres in.');
    if(d.pw.length<8) return fout('Kies een wachtwoord van minimaal 8 tekens.');
    bezig(true); const r=await api('/registreren','POST',{naam:d.naam,email:d.email,pw:d.pw}); bezig(false);
    if(!r.ok) return fout(r.data.fout||'Account maken is niet gelukt.');
    gebruiker=r.data.gebruiker; toast('Welkom bij Betermand!'); location.hash='#/profiel';
  } else if(f.id==='loginForm'){
    bezig(true); const r=await api('/inloggen','POST',{email:d.email,pw:d.pw}); bezig(false);
    if(!r.ok) return fout(r.data.fout||'Inloggen is niet gelukt.');
    gebruiker=r.data.gebruiker; toast('Welkom terug, '+gebruiker.naam.split(' ')[0]); location.hash='#/profiel';
  } else if(f.id==='profForm'){
    if(!d.naam.trim()) return fout('Vul je naam in.');
    bezig(true); const r=await api('/ik','PATCH',{naam:d.naam,adres:d.adres||''}); bezig(false);
    if(!r.ok) return fout(r.data.fout||'Opslaan is niet gelukt.');
    gebruiker=r.data.gebruiker; toast('Gegevens opgeslagen'); router();
  }
});

/* ---------- start ---------- */
(async () => {
  const bg=$('#bedrijf'); if(bg) bg.textContent=`${BEDRIJF.naam} · KvK ${BEDRIJF.kvk} · btw ${BEDRIJF.btw} · ${BEDRIJF.adres} · ${BEDRIJF.tel} · ${BEDRIJF.mail}`;
  $('#app').innerHTML='<div class="wrap" style="padding-block:3rem"><p>Laden…</p></div>';
  const [ok] = await Promise.all([laadProducten(),laadGebruiker()]);
  if(!ok){ $('#app').innerHTML='<div class="wrap" style="padding-block:3rem"><div class="leeg"><h3>De winkel is tijdelijk niet bereikbaar</h3><p>Probeer het over een paar minuten opnieuw, of mail ons via '+BEDRIJF.mail+'.</p></div></div>'; return; }
  schoonMand(); klaar=true; router();
})();
