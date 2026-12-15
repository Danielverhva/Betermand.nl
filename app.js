'use strict';
/* =====================================================================
   app.js – de logica van de website.
   Teksten en instellingen: inhoud.js. Gegevens en regels (voorraad, accounts,
   bestellingen): server.js. Hier staat alleen de weergave en de winkelmand.

   Inhoud:  1 Hulpfuncties   2 Staat        3 Server       4 Winkelmand
            5 Bouwstenen     6 Pagina's     7 Router       8 Acties (klikken)
            9 Formulieren   10 Start
   ===================================================================== */

/* ===== 1. HULPFUNCTIES ===== */
const $ = s => document.querySelector(s);
const eur = n => new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(n);
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));   // tegen XSS: altijd gebruiken voor tekst van gebruikers
const load = (k,d) => { try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch{ return d; } };
const save = (k,v) => { try{ localStorage.setItem(k,JSON.stringify(v)); }catch{} };
const geldigMail = v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((v||'').trim());
const tijdTekst = iso => new Date(iso).toLocaleString('nl-NL',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Amsterdam'});
const toonFout = m => { $('#fout').textContent = m; };   // foutmelding onder een formulier

function toast(tekst){
  const el=$('#toast'); el.textContent=tekst; el.classList.add('show');
  clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),2800);
}

/* ===== 2. STAAT: alles wat verandert terwijl je de site gebruikt ===== */
let PRODUCTEN = [];              // komt van de server (/api/producten)
let gebruiker = null;            // ingelogde gebruiker of null
let mand = load('bm_mand',{});   // winkelmand: {productId: aantal}
const F = {q:'',stof:'',maat:'',sort:'naam'};   // filters op de productpagina
let anker = null;                // onderdeel waar de volgende pagina naartoe moet scrollen
let H = null;                    // gegevens van een herroeping die nog bevestigd moet worden
let klaar = false;               // true zodra de producten zijn geladen
const vind = id => PRODUCTEN.find(p=>p.id===id);
const huidige = () => gebruiker;

/* ===== 3. SERVER: alle communicatie met /api ===== */
async function api(pad,methode='GET',body){
  try{
    const o={method:methode,credentials:'same-origin',headers:{}};
    if(methode!=='GET'){ o.headers['Content-Type']='application/json'; o.body=JSON.stringify(body||{}); }
    const r=await fetch('/api'+pad,o);
    return {ok:r.ok,status:r.status,data:await r.json().catch(()=>({}))};
  }catch{ return {ok:false,status:0,data:{fout:'Geen verbinding met de server. Probeer het later opnieuw.'}}; }
}
async function laadProducten(){
  const r=await api('/producten');
  if(r.ok&&Array.isArray(r.data.producten)){ PRODUCTEN=r.data.producten; return true; }
  return false;
}
async function laadGebruiker(){ const r=await api('/ik'); gebruiker=r.ok&&r.data.gebruiker?r.data.gebruiker:null; }
async function laadBestellingen(){
  if(!$('#bestellijst')) return;
  const r=await api('/bestellingen'), lijst=r.ok?r.data.bestellingen:null, el=$('#bestellijst');
  if(!el) return;   // pagina is intussen gewisseld
  el.innerHTML = !lijst ? '<p>Je bestellingen konden niet worden geladen.</p>' : lijst.length
    ? lijst.map(b=>`<div class="bestelling"><strong>Bestelling ${esc(b.nr)}</strong> · ${new Date(b.datum).toLocaleDateString('nl-NL')}<br>${b.regels.map(x=>`${x.n}× ${esc(x.naam)}`).join(', ')}<br><strong>${eur(b.totaal)}</strong> · <a href="#/herroepen?nr=${encodeURIComponent(b.nr)}">Overeenkomst herroepen</a></div>`).join('')
    : '<div class="leeg"><p>Je hebt nog niets besteld.</p><a class="btn small" href="#/producten">Naar de manden</a></div>';
}

/* ===== 4. WINKELMAND =====
   De limieten hier zijn voor gebruiksgemak; de server controleert alles opnieuw. */
const rest = p => Math.max(0, +p.voorraad||0);          // voorraad komt nooit onder 0
const maxVoor = p => Math.min(rest(p), MAX_REGEL);      // hoeveel van deze mand je nog mag kiezen
const aantal = () => Object.values(mand).reduce((a,b)=>a+b,0);
const slaMandOp = () => save('bm_mand',mand);

