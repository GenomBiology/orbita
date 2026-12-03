import {Globe} from './globe.js';
import {Learning} from './learning.js';
import {icon,mountIcons,escapeHTML as esc,sourceLink,showDialog,syncModalScroll,searchText} from './ui.js';

const byId=id=>document.getElementById(id);
async function getJSON(path) {
  const response=await fetch(path);
  if(!response.ok)throw Error('Nie udało się wczytać '+path);
  return response.json();
}
const number=new Intl.NumberFormat('pl-PL',{maximumFractionDigits:2});
const exp=byId('explorerDialog'),search=byId('searchDialog'),credits=byId('creditsDialog');
mountIcons();
const countryData=getJSON('assets/geo/countries.json');
const learning=new Learning(getJSON('assets/learning.json'));
const relatedByCountry={
  KEN:['africa-kenya'],MAR:['africa-economy'],RWA:['africa-economy'],
  MLI:['africa-sahel'],NER:['africa-sahel'],TCD:['africa-sahel'],BFA:['africa-sahel'],
  COD:['africa-belts'],COG:['africa-belts'],USA:['west-silicon','east-hurricane'],
  BRA:['east-amazon','east-rio'],PER:['west-andes','west-aymara'],BOL:['west-aymara']
};
const seatLabels={
  BES:'Ośrodki administracyjne', CHE:'Siedziba władz', ESH:'Główne miasto',
  NRU:'Siedziba władz', PSE:'Siedziba władz', SWZ:'Stolice', ZAF:'Stolice'
};
const destinations=[...document.querySelectorAll('[data-destination]')];
let lastSelectionKey;
function displayCountry(country,pinned,error) {
  const peek=byId('countryPeek'),info=byId('explorerCountry');
  const key=error?'error':(country?.id??0)+'/'+pinned+'/'+exp.open;
  if(key===lastSelectionKey)return;
  lastSelectionKey=key;
  for(const button of destinations){
    button.setAttribute('aria-pressed',String(!!pinned&&country?.iso===button.dataset.destination));
  }
  const announcement=country&&pinned?country.name.pl+'. '+country.description.pl:'';
  if(byId('announcedCountry').textContent!==announcement)byId('announcedCountry').textContent=announcement;
  if(!country){
    peek.hidden=true;
    info.innerHTML=error?'<h3>Mapa jest niedostępna</h3><p>Odśwież stronę, aby ponownie wczytać globus.</p>':'<h3>Wybierz kraj na globusie</h3><p>Najedź kursorem na kraj, aby zobaczyć jego opis. Kliknij go lub dotknij, aby zachować opis na ekranie. Małe wyspy możesz też znaleźć w wyszukiwarce.</p>';
    return;
  }
  const short='<div class="peek-kicker">'+esc(country.region.pl)+'</div><h3 tabindex="-1">'+esc(country.name.pl)+'</h3><p>'+esc(country.description.pl)+'</p>';
  const type=seatLabels[country.iso]||(country.kind==='country'?'Stolica':'Ośrodek administracyjny');
  const capital=(country.capital.pl||'Brak').replace(/ \((siedziba władz|główne miasto)\)$/,'');
  const details='<dl class="country-metrics"><div><dt>'+type+'</dt><dd>'+esc(capital)+'</dd></div><div><dt>Powierzchnia</dt><dd>'+number.format(country.area)+' km²</dd></div></dl>';
  const related=(relatedByCountry[country.iso]||[]).map(id=>learning.index.get(id)).filter(Boolean);
  const relatedLinks=related.map(item=>'<button class="country-lesson" data-country-item="'+esc(item.id)+'">'+icon('book')+esc(item.title.pl)+'</button>');
  info.innerHTML=short+details+(relatedLinks.length?'<div class="country-lessons"><span>Powiązane materiały</span>'+relatedLinks.join('')+'</div>':'');
  if(!exp.open){
    peek.hidden=false;peek.innerHTML=short+(pinned&&related[0]?'<button class="country-lesson peek-lesson" data-country-item="'+esc(related[0].id)+'">'+icon('book')+esc(related[0].title.pl)+'</button>':'')+(pinned?'<button class="close-peek" id="clearPeek" aria-label="Zamknij opis">'+icon('x')+'</button>':'');
  }else peek.hidden=true;
}
const globe=new Globe(countryData,displayCountry);
displayCountry(null,false);
learning.ready.then(()=>{
  if(globe.hover||globe.pinned){lastSelectionKey=null;globe.notify()}
});
for(const panel of [byId('countryPeek'),byId('explorerCountry')]){
  panel.addEventListener('click',event=>{
    const btn=event.target.closest('[data-country-item]');
    if(btn)learning.openItem(btn.dataset.countryItem,null,true);
  });
}
byId('countryPeek').addEventListener('click',e=>{if(e.target.closest('#clearPeek'))globe.clearSelection()});
let explorerTrigger;
const openExplorer=(country=null)=>{
  if(!exp.open){
    explorerTrigger=byId('openSearch');
    byId('expandedStage').append(byId('worldStage'));
    showDialog(exp);lastSelectionKey=null;
    if(!country)displayCountry(globe.pinned,false);
    exp.scrollTop=0;
  }
  if(country)globe.pinCountry(country,true);
  else globe.setHover(null);
  globe.requestDraw();
  if(country){
    const heading=byId('explorerCountry').querySelector('h3');
    heading?.focus({preventScroll:true});
    heading?.scrollIntoView({block:'nearest',behavior:'instant'});
  }else byId('planetDisc').focus({preventScroll:true});
};
exp.addEventListener('close',()=>{
  byId('stageHome').prepend(byId('worldStage'));globe.setSpin(false);globe.setHover(null);
  lastSelectionKey=null;globe.notify();
  explorerTrigger?.focus({preventScroll:true});
});

