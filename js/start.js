const facts=[
  ['Aconcagua w Andach (6961 m n.p.m.) to najwyższy szczyt obu Ameryk.','32° S · 70° W'],
  ['Sahara zajmuje około 9 mln km². To największa gorąca pustynia świata.','23° N · 13° E'],
  ['Kilimandżaro (5895 m n.p.m.) jest najwyższym szczytem Afryki.','3° S · 37° E'],
  ['Amazonka niesie więcej wody niż jakakolwiek inna rzeka na Ziemi.','3° S · 60° W'],
  ['Równik przecina m.in. Kenię i Brazylię, więc słońce świeci tam niemal pionowo.','0° · 0°']
];
const text=document.getElementById('factText'),coord=document.getElementById('factCoord'),dots=document.getElementById('factDots'),card=document.getElementById('factCard');
if(text&&coord&&dots&&card){
  let i=0,timer=null;
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  dots.innerHTML=facts.map(()=>'<i></i>').join('');
  const show=n=>{
    i=(n+facts.length)%facts.length;
    card.classList.add('swap');
    setTimeout(()=>{
      text.textContent=facts[i][0];coord.textContent=facts[i][1];
      [...dots.children].forEach((d,k)=>d.classList.toggle('on',k===i));
      card.classList.remove('swap');
    },still?0:180);
  };
  const play=()=>{if(!still){clearInterval(timer);timer=setInterval(()=>show(i+1),7000)}};
  const stop=()=>clearInterval(timer);
  document.getElementById('factNext').addEventListener('click',()=>{show(i+1);play()});
  document.getElementById('factPrev').addEventListener('click',()=>{show(i-1);play()});
  card.addEventListener('mouseenter',stop);card.addEventListener('mouseleave',play);
  card.addEventListener('focusin',stop);card.addEventListener('focusout',play);
  show(0);play();
}

/* ===== Interakcje strony głównej ===== */
(()=>{
  const cover=document.querySelector('.cover'); if(!cover) return;
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const fine=matchMedia('(pointer:fine)').matches;
  const cols='ABCDEFGHIJKL'.split(''),rows=[1,2,3,4,5,6,7,8];
  const rx=cover.querySelector('.ruler-x'),ry=cover.querySelector('.ruler-y'),tag=cover.querySelector('.xh-tag');
  rx.innerHTML=cols.map(c=>'<b>'+c+'</b>').join(''); ry.innerHTML=rows.map(r=>'<b>'+r+'</b>').join('');
  let lastC=-1,lastR=-1;
  if(fine&&!calm){
    cover.addEventListener('pointermove',e=>{
      const r=cover.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
      cover.style.setProperty('--cx',x+'px');cover.style.setProperty('--cy',y+'px');
      cover.style.setProperty('--px',(x/r.width*2-1).toFixed(3));cover.style.setProperty('--py',(y/r.height*2-1).toFixed(3));
      const c=Math.min(11,Math.floor(x/r.width*12)),w=Math.min(7,Math.floor(y/r.height*8));
      cover.classList.toggle('flipx',x>r.width-170);cover.classList.toggle('flipy',y>r.height-60);
      if(c!==lastC||w!==lastR){
        rx.children[lastC]?.classList.remove('on');ry.children[lastR]?.classList.remove('on');
        rx.children[c].classList.add('on');ry.children[w].classList.add('on');lastC=c;lastR=w;
        tag.textContent='Kwadrat '+cols[c]+'·'+rows[w];
      }
    });
    cover.addEventListener('pointerenter',()=>cover.classList.add('track'));
    cover.addEventListener('pointerleave',()=>{cover.classList.remove('track');cover.style.setProperty('--px',0);cover.style.setProperty('--py',0)});
  }
  /* pasek postępu jako południk */
  const root=document.documentElement;
  const prog=()=>root.style.setProperty('--p',(scrollY/Math.max(1,root.scrollHeight-innerHeight)).toFixed(4));
  addEventListener('scroll',prog,{passive:true});prog();
  /* pojawianie sekcji + liczniki */
  const targets=document.querySelectorAll('.atlas-strip .strip-grid>*,.section-intro,.region-card,.library-rail,.catalog');
  const count=el=>{
    const end=+el.textContent;if(calm){return}
    const t0=performance.now();(function f(t){const k=Math.min(1,(t-t0)/1100);el.textContent=Math.round(end*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f)})(t0);
  };
  if(!calm&&'IntersectionObserver' in window){
    targets.forEach((el,i)=>{el.classList.add('rv');el.style.setProperty('--d',(i%3)*.12+'s')});
    const io=new IntersectionObserver(es=>es.forEach(e=>{
      if(!e.isIntersecting)return;io.unobserve(e.target);e.target.classList.add('in');
      e.target.querySelectorAll('.strip-stats dd').forEach(count);
      setTimeout(()=>e.target.classList.remove('rv','in'),1200);
    }),{threshold:.15});
    targets.forEach(el=>io.observe(el));
  }
})();

