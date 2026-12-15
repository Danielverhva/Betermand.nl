'use strict';
/* =====================================================================
   inhoud.js – alles wat je vaak wilt aanpassen: bedrijfsgegevens, instellingen,
   vaste lijsten en de juridische teksten. De logica staat in app.js.
   Hier staan geen geheimen: dit bestand kan iedereen lezen.
   ===================================================================== */

/* ===== Bedrijfsgegevens (verplicht op een webshop): vul hier je echte gegevens in ===== */
const BEDRIJF = {naam:'Betermand [rechtsvorm]',kvk:'[KvK-nummer]',btw:'[btw-nummer]',adres:'[straat en huisnummer], [postcode] Amsterdam',tel:'[telefoonnummer]',mail:'hallo@betermand.nl'};

/* ===== Limieten: moeten gelijk zijn aan MAX_REGEL en MAX_TOTAAL in server.js ===== */
const MAX_REGEL = 5;     // maximaal aantal van één mand per bestelling
const MAX_TOTAAL = 10;   // maximaal aantal manden per bestelling

/* ===== Vaste lijsten ===== */
const STOFFEN = {fluweel:'Fluweel',tweed:'Tweed',denim:'Denim',rib:'Ribfluweel',leer:'Leer',wol:'Wol'};
const MATEN = {S:{naam:'Klein',afm:'45 cm',kat:'kat tot 3,5 kg'},M:{naam:'Middel',afm:'55 cm',kat:'kat van 3,5 tot 5 kg'},L:{naam:'Groot',afm:'70 cm',kat:'kat vanaf 5 kg of twee katten'}};
// Indicatieve prijsopbouw op de pagina "Manden": [percentage, omschrijving, kleur]
const PRIJSOPBOUW = [[45,'maakuren','#12474a'],[30,'marge voor groei','#2b7a7e'],[15,'materiaal en ophalen','#8a5a12'],[10,'verpakking en verzending','#6b3a1d']];

/* ===== Juridische teksten =====
   Elke pagina heeft een titel (t), kopje (e), inleiding (l) en onderdelen (s) van de vorm [titel, html].
   ${BEDRIJF.naam} enzovoort worden automatisch vervangen door de gegevens hierboven.
   Laat deze teksten controleren door een jurist voordat je live gaat. */
const JURNAV = [['voorwaarden','Algemene voorwaarden'],['gebruik','Gebruiksvoorwaarden'],['privacy','Privacy'],['cookies','Cookies'],['copyright','Copyright'],['herroepen','Overeenkomst herroepen']];
const P = (...x) => x.map(t=>`<p>${t}</p>`).join('');   // P('a','b') maakt van losse alinea's <p>-elementen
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
