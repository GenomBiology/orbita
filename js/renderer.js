const TAU=Math.PI*2;
const vertexSource='attribute vec2 position; varying vec2 plane; void main(){plane=position;gl_Position=vec4(position,0.,1.);}';
const fragmentSource=[
  'precision highp float; varying vec2 plane;',
  'uniform sampler2D earthMap; uniform sampler2D idMap; uniform sampler2D lineMap;',
  'uniform float lon0, sinLat, cosLat, zoom, selected;',
  'void main(){',
  ' float d=dot(plane,plane); if(d>1.) discard;',
  ' vec2 p=plane/zoom; float z=sqrt(max(0.,1.-dot(p,p)));',
  ' float lat=asin(clamp(p.y*cosLat+z*sinLat,-1.,1.));',
  ' float lon=lon0+atan(p.x,z*cosLat-p.y*sinLat);',
  ' vec2 uv=vec2(fract(lon/6.28318530718+.5),clamp(.5-lat/3.14159265359,0.,1.));',
  ' vec3 col=texture2D(earthMap,uv).rgb;',
  ' float line=texture2D(lineMap,uv).a;',
  ' col=mix(col,vec3(.76,.87,.85),line*min(.51,.28+.075*zoom));',
  ' vec2 id=floor(texture2D(idMap,uv).rg*255.+.5);',
  ' if(selected>.5 && abs(id.x+id.y*256.-selected)<.5)col=mix(col,vec3(.42,.91,.73),.38);',
  ' float sun=dot(vec3(p,z),vec3(-.53,.38,.755));',
  ' float light=.21+.94*pow(max(0.,(sun+.21)/1.21),.72);',
  ' float rim=pow(1.-z,3.65)*clamp(.76-p.x*.25+p.y*.14,.28,1.);',
  ' gl_FragColor=vec4(col*light*vec3(1.,1.025,1.055)+rim*vec3(.20,.46,.74),1.);',
  '}'
].join('\n');

