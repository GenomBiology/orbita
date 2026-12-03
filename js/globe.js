import {loadImage, readCountryIds, makeEarthRenderer} from './renderer.js';
import {icon} from './ui.js';

const rad=Math.PI/180,turn=Math.PI*2;
const start={lat:9*rad,lon:13*rad};
const zooms=[1,1.35,1.85,2.6,3.8,5.5,8,12];
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const wrap=angle=>((angle+Math.PI)%turn+turn)%turn-Math.PI;
const byId=id=>document.getElementById(id);
export class Globe {
  constructor(countriesPromise,onSelection) {
    this.disc=byId('planetDisc');this.stage=byId('worldStage');this.pin=byId('geoPin');this.pinLabel=byId('pinLabel');
    this.coordinates=byId('viewCoordinates');
    this.dotCanvas=byId('microPoints');this.onSelection=onSelection;
    this.lat=start.lat;this.lon=start.lon;this.zoom=1;this.spinning=false;this.pinned=null;this.hover=null;this.markerCountry=null;
    this.countries=[];this.byCode=new Map();this.micros=[];this.screenMicros=[];this.activePointers=new Map();
    this.moved=false;this.pinchDistance=0;this.size=0;this.frame=0;this.visible=true;this.lastFrame=0;
    this.attachEvents();this.requestDraw();
    const meta=countriesPromise.then(items=>{
      this.countries=items;
      this.byCode=new Map(items.map(item=>[item.id,item]));
      this.micros=items.filter(item=>item.small);
      this.defaultMarker=items.find(item=>item.iso==='KEN');
      this.requestDraw();
    });
    this.ready=Promise.all([meta,loadImage('assets/globe/powierzchnia.webp'),loadImage('assets/geo/countries-id.png'),loadImage('assets/geo/borders.png')]).then(([,surface,mask,borders])=>{
      this.ids=readCountryIds(mask);
      this.renderer=makeEarthRenderer(byId('earth'),[surface,mask,borders],this.ids,()=>this.requestDraw());
      this.requestDraw();
    }).catch(error=>{
      this.stage.dataset.loadError='true';this.onSelection(null,false,error);
    });
  }
  project(lat,lon) {
    const phi=lat*rad,delta=wrap(lon*rad-this.lon);
    const cp=Math.cos(phi),sp=Math.sin(phi),c=Math.cos(this.lat),s=Math.sin(this.lat);
    const x=cp*Math.sin(delta),y=c*sp-s*cp*Math.cos(delta),z=s*sp+c*cp*Math.cos(delta);
    return {x:x*this.zoom,y:y*this.zoom,visible:z>0&&(x*x+y*y)*this.zoom*this.zoom<.99999};
  }
  unproject(x,y) {
    if(x*x+y*y>1)return null;
    x/=this.zoom;y/=this.zoom;
    const z=Math.sqrt(Math.max(0,1-x*x-y*y)),s=Math.sin(this.lat),c=Math.cos(this.lat);
    return {lat:Math.asin(clamp(y*c+z*s,-1,1)),lon:wrap(this.lon+Math.atan2(x,z*c-y*s))};
  }
  sample(x,y) {
    const location=this.unproject(x,y);if(!location||!this.ids)return null;
    let u=location.lon/turn+.5;u-=Math.floor(u);
    const ix=Math.floor(u*this.ids.width),iy=clamp(Math.floor((.5-location.lat/Math.PI)*this.ids.height),0,this.ids.height-1);
    const id=this.ids.codes[iy*this.ids.width+ix];
    const radius=id?Math.min(3.2,1.6+this.zoom*.35):Math.min(7,4+this.zoom*.5);
    let best=null,dist=radius*radius;
    for(const dot of this.screenMicros){
      const dx=(dot.x-x)*this.size/2,dy=(dot.y-y)*this.size/2;
      const d=dx*dx+dy*dy;if(d<dist){best=dot.country;dist=d}
    }
    return best||this.byCode.get(id)||null;
  }
  localPoint(clientX,clientY) {
    const box=this.disc.getBoundingClientRect();
    return {x:(clientX-box.left)/box.width*2-1,y:1-(clientY-box.top)/box.height*2};
  }
  countryAt(clientX,clientY) {
    const {x,y}=this.localPoint(clientX,clientY);return this.sample(x,y);
  }
  notify() {
    this.onSelection(this.hover||this.pinned,!!this.pinned&&!this.hover||this.hover===this.pinned&&!!this.pinned);
    this.requestDraw();
  }
  setHover(country,point=null) {
    const previous=this.hover;this.hover=country;this.hoverPoint=point;
    if(previous!==country)this.notify();
    else if(country&&point&&!this.project(country.lat,country.lon).visible)this.placePin();
  }
  pinCountry(country,fly=false) {
    this.setSpin(false);this.focusMove=null;this.pinned=country;this.hover=null;this.hoverPoint=null;
    if(fly&&country) {
      const target=country.lat*rad;
      const zoom=country.small?Math.max(3.8,this.zoom):Math.min(1.85,this.zoom);
      const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:520;
      if(duration)this.focusMove={start:performance.now(),duration,lat:this.lat,lon:this.lon,deltaLat:target-this.lat,deltaLon:wrap(country.lon*rad-this.lon),fromZoom:this.zoom,targetZoom:zoom};
      else {this.lat=target;this.lon=country.lon*rad;this.zoom=zoom;this.updateButtons()}
    }
    this.notify();
  }
  clearSelection(){this.pinned=null;this.hover=null;this.hoverPoint=null;this.notify()}
  changeZoom(direction) {
    this.setSpin(false);this.focusMove=null;this.hover=null;this.hoverPoint=null;
    const target=direction>0?zooms.find(value=>value>this.zoom+.01):[...zooms].reverse().find(value=>value<this.zoom-.01);
    if(target)this.zoom=target;
    this.updateButtons();this.notify();
  }
  setSpin(enabled) {
    this.spinning=enabled;this.lastFrame=0;
    const button=byId('spin');
    button.setAttribute('aria-pressed',String(enabled));button.title=enabled?'Zatrzymaj automatyczny obrót':'Włącz automatyczny obrót';
    button.setAttribute('aria-label',button.title);button.innerHTML=icon(enabled?'pause':'rotate');
    if(enabled){this.focusMove=null;this.hover=null;this.pinned=null;this.notify()}
    this.requestDraw();
  }
  updateButtons() {
    byId('zoomOut').disabled=this.zoom<=zooms[0]+.001;
    byId('zoomIn').disabled=this.zoom>=zooms.at(-1)-.001;
  }
  requestDraw() {
    if(!this.frame)this.frame=requestAnimationFrame(time=>this.draw(time));
  }
  draw(time) {
    this.frame=0;this.size=this.disc.clientWidth;
    if(!this.size)return;
    if(this.focusMove){
      const m=this.focusMove,t=clamp((time-m.start)/m.duration,0,1),k=1-(1-t)**3;
      this.lat=m.lat+m.deltaLat*k;this.lon=wrap(m.lon+m.deltaLon*k);this.zoom=m.fromZoom+(m.targetZoom-m.fromZoom)*k;
      if(t>=1){this.focusMove=null;this.updateButtons()}
    }
    const automatic=this.spinning&&this.visible&&!document.hidden&&!this.hover&&!this.activePointers.size;
    if(automatic){
      if(this.lastFrame)this.lon=wrap(this.lon+Math.min(time-this.lastFrame,60)*.000062/Math.sqrt(this.zoom));
      this.lastFrame=time;
    }else this.lastFrame=0;
    const latitude=Math.round(this.lat/rad), longitude=Math.round(wrap(this.lon)/rad);
    const position=Math.abs(latitude)+'°'+(latitude>0?' N':latitude<0?' S':'')+' · '+Math.abs(longitude)+'°'+(longitude>0?' E':longitude<0?' W':'');
    if(this.coordinates.textContent!==position)this.coordinates.textContent=position;
    const current=this.hover||this.pinned;
    if(this.renderer)this.renderer({lon:this.lon,lat:this.lat,zoom:this.zoom,selected:current?.id||0,moving:!!(automatic||this.focusMove||this.activePointers.size)},this.size);
    this.drawMicros();this.placePin();
    if(automatic||this.focusMove)this.requestDraw();
  }
  drawMicros() {
    this.screenMicros=[];
    const canvas=this.dotCanvas,dpr=Math.min(devicePixelRatio||1,2),n=Math.round(this.size*dpr);
    if(canvas.width!==n||canvas.height!==n){canvas.width=n;canvas.height=n}
    const ctx=canvas.getContext('2d');ctx.clearRect(0,0,n,n);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    for(const country of this.micros){
      const p=this.project(country.lat,country.lon);if(!p.visible)continue;
      this.screenMicros.push({...p,country});
      if(this.zoom<1.8)continue;
      ctx.beginPath();ctx.arc((p.x+1)*this.size/2,(1-p.y)*this.size/2,1.65,0,turn);
      ctx.fillStyle='#cef7df';ctx.fill();ctx.strokeStyle='#184d55';ctx.lineWidth=.85;ctx.stroke();
    }
    ctx.resetTransform();
  }
  placePin() {
    const country=this.hover||this.pinned||(!this.spinning?this.defaultMarker:null);
    if(!country){this.pin.hidden=!!this.defaultMarker;return}
    let p=this.project(country.lat,country.lon);
    if(this.hover===country&&this.hoverPoint&&(!p.visible||Math.hypot(p.x-this.hoverPoint.x,p.y-this.hoverPoint.y)>.48))p={...this.hoverPoint,visible:true};
    this.markerCountry=country;
    this.pin.hidden=!p.visible;
    if(!p.visible)return;
    this.pin.style.left=((p.x+1)*50)+'%';this.pin.style.top=((1-p.y)*50)+'%';
    this.pin.classList.toggle('left',p.x>.54);
    this.pinLabel.textContent=country.name.pl;this.pinLabel.setAttribute('aria-label','Pokaż opis kraju lub terytorium: '+country.name.pl);
  }
  attachEvents() {
    const disc=this.disc;
    new ResizeObserver(()=>this.requestDraw()).observe(disc);
    new IntersectionObserver(entries=>{this.visible=entries[0].isIntersecting;this.lastFrame=0;if(this.visible)this.requestDraw()}).observe(disc);
    document.addEventListener('visibilitychange',()=>{this.lastFrame=0;if(!document.hidden)this.requestDraw()});
    disc.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      this.setSpin(false);this.focusMove=null;
      disc.setPointerCapture(event.pointerId);
      this.activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(this.activePointers.size===1){this.down={x:event.clientX,y:event.clientY,lon:this.lon,lat:this.lat};this.moved=false}
      else {this.moved=true;this.pinchDistance=this.distance();this.pinchZoom=this.zoom}
    });
    disc.addEventListener('pointermove',event=>{
      if(!this.activePointers.has(event.pointerId)){
        if(event.pointerType!=='touch'&&!this.focusMove){
          const p=this.localPoint(event.clientX,event.clientY);this.setHover(this.sample(p.x,p.y),p);
        }
        return;
      }
      this.activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(this.activePointers.size>1){
        if(this.pinchDistance>0)this.zoom=clamp(this.pinchZoom*this.distance()/this.pinchDistance,1,zooms.at(-1));
        this.updateButtons();this.setHover(null);this.requestDraw();return;
      }
      const dx=event.clientX-this.down.x,dy=event.clientY-this.down.y;
      if(!this.moved&&Math.hypot(dx,dy)<4)return;
      this.moved=true;disc.classList.add('dragging');
      if(this.hover)this.setHover(null);
      const scale=2.32/Math.max(1,this.size)/this.zoom;
      this.lon=wrap(this.down.lon-dx*scale/Math.max(.35,Math.cos(this.lat)));
      this.lat=clamp(this.down.lat+dy*scale,-Math.PI/2+.0001,Math.PI/2-.0001);this.requestDraw();
    });
    const release=(event,cancelled)=>{
      if(!this.activePointers.has(event.pointerId))return;
      this.activePointers.delete(event.pointerId);
      if(!cancelled&&!this.moved&&this.activePointers.size===0) this.pinCountry(this.countryAt(event.clientX,event.clientY));
      if(this.activePointers.size===1){
        const p=this.activePointers.values().next().value;
        this.down={x:p.x,y:p.y,lat:this.lat,lon:this.lon};this.moved=true;
      }
      if(!this.activePointers.size){disc.classList.remove('dragging');this.down=null;this.pinchDistance=0}
      if(disc.hasPointerCapture(event.pointerId))disc.releasePointerCapture(event.pointerId);
      this.requestDraw();
    };
    disc.addEventListener('pointerup',e=>release(e,false));disc.addEventListener('pointercancel',e=>release(e,true));
    disc.addEventListener('pointerleave',event=>{
      if(!this.activePointers.size&&!this.pin.contains(event.relatedTarget))this.setHover(null);
    });
    this.pinLabel.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&this.markerCountry)this.setHover(this.markerCountry)});
    this.pinLabel.addEventListener('pointerleave',e=>{if(!disc.contains(e.relatedTarget))this.setHover(null)});
    this.pinLabel.addEventListener('click',()=>this.pinCountry(this.markerCountry||this.defaultMarker));
    byId('zoomIn').addEventListener('click',()=>this.changeZoom(1));byId('zoomOut').addEventListener('click',()=>this.changeZoom(-1));
    byId('spin').addEventListener('click',()=>this.setSpin(!this.spinning));
    byId('resetView').addEventListener('click',()=>this.resetView());
    disc.addEventListener('wheel',e=>{
      if(!byId('explorerDialog').open&&!e.ctrlKey)return;
      e.preventDefault();if(!e.deltaY)return;
      if(!this.lastWheel||performance.now()-this.lastWheel>150){this.changeZoom(e.deltaY<0?1:-1);this.lastWheel=performance.now()}
    },{passive:false});
    disc.addEventListener('keydown',e=>{
      const step=12*rad/Math.sqrt(this.zoom);
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' ','Escape','+','=','-','Home'].includes(e.key))return;
      if(e.key==='Escape'&&!this.pinned&&!this.hover)return;
      e.preventDefault();e.stopPropagation();this.setSpin(false);this.focusMove=null;
      if(e.key.startsWith('Arrow')){this.setHover(null);this.clearSelection()}
      switch(e.key){
        case 'ArrowLeft':this.lon=wrap(this.lon-step);break;case 'ArrowRight':this.lon=wrap(this.lon+step);break;
        case 'ArrowUp':this.lat=clamp(this.lat+step,-Math.PI/2,Math.PI/2);break;case 'ArrowDown':this.lat=clamp(this.lat-step,-Math.PI/2,Math.PI/2);break;
        case 'Enter': case ' ': this.pinCountry(this.sample(0,0));break;
        case '+':case '=':this.changeZoom(1);break;case '-':this.changeZoom(-1);break;
        case 'Escape':this.clearSelection();break;
        case 'Home':this.resetView();break;
      }
      this.requestDraw();
    });
  }
  resetView() {
    this.setSpin(false);this.focusMove=null;this.lon=start.lon;this.lat=start.lat;this.zoom=1;this.updateButtons();this.clearSelection();
  }
  distance() {
    const [a,b]=this.activePointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;
  }
}