const collator=new Intl.Collator('pl',{sensitivity:'base'}),popular=['POL','KEN','BRA','USA','PER','MAR'];
const searchAliases={
  USA:['Stany Zjednoczone Ameryki'], GBR:['Zjednoczone Królestwo'], NLD:['Niderlandy'],
  ZAF:['RPA'], COD:['DR Konga','DRK','Kongo Kinszasa'], COG:['Republika Konga','Kongo Brazzaville'],
  ARE:['ZEA'], SWZ:['Suazi'], CZE:['Republika Czeska']
};
let directory=[],lookup=[],directoryFailed=false;
countryData.then(all=>{
  directory=[...all].sort((a,b)=>collator.compare(a.name.pl,b.name.pl));
  lookup=directory.map(country=>{
    const name=searchText(country.name.pl),cap=searchText(country.capital.pl);
    const exact=[name,searchText(country.iso),searchText(country.iso2),...(searchAliases[country.iso]||[]).map(searchText)];
    return {country,name,cap,exact,key:[...exact,cap].join(' ')};
  });
  for(const button of destinations){
    const target=directory.find(country=>country.iso===button.dataset.destination);
    if(!target)continue;
    button.disabled=false;
    button.addEventListener('click',()=>{
      globe.pinCountry(target,true);
      if(matchMedia('(max-width: 760px)').matches){
        byId('countryPeek').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      }
    });
  }
  if(search.open)renderResults();
}).catch(()=>{directoryFailed=true;renderResults()});
let visibleResults=[];
function renderResults(){
  const q=searchText(byId('countryQuery').value);
  let rows;
  if(q){
    const words=q.split(' ');
    const hits=lookup.filter(r=>words.every(word=>r.key.includes(word)));
    const rank=r=>r.exact.includes(q)?0:r.cap===q?1:r.name.startsWith(q)?2:r.key.split(' ').includes(q)?3:4;
    rows=hits.sort((a,b)=>rank(a)-rank(b)||collator.compare(a.name,b.name)).map(r=>r.country);
  }else{
    const preferred=popular.map(iso=>directory.find(c=>c.iso===iso)).filter(Boolean);
    rows=preferred.concat(directory.filter(c=>!popular.includes(c.iso)));
  }
  visibleResults=rows;
  byId('searchMeta').textContent=directoryFailed?'Nie udało się wczytać listy krajów. Odśwież stronę, aby spróbować ponownie.':directory.length?(q?'Liczba wyników: '+rows.length:'Kraje i terytoria · '+directory.length):'Wczytywanie listy krajów…';
  byId('searchList').innerHTML=rows.map(c=>{
    const capital=c.capital.pl&&c.capital.pl!=='Brak'?' · '+esc(c.capital.pl):'';
    return '<button type="button" class="result-row" data-country="'+c.id+'"><span class="result-badge" aria-hidden="true">'+esc(c.iso2||c.iso)+'</span><span><strong>'+esc(c.name.pl)+'</strong><small>'+esc(c.region.pl)+capital+'</small></span><span class="result-tail">'+icon('globe')+'</span></button>';
  }).join('')||(directory.length?'<p class="empty">Nie znaleziono takiej nazwy. Spróbuj wpisać stolicę albo kod kraju.</p>':'');
  byId('searchList').scrollTop=0;
}
function openSearch(){
  if(!byId('mobileLinks').hidden)mobileMenu(false);
  byId('countryQuery').value='';showDialog(search);renderResults();byId('countryQuery').focus({preventScroll:true});
}
function chooseCountry(c){
  if(!c)return;
  search.close();openExplorer(c);
}
byId('openSearch').addEventListener('click',openSearch);byId('explorerSearch').addEventListener('click',openSearch);
byId('countryQuery').addEventListener('input',renderResults);
byId('countryQuery').addEventListener('keydown',e=>{
  if(e.key==='Enter'&&visibleResults.length){e.preventDefault();chooseCountry(visibleResults[0])}
  if(e.key==='ArrowDown'){e.preventDefault();byId('searchList').querySelector('button')?.focus()}
});
byId('searchList').addEventListener('click',e=>{
  const btn=e.target.closest('[data-country]');if(btn)chooseCountry(directory.find(c=>c.id===Number(btn.dataset.country)));
});
byId('searchList').addEventListener('keydown',e=>{
  const row=e.target.closest('button');
  if(row&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();(e.key==='ArrowUp'?row.previousElementSibling||byId('countryQuery'):row.nextElementSibling)?.focus()}
});
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)&&!document.querySelector('dialog[open]:not(#explorerDialog)')){
    e.preventDefault();openSearch();
  }
});
function navActive(hash){
  for(const a of document.querySelectorAll('.main-nav a,.mobile-links a')){
    const yes=a.hash===hash;a.classList.toggle('is-current',yes);
    if(yes)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  }
}
function mobileMenu(open){
  byId('mobileLinks').hidden=!open;const button=byId('menuToggle');
  button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Zamknij menu':'Otwórz menu');button.innerHTML=icon(open?'x':'menu');
}
byId('menuToggle').addEventListener('click',()=>mobileMenu(byId('mobileLinks').hidden));
document.addEventListener('click',e=>{
  if(!byId('mobileLinks').hidden&&!e.composedPath().includes(byId('menuToggle'))&&!e.target.closest('.topbar'))mobileMenu(false);
  const close=e.target.closest('[data-close]');
  if(close){byId(close.dataset.close)?.close();return}
  const link=e.target.closest('a[href^="#"]');
  if(link&&['#globus','#regiony','#biblioteka','#testy'].includes(link.hash)){
    e.preventDefault();if(location.hash!==link.hash)history.pushState(null,'',link.hash);
    moveSection(link.hash);mobileMenu(false);
  }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!byId('mobileLinks').hidden){mobileMenu(false);byId('menuToggle').focus()}});
