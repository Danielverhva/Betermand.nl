'use strict';
/* Betermand.nl – webshop van een startend bedrijf. Demo zonder server:
   accounts, mand, bestellingen en voorraad staan in localStorage. */

const STOFFEN = {fluweel:'Fluweel',tweed:'Tweed',denim:'Denim',rib:'Ribfluweel',leer:'Leer',wol:'Wol'};
const MATEN = {S:{naam:'Klein',afm:'45 cm',kat:'kat tot 3,5 kg'},M:{naam:'Middel',afm:'55 cm',kat:'kat van 3,5 tot 5 kg'},L:{naam:'Groot',afm:'70 cm',kat:'kat vanaf 5 kg of twee katten'}};
const PRODUCTEN = [
  {id:1,naam:'Fluwelen Fien',stof:'fluweel',maat:'M',prijs:54,kg:1.8,uren:3,voorraad:3,bron:'Roze bankkussen uit 1974',tekst:'Superzacht en rond. Voor katten die de hele dag in een wolk willen liggen.'},
  {id:2,naam:'Tweed Tom',stof:'tweed',maat:'L',prijs:62,kg:3.2,uren:4,voorraad:2,bron:'Clubfauteuil uit Utrecht',tekst:'Stevige rand en een dikke vulling. Voor katten die graag tegen iets aan leunen.'},
  {id:3,naam:'Denim Dolly',stof:'denim',maat:'S',prijs:39,kg:1.5,uren:2.5,voorraad:4,bron:'Zitzak en oude spijkerbroeken',tekst:'Stoer en goed wasbaar, met zakjes om speeltjes in te verstoppen.'},
  {id:4,naam:'Rib Rik',stof:'rib',maat:'M',prijs:45,kg:2,uren:3,voorraad:3,bron:'Mosterdgele ribfluwelen bankhoes',tekst:'Warme kleur en grof geribbeld. Kattenpoten kneden er heerlijk op.'},
  {id:5,naam:'Leren Lou',stof:'leer',maat:'L',prijs:79,kg:4,uren:5,voorraad:1,bron:'Leren eetkamerstoel',tekst:'Gaat jaren mee, veegt schoon af en krijgt met de tijd een mooie glans.'},
  {id:6,naam:'Wollige Wies',stof:'wol',maat:'M',prijs:48,kg:2.2,uren:3,voorraad:2,bron:'Wollen plaid en twee sierkussens',tekst:'Dikke, warme mand voor koudegevoelige katten en koude winteravonden.'}
];

/* ---------- hulpfuncties ---------- */
const $ = s => document.querySelector(s);
const eur = n => new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(n);
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load = (k,d) => { try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch{ return d; } };
const save = (k,v) => { try{ localStorage.setItem(k,JSON.stringify(v)); }catch{} };
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const vind = id => PRODUCTEN.find(p=>p.id===id);

let mand = load('bm_mand',{}), gebruikers = load('bm_users',[]), sessie = load('bm_sessie',null), verkocht = load('bm_verkocht',{});
const huidige = () => gebruikers.find(u=>u.email===sessie) || null;
const rest = p => p.voorraad-(verkocht[p.id]||0);
const F = {q:'',stof:'',maat:'',sort:'naam'};
let anker = null;

