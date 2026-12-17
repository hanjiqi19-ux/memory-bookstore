(() => {
  'use strict';
  const home = document.getElementById('book-room');
  const heading = home?.querySelector('.circle-heading');
  if (!heading) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'memory-bookstore-stories:scenery-paused:v1';
  let paused = false;
  try { paused = sessionStorage.getItem(key)==='yes'; } catch { /* Optional preference. */ }
  const clamp = (value, min=0, max=1) => Math.min(max, Math.max(min,value));
  const plant = (x,y,scale=1,colour='#84966a') => `<g transform="translate(${x} ${y}) scale(${scale})"><path d="M-22-38h44l-6 39h-32z" fill="#b88768"/><path d="M-25-41h50v9h-50z" fill="#c99e7b"/><g class="home-plant-leaves"><path d="M0-36q-6-54 8-110m-9 81q-17-23-25-23m25 12q21-24 32-26" fill="none" stroke="#6f8256" stroke-width="3"/><path d="M6-112q-29-19-19-39 26 4 19 39M4-99q26-31 39-16-6 25-39 16M-1-69q-38 1-35-24 25-5 35 24M2-53q29-1 34-25-30-2-34 25" fill="${colour}"/></g></g>`;
  const flower = (x,y,scale=1) => `<g transform="translate(${x} ${y}) scale(${scale})"><path d="M0 0q-6-35 3-63m-3 40q-16-15-21-12" stroke="#819365" stroke-width="3" fill="none"/><path d="M-1-23q-28 1-23-17 21-1 23 17" fill="#98a379"/><g fill="#d5a28b"><ellipse cx="3" cy="-72" rx="8" ry="12"/><ellipse cx="-7" cy="-62" rx="12" ry="8"/><ellipse cx="13" cy="-62" rx="12" ry="8"/><ellipse cx="3" cy="-53" rx="8" ry="12"/></g><circle cx="3" cy="-63" r="7" fill="#e8cf87"/></g>`;
  const dog = `<g data-home-dog="" transform="translate(1040 455)"><ellipse cx="0" cy="39" rx="86" ry="12" fill="#705a3e" opacity=".12"/><g class="home-dog-bob"><g class="home-dog-tail"><path d="M-48-8q-47-39-41-66q26-3 28 28l21 23" fill="#bd895e" stroke="#9c704b" stroke-width="3"/></g><path d="M-42-19q30-25 68-9l27 22-13 35h-80q-28-20-2-48" fill="#c99c70"/><g class="home-dog-leg home-dog-leg-back"><path d="M-30 6v31h15l7-27" fill="#b78358"/><path d="M-5 8v31h16l5-27" fill="#e6c49c"/></g><g class="home-dog-leg home-dog-leg-front"><path d="M22 6v32h16l5-32" fill="#c99c70"/></g><path d="M27-37q3-35 33-31 29 2 26 33l13 9q0 23-26 23H48q-20-13-21-34" fill="#d3ab80"/><path d="M30-57q-23 2-21 25 10 22 24 7l10-28" fill="#9f704b"/><path d="M77-33q22-3 23 9 0 13-28 12" fill="#efdab8"/><ellipse cx="96" cy="-27" rx="6" ry="4" fill="#554639"/><circle cx="72" cy="-45" r="3" fill="#4a4237"/><path d="m54-7 22 2" stroke="#7b8e71" stroke-width="7"/><circle cx="67" cy="-1" r="4" fill="#d9bb6d"/></g></g>`;
  const cat = (x,y,scale=1) => `<g transform="translate(${x} ${y}) scale(${scale})"><ellipse cx="0" cy="17" rx="61" ry="9" fill="#776849" opacity=".12"/><path d="M-33 7q-35-13-26-31 16-16 30 5" fill="none" stroke="#bf9370" stroke-width="15" stroke-linecap="round"/><ellipse cx="3" cy="-8" rx="40" ry="28" fill="#d6ae86"/><path d="m18-29 3-29 20 14 20-8 8 28q-2 28-29 26-24 0-22-31" fill="#dfbd98"/><path d="m24-39 1-11 10 9m17 0 9-6 3 13" fill="#b98370"/><g class="home-cat-eyes"><path d="m29-22 7-1m16-1 6 2" stroke="#66513d" stroke-width="3" stroke-linecap="round"/></g><path d="m42-18 5 1-3 4z" fill="#b67e6c"/><path d="M35-10h-14m32-3 17-4M3-29l3 12m-19-7 4 10" stroke="#b48a67" stroke-width="2"/><path d="M30 8q9 8 21 1" stroke="#efdbc0" stroke-width="9" stroke-linecap="round"/></g>`;
  const world = `<rect width="4800" height="560" fill="#edf0df"/>
    <g class="home-far"><path d="M2800 285q250-130 530-20t650-15 820 35v275H2800" fill="#c3ceb1"/><path d="M3100 322q260-72 580-9t1120 5v242H3100" fill="#aab998"/><g fill="#f9f7e9" opacity=".7"><ellipse cx="3650" cy="92" rx="95" ry="17"/><ellipse cx="4200" cy="112" rx="140" ry="22"/></g><circle cx="3970" cy="95" r="42" fill="#f2d89a"/></g>
    <path d="M0 0h3130v432H0z" fill="#efe3cf"/><path d="M0 0h3130v24H0z" fill="#e3d3b9"/><path d="M0 405h3130v24H0z" fill="#baa78a"/><path d="M0 429h3130v131H0z" fill="#d9c4a3"/>
    <g stroke="#bca88b" stroke-width="1" opacity=".5"><path d="M0 472h3130M0 521h3130M330 429l-70 131m470-131-30 131m480-131 20 131m460-131 60 131m440-131 75 131m480-131 110 131"/></g>
    <path d="M3130 429q290-34 580 25t1090-12v118H3130" fill="#bac496"/><path d="M3100 476q270 17 407 84h570q-293-146-977-84" fill="#d8cfb2"/>
    <g stroke="#8b7356" stroke-width="3" stroke-linejoin="round">
      <g transform="translate(160 0)"><path d="M142 431h430v17H142z" fill="#947355"/><path d="M161 449v49m389-49v49" fill="none"/>
      <rect x="212" y="194" width="306" height="229" rx="25" fill="#aa8760"/><rect x="231" y="215" width="232" height="175" rx="28" fill="#505f54"/>
      <rect x="241" y="225" width="213" height="155" rx="20" fill="#bbc4a7"/><path d="m269 334 55-57 55 57v39H269z" fill="#e9dfbe" stroke="none"/><path d="m257 337 67-72 69 72" fill="none" stroke="#788369" stroke-width="8"/><path d="M309 330h25v42h-25z" fill="#9b9472" stroke="none"/><circle cx="414" cy="251" r="13" fill="#e4d7a0" stroke="none"/>
      <g class="home-tv-glow"><path d="M244 239h203v2H244zm0 14h203v1H244zm0 15h203v1H244zm0 15h203v1H244zm0 15h203v1H244zm0 15h203v1H244zm0 15h203v1H244zm0 15h203v1H244z" fill="#eff4d6" stroke="none" opacity=".3"/></g><circle cx="487" cy="243" r="9" fill="#d9c59c"/><circle cx="487" cy="279" r="9" fill="#d9c59c"/><path d="M478 325h18m-18 9h18m-18 9h18m-18 9h18"/><path d="m324 194-44-44m44 44 47-50" fill="none"/></g>
      <rect x="700" y="248" width="484" height="155" rx="44" fill="#92a084" stroke="#7b886e"/><rect x="673" y="329" width="540" height="103" rx="25" fill="#a6af94" stroke="#7b886e"/><path d="M696 432v31m494-31v31" stroke="#8c7053" stroke-width="10"/><path d="M936 275v124" stroke="#7c8c71"/><path d="m735 297 99-8 12 87-104 7z" fill="#d8ba92" stroke="#b59a79"/><path d="m1064 286 83 22-17 79-88-21z" fill="#c0c4a6" stroke="#8f9d80"/>
      <path d="M1240 412h164v13h-164z" fill="#c3a47c"/><path d="M1255 425v43m136-43v43" fill="none"/>
      <path d="M1289 380h39v28h-39z" fill="#ede1c6"/><path d="M1328 385q28-3 15 17h-15" fill="none"/>
      <path d="M1388 422V171m-54 3h109l-20-67h-70z" fill="#d4b47d" stroke="#8f7857"/>
      <rect x="710" y="62" width="100" height="111" rx="3" fill="#d1b48b"/><path d="M722 74h76v87h-76z" fill="#eee4c9" stroke="none"/><path d="m730 143 25-35 32 35" fill="#8f9b7c" stroke="none"/>
      <rect x="846" y="83" width="81" height="87" rx="3" fill="#c1a47e"/><path d="M857 94h59v65h-59z" fill="#e8d4b5" stroke="none"/><path d="M872 146v-29m26 29v-22" stroke="#9aab89" stroke-width="13" stroke-linecap="round"/>
      <path d="M1635 92v320m-55-265h110l-18-55h-75z" fill="#e2cda6"/><path d="M1574 414h120" stroke-width="10"/>
      <rect x="1870" y="97" width="570" height="272" rx="72" fill="#a9bda0" stroke="#b09672" stroke-width="13"/>
      <path d="M2153 101v266m-280-123h564" stroke="#b09672" stroke-width="9"/><path d="M1878 163q170-60 270 7t284-10" fill="none" stroke="#dbe2be" stroke-width="2"/>
      <path d="M1822 374h667v15h-667z" fill="#c3a47d"/>
      <path d="M1809 98q-40 124-4 272h77q-62-123-24-272m616 0q48 134 15 272h-71q59-140 21-272" fill="#ddc7a7" stroke="#bfa582"/>
      <ellipse cx="2208" cy="419" rx="177" ry="29" fill="#b58f67"/><path d="M2207 441v100m-122-111-31 111m275-111 34 111" fill="none" stroke-width="9"/>
      <path d="M2154 387h57v33h-57z" fill="#ece2c6"/><path d="M2212 392q25-3 15 20h-14" fill="none"/><path d="m2247 400 72-8 18 10-72 10z" fill="#e6d9bd"/><path d="m2247 394 72-8 18 10-72 10z" fill="#879879"/>
      <rect x="2664" y="132" width="214" height="287" rx="4" fill="#bd9a70"/><path d="M2675 224h192m-192 90h192" stroke="#987c5b" stroke-width="9"/>
      <path d="M2690 224v-63h21v63m11 0v-75h25v75m11 0v-63h18v63m10 0v-73h28v73" fill="#8d9a7b" stroke="#76846a" stroke-width="2"/>
      <path d="M2718 312v-39h72v39" fill="#d9c4a2"/><path d="M2687 350h85v56h-85z" fill="#b78a6d" stroke="none"/>
      <path d="M3050 0v428h88V0" fill="#c6b18e" stroke="#b39a76"/>
    </g>
    <g opacity=".65" fill="#bdac8c"><ellipse cx="943" cy="483" rx="278" ry="40"/><ellipse cx="2240" cy="523" rx="246" ry="26"/></g>
    ${cat(960,321,.9)}${plant(111,442,1.5)}${plant(1515,432,1.2)}${plant(1928,375,.55)}${plant(2529,440,1.45)}${flower(2375,365,.8)}
    <path d="M3360 440V192q0-61 58-61h460q54 0 54 61v248" fill="#e8d9ba" stroke="#a7a88b" stroke-width="6"/><path d="M3410 425V210q0-30 30-30h423v245" fill="#c8d4b5"/>
    <path d="M3390 432h515v20h-515z" fill="#a49776"/><path d="M3438 448v48m408-48v48" stroke="#938667" stroke-width="11"/>
    <path d="M3484 425V286h113v139m103 0V260h121v165" fill="#e6d8ba" stroke="#a99c7d" stroke-width="4"/>
    <path d="M3515 307h50v60h-50m165-82h47v57h-47" fill="#b5c2a0"/>
    <path d="M3195 434V78q14-98 109-66m159 180q-87-82-187-29m24-80q122-80 222-36" fill="none" stroke="#8d946c" stroke-width="9"/>
    ${plant(3230,463,1.6,'#7f9267')}${plant(4007,467,1.5,'#92a06b')}${plant(4580,452,2,'#829762')}
    <g class="home-garden-flowers">${flower(4130,472,1.3)}${flower(4205,489,.85)}${flower(4310,475,1.1)}${flower(4415,486,.8)}</g>
    <path d="m4088 488 378 13 12 34-396-8z" fill="#ad8b65"/><path d="M4097 512v43m357-31v31" stroke="#927554" stroke-width="9"/>
    ${cat(4337,494,.95)}
    <g class="home-tree-leaves" fill="#a3b37c"><ellipse cx="3248" cy="76" rx="77" ry="25" transform="rotate(-27 3248 76)"/><ellipse cx="3410" cy="46" rx="68" ry="22" transform="rotate(15 3410 46)"/><ellipse cx="3231" cy="164" rx="64" ry="19" transform="rotate(24 3231 164)"/><ellipse cx="3486" cy="73" rx="69" ry="22" transform="rotate(-27 3486 73)"/></g>
    <g stroke="#879a6d" stroke-width="3" fill="none"><path d="M3150 498q40-30 84 0m530 37q51-27 81 0m582-67q37-21 70 0m175 52q58-39 90 0"/></g>
    <rect class="home-evening-wash" width="4800" height="560" fill="#e9b885" opacity="0"/>
    <g class="home-evening-lights" opacity="0"><ellipse cx="1390" cy="284" rx="113" ry="135" fill="#fff0c2" opacity=".3"/><path d="m1334 174 54 18 53-18" fill="#ffe3a4"/><rect x="2680" y="153" width="180" height="250" fill="#f7d497" opacity=".2"/><circle cx="4250" cy="69" r="22" fill="#fff1cd"/><g fill="#f7e3b5"><circle cx="3630" cy="53" r="3"/><circle cx="3810" cy="87" r="2"/><circle cx="4430" cy="113" r="3"/><circle cx="4670" cy="73" r="2"/></g></g>
    ${dog}`;
  const picture = () => `<svg class="home-scene-picture" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1700 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${world}</svg>`;
  const backdrop = document.createElement('div');
  backdrop.className = 'home-scenery-backdrop';
  backdrop.setAttribute('aria-hidden','true');
  backdrop.innerHTML = picture();
  document.body.prepend(backdrop);
  const scene = document.createElement('section');
  scene.className = 'home-scroll-scene';
  scene.setAttribute('aria-label','随滚动展开的家的日常');
  scene.innerHTML = `<div class="home-scene-caption"><div><span class="home-scene-kicker">家的日常，在慢慢展开</span><p id="home-scene-chapter">客厅里，有彼此的陪伴</p></div><button class="home-scene-motion" type="button" aria-pressed="false">暂停背景动效</button></div><div class="home-scene-window">${picture()}</div><div class="home-scene-foot"><span id="home-scene-note">往下看看，小狗陪你走过家里的日常。</span><span class="home-scene-track" aria-hidden="true"><i></i></span></div>`;
  heading.after(scene);
  const button = scene.querySelector('button');
  const chapter = scene.querySelector('#home-scene-chapter');
  const note = scene.querySelector('#home-scene-note');
  const track = scene.querySelector('.home-scene-track i');
  const canvases = [scene.querySelector('svg'),backdrop.querySelector('svg')].map(svg=>({
    svg, dog:svg.querySelector('[data-home-dog]'),far:svg.querySelector('.home-far'),
    wash:svg.querySelector('.home-evening-wash'),lights:svg.querySelector('.home-evening-lights'),width:1700
  }));
  const chapters = ['客厅里，有彼此的陪伴','走到窗边，慢慢说几句话','花草之间，也是一起的日子','灯亮了，家就在这里'];
  let frame = 0, progress = 0, target = 0, active = false, previousTime = 0, walkingUntil = 0;
  function available() { return active && !paused && !reduce.matches && !document.hidden && !document.querySelector('dialog[open]'); }
  function paint(value) {
    const evening = clamp((value-.58)/.42);
    const focus = 760+value*3320;
    for (const item of canvases) {
      const x = clamp(focus-item.width/2,0,4800-item.width);
      item.svg.setAttribute('viewBox',`${x.toFixed(2)} 0 ${item.width.toFixed(2)} 560`);
      item.dog.setAttribute('transform',`translate(${(1040+value*3020).toFixed(2)} ${(455-Math.sin(value*Math.PI)*3).toFixed(2)})`);
      item.far.setAttribute('transform',`translate(${(-value*36).toFixed(2)} 0)`);
      item.wash.setAttribute('opacity',(evening*.19).toFixed(3));
      item.lights.setAttribute('opacity',evening.toFixed(3));
    }
    chapter.textContent = chapters[Math.min(3,Math.floor(value*4))];
    track.style.transform = `scaleX(${Math.max(.04,value)})`;
    backdrop.style.setProperty('--home-evening',evening.toFixed(3));
  }
  function measure() {
    if (!active) return;
    for (const item of canvases) {
      const rect = item.svg.getBoundingClientRect();
      if (rect.width && rect.height) item.width=clamp(rect.width/rect.height*560,600,4800);
    }
    paint(progress);
    queue();
  }
  function draw(time) {
    frame=0;
    if (!available()) { previousTime=0; return; }
    const dt=previousTime ? Math.min(50,time-previousTime) : 16;
    previousTime=time;
    progress+=(target-progress)*(1-Math.exp(-dt/95));
    if (Math.abs(target-progress)<.0005) progress=target;
    paint(progress);
    const walking=time<walkingUntil && Math.abs(target-progress)>.001;
    document.body.classList.toggle('home-scenery-walking',walking);
    if (progress!==target || walking) frame=requestAnimationFrame(draw);
    else { previousTime=0; document.body.classList.remove('home-scenery-walking'); }
  }
  function queue() {
    if (!available()) return;
    const extent=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
    target=clamp(window.scrollY/extent);
    if (!frame) frame=requestAnimationFrame(draw);
  }
  function sync() {
    const next=!home.classList.contains('hidden') && home.dataset.circleView==='family';
    const changed=next!==active;
    active=next;
    scene.hidden=!active;
    document.body.classList.toggle('has-home-scenery',active);
    const running=available();
    document.body.classList.toggle('home-scenery-running',running);
    button.disabled=reduce.matches;
    button.setAttribute('aria-pressed',String(paused || reduce.matches));
    button.textContent=reduce.matches ? '已跟随系统减少动效' : paused ? '开启背景动效' : '暂停背景动效';
    note.textContent=reduce.matches || paused ? '停在家中的这一刻，也很好。' : '往下看看，小狗陪你走过家里的日常。';
    if (!running && frame) { cancelAnimationFrame(frame); frame=0; previousTime=0; }
    if (!running) document.body.classList.remove('home-scenery-walking');
    if (reduce.matches) { progress=target=0; paint(0); }
    if (changed) measure();
    if (running) queue();
  }
  button.addEventListener('click',()=>{
    paused=!paused;
    try { sessionStorage.setItem(key,paused?'yes':'no'); } catch { /* Optional preference. */ }
    sync();
  });
  window.addEventListener('scroll',()=>{if(available())walkingUntil=performance.now()+180;queue();},{passive:true});
  window.addEventListener('resize',measure,{passive:true});
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener?.('change',sync);
  const routeObserver=new MutationObserver(sync);
  routeObserver.observe(home,{attributes:true,attributeFilter:['class','data-circle-view']});
  const dialogObserver=new MutationObserver(records=>{if(records.some(record=>record.target.tagName==='DIALOG'))sync();});
  dialogObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  if (typeof ResizeObserver!=='undefined') {
    const resizeObserver=new ResizeObserver(measure);
    resizeObserver.observe(home);
    resizeObserver.observe(scene.querySelector('.home-scene-window'));
  }
  window.addEventListener('pagehide',()=>{
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    document.body.classList.remove('home-scenery-running','home-scenery-walking');
  });
  window.addEventListener('pageshow',sync);
  sync();
})();