/* ===== Wycieczka po świecie ===== */
(()=>{
  const btn=document.getElementById('tourBtn'); if(!btn) return;
  const order=['MAR','KEN','EGY','PER','ARG','BRA','USA'];
  const txt=btn.querySelector('.tour-txt');
  let i=-1,timer=null,on=false;
  const go=()=>{
    i=(i+1)%order.length;
    const b=document.querySelector('[data-destination="'+order[i]+'"]');
    if(b&&!b.disabled){b.click();txt.textContent=(i+1)+'/'+order.length+' · '+b.textContent.trim()}
    btn.classList.remove('tick');void btn.offsetWidth;btn.classList.add('tick');
  };
  const stop=()=>{on=false;clearInterval(timer);btn.setAttribute('aria-pressed','false');btn.classList.remove('run','tick');txt.textContent='Wycieczka'};
  btn.addEventListener('click',()=>{
    if(on){stop();return}
    on=true;btn.setAttribute('aria-pressed','true');btn.classList.add('run');go();timer=setInterval(go,6000);
  });
  document.getElementById('planetDisc')?.addEventListener('pointerdown',()=>on&&stop());
})();

/* ===== Kosmiczne wejście: gwiazdy i kurtyna ===== */
(()=>{
  const root=document.documentElement,bar=document.querySelector('.topbar');
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const meas=()=>root.style.setProperty('--hdr',(bar?bar.offsetHeight:74)+'px');
  meas();addEventListener('resize',meas);
  const sc=()=>root.style.setProperty('--hs',Math.min(1,scrollY/(innerHeight*.85)).toFixed(3));
  addEventListener('scroll',sc,{passive:true});sc();
  const cv=document.querySelector('.stars');if(!cv)return;
  const ctx=cv.getContext('2d'),cover=cv.parentElement,dpr=Math.min(2,devicePixelRatio||1);
  let W=0,H=0,warp=calm?0:1,t=0;
  const stars=Array.from({length:260},()=>({x:Math.random()*2-1,y:Math.random()*2-1,z:.2+Math.random()*.8,w:Math.random()*6.28,c:Math.random()<.18?'143,211,240':Math.random()<.12?'241,212,154':'255,255,255'}));
  const size=()=>{W=cv.clientWidth;H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)};
  size();addEventListener('resize',size);
  const draw=()=>{
    ctx.clearRect(0,0,W,H);
    const px=parseFloat(cover.style.getPropertyValue('--px'))||0,py=parseFloat(cover.style.getPropertyValue('--py'))||0;
    for(const s of stars){
      const k=1+warp*1.6,x=W/2+s.x*W*.55*k-px*s.z*18,y=H/2+s.y*H*.55*k-py*s.z*14;
      const a=(calm?.8:.45+.55*Math.sin(t*.002*s.z*2+s.w))*s.z;
      const L=warp*90*s.z,m=Math.hypot(s.x,s.y)||1,col='rgba('+s.c+','+Math.min(1,a*1.5).toFixed(2)+')';
      if(L<1.5){ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,.5+s.z*1.1,0,6.283);ctx.fill()}
      else{ctx.strokeStyle=col;ctx.lineWidth=s.z*1.4;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-s.x/m*L,y-s.y/m*L);ctx.stroke()}
      if(!calm)s.x+=.00004*s.z;if(s.x>1.1)s.x=-1.1;
    }
  };
  if(calm){draw();return}
  let live=true;
  new IntersectionObserver(e=>{live=e[0].isIntersecting}).observe(cover);
  (function loop(n){t=n;if(live&&!document.hidden){warp=Math.pow(1-Math.min(1,n/3000),3);draw()}requestAnimationFrame(loop)})(0);
})();
