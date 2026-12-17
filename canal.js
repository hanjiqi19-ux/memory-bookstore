// Motion layers for the entry window. Coordinates are in a 800 × 640 opening.
(() => {
  'use strict';
  const {sin,cos,PI,pow}=Math, tau=PI*2;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(x){x=clamp(x);return x*x*(3-2*x);}
  const mix=(a,b,k)=>a+(b-a)*k;
  function oval(c,x,y,w,h,color,a=0){
    c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fillStyle=color;c.fill();
  }
  function line(c,color,width,...p){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function wash(c,x,y,X,Y,...colors){
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  }
  // Project shoulder, elbow, wrist and individual trailing feathers to the image plane.
  function wing(c,side,phase,extension,braking){
    const lift=sin(phase), flex=cos(phase);
    const wrist=sin(phase-.58), tips=sin(phase-.99);
    const f=extension, near=side===1;
    const depth=side*(.32+.37*braking);
    const ex=mix(-14,-5-8*flex+12*depth,f), ey=mix(-4,-17*lift-3+4*side,f);
    const wx=mix(-24,5+23*depth-9*flex,f), wy=mix(0,ey-20*wrist+4*side,f);
    const tx=mix(-40,wx-18+depth*22-8*flex,f), ty=mix(6,wy-22*tips+side*4,f);
    c.save();c.globalAlpha*=near?1:.86;
    c.beginPath();c.moveTo(5,-5);c.lineTo(ex,ey);c.lineTo(wx,wy);c.lineTo(tx,ty);
    c.lineTo(-23,5);c.lineTo(-7,6);c.closePath();c.fillStyle=near?'#624833':'#49382c';c.fill();
    for(let i=0;i<10;i++){
      const u=i/9;
      const rootX=mix(wx,ex,u),rootY=mix(wy,ey,u);
      const x=mix(tx,-25,u)-f*sin(PI*u)*(9+braking*7);
      const y=mix(ty,7,u)+sin(PI*u)*(f*(-12*tips+3*side)+2);
      const length=Math.hypot(y-rootY,x-rootX);
      const angle=Math.atan2(y-rootY,x-rootX);
      c.save();c.translate(rootX,rootY);c.rotate(angle);
      const width=2.5+f*1.65;
      oval(c,length*.44,0,length*.57,width,near?'#af906b':'#645344');
      oval(c,length*.42,-.36,length*.56,width*.85,near?(i%2?'#483933':'#544335'):'#382e29');
      line(c,'#dfb88d85',.48,0,0,length*.91,0);
      c.restore();
    }
    oval(c,(5+ex)*.5,(ey-4)*.5,Math.hypot(ex-5,ey+4)*.57+4,6.8,near?'#936642':'#594531',Math.atan2(ey+4,ex-5));
    if(near){
      for(let i=0;i<7;i++){
        const u=i/7,x=mix(2,ex,u),y=mix(-4,ey,u);
        oval(c,x-3,y+.5,6,2.7,i%2?'#553821':'#bd8d58',-.18+lift*f*.56);
      }
      line(c,'#ebd8af',2,ex-4,ey+4,mix(ex,wx,.55)-3,mix(ey,wy,.55)+4);
    }
    c.restore();
  }
  function sparrow(c,t){
    if(t<0||t>3.62)return;
    // Glide in from the right, flare, hop, look around, launch.
    const arrival=clamp(t/1.25), launch=clamp((t-2.84)/.78);
    const hop=clamp((t-1.82)/.23), jump=4*hop*(1-hop);
    const legs=smooth((t-.96)/.23)*(1-smooth(launch*5));
    const extension=1-smooth((t-1.16)/.21)+smooth((t-2.76)/.17);
    const flare=smooth((t-.68)/.45)*(1-smooth((t-1.24)/.18));
    const push=Math.exp(-pow((t-2.79)/.065,2));
    const bounce=Math.exp(-pow((t-1.288)/.045,2))+.5*Math.exp(-pow((t-2.068)/.04,2));
    const phase=t*tau*9.7+sin(4*t)*1.66;
    const scale=.18+1.37*smooth(arrival*.96+.04)+launch*.7;
    const x=876-404*(1-pow(1-arrival,1.46))-38*smooth(hop)-560*pow(launch,1.34);
    const base=637, height=27-6*bounce-6*push;
    const y=base-height*scale-(1-arrival)*(325+116*sin(arrival*PI))-jump*23-460*launch
        +extension*(sin(phase)*2+sin(13*t)*6)*(1-legs);
    const bank=-.25+.56*smooth((t-.68)/.46)-.29*smooth((t-1.2)/.18)+.47*smooth(launch*4);
    if(legs>.01){
      c.save();c.globalAlpha=.4*legs*(1-jump*.7);
      oval(c,x+10,base,53,3.6,'#241400');c.restore();
    }
    c.save();c.translate(x,y);c.scale(-scale,scale);c.lineCap='round';
    // Legs extend before contact and flex to absorb the landing.
    if(legs>.02)for(const side of [-1,1]){
      const px=side*5,py=height*legs;
      line(c,side<0?'#513527':'#885334',1.75,px+1,5,px-4,py*.59,px,py);
      line(c,'#422e23',1.05,px-4,py,px,py-.7,px+5,py,px+6,py+1.3);
    }
    c.rotate(-bank);
    wing(c,-1,phase,extension,flare);
    c.save();c.translate(-16,2);c.rotate(-.04-.38*flare+.075*sin(t*9));
    for(let i=-2;i<=2;i++){
      c.save();c.rotate(i*(.049+.085*flare));
      oval(c,-17,0,18,2.9,i%2?'#5e493a':'#3d332c');
      line(c,'#bf9665',.6,0,-1,-33,-1);
      c.restore();
    }
    c.restore();
    oval(c,-2,0,24,13.8,wash(c,0,-14,0,14,'#c09965','#715135','#b19771','#e8dac2','#948270'),-.19);
    oval(c,8,2,13.5,11.1,wash(c,2,-4,8,14,'#ac8155','#f2e4c6','#b5a693'),-.29);
    for(let i=0;i<42;i++){
      const x=-14+(i*13.37)%29,y=(i*9.71)%9+3-.018*x*x;
      line(c,i%3?'#f3deba65':'#62452f4d',.66,x,y,x-2.1,y+.5);
    }
    c.save();c.translate(14,-10);
    c.rotate(.05+bank*.44+.46*(smooth((t-1.48)/.085)-smooth((t-1.7)/.06))-.33*(smooth((t-2.23)/.075)-smooth((t-2.58)/.08)));
    oval(c,0,0,12,11.7,wash(c,-6,-10,6,11,'#b77e42','#7f4725','#452b21'));
    oval(c,1.5,4,10.5,7.3,'#f2e4c9',-.19);
    oval(c,-.5,5,3.2,3.1,'#302820',-.3);
    oval(c,9.1,5.7,3.1,5.3,'#241f1b',.44);
    oval(c,8,.1,5,2.8,'#2c2118');
    const blink=Math.exp(-pow((t-2.155)/.027,2));
    oval(c,5.8,-.8,2.4,2.4-2.2*blink,'#0e1010');
    if(blink<.4)oval(c,6.3,-1.75,.8,.8,'#f6feff');
    c.beginPath();c.moveTo(10,-1);c.lineTo(20,1.2);c.lineTo(10,4);c.fillStyle='#292723';c.fill();
    line(c,'#bf9c70',.8,10,-1,18,.8);c.restore();
    wing(c,1,phase,extension,flare);
    if(extension<.9){
      c.globalAlpha=1-extension;
      oval(c,-10,-4,14.5,7.8,wash(c,-13,-11,-8,3,'#b88d52','#815731','#4e3b30'),-.27);
      for(let i=0;i<6;i++){
        const y=i*1.9-9;
        line(c,'#34251aba',1.9,-6-i%2*3,y,-15-i%2*3,y+2.3);
        line(c,'#e5c493ac',.9,-5-i%2*3,y-.8,-14-i%2*3,y+1.4);
      }
      line(c,'#e8dcc0',1.7,-13,-9,-17,-4,-17,2);
      c.globalAlpha=1;
    }
    c.restore();
  }
  let seed=138;
  function rand(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  const stems=[[-24,358],[10,312],[35,418],[56,245],[86,335],[104,177],[134,234],[165,145],[190,182],[222,92],[268,102],[572,126],[640,155],[704,227],[736,337],[780,270],[798,385]]
    .map(([x,h])=>({x,h,offset:rand()*5,lean:rand()*.33-.12,leaves:Array.from({length:Math.floor(h/13)},(_,i)=>({side:i%2?1:-1,l:21+rand()*33,twist:rand()*5,w:2.2+rand()*2.3,color:Math.floor(rand()*5)}))}));
  const glints=Array.from({length:144},()=>({x:rand(),y:rand(),phase:rand()*tau,speed:1.3+rand()*3,w:2+rand()*13}));
  const drops=Array.from({length:158},()=>({x:rand(),y:rand(),v:rand()+.6}));
  function landscape(c,t,wind,rain,personal,night){
    c.clearRect(0,0,800,640);
    if(!personal){
      for(const p of glints){
        const y=458+p.y*181;
        const x=314-125*p.y+p.x*(322+272*p.y)+7*sin(t*1.34+p.phase);
        const k=pow(Math.max(0,sin(t*p.speed+p.phase)),4);
        if(k<.035)continue;
        c.globalAlpha=k*(night?.32:.92);
        const crest=y+sin(p.phase+t*1.9)*1.3;
        oval(c,x,crest,p.w*(.2+k)*.62,.54+p.y*.55,night?'#c1e4ff':'#fffdeb');
        if(k>.48){
          oval(c,x-3,crest+3,p.w*k*.42,.55,'#eefaffbf');
          oval(c,x+1,crest+1.5,p.w*k*.59,.7,'#14343470');
        }
      }
      c.globalAlpha=1;
    }
    if(!night&&!rain){
      const sun=c.createRadialGradient(664,48,10,664,48,411);
      sun.addColorStop(0,'#ffe99455');sun.addColorStop(1,'#fff7a500');
      c.globalAlpha=.53+.21*sin(t*.92)+.17*cos(t*1.85);
      c.fillStyle=sun;c.fillRect(0,0,800,480);c.globalAlpha=1;
    }
    const colors=night?['#152930','#1e3034','#223834','#334537','#293e41']:['#50631e','#778921','#39551e','#99ab31','#657919'];
    c.lineCap='round';
    // Each strand is a chain of fixed-length segments, with a delayed gust at the tip.
    for(const s of stems){
      let x=s.x,y=-38;
      for(let i=0;i<s.leaves.length;i++){
        const p=s.leaves[i],u=i/s.leaves.length;
        const a=s.lean*(1-u)+.11*sin(5*u+s.offset)+.19*sin(1.6*t-u*2+s.x*.006)+wind*(.12+.32*u)+.05*sin(t*3+s.offset-u*5);
        const X=x+13*sin(a),Y=y+13*cos(a);
        line(c,night?'#263731':'#685d30',1.65-u,x,y,X,Y);
        x=X;y=Y;
        const twist=cos(t*2.4+p.twist+u*4);
        const angle=a+p.side*(.48+.18*twist+.29*(1-u));
        const w=p.w*(.68+.32*twist),l=p.l*(1-.28*u);
        c.save();c.translate(x,y);c.rotate(-angle);
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(w*1.75,l*.22,w*1.07,l*.64,-w*.85,l);
        c.quadraticCurveTo(-w*1.5,l*.37,0,0);c.fillStyle=colors[p.color];c.fill();
        line(c,night?'#87936e55':'#efde825c',.8,0,0,w*.35,l*.44,-w*.48,l*.87);
        c.restore();
      }
    }
    if(rain){
      for(const p of drops){
        const y=((p.y+t*p.v*1.24)%1)*680-30, x=(830+p.x*820-y*.13)%820;
        line(c,'#ecf6ff77',p.v*.78,x,y,x-2.8*p.v,y+19*p.v);
      }
    }
  }
  // A pair of distant birds alternate quick wingbeats with glides.
  function distant(c,t){
    for(let i=0;i<2;i++){
      const u=(t-i*.32)/4.3;
      if(u<0||u>1)continue;
      const x=840-u*900,y=198+42*sin(u*7)-64*u+i*22+sin(u*17+i)*11;
      const flap=sin(39*t+i)*smooth(Math.abs(cos(u*7+i)) *2-.35);
      c.save();c.translate(x,y);c.rotate(-.24*cos(u*7));
      c.scale(.5+u*.54,.5+u*.54);
      c.fillStyle='#273137';c.beginPath();c.moveTo(-6,0);
      for(const side of [-1,1]){
        const tip=side*8-flap*11;
        c.quadraticCurveTo(0,tip*.85,12,tip);
        c.quadraticCurveTo(2,tip*.5,4,0);
      }
      c.fill();oval(c,0,0,6,1.6,'#222b30');c.restore();
    }
  }
  window.canalScene=dialog=>{
    const garden=dialog.querySelector('.porch-garden');
    const back=dialog.querySelector('.porch-landscape').getContext('2d');
    const front=dialog.querySelector('.porch-incoming-bird').getContext('2d');
    if(!back||!front)return null;
    let frame=0,clock=0,arrival=null,last=0,freeze=false;
    function draw(){
      const since=arrival===null?-1:clock-arrival;
      const gust=since<0?0:sin(PI*clamp(since/2.6));
      const wind=gust+.25*sin(clock*1.37)+.18*sin(clock*.51);
      const night=dialog.getAttribute('data-hour')==='5';
      landscape(back,clock,wind,dialog.classList.contains('rainy'),!!garden.style.backgroundImage,night);
      if(!freeze&&!night)distant(back,(clock+1.1)%13.7);
      front.clearRect(0,0,800,640);
      if(!freeze&&since>=0)sparrow(front,since);
    }
    function animate(now){
      frame=0;
      if(!dialog.open||freeze||document.hidden)return;
      if(now-last>= (arrival===null?32:14)){
        if(last)clock+=Math.min(.075,(now-last)/1000);
        last=now;draw();
      }
      frame=requestAnimationFrame(animate);
    }
    function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;}
    function sync(still){
      stop();freeze=still;
      if(!dialog.open||document.hidden)return;
      draw();
      if(!freeze)frame=requestAnimationFrame(animate);
    }
    return {sync,stop,show(still){clock=0;arrival=null;sync(still);},visit(){arrival=clock;}};
  };
})();