function toast(t){ const el=$('#toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(()=>el.classList.remove('show'),2800); }
function updateKop(){
  $('#cartCount').textContent = Object.values(mand).reduce((a,b)=>a+b,0);
  const u=huidige(), a=$('#navUser'); a.textContent = u ? 'Hallo, '+u.naam.split(' ')[0] : 'Inloggen'; a.href = u ? '#/profiel' : '#/login';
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
  <div class="prijsrij"><span class="prijs">${eur(p.prijs)}</span>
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
      <p class="prijs" style="font-size:2.2rem">${eur(p.prijs)}</p>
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
        <label>Naam <input name="naam" required autocomplete="name"></label>
        <label>E-mailadres <input name="email" type="email" required autocomplete="email"></label>
        <label>Bericht <textarea name="bericht" required></textarea></label>
        <p class="fout" id="fout" role="alert"></p><button class="btn" type="submit">Versturen</button></form>
      <div><p><strong>E-mail</strong><br>hallo@betermand.nl</p><p><strong>Atelier</strong><br>Postbus 12, 1011 AA Amsterdam<br>Open op afspraak</p><p><strong>Reactietijd</strong><br>Binnen twee werkdagen.</p></div></div>`)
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
    return k+`<div class="wrap" style="padding-block:2rem"><div class="tablewrap"><table><thead><tr><th>Mand</th><th>Prijs</th><th>Aantal</th><th>Subtotaal</th><th></th></tr></thead><tbody>
      ${regels.map(r=>`<tr><td><a href="#/product/${r.p.id}"><strong>${r.p.naam}</strong></a></td><td>${eur(r.p.prijs)}</td>
      <td><span class="qty"><button data-qty="${r.p.id}" data-d="-1" aria-label="Minder">−</button>${r.n}<button data-qty="${r.p.id}" data-d="1" aria-label="Meer" ${r.n>=rest(r.p)?'disabled':''}>+</button></span></td>
      <td>${eur(r.p.prijs*r.n)}</td><td><button class="link" data-del="${r.p.id}">Verwijderen</button></td></tr>`).join('')}</tbody></table></div>
      <div class="totaal"><span>Gratis verzending · 14 dagen bedenktijd</span><span>Totaal <strong>${eur(totaal)}</strong></span><button class="btn" data-checkout>Afrekenen</button></div></div>`;
  },

  login: (a,q) => {
    if(huidige()){ location.hash='#/profiel'; return ''; }
    const reg=q.has('registreren');
    return kop([HOME,['Account']],'Mijn account',reg?'Account maken':'Inloggen','Met een account zie je je bestellingen en reken je sneller af.')
    + `<div class="wrap" style="padding-block:2rem"><div class="tabs"><a class="btn small ${reg?'':'on'}" href="#/login">Inloggen</a><a class="btn small ${reg?'on':''}" href="#/login?registreren">Account maken</a></div>
      <form id="${reg?'regForm':'loginForm'}" novalidate>${reg?'<label>Naam <input name="naam" required autocomplete="name"></label>':''}
      <label>E-mailadres <input name="email" type="email" required autocomplete="email"></label>
      <label>Wachtwoord <input name="pw" type="password" required minlength="6" autocomplete="${reg?'new-password':'current-password'}"></label>
      <p class="fout" id="fout" role="alert"></p><button class="btn" type="submit">${reg?'Account maken':'Inloggen'}</button></form></div>`;
  },

  profiel: () => {
    const u=huidige(); if(!u){ location.hash='#/login'; return ''; }
    return kop([HOME,['Mijn account']],'Mijn account','Hallo, '+esc(u.naam.split(' ')[0]),'')
    + blok('01','gegevens','Mijn gegevens',`<form id="profForm" novalidate><label>Naam <input name="naam" value="${esc(u.naam)}" required></label>
      <label>E-mailadres <input value="${esc(u.email)}" disabled></label><p class="fout" id="fout" role="alert"></p>
      <div class="actions"><button class="btn" type="submit">Opslaan</button><button class="btn ghost" type="button" data-logout>Uitloggen</button></div></form>`)
    + blok('02','bestellingen','Mijn bestellingen',u.bestellingen.length?u.bestellingen.slice().reverse().map(b=>`<div class="bestelling"><strong>Bestelling ${b.nr}</strong> · ${b.datum}<br>${b.regels.map(r=>`${r.n}× ${esc(r.naam)}`).join(', ')}<br><strong>${eur(b.totaal)}</strong></div>`).join(''):'<div class="leeg"><p>Je hebt nog niets besteld.</p><a class="btn small" href="#/producten">Naar de manden</a></div>','band');
  },

  sitemap: () => kop([HOME,['Sitemap']],'Overzicht','Sitemap','Alle pagina’s van betermand.nl, per onderwerp.')
    + `<div class="wrap" style="padding-block:2.5rem"><div class="kaarten">
      <div><h3>Winkelen</h3><a href="#/producten">Alle manden</a><p class="meta">Filter op stof en maat</p>${PRODUCTEN.map(p=>`<a href="#/product/${p.id}">${p.naam}</a>`).join('')}<a href="#/mand">Winkelmand</a></div>
      <div><h3>Leren kennen</h3><a href="#/werkt">Zo werkt het</a><p class="meta">Stappen, vergelijking, risico’s</p><a href="#/about">Over ons</a><p class="meta">Missie, team, waarden, route</p></div>
      <div><h3>Hulp</h3><a href="#/contact">Contact</a><p class="meta">Bericht en veelgestelde vragen</p></div>
      <div><h3>Mijn account</h3><a href="#/login">Inloggen</a><a href="#/login?registreren">Account maken</a><a href="#/profiel">Mijn bestellingen</a></div></div></div>`
};

/* ---------- router ---------- */
function router(){
  const [pad,qs=''] = location.hash.replace(/^#\/?/,'').split('?'), [naam,arg] = pad.split('/');
  const html = (PAGINAS[naam]||PAGINAS[''])(arg,new URLSearchParams(qs));
  if(html==='') return;
  $('#app').innerHTML = html;
  document.querySelectorAll('.top nav a').forEach(a=>a.classList.toggle('on',a.dataset.nav.split(',').includes(naam)));
  const h1=$('h1'); document.title = (naam&&h1?h1.textContent+' – ':'')+'Betermand.nl';
  updateKop();
  if(anker){ const el=document.getElementById(anker); anker=null; if(el){ el.scrollIntoView(); return; } }
  window.scrollTo(0,0);
}
addEventListener('hashchange',router);

/* ---------- klikken en filters ---------- */
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-add],[data-qty],[data-del],[data-checkout],[data-logout],[data-go],[data-goto],[data-reset]');
  if(!t) return;
  const d=t.dataset;
  if(d.go){ const el=document.getElementById(d.go); if(el) el.scrollIntoView({behavior:'smooth'}); }
  else if(d.goto){ e.preventDefault(); anker=d.goto; if(location.hash==='#/about') router(); else location.hash='#/about'; }
  else if('reset' in d){ Object.assign(F,{q:'',stof:'',maat:'',sort:'naam'}); router(); }
  else if(d.add){
    const p=vind(+d.add);
    if((mand[p.id]||0)>=rest(p)) return toast('Meer dan er nog zijn kan niet: elke mand is bijzonder.');
    mand[p.id]=(mand[p.id]||0)+1; save('bm_mand',mand); updateKop(); toast(p.naam+' zit in je mand');
  } else if(d.qty){
    const p=vind(+d.qty), nw=(mand[p.id]||0)+(+d.d);
    if(nw>rest(p)) return; if(nw<1) delete mand[p.id]; else mand[p.id]=nw;
    save('bm_mand',mand); router();
  } else if(d.del){ delete mand[d.del]; save('bm_mand',mand); router(); }
  else if('checkout' in d){
    const u=huidige(); if(!u){ toast('Log eerst in om af te rekenen'); location.hash='#/login'; return; }
    const regels=Object.entries(mand).map(([id,n])=>({naam:vind(+id).naam,n,prijs:vind(+id).prijs}));
    u.bestellingen.push({nr:'BM-'+Date.now().toString().slice(-6),datum:new Date().toLocaleDateString('nl-NL'),regels,totaal:regels.reduce((s,r)=>s+r.n*r.prijs,0)});
    Object.entries(mand).forEach(([id,n])=>{ verkocht[id]=(verkocht[id]||0)+n; });
    save('bm_users',gebruikers); save('bm_verkocht',verkocht); mand={}; save('bm_mand',mand);
    toast('Bedankt! Je bestelling is geplaatst'); location.hash='#/profiel';
  } else if('logout' in d){ sessie=null; save('bm_sessie',null); toast('Je bent uitgelogd'); location.hash='#/'; updateKop(); }
});
document.addEventListener('change',e=>{
  if(!e.target.closest('#filters')) return;
  F[e.target.name]=e.target.value; $('#lijst').innerHTML=lijst();
});

/* ---------- formulieren ---------- */
document.addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.target, d=Object.fromEntries(new FormData(f)), fout=m=>{ $('#fout').textContent=m; };
  const mailOk=/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((d.email||'').trim());
  if(f.id==='zoek'){ F.q=(d.q||'').trim(); f.reset(); location.hash==='#/producten'?router():location.hash='#/producten'; }
  else if(f.id==='contactForm'){
    if(!d.naam.trim()||!mailOk||!d.bericht.trim()) return fout('Vul je naam, een geldig e-mailadres en een bericht in.');
    f.outerHTML=`<div class="leeg"><h3>Bedankt, ${esc(d.naam.split(' ')[0])}!</h3><p>We hebben je bericht ontvangen en reageren binnen twee werkdagen op ${esc(d.email)}.</p></div>`;
  } else if(f.id==='regForm'){
    if(!d.naam.trim()) return fout('Vul je naam in.'); if(!mailOk) return fout('Vul een geldig e-mailadres in.');
    if(d.pw.length<6) return fout('Kies een wachtwoord van minimaal 6 tekens.');
    const email=d.email.trim().toLowerCase();
    if(gebruikers.some(u=>u.email===email)) return fout('Dit e-mailadres heeft al een account. Log in.');
    gebruikers.push({naam:d.naam.trim(),email,hash:await sha(d.pw),bestellingen:[]});
    save('bm_users',gebruikers); sessie=email; save('bm_sessie',sessie); toast('Welkom bij Betermand!'); location.hash='#/profiel';
  } else if(f.id==='loginForm'){
    const u=gebruikers.find(x=>x.email===(d.email||'').trim().toLowerCase());
    if(!u||u.hash!==await sha(d.pw)) return fout('E-mailadres of wachtwoord klopt niet.');
    sessie=u.email; save('bm_sessie',sessie); toast('Welkom terug, '+u.naam.split(' ')[0]); location.hash='#/profiel';
  } else if(f.id==='profForm'){
    if(!d.naam.trim()) return fout('Vul je naam in.');
    huidige().naam=d.naam.trim(); save('bm_users',gebruikers); toast('Gegevens opgeslagen'); router();
  }
});

router();