function moveSection(hash,behavior='smooth'){
  if(!['#globus','#regiony','#biblioteka','#testy'].includes(hash))return;
  if(hash==='#testy')learning.filter('quiz',true);
  else if(hash==='#biblioteka')learning.filter('all',true);
  navActive(hash);
  const smooth=behavior==='smooth'&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant';
  if(hash==='#globus')window.scrollTo({top:0,behavior:smooth});
  else byId(hash==='#testy'?'biblioteka':hash.slice(1))?.scrollIntoView({behavior:smooth,block:'start'});
}
window.addEventListener('popstate',()=>moveSection(location.hash||'#globus','instant'));
if(location.hash)requestAnimationFrame(()=>moveSection(location.hash,'instant'));
let navFrame=0;
function currentSection(){
  const limit=Math.min(innerHeight*.43,280);
  if(byId('biblioteka').getBoundingClientRect().top<=limit)return learning.kind==='quiz'?'#testy':'#biblioteka';
  return byId('regiony').getBoundingClientRect().top<=limit?'#regiony':'#globus';
}
document.querySelector('.type-tabs').addEventListener('click',()=>navActive(currentSection()));
byId('resetFilters').addEventListener('click',()=>navActive(currentSection()));
window.addEventListener('scroll',()=>{
  if(navFrame)return;
  navFrame=requestAnimationFrame(()=>{
    navFrame=0;navActive(currentSection());
  });
},{passive:true});
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('close',syncModalScroll);
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close();
  });
}
let creditsHTML='';
async function openCredits(){
  showDialog(credits);
  if(creditsHTML){byId('creditsContent').innerHTML=creditsHTML;return}
  byId('creditsContent').textContent='Wczytywanie źródeł…';
  try{
    const [photos,geography]=await Promise.all([getJSON('assets/regions/credits.json'),getJSON('assets/geo/credits.json')]);
    const photoNames=['Wydmy Erg Chebbi','Masyw Fitz Roy','Rzeka w Amazonii'];
    const photoList=photos.map((p,i)=>'<li>'+sourceLink(p.source,photoNames[i])+' — '+esc(p.author)+', '+sourceLink(p.licenseUrl,p.license)+'.</li>').join('');
    const geoList=geography['źródła'].map(g=>'<li>'+sourceLink(g.url,g.nazwa)+(g.licencja?' · '+sourceLink(g.licencja_url,g.licencja):'')+'</li>').join('');
    creditsHTML='<h3>Zakres materiału</h3><p>Minilekcje, wykłady i testy opracowano na podstawie tematów z działów III–VI podręcznika '+sourceLink('https://naukazdalna.eduranga.pl/podrecznik/geografia-bez-tajemnic-klasa-8/','„Geografia bez tajemnic” dla klasy ósmej (WSiP)')+'. W podręczniku Ameryka Północna i Ameryka Południowa mają oddzielne działy. Dwa szlaki atlasu prowadzą przez zachodnie i wschodnie części obu kontynentów.</p><h3>Globus i dane geograficzne</h3><p>Obraz powierzchni Ziemi opracowano z mozaiki '+sourceLink('https://science.nasa.gov/resource/blue-marble/','Blue Marble (NASA)')+' i warstwy chmur '+sourceLink('https://www.solarsystemscope.com/textures/','Solar System Scope')+' na licencji '+sourceLink('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')+'. Kolor i oświetlenie dostosowano do widoku globusa.</p><ul>'+geoList+'</ul><p>'+esc(geography.opis)+' '+sourceLink('assets/geo/countries.json','Baza opisów krajów i terytoriów (ODbL 1.0)')+'.</p><h3>Fotografie regionów</h3><ul>'+photoList+'</ul><p>Zdjęcia przycięto, zmniejszono i zapisano w formacie WebP. Wersje użyte w atlasie zachowują wskazane licencje.</p>';
    byId('creditsContent').innerHTML=creditsHTML;
  }catch{byId('creditsContent').textContent='Nie udało się wczytać źródeł. Zamknij okno i spróbuj ponownie.'}
}
byId('openCredits').addEventListener('click',openCredits);

const shareDialog=byId('shareDialog');
const shareInput=byId('shareURL');
const shareStatus=byId('shareStatus');
byId('openShare').addEventListener('click',async()=>{
  const url=new URL('/',location.href).href;
  if(navigator.share){
    try {await navigator.share({title:'Orbita — interaktywny atlas świata',url});return}
    catch(error){if(error.name==='AbortError')return}
  }
  shareInput.value=url;
  shareStatus.textContent='';
  showDialog(shareDialog);
  shareInput.focus({preventScroll:true});
  shareInput.select();
});
byId('copyLink').addEventListener('click',async()=>{
  try {
    await navigator.clipboard.writeText(shareInput.value);
    shareStatus.textContent='Link skopiowany.';
  }catch{
    shareInput.focus();
    shareInput.select();
    shareStatus.textContent='Adres jest zaznaczony. Wybierz „Kopiuj” w menu urządzenia.';
  }
});