// Haalt onzin uit de opgeslagen mand (onbekende manden, negatieve aantallen, te veel)
function schoonMand(){
  const schoon={}; let totaal=0;
  Object.entries(mand&&typeof mand==='object'?mand:{}).forEach(([id,n])=>{
    const p=vind(+id); n=Math.floor(+n); if(!p||!(n>0)) return;
    n=Math.min(n,maxVoor(p),MAX_TOTAAL-totaal); if(n>0){ schoon[p.id]=n; totaal+=n; }
  });
  mand=schoon; slaMandOp();
}
function voegToe(p){
  if(rest(p)<1) return toast('Deze mand is uitverkocht.');
  if(aantal()>=MAX_TOTAAL) return toast('Je kunt maximaal '+MAX_TOTAAL+' manden per bestelling kopen.');
  if((mand[p.id]||0)>=maxVoor(p)) return toast('Meer van deze mand kan niet: maximaal '+maxVoor(p)+' per bestelling of tot de voorraad op is.');
  mand[p.id]=(mand[p.id]||0)+1; slaMandOp(); updateKop(); toast(p.naam+' zit in je mand');
}
function wijzigAantal(p,verschil){
  const nieuw=(mand[p.id]||0)+verschil;
  if(nieuw>maxVoor(p)||(verschil>0&&aantal()>=MAX_TOTAAL)) return toast('Dit is het maximum voor deze bestelling.');
  if(nieuw<1) delete mand[p.id]; else mand[p.id]=nieuw;
  slaMandOp(); router();
}
async function bestel(knop){
  const u=huidige(); if(!u){ toast('Log eerst in om af te rekenen'); location.hash='#/login'; return; }
  if(!$('#akkoord').checked) return toast('Ga akkoord met de algemene voorwaarden om te bestellen');
  if(!u.adres){ toast('Vul eerst je bezorgadres in'); location.hash='#/profiel'; return; }
  knop.disabled=true;
  const r=await api('/bestellen','POST',{regels:Object.entries(mand).map(([id,n])=>({id:+id,n}))});
  knop.disabled=false;
  if(!r.ok){ await laadProducten(); schoonMand(); toast(r.data.fout||'Bestellen is niet gelukt'); router(); return; }
  mand={}; slaMandOp(); await laadProducten();
  toast('Bedankt! Je bestelling is geplaatst'); location.hash='#/profiel'; updateKop();
}
// Kop van de site bijwerken: aantal in de mand en "Inloggen" / "Hallo, naam"
function updateKop(){
  $('#cartCount').textContent = aantal();
  const u=huidige();
  ['#navUser','#navUser2'].forEach(s=>{ const a=$(s); a.textContent = u ? 'Hallo, '+u.naam.split(' ')[0] : 'Inloggen'; a.href = u ? '#/profiel' : '#/login'; });
}

/* ===== 5. BOUWSTENEN: elke pagina gebruikt dezelfde sjablonen ===== */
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

