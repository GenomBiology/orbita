import {icon,escapeHTML as esc,sourceLink,showDialog,searchText} from './ui.js';

export const routes={
  africa:{name:'Afryka',photo:'sahara.webp',description:'Zobacz, jak zmienia się krajobraz od lasów równikowych po Saharę. Dowiedz się, jak ludzie gospodarują w Sahelu, z czego żyją mieszkańcy turystycznych regionów Kenii oraz jak rozwijają się gospodarki Maroka i Rwandy.'},
  west:{name:'Zachód Ameryk',photo:'andes.webp',description:'Jak góry wpływają na klimat i życie ludzi? Na tym szlaku poznasz Góry Skaliste i Andy, odwiedzisz Dolinę Krzemową i dowiesz się, jak żyją mieszkańcy okolic jeziora Titicaca.'},
  east:{name:'Wschód Ameryk',photo:'amazon.webp',description:'Rusz od atlantyckich wybrzeży Stanów Zjednoczonych ku Amazonii i Rio de Janeiro. Sprawdź, co napędza huragany, jak łączą się miasta i co dzieje się z lasem po wytyczeniu drogi.'}
};
const kinds={lesson:{label:'Minilekcja',plural:'Minilekcje',icon:'book'},lecture:{label:'Wykład',plural:'Wykłady',icon:'lecture'},quiz:{label:'Test',plural:'Test',icon:'quiz'}};
const byId=id=>document.getElementById(id);
function stored(key,fallback) {try{return JSON.parse(localStorage.getItem('orbita.'+key))??fallback}catch{return fallback}}
function save(key,value) {try{localStorage.setItem('orbita.'+key,JSON.stringify(value))}catch{}}
function byBook(item,chapter){
  if(chapter==='all')return true;
  if(chapter==='africa')return item.region==='africa';
  const sections=item.book.match(/\b[IV]+(?=\.)/g)||[];
  return sections.includes(chapter==='north'?'V':'VI');
}
function bookLabel(item) {
  const prefix=/[–,]/.test(item.book)?'tematy ':'temat ';
  return prefix+esc(item.book);
}
function sourceList(item){
  if(!item.sources?.length)return '';
  return '<details class="read-sources"><summary>Źródła do materiału</summary><ul>'+item.sources.map(s=>'<li>'+sourceLink(s.url,s.label)+'</li>').join('')+'</ul></details>';
}
function closeButton(dark=false){return '<button type="button" class="'+(dark?'dark-close':'light-close')+'" data-close="materialDialog" aria-label="Zamknij materiał">'+icon('x')+'</button>'}

function savedQuiz(item) {
  const draft=stored('test.'+item.id,null);
  if(!draft||!Number.isInteger(draft.number)||draft.number<0||draft.number>=item.questions.length)return null;
  const answers=draft.answers;
  if(!Array.isArray(answers)||answers.length<draft.number||answers.length>draft.number+1)return null;
  return answers.every((answer,i)=>Number.isInteger(answer)&&answer>=0&&answer<item.questions[i].options.length)?draft:null;
}

