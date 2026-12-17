// Meadow in warm side light. World coordinates are in units of 1/420 of the view height.
(() => {
  'use strict';
  const field=document.querySelector('.meadow');
  if(!field || !window.CanvasRenderingContext2D || !window.IntersectionObserver)return;
  const canvas=field.querySelector('canvas');
  let ctx=canvas.getContext('2d');
  if(!ctx)return;
  function surface(name,parent){
    const layer=document.createElement('canvas');
    layer.className=name;layer.setAttribute('aria-hidden','true');
    if(parent===field)field.insertBefore(layer,canvas);
    else parent.appendChild(layer);
    return layer;
  }
  const layers=[surface('meadow-back',field),surface('meadow-soft',field),canvas];
  const sky=surface('meadow-flight',document.body), flight=sky.getContext('2d');
  sky.hidden=true;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,PI,sqrt,exp}=Math, H=420, TAU=PI*2;
  let W=0,scale=1,randState,heads,grass,blooms,air,gust,next,t=0,frame=0,last=null,inView=false;
  const photo=field.querySelector('img');
  let wildflowers=[],pending=null,windOrigin=0,direction=1;
  const distance=(x,y)=>Math.hypot(x,y);
  function focusLayer(x,depth){
    const edge=Math.abs(2*x/W-1);
    const softness=depth+.88*edge**2;
    return softness<.46?2:softness<1?1:0;
  }
  function wobble(plant){
    if(plant.touch===undefined)return 0;
    const dt=t-plant.touch;
    return dt<1.4?plant.sign*sin(15*dt)*exp(-3.85*dt):0;
  }
  function rnd(){randState=(Math.imul(1664525,randState)+1013904223)>>>0;return randState/4294967296;}
  const range=(a,b)=>a+(b-a)*rnd(), clamp=x=>Math.min(Math.max(x,0),1);
  function line(c,x,y,u,v,width,color) {
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function oval(c,x,y,a,b,angle,color) {
    c.beginPath();c.ellipse(x,y,a,b,angle,0,TAU);c.fillStyle=color;c.fill();
  }
  function sprite(size,draw){
    const img=document.createElement('canvas');
    img.width=img.height=Math.ceil(size*2.5);
    const c=img.getContext('2d');
    c.scale(img.width/size,img.height/size);c.translate(size/2,size/2);
    c.lineCap='round';draw(c);return img;
  }
  // Angled bands of sunlight. Moving tips catch the light while roots stay shaded.
  function sunlight(x,y){
    const u=(x+(H-y)*.69)/W+.012*sin(.56*t);
    const beam=.45+.34*cos(19*u-.43*t)+.21*sin(39*u+.63*t);
    return clamp((.19+.66*exp(-7*(u-.32)**2)+.38*beam)*(.35+.65*beam));
  }
  const glint=sprite(28,c=>{
    const halo=c.createRadialGradient(0,0,0,0,0,14);
    halo.addColorStop(0,'#fffffc');halo.addColorStop(.08,'#fffddd');
    halo.addColorStop(.23,'#ffdf87a8');halo.addColorStop(.56,'#ffd25f39');
    halo.addColorStop(1,'#ffd25f00');c.fillStyle=halo;c.fillRect(-14,-14,28,28);
  });
  function gleam(x,y,r,power){
    if(power<.055)return;
    ctx.globalAlpha=clamp(power);
    ctx.drawImage(glint,x-r,y-r,2*r,2*r);
    ctx.globalAlpha=1;
  }
  // Tint only the botanical silhouette, preserving the gaps between leaves.
  function sunPatch(layer){
    const offset=W*.017*sin(.46*t)+layer*5;
    const wash=ctx.createLinearGradient(offset,H,offset+W*.68,H-W*.47);
    for(const [stop,color] of [[0,'#ffc14b05'],[.14,'#ffdf8045'],[.22,'#ffce514c'],
        [.34,'#ffe99b1a'],[.42,'#fff0a85e'],[.56,'#ffd36826'],[.73,'#ffe78505'],
        [.86,'#ffcb532b'],[1,'#ffa23505']])wash.addColorStop(stop,color);
    ctx.save();ctx.globalCompositeOperation='source-atop';
    ctx.globalAlpha=layer===2?.78:1;ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);
    ctx.restore();
  }
  // The radiating parachute is perpendicular to the beak. z is the foreshortening
  // of its ring; the individual bristles also turn towards the light.
  function seed(c,x,y,a,z,len,hairs,alpha){
    const px=cos(a),py=sin(a),k=sqrt(1-z*z),l=len*k;
    const u=x+px*l*.79,v=y+py*l*.79;
    c.globalAlpha=alpha;
    const flying=hairs>28;
    line(c,x,y,u,v,flying?.68:.49,flying?'#997e58':'#977958bc');
    oval(c,x+px*l*.085,y+py*l*.085,Math.max(.42,l*.091),.54,a,'#70471f');
    line(c,x,y-.24,x+px*l*.154,y+py*l*.154,.29,'#d89e4c');
    c.beginPath();
    for(let j=0;j<hairs;j++){
      const angle=j*TAU/hairs+.19*sin(j*4+a),r=len*(.283+.068*sin(j*27+a*7));
      const spread=cos(angle)*r, axial=sin(angle)*z*r;
      const b=px*axial-py*spread,d=py*axial+px*spread;
      c.moveTo(u,v);
      const curl=.114+.065*sin(11*j+a);
      c.quadraticCurveTo(u+b*.52+px*l*.056,v+d*.52+py*l*.056,u+b+px*l*curl,v+d+py*l*curl);
    }
    // Fine shaded fibres on the far side keep the white silk legible against paper.
    c.lineWidth=flying?(W<925?.66:.54):.3;c.strokeStyle=flying?'#7d705c':z<0?'#968366':sin(a)>.1?'#b5a084':'#bfab90';c.stroke();
    c.save();c.translate(-.42,-.6);c.strokeStyle=flying?'#ffefbf':'#fffdf6';c.lineWidth=flying?.42:.31;c.stroke();c.restore();
    c.globalAlpha=1;
  }
  function makeHead(x,y,r,lean,count){
    const seeds=[];
    // Equal-area spiral on the receptacle with a small opening around the peduncle.
    for(let j=0;j<count;j++){
      const z=(j+.5)*2/count-1,dir=j*2.399963+range(-.11,.11);
      const k=sqrt(1-z*z),dx=k*cos(dir),dy=k*sin(dir);
      if(dy>.94 || (dx<-.53 && dy>.28 && sin(j*4.1)>.15))continue;
      const dome=1+.046*sin(dir*5+x)+.032*cos(dir*3-y);
      seeds.push({dx,dy,z,dir,len:range(.76,.96)*r*dome,gone:false});
    }
    return {x,y,r,lean,seeds,phase:rnd()*TAU,dirty:true,layer:2};
  }
  function puff(h){
    const R=h.r;
    h.texture=sprite(R*2.6,c=>{
      const radial=c.createRadialGradient(-R*.23,-R*.38,0,0,0,R*1.12);
      radial.addColorStop(0,'#aa8f663b');radial.addColorStop(.57,'#b9a37621');radial.addColorStop(1,'#fffdeb00');
      oval(c,0,0,R*1.15,R*1.15,0,radial);
      for(const s of h.seeds){
        if(s.gone)continue;
        if(s.z<0)seed(c,s.dx*R*.15,s.dy*R*.15,s.dir,s.z,s.len,19,.46);
      }
      const core=c.createRadialGradient(-R*.05,-R*.06,0,0,0,R*.24);
      core.addColorStop(0,'#ddc78c');core.addColorStop(.64,'#9f7933');core.addColorStop(1,'#564127');
      oval(c,0,0,R*.19,R*.197,0,core);
      for(const s of h.seeds){
        if(s.z<0)continue;
        if(s.gone)oval(c,s.dx*R*.16,s.dy*R*.16,.6,.6,0,'#7f5422');
        else seed(c,s.dx*R*.148,s.dy*R*.148,s.dir,s.z,s.len,24,.72-.20*s.dy-.15*s.dx);
      }
      const rim=c.createLinearGradient(-.66*R,-.68*R,.6*R,.65*R);
      rim.addColorStop(0,'#ffffeccf');rim.addColorStop(.23,'#ffde895c');
      rim.addColorStop(.5,'#f1b33c09');rim.addColorStop(1,'#88501d29');
      c.globalCompositeOperation='source-atop';c.fillStyle=rim;c.fillRect(-R*1.2,-R*1.2,R*2.4,R*2.4);
    });
    h.dirty=false;
  }
  function daisy(radius,tilt){
    const petals=Math.floor(range(15,24));
    return sprite(50,c=>{
      // Narrower and warmer far petals, uneven, cupped tips.
      for(let i=0;i<petals;i++){
        const a=(i+rnd()*.24)*TAU/petals;
        const d=range(.87,1.06)*radius,b=range(1.55,2.35)*radius/19;
        const x=cos(a)*d,y=sin(a)*d*tilt-range(.8,4);
        const edge=c.createLinearGradient(0,0,x,y);
        edge.addColorStop(0,'#a9873d');edge.addColorStop(.42,'#e7d4a3');
        const lit=cos(a)+sin(a)<0;
        edge.addColorStop(.8,lit?'#fff8cc':'#f2dfb9');edge.addColorStop(1,lit?'#fffef5':'#c8ad85');
        c.beginPath();c.moveTo(0,0);
        c.quadraticCurveTo(x*.7-sin(a)*b*1.45,y*.75+cos(a)*b*1.4,x-sin(a)*b,y+cos(a)*b);
        c.quadraticCurveTo(x*1.09,y*1.08,x+sin(a)*b,y-cos(a)*b);
        c.quadraticCurveTo(x*.65+sin(a)*b*1.65,y*.63-cos(a)*b*1.35,0,0);c.fillStyle=edge;c.fill();
        line(c,x*.32,y*.32,x*.94,y*.93,.35,'#fff8e6b3');
      }
      const r=radius*.34;
      oval(c,0,-1,r,r*.76,0,'#b86d0d');
      for(let i=0;i<136;i++){
        const a=i*2.4,l=r*sqrt(i/136),x=cos(a)*l,y=sin(a)*l*.72;
        oval(c,x,y-1,.48,.69,a,x*.4+y+range(-1.2,1.2)<-1?'#ffe165':y>2?'#bf7507':'#f5ad0e');
      }
    });
  }
  function reset(){
    randState=746;heads=[];grass=[];blooms=[];air??=[];pending=null;gust=-20;next=t+1.25;
    const narrow=W<925;
    heads.push(makeHead(W*(narrow?.296:.275),H*(narrow?.429:.435),narrow?47:44,-33,156));
    if(!narrow)heads.push(makeHead(W*.69,H*.556,32,19,140));
    for(const [x,y,r] of (narrow?[[.619,263,19],[.68,317,12]]:[[.158,293,15],[.393,247,22],[.421,290,14],[.843,292,15]])){
      blooms.push({x:W*x,y,lean:range(-46,42),phase:rnd()*TAU,r,img:daisy(r,range(.43,.79)),layer:focusLayer(W*x,r<15?.65:0)});
    }
    // Arched, tapering grass blades grow in bunches, with different stiffness per shoot.
    for(let i=0;i<=W/18;i++){
      const root=i*18+range(-12,12);
      const height=range(37,106)*(1+.29*cos(root*.021)+.21*sin(root*.054));
      for(let j=0;j<5;j++){
        const green=Math.floor(range(88,169));
        const h=height*range(.52,1.19),w=range(.65,3.9);
        const shade=ctx.createLinearGradient(0,H,0,H-h);
        shade.addColorStop(0,'#4b542f');
        shade.addColorStop(.56,'rgb('+Math.floor(green*range(.73,.99))+','+green+','+Math.floor(green*.46)+')');
        shade.addColorStop(1,j%3===0?'#b19a4f':'#9da554');
        grass.push({x:root+range(-9,9),h,w,layer:focusLayer(root,[1.05,.55,.05,.32,.12][j]),
          lean:range(-.75,.75)*height,phase:rnd()*TAU,bend:range(-15,15),floret:j===0&&i%6===1,
          ink:shade});
      }
    }
  }
  // Wind front travels across the patch. Elastic stems lag behind their tips.
  function wind(x,phase=0){
    const d=t-gust-.65*Math.abs(x-windOrigin)/W;
    return .09*sin(t*1.57-x*.012+phase)+.055*sin(t*2.68+phase)+
      direction*(exp(-3.6*(d-.72)**2)*(.96+.09*sin(x*.029+phase))-.12*exp(-5*(d-1.73)**2));
  }
  // Isolated stems share a transparent atlas. Each clump rocks about its roots.
  function prepareSprigs(){
    wildflowers=[];
    if(!photo.naturalWidth||!W)return;
    const sw=photo.naturalWidth/3,sh=photo.naturalHeight;
    const groups=W<925
      ? [[0,.128,153,.61],[1,.483,148,.49],[2,.874,189,.487]]
      : [[0,.092,192,.61],[1,.212,136,.49],[1,.575,162,.49],[0,.773,135,.61],[2,.911,209,.487]];
    for(const [part,place,height,joint] of groups){
      const img=document.createElement('canvas');
      img.height=Math.ceil(height*2);
      img.width=Math.ceil(img.height*sw/sh);
      const c=img.getContext('2d');
      c.imageSmoothingQuality='high';
      c.drawImage(photo,part*sw,0,sw,sh,0,0,img.width,img.height);
      wildflowers.push({img,x:place*W,w:height*sw/sh,h:height,joint,flip:place===.773||place===.212,
        layer:focusLayer(place*W,height<150?.65:.15)});
    }
  }
  function swayFlowers(layer){
    for(const f of wildflowers){
      if(f.layer!==layer)continue;
      const sway=wind(f.x,f.h*.065);
      ctx.save();ctx.translate(f.x,H+10);
      const angle=sway*(.05+f.h*.00023)+wobble(f)*.14;
      ctx.rotate(angle);
      f.tip=f.x+sin(angle)*f.h;
      if(f.flip)ctx.scale(-1,1);
      ctx.drawImage(f.img,-f.w*f.joint,-f.h,f.w,f.h);ctx.restore();
    }
  }
  function position(h) {
    const hgt=H-h.y,dx=hgt*(.128*wind(h.x,h.phase)+.13*wobble(h)),rise=(dx*dx+2*h.lean*dx)/2/hgt;
    return {x:h.x+dx,y:h.y+rise,a:Math.atan((h.lean*.68+dx*1.6)/hgt)};
  }
  function stalk(h,p,r){
    const x=h.x-h.lean;
    ctx.beginPath();ctx.moveTo(x,H+2);
    ctx.quadraticCurveTo(x+h.lean*.34,H-(H-h.y)*.56,p.x,p.y);
    const paint=ctx.createLinearGradient(0,p.y,0,H);
    paint.addColorStop(0,'#85723c');paint.addColorStop(.12,'#babc4c');
    paint.addColorStop(.68,'#788c25');paint.addColorStop(1,'#394c13');
    ctx.lineWidth=r;ctx.strokeStyle=paint;ctx.stroke();
    ctx.save();ctx.translate(-r*.35,0);ctx.lineWidth=r*.32;ctx.strokeStyle='#fff1a5';
    ctx.globalAlpha=.48+.5*sunlight(p.x,p.y);ctx.stroke();ctx.globalAlpha=1;
    ctx.translate(r*.7,0);ctx.lineWidth=r*.31;ctx.strokeStyle='#452c0c55';ctx.stroke();ctx.restore();
  }
  function blade(g){
    const d=(wind(g.x,g.phase)*.168+wobble(g)*.26)*g.h;
    const x=g.x+g.lean+d,y=H-g.h+(g.lean*d+d*d*.5)/g.h*.7;
    const a=g.x+g.lean*(.32+.17*cos(g.phase))+g.bend+d*.12;
    const b=H-g.h*(.83+.26*sin(g.phase));
    g.tipX=x;g.tipY=y;g.midX=a;g.midY=b;
    ctx.beginPath();ctx.moveTo(g.x-g.w*.48,H);ctx.quadraticCurveTo(a-g.w*.7,b,x,y);
    ctx.quadraticCurveTo(a+g.w*.68,b,g.x+g.w*.5,H);ctx.fillStyle=g.ink;ctx.fill();
    ctx.beginPath();ctx.moveTo(g.x,H);ctx.quadraticCurveTo(a-g.w*.45,b,x,y);
    const light=sunlight(x,y);
    ctx.strokeStyle='#fff1a6';ctx.globalAlpha=.3+.65*light;ctx.lineWidth=.42+.52*light;ctx.stroke();ctx.globalAlpha=1;
    if(g.w>1.7&&g.phase<2.25){
      const u=.68+.22*sin(g.phase*4),v=1-u;
      const reflection=Math.max(0,cos(g.phase*8+.71*t+4*d/g.h))**6;
      gleam(v*v*g.x+2*u*v*(a-g.w*.45)+u*u*x,v*v*H+2*u*v*b+u*u*y,
        6+g.w*2.6,light*reflection*1.45);
    }
    if(!g.floret)return;
    const angle=Math.atan2(y-b,x-a);
    for(let j=0;j<9;j++){
      const f=j/9,u=x-(x-a)*f*.62,v=y-(y-b)*f*.62;
      const tilt=angle+(j%2?-1:1)*(.25+.45*f);
      oval(ctx,u,v,2.65,.95,tilt,'#ceaa54');line(ctx,u,v,u+cos(tilt)*7,v+sin(tilt)*7,.42,'#ffed9d');
      oval(ctx,u-.45,v-.55,1.85,.45,tilt,'#fff9c1');
    }
  }
  // Hit testing uses the positions from the last draw, including the wind bend.
  function locate(x,y){
    const pad=clamp(14*H/field.clientHeight/32)*32;
    let best=Infinity,hit=null;
    function check(plant,d){
      if(d<pad && d<best){hit=plant;best=d;}
    }
    for(const h of [...heads,...blooms]){
      const p=position(h);
      check(h,distance(x-p.x,y-p.y)-h.r);
      const u=clamp((H-y)/(H-p.y));
      if(y>p.y)check(h,Math.abs(x-(h.x-h.lean+(p.x-h.x+h.lean)*u*u+h.lean*.68*u*(1-u)))+2);
    }
    if(best<=0)return hit;
    for(const f of wildflowers){
      const u=(H+10-y)/f.h;
      if(u<0||u>1.08)continue;
      const axis=f.x+u*(f.tip-f.x);
      const offset=(f.flip?-1:1)*(x-axis)/f.w+f.joint;
      if(offset>.055 && offset<.94)check(f,Math.abs(offset-.5)*16+Math.max(0,1-u)*7);
    }
    for(const g of grass){
      if(y<g.tipY-pad)continue;
      for(let j=1;j<=8;j++){
        const u=j/8,v=1-u;
        const bx=v*v*g.x+2*u*v*g.midX+u*u*g.tipX;
        const by=v*v*H+2*u*v*g.midY+u*u*g.tipY;
        check(g,distance(bx-x,by-y));
      }
    }
    return hit;
  }
  function pointer(event){
    if(!W||!inView||!enabled())return;
    const rect=field.getBoundingClientRect();
    return locate((event.clientX-rect.left)*W/rect.width,(event.clientY-rect.top)*H/rect.height);
  }
  function touch(plant){
    if(!plant||!inView||!enabled())return;
    const sign=plant.x>W*.56?-1:1;
    plant.touch=t;plant.sign=sign;
    if(plant.tipX!==undefined){
      for(const g of grass)if(Math.abs(g.x-plant.x)<17){g.touch=t;g.sign=sign;}
    }
    const head=heads.reduce((near,h)=>Math.abs(h.x-plant.x)<Math.abs(near.x-plant.x)?h:near);
    pending={time:t+.32,origin:plant.x,head,sign,rect:field.getBoundingClientRect()};
    next=t+10;
    sync();
  }
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType!=='touch')canvas.style.cursor=pointer(e)?'pointer':'default';
  });
  canvas.addEventListener('click',e=>touch(e.detail===0&&!e.clientX&&!e.clientY?heads?.[0]:pointer(e)));
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)touch(heads?.[0]);}
  });

  // Launch in viewport coordinates once. A scroll must not drag airborne seeds
  // along with their former stem or clip them to the footer.
  function release(h,p,rect){
    for(const s of h.seeds){
      if(s.gone||!(s.when<=t))continue;
      s.gone=true;s.when=undefined;h.dirty=true;
      const a=s.dir+p.a,l=s.len*.64*sqrt(1-s.z*s.z);
      const depth=range(-1,1),unit=rect.height/H;
      const x=rect.left+(p.x+cos(a)*l)*unit;
      const y=rect.top+(p.y+sin(a)*l)*unit;
      const side=s.side;
      const spread=rnd()<.26?-side:side;
      air.push({x,y,a,z:s.z,start:t,depth,
        len:Math.max(17,s.len*unit),phase:rnd()*TAU,
        dx:spread*range(.17,.75)*window.innerWidth,
        rise:Math.max(260,window.innerHeight)*range(.61,1.15),
        speed:range(7,12),rate:range(1.4,3.7),pitch:range(-.8,.72),roll:range(-.65,.65)});
    }
    if(air.length>36)air.splice(0,air.length-36);
  }
  function scatter(tap){
    gust=t;next=t+range(9,14);
    const h=tap?.head||heads[t<3?0:Math.floor(rnd()*heads.length)];
    windOrigin=tap?.origin??0;
    direction=tap?.sign??1;
    h.launch=tap?.rect||field.getBoundingClientRect();
    // Slowly restore the downwind side between gusts, so subsequent taps work.
    const available=h.seeds.filter(s=>!s.gone && s.when===undefined && s.dy<.74);
    const center=direction>0?range(-1.18,-.21):range(-2.92,-2);
    for(const s of available)s.rank=cos(s.dir-center)*sqrt(1-s.z*s.z)+range(-.04,.04);
    available.sort((a,b)=>b.rank-a.rank);
    const size=Math.min(tap?12:6,available.length);
    for(let i=0;i<size;i++){
      const s=available[i];
      s.when=t+.55*Math.abs(h.x-windOrigin)/W+range(.18,.47)+i*.064;
      s.side=direction;
      s.restore=s.when+range(7,13);
    }
  }
  function updateSeeds(){
    if(pending && t>=pending.time){scatter(pending);pending=null;}
    if(inView && t>=next)scatter();
    const rect=inView?field.getBoundingClientRect():null;
    for(const h of heads){
      for(const s of h.seeds){
        if(s.gone && t>=s.restore){s.gone=false;h.dirty=true;}
      }
      if(h.launch)release(h,position(h),rect||h.launch);
    }
  }
  function drifting(){
    air=air.filter(s=>t-s.start<s.speed);
    if(!air.length){
      if(!sky.hidden){sky.hidden=true;sky.width=sky.height=1;}
      return;
    }
    const ratio=Math.min(window.devicePixelRatio||1,1.5,2400/window.innerWidth);
    const width=Math.round(innerWidth*ratio),height=Math.round(innerHeight*ratio);
    if(sky.width!==width || sky.height!==height){sky.width=width;sky.height=height;}
    sky.hidden=false;
    flight.setTransform(ratio,0,0,ratio,0,0);
    flight.clearRect(0,0,innerWidth,innerHeight);
    for(const s of air){
      const dt=t-s.start,q=1-exp(-1.7*dt),k=dt*s.rate+s.phase;
      const u=dt/s.speed;
      const x=s.x+s.dx*(1-(1-u)**1.55)+q*(22*sin(k*.61)+34*sin(k*.29));
      const y=s.y-s.rise*(.8*u+.2*q)+q*(16*sin(k)+21*cos(k*.46));
      const upright=-PI*.51+s.pitch;
      const angle=s.a+Math.atan2(sin(upright-s.a),cos(upright-s.a))*q+q*(.46*sin(k)-.39*cos(k*.76));
      const z=s.z*(1-q)+q*(s.roll*.73+.44*sin(k*.91));
      const r=s.len*(1+(.39*s.depth-.04)*q);
      if(x< -r||x>innerWidth+r||y< -r||y>innerHeight+r)continue;
      const l=r*.52*sqrt(1-z*z);
      const alpha=clamp((1-u)*5)*(1-q*(.08+Math.abs(s.depth)*.36));
      const blur=q*Math.max(0,Math.abs(s.depth)*1.9-.95);
      flight.save();
      if(blur>.21)flight.filter='blur('+blur*ratio+'px)';
      seed(flight,x-l*cos(angle),y-l*sin(angle),angle,z,r,31,alpha);
      flight.restore();
    }
  }
  function paint(){
    for(let layer=0;layer<layers.length;layer++){
      ctx=layers[layer].getContext('2d');
      ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,W,H);
      swayFlowers(layer);
      for(const h of heads){
        if(h.layer!==layer)continue;
        const p=position(h);stalk(h,p,h.r*.112);
        if(h.dirty)puff(h);
        const light=sunlight(p.x,p.y);
        gleam(p.x-h.r*.54,p.y-h.r*.6,2.3*h.r,.5*light);
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);
        ctx.drawImage(h.texture,-h.r*1.3,-h.r*1.3,h.r*2.6,h.r*2.6);ctx.restore();
        gleam(p.x-h.r*.69,p.y-h.r*.52,h.r*.55,light*(.57+.27*sin(t*1.4+p.a*4)));
      }
      for(const b of blooms){
        if(b.layer!==layer)continue;
        const p=position(b);stalk(b,p,1.7);
        ctx.save();ctx.translate(p.x,p.y);
        ctx.rotate(p.a+.13*sin(b.phase)+.05*wind(b.x,b.phase));ctx.drawImage(b.img,-25,-25,50,50);ctx.restore();
        gleam(p.x-b.r*.43,p.y-b.r*.41,b.r*1.26,sunlight(p.x,p.y)*.84);
      }
      for(const g of grass)if(g.layer===layer)blade(g);
      sunPatch(layer);
    }
  }
  function resize(){
    const width=field.clientWidth,height=field.clientHeight;
    if(!height||!width)return;
    const factor=Math.min(2,Math.max(1.5,window.devicePixelRatio||1),3600/width);
    if(canvas.width===Math.round(width*factor)&&canvas.height===Math.round(height*factor)&&W)return;
    for(const layer of layers){
      layer.width=Math.round(width*factor);layer.height=Math.round(height*factor);
    }
    scale=canvas.height/H;W=canvas.width/scale;
    prepareSprigs();reset();paint();
  }
  function enabled(){
    const b=document.body.classList;
    return !document.hidden && !motion.matches && !document.querySelector('dialog[open]') &&
      (!b.contains('has-home-scenery') || b.contains('home-scenery-running')) &&
      (!b.contains('has-vertical-scenery') || b.contains('vertical-scenery-running'));
  }
  function active(){
    return W && (inView || pending || air.length || heads.some(h=>h.seeds.some(s=>s.when!==undefined)));
  }
  function tick(now){
    frame=0;
    if(!active()||!enabled()){last=null;return;}
    if(last===null || now-last>=31){
      if(last!==null)t+=Math.min(.075,(now-last)/1000);
      last=now;
      updateSeeds();
      if(inView)paint();
      drifting();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    if(inView)resize();
    const on=enabled();
    canvas.setAttribute('aria-disabled',String(!on));
    canvas.tabIndex=on?0:-1;
    if(active()&&on){if(!frame)frame=requestAnimationFrame(tick);}
    else {cancelAnimationFrame(frame);frame=0;last=null;sky.hidden=true;}
  }
  photo.addEventListener('load',()=>{if(W){prepareSprigs();paint();}});
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    sync();
  }).observe(field);
  if(window.ResizeObserver)new ResizeObserver(()=>{if(inView)resize();}).observe(field);
  else window.addEventListener('resize',sync);
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
  const observer=new MutationObserver(sync);
  observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  observer.observe(document.documentElement,{attributes:true,subtree:true,attributeFilter:['open']});
})();