/* ===== 6. PAGINA'S: elke functie geeft de HTML van één pagina terug =====
   De naam is het deel van het adres na "#/", bijvoorbeeld #/producten. Een lege naam is de homepage. */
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
    ${blok('03','uitgelicht','Uitgelicht',`<div class="grid">${PRODUCTEN.slice(0,3).map(kaart).join('')}</div><p class="mt"><a class="btn ghost donker" href="#/producten">Alle ${PRODUCTEN.length} manden</a></p>`)}
    ${blok('04','eerlijk','Nieuw, dus eerlijk',`<div class="cols3">
      <div class="feit"><strong>Kleine oplage</strong>Per model maar 1 tot 4 stuks. Op is op.</div>
      <div class="feit"><strong>14 dagen</strong>Past de mand niet bij je kat? Stuur hem terug.</div>
      <div class="feit"><strong>2 jaar</strong>Garantie op de naden. Wij repareren wat los gaat.</div></div>
      <p class="mt">We zijn een nieuw bedrijf en hebben nog geen jaren aan reviews. Daarom laten we je liever zien hoe we werken en wat er mis kan gaan. Lees <a href="#/werkt">Zo werkt het</a>.</p>`,'band')}`,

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
      <div class="prijsbalk" role="img" aria-label="${PRIJSOPBOUW.map(([p,t])=>t+': '+p+'%').join(', ')}">
        ${PRIJSOPBOUW.map(([p,t,kleur])=>`<span style="width:${p}%;background:${kleur}">${p}%</span>`).join('')}</div>
      <div class="legenda">${PRIJSOPBOUW.map(([p,t])=>`<span>${p}% ${t}</span>`).join('')}</div>`,'band'),

  product: id => {
    const p=vind(+id), m=p&&MATEN[p.maat];
    if(!p) return kop([HOME,['Manden','#/producten'],['Niet gevonden']],'Fout','Deze mand bestaat niet','')+`<div class="wrap pad"><a class="btn" href="#/producten">Naar alle manden</a></div>`;
    const ander = PRODUCTEN.filter(x=>x.id!==p.id).slice(0,3);
    return kop([HOME,['Manden','#/producten'],[p.naam]],`${STOFFEN[p.stof]} · maat ${p.maat}`,p.naam,p.tekst)
    + blok('01','details','Details',`<div class="two boven"><div class="stof stofgroot ${p.stof}" role="img" aria-label="Stofstaal ${STOFFEN[p.stof]}"></div><div>
      <p class="prijs prijs-groot">${eur(p.prijs)} <small>incl. btw, gratis verzending</small></p>
      <dl class="spec"><div><dt>Gemaakt van</dt><dd>${p.bron}</dd></div><div><dt>Maat</dt><dd>${p.maat} (${m.naam}), doorsnede ${m.afm}</dd></div><div><dt>Geschikt voor</dt><dd>${m.kat}</dd></div>
        <div><dt>Maakwerk</dt><dd>${String(p.uren).replace('.',',')} uur, met de hand</dd></div><div><dt>Hergebruikt</dt><dd>${String(p.kg).replace('.',',')} kg textiel en vulling</dd></div><div><dt>Beschikbaar</dt><dd>${voorraadTekst(p)}</dd></div></dl>
      <div class="actions"><button class="btn" data-add="${p.id}" ${rest(p)<=0?'disabled':''}>In de mand</button><a class="btn ghost" href="#/producten">Terug naar overzicht</a></div>
      <p class="meta mt-s">14 dagen bedenktijd · 2 jaar garantie op de naden · gratis verzending in Nederland</p></div></div>`)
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
    + blok('01','bericht','Bericht',`<div class="two boven"><form id="contactForm" novalidate>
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
    if(!regels.length) return k+`<div class="wrap pad"><div class="leeg"><h3>Je mand is nog leeg</h3><p>Kies een mand die bij je kat past.</p><a class="btn" href="#/producten">Naar de manden</a></div></div>`;
    const totaal = regels.reduce((s,r)=>s+r.p.prijs*r.n,0);
    return k+`<div class="wrap pad"><div class="tablewrap"><table class="cart"><thead><tr><th>Mand</th><th>Prijs</th><th>Aantal</th><th>Subtotaal</th><th></th></tr></thead><tbody>
      ${regels.map(r=>`<tr><td><a href="#/product/${r.p.id}"><strong>${r.p.naam}</strong></a></td><td data-label="Prijs">${eur(r.p.prijs)}</td>
      <td data-label="Aantal"><span class="qty"><button data-qty="${r.p.id}" data-d="-1" aria-label="Minder">−</button>${r.n}<button data-qty="${r.p.id}" data-d="1" aria-label="Meer" ${r.n>=maxVoor(r.p)||aantal()>=MAX_TOTAAL?'disabled':''}>+</button></span></td>
      <td data-label="Subtotaal">${eur(r.p.prijs*r.n)}</td><td><button class="link" data-del="${r.p.id}">Verwijderen</button></td></tr>`).join('')}</tbody></table></div>
      <div class="totaal"><span>Incl. btw en gratis verzending · 14 dagen bedenktijd</span><span>Totaal <strong>${eur(totaal)}</strong></span></div>
      <div class="totaal"><label class="akkoord"><input type="checkbox" id="akkoord"> <span>Ik ga akkoord met de <a href="#/voorwaarden">algemene voorwaarden</a> en heb de <a href="#/privacy">privacyverklaring</a> gelezen.</span></label><button class="btn" data-checkout>Bestelling met betalingsverplichting</button></div></div>`;
  },

  login: (a,q) => {
    if(huidige()){ location.hash='#/profiel'; return ''; }
    const reg=q.has('registreren');
    return kop([HOME,['Account']],'Mijn account',reg?'Account maken':'Inloggen','Met een account zie je je bestellingen en reken je sneller af.')
    + `<div class="wrap pad"><div class="tabs"><a class="btn small ${reg?'':'on'}" href="#/login">Inloggen</a><a class="btn small ${reg?'on':''}" href="#/login?registreren">Account maken</a></div>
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
      <div id="delbox" class="mt-l"><button class="link" data-delacc>Account verwijderen</button></div>`)
    + blok('02','bestellingen','Mijn bestellingen','<div id="bestellijst"><p>Laden…</p></div>','band');
  },

  sitemap: () => kop([HOME,['Sitemap']],'Overzicht','Sitemap','Alle pagina’s van betermand.nl, per onderwerp.')
    + `<div class="wrap pad-l"><div class="kaarten">
      <div><h3>Winkelen</h3><a href="#/producten">Alle manden</a><p class="meta">Filter op stof en maat</p>${PRODUCTEN.map(p=>`<a href="#/product/${p.id}">${p.naam}</a>`).join('')}<a href="#/mand">Winkelmand</a></div>
      <div><h3>Leren kennen</h3><a href="#/werkt">Zo werkt het</a><p class="meta">Stappen, vergelijking, risico’s</p><a href="#/about">Over ons</a><p class="meta">Missie, team, waarden, route</p></div>
      <div><h3>Hulp</h3><a href="#/contact">Contact</a><p class="meta">Bericht en veelgestelde vragen</p></div>
      <div><h3>Juridisch</h3>${JURNAV.map(([k,t])=>`<a href="#/${k}">${t}</a>`).join('')}</div>
      <div><h3>Mijn account</h3><a href="#/login">Inloggen</a><a href="#/login?registreren">Account maken</a><a href="#/profiel">Mijn bestellingen</a></div></div></div>`
};

/* ----- Juridische pagina's: gemaakt uit de teksten in inhoud.js ----- */
const jurnav = a => `<nav class="jurnav" aria-label="Juridische documenten"><div class="wrap"><span>Juridisch</span>${JURNAV.map(([k,t])=>`<a href="#/${k}" ${k===a?'aria-current="page"':''}>${t}</a>`).join('')}</div></nav>`;
Object.entries(JUR).forEach(([k,j])=>{
  PAGINAS[k] = () => kop([HOME,['Juridisch','#/sitemap'],[j.t]],j.e,j.t,j.l) + jurnav(k)
    + j.s.map((s,i)=>blok(String(i+1).padStart(2,'0'),k+i,s[0],s[1].replace(/\$\{BEDRIJF\.(\w+)\}/g,(m,x)=>BEDRIJF[x]),i%2?'band':'')).join('');
});
PAGINAS.herroepen = (a,q) => kop([HOME,['Juridisch','#/sitemap'],['Overeenkomst herroepen']],'Herroepingsrecht','Overeenkomst herroepen','Binnen 14 dagen na ontvangst mag je je bestelling herroepen, zonder reden en zonder account.')
  + jurnav('herroepen')
  + `<div class="wrap pad-l"><form id="herroepForm" novalidate><label>Je naam <input name="naam" required maxlength="80" autocomplete="name"></label>
    <label>E-mailadres <input name="email" type="email" required maxlength="254" autocomplete="email"></label>
    <label>Bestelnummer <input name="nr" value="${esc(q.get('nr')||'')}" placeholder="BM-123456" maxlength="9" required></label>
    <p class="fout" id="fout" role="alert"></p><button class="btn" type="submit">Overeenkomst herroepen</button></form>
    <p class="meta mt-m">Na deze stap vragen we je nog om te bevestigen. Je krijgt daarna een bevestiging met datum en tijd. Zie ook onze <a href="#/voorwaarden">algemene voorwaarden</a>.</p></div>`;

PAGINAS.fout = () => kop([HOME,['Pagina niet gevonden']],'Fout 404','Deze pagina bestaat niet','Misschien is het adres veranderd. Kies hieronder een onderwerp of ga naar de sitemap.')
  + `<div class="wrap pad"><div class="actions"><a class="btn" href="#/">Naar de homepage</a><a class="btn ghost donker" href="#/sitemap">Sitemap</a></div></div>`;

/* ===== 7. ROUTER: kiest de pagina bij het adres in de browser ===== */
function router(){
  if(!klaar) return;
  const [pad,qs=''] = location.hash.replace(/^#\/?/,'').split('?'), [naam,arg] = pad.split('/');
  const html = (Object.hasOwn(PAGINAS,naam)?PAGINAS[naam]:PAGINAS.fout)(arg,new URLSearchParams(qs));
  if(html==='') return;   // de pagina stuurde je zelf door (bijv. profiel zonder login)
  $('#app').innerHTML = html;
  document.querySelectorAll('.top nav a').forEach(a=>a.classList.toggle('on',a.dataset.nav.split(',').includes(naam)));
  const h1=$('h1'); document.title = (naam&&h1?h1.textContent+' – ':'')+'Betermand.nl';
  updateKop(); sluitMenu();
  if(naam==='profiel') laadBestellingen();
  if(anker){ const el=document.getElementById(anker); anker=null; if(el){ el.scrollIntoView(); return; } }
  window.scrollTo(0,0);
}
function sluitMenu(){ $('.top').classList.remove('open'); $('#menuKnop').setAttribute('aria-expanded','false'); }
addEventListener('hashchange',router);
document.addEventListener('keydown',e=>{ if(e.key==='Escape') sluitMenu(); });

/* ===== 8. ACTIES: alles wat een element met data-<naam> doet als je erop klikt =====
   Voorbeeld: <button data-add="3"> roept ACTIES.add aan. Een nieuwe actie toevoegen = hier een regel erbij. */
const ACTIES = {
  menu:   t => { const open=$('.top').classList.toggle('open'); t.setAttribute('aria-expanded',open); },
  go:     t => { const el=document.getElementById(t.dataset.go); if(el) el.scrollIntoView({behavior:'smooth'}); },
  goto:   (t,e) => { e.preventDefault(); anker=t.dataset.goto; if(location.hash==='#/about') router(); else location.hash='#/about'; },
  reset:  () => { Object.assign(F,{q:'',stof:'',maat:'',sort:'naam'}); router(); },
  add:    t => voegToe(vind(+t.dataset.add)),
  qty:    t => wijzigAantal(vind(+t.dataset.qty),+t.dataset.d),
  del:    t => { delete mand[t.dataset.del]; slaMandOp(); router(); },
  checkout: t => bestel(t),
  logout: async () => { await api('/uitloggen','POST'); gebruiker=null; toast('Je bent uitgelogd'); location.hash='#/'; updateKop(); },
  delacc: () => { $('#delbox').innerHTML='<p><strong>Weet je het zeker?</strong> Je account wordt verwijderd. Bestelgegevens die wij wettelijk moeten bewaren (administratie) blijven zonder koppeling aan je account bewaard.</p><div class="actions"><button class="btn" data-delacc2>Ja, verwijder mijn account</button><a class="btn ghost donker" href="#/profiel">Annuleren</a></div>'; },
  delacc2: async () => {
    const r=await api('/ik','DELETE'); if(!r.ok) return toast(r.data.fout||'Verwijderen is niet gelukt');
    gebruiker=null; mand={}; slaMandOp(); toast('Je account is verwijderd'); location.hash='#/'; updateKop();
  },
  herroep: async t => {   // tweede stap van het herroepen: echt versturen
    t.disabled=true; const r=await api('/herroepen','POST',H);
    if(!r.ok){ t.disabled=false; return toast(r.data.fout||'Herroepen is niet gelukt'); }
    $('#bevestig').innerHTML=`<h3>Je herroeping is ontvangen</h3><p>Ontvangen op ${tijdTekst(r.data.tijd)}. Een bevestiging met deze datum en tijd sturen we naar ${esc(H.email)}.</p><p>Stuur de mand binnen 14 dagen terug naar ${BEDRIJF.adres}. Vermeld je bestelnummer ${esc(H.nr)}.</p>`;
  }
};
const ACTIE_SELECTOR = Object.keys(ACTIES).map(naam=>`[data-${naam}]`).join(',');
document.addEventListener('click',async e=>{
  const t=e.target.closest(ACTIE_SELECTOR); if(!t) return;
  await ACTIES[Object.keys(ACTIES).find(naam=>naam in t.dataset)](t,e);
});
document.addEventListener('change',e=>{   // filters op de productpagina
  if(!e.target.closest('#filters')) return;
  F[e.target.name]=e.target.value; $('#lijst').innerHTML=lijst();
});

/* ===== 9. FORMULIEREN: de sleutel is het id van het formulier =====
   Elke functie krijgt de ingevulde waarden (d) en het formulier (f). */
// Zet de verstuurknop uit zolang de server bezig is
async function verstuur(f,pad,methode,body){
  const knop=f.querySelector('button[type=submit]'); if(knop) knop.disabled=true;
  const r=await api(pad,methode,body);
  if(knop) knop.disabled=false;
  return r;
}
const FORMULIEREN = {
  zoek: (d,f) => { F.q=(d.q||'').trim(); f.reset(); location.hash==='#/producten'?router():location.hash='#/producten'; },

  contactForm: async (d,f) => {
    if(!d.naam.trim()||!geldigMail(d.email)||!d.bericht.trim()) return toonFout('Vul je naam, een geldig e-mailadres en een bericht in.');
    const r=await verstuur(f,'/contact','POST',d);
    if(!r.ok) return toonFout(r.data.fout||'Versturen is niet gelukt.');
    f.outerHTML=`<div class="leeg"><h3>Bedankt, ${esc(d.naam.split(' ')[0])}!</h3><p>We hebben je bericht ontvangen en reageren binnen twee werkdagen op ${esc(d.email)}.</p></div>`;
  },

  herroepForm: (d,f) => {   // stap 1: gegevens controleren; stap 2 is de actie "herroep"
    if(!d.naam.trim()||!geldigMail(d.email)||!/^BM-\d{6}$/i.test(d.nr.trim())) return toonFout('Vul je naam, een geldig e-mailadres en je bestelnummer (BM-123456) in.');
    H={naam:d.naam.trim(),email:d.email.trim(),nr:d.nr.trim().toUpperCase()};
    f.outerHTML=`<div class="leeg" id="bevestig"><h3>Controleer en bevestig</h3><p>${esc(H.naam)} · ${esc(H.email)} · bestelling ${esc(H.nr)}</p><div class="actions"><button class="btn" data-herroep>Bevestig herroeping</button><a class="btn ghost" href="#/herroepen">Wijzig gegevens</a></div></div>`;
  },

  regForm: async (d,f) => {
    if(!d.naam.trim()) return toonFout('Vul je naam in.');
    if(!geldigMail(d.email)) return toonFout('Vul een geldig e-mailadres in.');
    if(d.pw.length<8) return toonFout('Kies een wachtwoord van minimaal 8 tekens.');
    const r=await verstuur(f,'/registreren','POST',{naam:d.naam,email:d.email,pw:d.pw});
    if(!r.ok) return toonFout(r.data.fout||'Account maken is niet gelukt.');
    gebruiker=r.data.gebruiker; toast('Welkom bij Betermand!'); location.hash='#/profiel';
  },

  loginForm: async (d,f) => {
    const r=await verstuur(f,'/inloggen','POST',{email:d.email,pw:d.pw});
    if(!r.ok) return toonFout(r.data.fout||'Inloggen is niet gelukt.');
    gebruiker=r.data.gebruiker; toast('Welkom terug, '+gebruiker.naam.split(' ')[0]); location.hash='#/profiel';
  },

  profForm: async (d,f) => {
    if(!d.naam.trim()) return toonFout('Vul je naam in.');
    const r=await verstuur(f,'/ik','PATCH',{naam:d.naam,adres:d.adres||''});
    if(!r.ok) return toonFout(r.data.fout||'Opslaan is niet gelukt.');
    gebruiker=r.data.gebruiker; toast('Gegevens opgeslagen'); router();
  }
};
document.addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.target;
  if(Object.hasOwn(FORMULIEREN,f.id)) await FORMULIEREN[f.id](Object.fromEntries(new FormData(f)),f);
});

/* ===== 10. START ===== */
(async () => {
  const bedrijf=$('#bedrijf'); if(bedrijf) bedrijf.textContent=`${BEDRIJF.naam} · KvK ${BEDRIJF.kvk} · btw ${BEDRIJF.btw} · ${BEDRIJF.adres} · ${BEDRIJF.tel} · ${BEDRIJF.mail}`;
  $('#app').innerHTML='<div class="wrap pad-xl"><p>Laden…</p></div>';
  const [ok] = await Promise.all([laadProducten(),laadGebruiker()]);
  if(!ok){ $('#app').innerHTML='<div class="wrap pad-xl"><div class="leeg"><h3>De winkel is tijdelijk niet bereikbaar</h3><p>Probeer het over een paar minuten opnieuw, of mail ons via '+BEDRIJF.mail+'.</p></div></div>'; return; }
  schoonMand(); klaar=true; router();
})();