export class Learning {
  constructor(promise){
    this.items=[];this.catalogue=[];this.index=new Map();this.kind='all';this.chapter='all';this.query='';this.limit=6;this.selectedRoute=null;this.item=null;this.quiz=null;
    this.searchIndex=new Map();this.state='loading';
    this.read=stored('przeczytane',{});this.scores=stored('wyniki',{});
    this.dialog=byId('materialDialog');this.content=byId('materialContent');
    this.largeText=stored('duzyTekst',false)===true;
    this.dialog.dataset.largeText=String(this.largeText);
    this.ready=promise.then(items=>{
      this.items=items;this.index=new Map(items.map(item=>[item.id,item]));
      for(const item of items){
        const words=[item.title.pl,item.summary.pl,routes[item.region].name,item.book];
        for(const section of item.sections)words.push(section.title.pl,section.body.pl);
        for(const question of item.questions)words.push(question.prompt.pl);
        this.searchIndex.set(item.id,searchText(words.join(' ')));
      }
      const paths=Object.keys(routes).map(region=>items.filter(item=>item.region===region));
      const longest=Math.max(...paths.map(list=>list.length));
      for(let row=0;row<longest;row++)for(const path of paths)if(path[row])this.catalogue.push(path[row]);
      this.state='ready';this.renderTiles();
    }).catch(()=>{this.state='error';this.renderTiles()});
    for(const card of document.querySelectorAll('[data-route]'))card.addEventListener('click',()=>this.ready.then(()=>this.openRoute(card.dataset.route)));
    for(const tab of document.querySelectorAll('[data-kind]'))tab.addEventListener('click',()=>this.filter(tab.dataset.kind));
    byId('bookFilter').addEventListener('change',event=>{this.chapter=event.target.value;this.limit=6;this.renderTiles()});
    byId('materialQuery').addEventListener('input',event=>{this.query=searchText(event.target.value);this.limit=6;this.renderTiles()});
    byId('resetFilters').addEventListener('click',()=>{this.filter('all',true);byId('materialQuery').focus({preventScroll:true})});
    byId('showMore').addEventListener('click',()=>{
      const firstNew=this.limit;
      this.limit+=6;this.renderTiles();
      byId('materialGrid').children[firstNew]?.focus();
    });
    byId('materialGrid').addEventListener('click',event=>{const btn=event.target.closest('[data-item]');if(btn)this.openItem(btn.dataset.item,null)});
    this.content.addEventListener('click',event=>this.handleAction(event));
    this.dialog.addEventListener('close',()=>{
      if(this.item?.kind==='quiz')this.renderTiles();
      if(this.opener?.isConnected)this.opener.focus({preventScroll:true});
      else if(this.opener?.dataset.item){
        byId('materialGrid').querySelector('[data-item="'+this.opener.dataset.item+'"]')?.focus({preventScroll:true});
      }
    });
  }
  filter(kind,resetChapter=false) {
    this.kind=kind;this.limit=6;
    if(resetChapter){this.chapter='all';byId('bookFilter').value='all';this.query='';byId('materialQuery').value=''}
    for(const tab of document.querySelectorAll('[data-kind]')){
      const active=tab.dataset.kind===kind;tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active));
    }
    this.renderTiles();
  }
  marker(item) {
    if(item.kind==='quiz'){
      const draft=savedQuiz(item);
      if(draft)return 'Wznów test · pytanie '+(draft.number+1)+' z '+item.questions.length;
      if(this.scores[item.id]!=null)return 'Najlepszy wynik '+this.scores[item.id]+'/'+item.questions.length;
    }
    return item.kind!=='quiz'&&this.read[item.id]?'Przeczytano':'';
  }
  renderTiles() {
    const count=byId('materialCount'),grid=byId('materialGrid'),more=byId('showMore');
    byId('resetFilters').hidden=this.kind==='all'&&this.chapter==='all'&&!byId('materialQuery').value;
    if(this.state!=='ready'){
      count.textContent=this.state==='loading'?'Wczytywanie materiałów…':'';
      grid.innerHTML=this.state==='error'?'<p class="empty">Nie udało się wczytać materiałów. Odśwież stronę, aby spróbować ponownie.</p>':'';
      more.hidden=true;return;
    }
    const words=this.query.split(' ').filter(Boolean);
    const matches=this.catalogue.filter(item=>(this.kind==='all'||item.kind===this.kind)&&byBook(item,this.chapter)&&words.every(word=>this.searchIndex.get(item.id).includes(word)));
    const visible=matches.slice(0,this.limit);
    grid.innerHTML=visible.map(item=>{
      const k=kinds[item.kind],status=this.marker(item);
      return '<button class="material-tile" data-format="'+item.kind+'" data-item="'+esc(item.id)+'"><span class="tile-top"><span class="tile-kind">'+icon(k.icon)+k.label+'</span><span class="tile-time">'+icon('clock')+item.minutes+' min</span></span><h3>'+esc(item.title.pl)+'</h3><p>'+esc(item.summary.pl)+'</p><span class="tile-foot">'+'<span>'+routes[item.region].name+'</span><span class="tile-state">'+(status?esc(status):bookLabel(item))+'</span></span></button>';
    }).join('')||'<p class="empty">Spróbuj wpisać krótszą nazwę tematu lub wyczyść filtry.</p>';
    count.textContent=matches.length?'Wyświetlono '+visible.length+' z '+matches.length:'Brak wyników';
    more.hidden=matches.length<=this.limit;
    more.textContent='Pokaż więcej (+'+Math.min(6,matches.length-visible.length)+')';
  }
  show(content,label,restoreFocus,keepPosition=false){
    const wasOpen=this.dialog.open;
    if(!wasOpen)this.opener=document.activeElement;
    const scrollTop=keepPosition?this.dialog.scrollTop:0;
    this.content.innerHTML=content;this.dialog.setAttribute('aria-label',label);
    showDialog(this.dialog);this.dialog.scrollTop=scrollTop;
    if(restoreFocus){
      const target=this.content.querySelector(restoreFocus)||this.content.querySelector('[data-close]');
      target?.focus({preventScroll:true});
      if(keepPosition||restoreFocus.startsWith('[data-item='))target?.scrollIntoView({block:'nearest',behavior:'instant'});
    }
  }
  openRoute(region,returnItem=null){
    if(!routes[region])return;
    if(this.state==='error'){
      this.show('<div class="dialog-pad"><div class="modal-heading"><h2>Materiały są niedostępne</h2>'+closeButton()+'</div><p>Odśwież stronę, aby ponownie wczytać ten szlak.</p></div>','Materiały są niedostępne','[data-close]');
      return;
    }
    this.selectedRoute=region;this.fromGlobe=false;this.item=null;this.quiz=null;
    const route=routes[region],items=this.items.filter(item=>item.region===region);
    const groups=['lesson','lecture','quiz'].map(kind=>{
      const rows=items.filter(item=>item.kind===kind);
      if(!rows.length)return '';
      return '<h3>'+kinds[kind].plural+'</h3>'+rows.map(item=>{
        const state=this.marker(item),k=kinds[item.kind];
        return '<button class="route-item" type="button" data-item="'+esc(item.id)+'"><span class="item-icon">'+icon(k.icon)+'</span><span><strong>'+esc(item.title.pl)+'</strong><small>'+bookLabel(item)+(state?' · '+esc(state):'')+'</small></span><small>'+item.minutes+' min</small></button>';
      }).join('');
    }).join('');
    this.show('<div class="route-banner"><img src="assets/regions/'+route.photo+'" alt="">'+closeButton(true)+'<div class="eyebrow"><span class="small-line"></span>Szlak geograficzny</div><h2>'+route.name+'</h2></div><div class="route-content"><p>'+route.description+'</p>'+groups+'</div>',route.name,returnItem?'[data-item="'+returnItem+'"]':'[data-close]');
  }
  top() {
    const label=this.selectedRoute?routes[this.selectedRoute].name:(this.fromGlobe?'Globus':'Biblioteka wiedzy');
    const labelSize=this.largeText?'Przywróć zwykły rozmiar tekstu':'Powiększ tekst';
    return '<div class="read-top"><button class="return-link" data-action="back">'+icon('list')+label+'</button><button class="reader-size" data-action="size" aria-label="Większy tekst" aria-pressed="'+this.largeText+'" title="'+labelSize+'"><span aria-hidden="true">Aa</span></button>'+closeButton()+'</div>';
  }
  openItem(id,route,fromGlobe=false) {
    const item=this.index.get(id);if(!item)return;
    this.item=item;this.selectedRoute=route;this.fromGlobe=fromGlobe;
    if(item.kind==='quiz'){
      this.quiz=savedQuiz(item)||{number:0,answers:[]};this.renderQuiz();
    }else{
      this.quiz=null;this.renderReading();
    }
  }
  renderReading() {
    const item=this.item,k=kinds[item.kind],done=this.read[item.id];
    const sections=item.sections.map(section=>'<section><h3>'+esc(section.title.pl)+'</h3><p>'+esc(section.body.pl)+'</p></section>').join('');
    const test=this.items.find(i=>i.kind==='quiz'&&i.region===item.region);
    const actions='<div class="read-actions"><button class="primary-light" data-action="read" aria-pressed="'+Boolean(done)+'">'+icon(done?'check':'book')+(done?'Przeczytano':'Oznacz jako przeczytane')+'</button>'+(test?'<button class="secondary-light" data-item="'+esc(test.id)+'">'+icon('quiz')+'Test z tego szlaku</button>':'')+'</div>';
    this.show('<article class="reading-wrap">'+this.top()+'<div class="read-kind">'+icon(k.icon)+k.label+'</div><h2 tabindex="-1">'+esc(item.title.pl)+'</h2><p class="read-intro">'+esc(item.summary.pl)+'</p><p class="read-track">'+routes[item.region].name+' · '+bookLabel(item)+' · '+item.minutes+' min</p><div class="reading-body">'+sections+'</div>'+sourceList(item)+actions+'</article>',item.title.pl,'h2');
  }
  renderQuiz(focusSelector=null) {
    const item=this.item,quiz=this.quiz,count=item.questions.length;
    if(quiz.finished){this.renderScore();return}
    const n=quiz.number,q=item.questions[n],answer=quiz.answers[n],answered=answer!==undefined,correct=answer===q.correct;
    const choices=q.options.map((option,i)=>{
      const state=answered?(i===q.correct?' correct':i===answer?' wrong':''):'';
      return '<button type="button" class="quiz-choice'+state+'" data-answer="'+i+'" '+(answered?'disabled':'')+'><span class="letter">'+(answered&&i===q.correct?icon('check'):answered&&i===answer?icon('x'):String.fromCharCode(65+i))+'</span><span>'+esc(option.pl)+'</span></button>';
    }).join('');
    const feedback=answered?'<div class="quiz-feedback" tabindex="-1"><strong>'+(correct?'Dobra odpowiedź!':'Poprawna odpowiedź')+'</strong>'+(correct?'':'<p class="feedback-answer">'+esc(q.options[q.correct].pl)+'</p>')+'<p>'+esc(q.why.pl)+'</p></div><button class="primary-light quiz-next" data-action="next">'+(n===count-1?'Zobacz wynik':'Następne pytanie')+'</button>':'';
    const restart=quiz.answers.length?'<button type="button" class="restart-test" data-action="retry">Zacznij od początku</button>':'';
    const intro=n===0&&!answered?'<p class="quiz-intro">'+esc(item.summary.pl)+'</p>':'';
    this.show('<article class="quiz-wrap">'+this.top()+'<div class="read-kind">'+icon('quiz')+'Test · '+routes[item.region].name+'</div><h2>'+esc(item.title.pl)+'</h2>'+intro+'<div class="read-track quiz-track"><span>Pytanie '+(n+1)+' z '+count+' · '+bookLabel(item)+'</span>'+restart+'</div><div class="quiz-progress" aria-hidden="true"><span style="width:'+((n+1)*100/count)+'%"></span></div><h3 class="quiz-question" tabindex="-1">'+esc(q.prompt.pl)+'</h3><div class="quiz-choices">'+choices+'</div>'+feedback+'</article>',item.title.pl,focusSelector||'.quiz-question',Boolean(focusSelector));
  }
  renderScore(){
    const item=this.item,q=this.quiz,total=item.questions.length;
    const score=q.answers.filter((answer,i)=>answer===item.questions[i].correct).length;
    save('test.'+item.id,null);
    this.scores={...this.scores,...stored('wyniki',{})};
    this.scores[item.id]=Math.max(this.scores[item.id]??0,score);save('wyniki',this.scores);this.renderTiles();
    const review=item.questions.map((question,i)=>{
      const ok=q.answers[i]===question.correct;
      const selected=esc(question.options[q.answers[i]].pl),correct=esc(question.options[question.correct].pl);
      return '<li><strong>'+esc(question.prompt.pl)+'</strong><p><b>'+(ok?'Twoja poprawna odpowiedź':'Twoja odpowiedź')+'</b> · '+selected+'</p>'+(ok?'':'<p><b>Poprawna odpowiedź</b> · '+correct+'</p>')+'<p>'+esc(question.why.pl)+'</p></li>';
    }).join('');
    const message=score===total?'Wszystkie odpowiedzi są poprawne!':score===0?'Przejrzyj wyjaśnienia i wróć do lekcji z tego szlaku.':'Rozwiń odpowiedzi, aby przeczytać wyjaśnienia.';
    this.show('<article class="quiz-wrap">'+this.top()+'<div class="read-kind">'+icon('quiz')+'Test ukończony</div><h2 tabindex="-1">Twój wynik</h2><div class="score">'+score+' / '+total+'</div><p class="quiz-intro">'+message+'</p><p class="read-track">'+esc(item.title.pl)+' · Najlepszy wynik na tym urządzeniu: '+this.scores[item.id]+'/'+total+'</p><details class="quiz-review"><summary>Przejrzyj odpowiedzi</summary><ol>'+review+'</ol></details>'+sourceList(item)+'<div class="read-actions"><button class="primary-light" data-action="retry">'+icon('rotate')+'Powtórz test</button><button class="secondary-light" data-action="route">Materiały z tego szlaku</button></div></article>','Wynik testu','h2');
  }
  handleAction(event) {
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.item){this.openItem(button.dataset.item,this.selectedRoute,this.fromGlobe);return}
    if(button.dataset.answer!=null&&this.quiz&&!this.quiz.finished){
      const q=this.quiz,n=q.number,i=Number(button.dataset.answer),options=this.item.questions[n].options;
      if(q.answers[n]!==undefined||!Number.isInteger(i)||i<0||i>=options.length)return;
      q.answers[n]=i;save('test.'+this.item.id,q);this.renderQuiz('.quiz-feedback');return;
    }
    switch(button.dataset.action){
      case 'back':if(this.selectedRoute)this.openRoute(this.selectedRoute,this.item?.id);else this.dialog.close();break;
      case 'size':{
        this.largeText=!this.largeText;
        this.dialog.dataset.largeText=String(this.largeText);
        save('duzyTekst',this.largeText);
        button.setAttribute('aria-pressed',String(this.largeText));
        button.title=this.largeText?'Przywróć zwykły rozmiar tekstu':'Powiększ tekst';
        break;
      }
      case 'read':{
        this.read={...this.read,...stored('przeczytane',{})};
        this.read[this.item.id]=!this.read[this.item.id];save('przeczytane',this.read);this.renderTiles();
        const done=this.read[this.item.id];button.setAttribute('aria-pressed',String(done));button.innerHTML=icon(done?'check':'book')+(done?'Przeczytano':'Oznacz jako przeczytane');break;
      }
      case 'next':
        if(this.quiz.answers[this.quiz.number]===undefined)return;
        if(this.quiz.number===this.item.questions.length-1)this.quiz.finished=true;
        else {this.quiz.number++;save('test.'+this.item.id,this.quiz)}
        this.renderQuiz();break;
      case 'retry':
        save('test.'+this.item.id,null);
        this.openItem(this.item.id,this.selectedRoute,this.fromGlobe);break;
      case 'route':this.openRoute(this.item.region);break;
    }
  }
}