export function loadImage(url) {
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error('Nie udało się wczytać obrazu '+url));
    image.src=url;
  });
}
function raster(image,width=image.naturalWidth,height=image.naturalHeight) {
  const target=document.createElement('canvas');
  target.width=width;target.height=height;
  const ctx=target.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,width,height);
  const buffer=ctx.getImageData(0,0,width,height).data;
  target.width=1;target.height=1;
  return buffer;
}
export function readCountryIds(image) {
  const bytes=raster(image), codes=new Uint16Array(image.naturalWidth*image.naturalHeight);
  for(let px=0,i=0;px<codes.length;px++,i+=4) codes[px]=bytes[i]+bytes[i+1]*256;
  return {codes,width:image.naturalWidth,height:image.naturalHeight};
}
function compile(gl,type,source) {
  const shader=gl.createShader(type);
  gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
  return shader;
}
function makeWebGL(canvas,images) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl) return null;
  const program=gl.createProgram();
  gl.attachShader(program,compile(gl,gl.VERTEX_SHADER,vertexSource));
  gl.attachShader(program,compile(gl,gl.FRAGMENT_SHADER,fragmentSource));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const vertices=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  if(images.some(img=>img.naturalWidth>limit||img.naturalHeight>limit)) throw Error('Rozmiar tekstury');
  ['earthMap','idMap','lineMap'].forEach((name,index)=>{
    const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+index);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,index===1?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,index===1?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[index]);
    gl.uniform1i(gl.getUniformLocation(program,name),index);
  });
  const u={};for(const key of ['lon0','sinLat','cosLat','zoom','selected'])u[key]=gl.getUniformLocation(program,key);
  return (view,size)=>{
    const n=Math.max(2,Math.round(size*Math.min(window.devicePixelRatio||1,2)));
    if(canvas.width!==n||canvas.height!==n){canvas.width=n;canvas.height=n}
    gl.viewport(0,0,n,n);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(u.lon0,view.lon);gl.uniform1f(u.sinLat,Math.sin(view.lat));gl.uniform1f(u.cosLat,Math.cos(view.lat));
    gl.uniform1f(u.zoom,view.zoom);gl.uniform1f(u.selected,view.selected);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  };
}
function makeCanvasRenderer(canvas,images,idAtlas) {
  const ctx=canvas.getContext('2d',{alpha:true});
  const w=Math.min((navigator.deviceMemory||4)>=4?4096:2048,images[0].naturalWidth),h=w/2;
  const tex=raster(images[0],w,h),borders=raster(images[2],w,h);
  for(let i=0;i<tex.length;i+=4){
    const t=borders[i+3]/255*.35;
    tex[i]+=(194-tex[i])*t;tex[i+1]+=(222-tex[i+1])*t;tex[i+2]+=(217-tex[i+2])*t;
  }
  let previousN=0,previousZoom=0,xx,yy,zz,lighting,rim,pixels;
  function geometry(n,zoom){
    previousN=n;previousZoom=zoom;canvas.width=n;canvas.height=n;
    pixels=ctx.createImageData(n,n);
    xx=new Float32Array(n*n);yy=new Float32Array(n*n);zz=new Float32Array(n*n);lighting=new Float32Array(n*n);rim=new Float32Array(n*n);
    for(let row=0,i=0;row<n;row++)for(let col=0;col<n;col++,i++){
      const sx=(col+.5-n/2)/(n/2),sy=(n/2-row-.5)/(n/2);
      if(sx*sx+sy*sy>1){zz[i]=-1;continue}
      const x=sx/zoom,y=sy/zoom,z=Math.sqrt(Math.max(0,1-x*x-y*y));xx[i]=x;yy[i]=y;zz[i]=z;
      lighting[i]=.21+.94*Math.pow(Math.max(0,(-.53*x+.38*y+.755*z+.21)/1.21),.72);
      rim[i]=255*Math.pow(1-z,3.65)*Math.min(1,Math.max(.28,.76-x*.25+y*.14));
      pixels.data[i*4+3]=255;
    }
  }
  return (view,size)=>{
    const n=Math.max(2,Math.min(view.moving?365:690,Math.round(size*Math.min(1.4,devicePixelRatio||1))));
    if(n!==previousN||previousZoom!==view.zoom)geometry(n,view.zoom);
    const s=Math.sin(view.lat),c=Math.cos(view.lat),out=pixels.data;
    for(let i=0,k=0;i<n*n;i++,k+=4){
      const z=zz[i];if(z<0)continue;
      const lat=Math.asin(Math.max(-1,Math.min(1,yy[i]*c+z*s)));
      const lon=view.lon+Math.atan2(xx[i],z*c-yy[i]*s);
      let u=lon/TAU+.5;u-=Math.floor(u);const v=Math.min(.9999999,Math.max(0,.5-lat/Math.PI));
      const fx=u*w,fy=v*h,x0=fx|0,y0=fy|0;
      const j=(y0*w+x0)*4;
      let red=tex[j],green=tex[j+1],blue=tex[j+2];
      if(view.zoom>1.3){
        const x1=(x0+1)%w,y1=Math.min(y0+1,h-1);
        const j1=(y0*w+x1)*4,j2=(y1*w+x0)*4,j3=(y1*w+x1)*4;
        const ax=fx-x0,ay=fy-y0,a=(1-ax)*(1-ay),b=ax*(1-ay),c0=(1-ax)*ay,d=ax*ay;
        red=a*red+b*tex[j1]+c0*tex[j2]+d*tex[j3];
        green=a*green+b*tex[j1+1]+c0*tex[j2+1]+d*tex[j3+1];
        blue=a*blue+b*tex[j1+2]+c0*tex[j2+2]+d*tex[j3+2];
      }
      if(view.selected&&idAtlas.codes[(v*idAtlas.height|0)*idAtlas.width+(u*idAtlas.width|0)]===view.selected){
        red=.62*red+.38*107;green=.62*green+.38*232;blue=.62*blue+.38*186;
      }
      out[k]=red*lighting[i]+rim[i]*.20;out[k+1]=green*lighting[i]*1.025+rim[i]*.46;out[k+2]=blue*lighting[i]*1.055+rim[i]*.74;
    }
    ctx.putImageData(pixels,0,0);
  };
}
export function makeEarthRenderer(canvas,images,ids,onReset) {
  function fallback() {
    const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
    return makeCanvasRenderer(canvas,images,ids);
  }
  let draw;
  try {draw=makeWebGL(canvas,images)} catch {draw=null}
  if(!draw)draw=fallback();
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();draw=fallback();onReset();
  },{once:true});
  return (view,size)=>{draw(view,size);canvas.classList.add('ready')};
}
