(() => {
  'use strict';
  const pages = ['people','family'].map(id=>document.getElementById('book-'+id));
  if (pages.some(page=>!page)) return;
  const clamp = (value,min=0,max=1)=>Math.min(max,Math.max(min,value));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const preference = 'memory-bookstore-stories:vertical-scenery-paused:v1';
  let paused=false;
  try { paused=sessionStorage.getItem(preference)==='yes'; } catch { /* Optional preference. */ }
  const plant=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-25-44h50l-7 44h-36z" fill="#bd9376"/><path d="M-28-46h56v10h-56z" fill="#cba88a"/><g class="vertical-leaves"><path d="M0-44q-8-50 6-102m-7 72-24-22m25 36 28-30" stroke="#7f9166" stroke-width="3" fill="none"/><path d="M6-110q-27-20-17-38 25 8 17 38M0-79q-33 3-33-22 26-4 33 22M2-62q31 2 38-25-28-3-38 25M5-99q32-1 33-23-25-3-33 23" fill="#97a578"/></g></g>`;
  const tree=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0v-134m0 59-25-38m25 14 30-39" stroke="#a29370" stroke-width="10" fill="none"/><g class="vertical-leaves" fill="#a9b995"><ellipse cx="-27" cy="-146" rx="55" ry="70"/><ellipse cx="27" cy="-156" rx="54" ry="81"/><ellipse cx="0" cy="-190" rx="51" ry="63"/></g></g>`;
  const person=(x,y,s=1,colour='#a6b49a')=>`<g transform="translate(${x} ${y}) scale(${s})"><circle cy="-65" r="13" fill="#c5a88a"/><path d="M-20-39q20-21 40 0l8 47h-56z" fill="${colour}"/><path d="m-10 8-4 32m24-32 4 32" stroke="#877d68" stroke-width="9" stroke-linecap="round"/><path d="m-17-27-19 23m53-23L34-6" stroke="#c5a88a" stroke-width="8" stroke-linecap="round"/></g>`;
  const windowPane=(x,y,w=220,h=180)=>`<g stroke="#b29d7e" stroke-width="8"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#d5dfc5"/><path d="M${x+w/2} ${y}v${h}m${-w/2} ${-h/2}h${w}" fill="none"/></g>`;
  const smallWindows=(x,y,columns,rows,fill='#b7c6ae')=>Array.from({length:columns*rows},(_,i)=>`<rect x="${x+(i%columns)*65}" y="${y+Math.floor(i/columns)*68}" width="36" height="43" rx="2" fill="${fill}"/>`).join('');
  const school=`${tree(225,485,1.15)}${tree(1006,476,1.05)}<path d="M336 198h543v275H336z" fill="#deceb1" stroke="#aa9578" stroke-width="4"/><path d="m316 199 29-40h530l26 40z" fill="#9aa58c"/><path d="M533 129h146v344H533z" fill="#eadfc6" stroke="#b5a181" stroke-width="4"/><path d="m510 130 96-55 96 55" fill="#94a387"/><circle cx="607" cy="155" r="23" fill="#f5edda" stroke="#a99471" stroke-width="3"/><path d="M607 140v17l12 8" stroke="#8a7e66" stroke-width="3" fill="none"/>${smallWindows(363,231,2,3)}${smallWindows(717,231,2,3)}<path d="M568 373h74v100h-74z" fill="#a79979"/><path d="M557 349h96v16h-96z" fill="#c6b594"/><path d="M602 473v58m-79-58-40 58m196-58 43 58" stroke="#dfd4bc" stroke-width="13"/><path d="M926 465V122" stroke="#9f947b" stroke-width="5"/><path class="vertical-flag" d="M928 124q39-18 74 2v53q-38-19-74-1" fill="#bd8b76"/>${person(472,482,.75)}${person(760,486,.8,'#c1a98c')}`;
  const playground=`${tree(210,400,.8)}${tree(1012,413,.8)}<ellipse cx="610" cy="367" rx="369" ry="139" fill="#c7aa91"/><ellipse cx="610" cy="367" rx="304" ry="104" fill="#b9c59e"/><g fill="none" stroke="#eee4ce" stroke-width="3"><ellipse cx="610" cy="367" rx="348" ry="128"/><ellipse cx="610" cy="367" rx="326" ry="117"/><path d="M418 424h385V310H418zM610 310v114"/></g><path d="M337 364V194h77" stroke="#9f9e83" stroke-width="8" fill="none"/><rect x="366" y="174" width="88" height="65" rx="2" fill="#e6dbc3" stroke="#9f9e83" stroke-width="4"/><path d="M391 190h35v25h-35m-5 43h48" stroke="#b69479" stroke-width="3" fill="none"/><path d="m389 242 7 27h24l10-27" stroke="#b9ae92" stroke-width="2" fill="none"/><circle cx="852" cy="432" r="22" fill="#c7a17c" stroke="#9f8061" stroke-width="2"/><path d="M834 430h37m-21-20q-9 20 0 44" stroke="#a8896a" fill="none"/>${person(560,365,.8,'#a6b5a2')}${person(705,412,.7,'#bf9d88')}${person(900,325,.6)}`;
  const mall=`${tree(223,486,.85)}<rect x="322" y="151" width="572" height="320" rx="8" fill="#dfcbb1" stroke="#b49d7f" stroke-width="4"/><rect x="361" y="99" width="491" height="65" rx="4" fill="#9aa991"/><text x="607" y="141" text-anchor="middle" font-size="32" font-family="SimSun,serif" fill="#f6eedc" letter-spacing="13">商场</text>${smallWindows(376,192,7,1,'#bec9b6')}<path d="M349 297h520v31H349z" fill="#c59f87"/><path d="M349 328h520v137H349z" fill="#d3ddc7"/><path d="M520 328v138m177-138v138" stroke="#b09b7c" stroke-width="7"/><path d="M562 342h87v124h-87" fill="#b1bdab" stroke="#a6987e" stroke-width="5"/><path d="M340 297h535l-18-35H358z" fill="#c4b297"/><path d="M370 266v31m72-31v31m72-31v31m72-31v31m72-31v31m72-31v31m72-31v31" stroke="#eee2cb" stroke-width="20"/><g fill="#d4af89" stroke="#a68d70" stroke-width="2"><path d="m927 402 53-5 10 67-66 5z"/><path d="M937 403q-5-29 17-29 19 0 15 27" fill="none"/></g>${person(463,467,.75,'#abbbad')}${person(777,472,.8,'#bca18a')}${plant(1006,480,.75)}`;
  const house=`${tree(228,494,1.05)}${tree(1009,491,1.2)}<path d="M414 232h381v253H414z" fill="#e1d4b8" stroke="#b09b7c" stroke-width="4"/><path d="m364 238 243-174 241 174-35 15-206-140-207 140z" fill="#93a28a"/><path d="M724 79h36v85l-36-26z" fill="#bdab8c"/>${windowPane(459,276,104,100)}${windowPane(655,276,104,100)}<path d="M572 333h69v153h-69z" fill="#af9778"/><circle cx="627" cy="412" r="4" fill="#ead6ad"/><path d="M567 486q-13 43-98 67h279q-100-21-101-67" fill="#d6c8a9"/>${plant(414,482,.7)}${plant(799,481,.85)}<path d="M284 458h74v10h-74zM884 455h70v10h-70z" fill="#b7a286"/>`;
  const amusement=`<path d="M240 474h733" stroke="#b2a287" stroke-width="5"/><path d="m327 473 100-270 109 270" stroke="#a79879" stroke-width="13" fill="none"/><g transform="translate(429 247)"><g class="vertical-ferris"><circle r="152" fill="none" stroke="#b8a082" stroke-width="8"/><circle r="119" fill="none" stroke="#cbb698" stroke-width="3"/>${Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,x=Math.sin(a)*152,y=Math.cos(a)*152;return `<path d="M0 0 ${x.toFixed(2)} ${y.toFixed(2)}" stroke="#b6aa8c" stroke-width="3"/><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="17" fill="${i%2?'#adbaa0':'#d6ae91'}" stroke="#a6987d" stroke-width="3"/>`;}).join('')}<circle r="17" fill="#dfc49c"/></g></g><path d="M744 297h217v154H744z" fill="#e1d0af"/><path d="m704 298 150-106 149 106z" fill="#c49b83"/><path d="M720 299h268" stroke="#aa8a71" stroke-width="7"/><path d="M853 194V111l62 24-62 24" fill="#a7b498" stroke="#a29476" stroke-width="4"/><path d="M768 310v127m87-127v127m88-127v127" stroke="#b59d7b" stroke-width="6"/><path d="m776 403 9-50 35 8 18 30-18 9-28-7-6 21" fill="#adbaa0"/><path d="m875 403 9-50 35 8 18 30-18 9-28-7-6 21" fill="#ceb29b"/><g class="vertical-balloons"><ellipse cx="1023" cy="220" rx="23" ry="30" fill="#d7b297"/><ellipse cx="1060" cy="249" rx="22" ry="28" fill="#aebc9d"/><path d="M1023 250q-4 68 31 129m6-102q-6 62-6 102" stroke="#b8aa8d" fill="none" stroke-width="2"/></g>`;

  const clothes=`<path d="M230 473V126m745 347V126" stroke="#b4a382" stroke-width="7"/><path d="M229 145q375 55 747 0" stroke="#a6997b" stroke-width="4" fill="none"/>${Array.from({length:6},(_,i)=>`<g transform="translate(${317+i*112} ${163+Math.sin(i/5*Math.PI)*22})"><g class="vertical-clothing" style="animation-delay:${-i*.65}s"><path d="m-35 30 35-25 35 25h-70" stroke="#aa9a7d" stroke-width="3" fill="none"/><path d="M0 6q16-17 0-19" stroke="#aa9a7d" stroke-width="3" fill="none"/>${i%3===1?`<path d="M-31 30h62l12 125H8L0 80l-8 75h-35z" fill="${i%2?'#a6b39b':'#c9ad92'}"/>`:`<path d="m-30 30-31 21 13 29 20-9-6 93h68l-6-93 20 9 13-29-31-21q-30 22-60 0" fill="${['#c3b495','#a4b49f','#d5b3a0'][i%3]}"/><path d="M-14 40q14 15 28 0" stroke="#f0e4ce" stroke-width="4" fill="none"/>`}</g></g>`).join('')}${plant(236,469,1.2)}<path d="m893 423 106-8-4 63H905z" fill="#c2a780" stroke="#a89171" stroke-width="3"/><path d="m908 435 70-4m-69 18 70-4m-65-30 1 59m17-61 1 62m17-63 1 63m17-63 1 62" stroke="#a89171" stroke-width="2"/>`;
  const stove=`<path d="M317 305h566v176H317z" fill="#c3bd9f" stroke="#a19b7e" stroke-width="4"/><path d="M299 297h602v22H299z" fill="#b49a77"/><path d="M482 322v157m200-157v157" stroke="#9ca084" stroke-width="4"/><path d="M349 346h98v104h-98z" fill="#8c9986"/><path d="M369 364h58v67h-58z" fill="#6d7b6d"/><path d="M536 347h92m111 0h92" stroke="#e5ddc1" stroke-width="7"/><path d="M395 292v-42h135v42z" fill="#909a85" stroke="#768573" stroke-width="4"/><path d="M380 251h165m-97-15h29" stroke="#7f8c7b" stroke-width="7"/><path d="M687 296v-55h108v55" fill="#d2b58c" stroke="#a8906e" stroke-width="4"/><path d="M677 239h129m-82-13h35" stroke="#a8906e" stroke-width="7"/><path d="M575 191v104m0-91q33-31 53-1" stroke="#aab2a1" stroke-width="7" fill="none"/><path d="M525 295h109" stroke="#99a28e" stroke-width="5"/><path d="M358 109h214l-30-55H388z" fill="#b7b59b"/><path d="M419 52V19h94v33" fill="#cac4ac"/><g class="vertical-steam" stroke="#d9cfb6" stroke-width="5" stroke-linecap="round" fill="none"><path d="M430 212q-17-23 0-49t0-49m41 99q17-24 0-49t0-49m255 94q-16-23 0-46"/></g>${plant(879,296,.55)}<path d="M758 99v91m28-91v91m29-91v91" stroke="#b59a78" stroke-width="6"/><circle cx="758" cy="198" r="10" fill="#c4b99b"/><ellipse cx="787" cy="199" rx="9" ry="14" fill="#b8a783"/>`;
  const television=`<rect x="340" y="317" width="543" height="147" rx="4" fill="#b89c79" stroke="#a08665" stroke-width="4"/><path d="M368 335h181v100H368z" fill="#a18e70"/><path d="M574 338h282v96H574z" fill="#c9b18c"/><path d="M712 341v91" stroke="#a88c69" stroke-width="3"/><path d="M607 370h43m115 0h43" stroke="#ead8b8" stroke-width="6"/><path d="M368 465v26m485-26v26" stroke="#a08665" stroke-width="10"/><rect x="443" y="126" width="318" height="184" rx="21" fill="#ae8e68" stroke="#8f775b" stroke-width="4"/><rect x="459" y="142" width="242" height="151" rx="22" fill="#758771"/><path d="m483 247 66-58 67 58v43H483" fill="#d4d6b4"/><path d="m476 245 75-66 76 66" stroke="#93a181" stroke-width="7" fill="none"/><circle cx="661" cy="170" r="15" fill="#ded5a6"/><circle cx="729" cy="162" r="9" fill="#dbc8a0"/><circle cx="729" cy="197" r="9" fill="#dbc8a0"/><path d="M718 237h23m-23 9h23m-23 9h23" stroke="#857359" stroke-width="3"/><path d="m566 124-36-42m36 42 33-47" stroke="#93816a" stroke-width="4"/>${plant(851,317,.7)}<path d="M355 278h54v37h-54z" fill="#c9b592"/><path d="m372 274-7-55 34-4 7 56z" fill="#9cab8b"/><path d="M383 356v62m22-62v62m19-54v54m19-61v61m19-55v55" stroke="#aeb89b" stroke-width="12"/>`;
  const shoes=Array.from({length:8},(_,i)=>`<path d="M${548+(i%4)*67} ${295+Math.floor(i/4)*84}q-9 20 11 24h39v-13l-24-4-8-15z" fill="${['#b7987d','#9eac95','#c6ad8c','#a59b83'][i%4]}"/>`).join('');
  const entrance=`<path d="M302 71h180v407H302z" fill="#c6b294" stroke="#ab9373" stroke-width="6"/><path d="M325 96h134v346H325z" fill="#d5c3a7" stroke="#b29a79" stroke-width="3"/><circle cx="438" cy="285" r="6" fill="#9b8566"/><path d="M524 237h333v212H524z" fill="#c1a880" stroke="#a38c6a" stroke-width="4"/><path d="M530 320h322m-322 83h322" stroke="#a38c6a" stroke-width="8"/>${shoes}<path d="M501 462h381v14H501z" fill="#ac936c"/>${plant(825,236,.65)}<path d="M556 206h63v29h-63z" fill="#d5c5a5"/><path d="M923 396V177m-38 44h76m-39-44 26 20" stroke="#ac9879" stroke-width="6" fill="none"/><path d="M899 229q0 112 20 172" stroke="#849982" stroke-width="12" stroke-linecap="round"/><ellipse cx="934" cy="442" rx="43" ry="10" fill="#bba98b"/><path d="M895 421h78l-9 44h-62z" fill="#c9b594"/><ellipse cx="635" cy="496" rx="143" ry="28" fill="#c8b496"/>`;
  const bed=`${windowPane(793,89,182,179)}<path d="M778 79q-22 103-3 206h50q-41-117-15-206m183 0q24 109 1 206h-49q41-101 17-206" fill="#d7c4a8"/><rect x="343" y="196" width="393" height="258" rx="42" fill="#b69974" stroke="#9c8262" stroke-width="4"/><path d="M368 226h342v93H368z" fill="#cab898"/><path d="m332 345 38-70h334l40 70v126H332z" fill="#d5d1b1" stroke="#b1ae8d" stroke-width="3"/><path d="M333 348h409v113H333z" fill="#b3bd9e"/><path d="M365 378h348m-348 29h348m-348 28h348" stroke="#cad0b2" stroke-width="3"/><path d="m395 287 104-5 7 55-111 5zm185-2 101 3 2 53-106-5z" fill="#ece0c8" stroke="#c5b899" stroke-width="3"/><path d="M347 470v27m382-27v27" stroke="#9c8262" stroke-width="11"/><path d="M770 366h141v103H770z" fill="#c2a880"/><path d="M782 385h118m-118 40h118" stroke="#a8916d" stroke-width="3"/><path d="M840 365V271m-37 0h76l-16-55h-45z" fill="#dcc59c" stroke="#a8916d" stroke-width="3"/>`;
  const sofa=`<rect x="334" y="208" width="521" height="185" rx="43" fill="#95a489" stroke="#7c8f72" stroke-width="4"/><path d="M594 229v158" stroke="#7e9277" stroke-width="4"/><rect x="302" y="323" width="585" height="122" rx="27" fill="#a6b298" stroke="#7e9277" stroke-width="4"/><path d="M323 445v38m543-38v38" stroke="#a18a67" stroke-width="11"/><path d="m370 260 99-7 11 98-102 8z" fill="#d6be9c"/><path d="m713 254 105 21-19 98-110-25z" fill="#c2c8aa"/><path d="m822 285 48 9v136h-48z" fill="#d4bba0"/><ellipse cx="592" cy="483" rx="190" ry="35" fill="#c2a17a"/><path d="M590 497v64m-135-62-17 62m295-62 17 62" stroke="#a38c69" stroke-width="7"/><path d="m570 459 80-5 18 16-80 8z" fill="#e5d8bc"/><path d="M509 452h32v25h-32z" fill="#ece1c7"/>${plant(990,466,1.15)}<path d="M228 462V185m-45 0h88l-15-68h-57z" fill="#d3bb92" stroke="#a39272" stroke-width="4"/>`;
  const table=`<g stroke="#a38c6a" stroke-width="8" fill="#c5b28e"><path d="M356 306V198h113v155m-113-96h113M742 306V198h113v155m-113-96h113M401 499V393h114v140m-114-93h114M718 499V393h114v140m-114-93h114"/></g><ellipse cx="608" cy="337" rx="282" ry="93" fill="#c2a27d" stroke="#aa8e6c" stroke-width="5"/><path d="M607 402v128m-198-150-27 121m425-121 27 121" stroke="#a38b69" stroke-width="12"/><ellipse cx="608" cy="331" rx="201" ry="56" fill="#ded0ae"/><ellipse cx="543" cy="321" rx="50" ry="19" fill="#edf0d4" stroke="#b3b89b" stroke-width="3"/><path d="M509 317q30-23 65 1-26 26-65-1" fill="#95a679"/><ellipse cx="664" cy="352" rx="46" ry="16" fill="#e9ddbf" stroke="#b4a181" stroke-width="3"/><path d="M636 352q26-21 57-3" fill="#cfac82"/><g fill="#ece2c9" stroke="#b7a482" stroke-width="3"><path d="M433 299q24 43 49 0zM726 313q25 43 50 0zM555 374q24 38 49 0zM627 281q24 38 49 0z"/></g><path d="m485 283 38-14m199 63 31 15m-166 39 41 1" stroke="#9f8a6b" stroke-width="4"/>${plant(912,455,1.1)}<path d="M256 126h62v88h-62z" fill="#c9b68d"/><path d="M287 213v84" stroke="#aa9978" stroke-width="3"/>`;

  const configs = [
    {id:'people',page:pages[0],label:'人生的场景，一页一页往下走',note:'上下滑动，走过一个人的校园、街巷与生活。',
      names:['校园 · 那时的我们','操场 · 跑过有风的日子','商场 · 走进热闹的人间','家 · 总有一盏灯等着','游乐园 · 把快乐也留下'],art:[school,playground,mall,house,amusement]},
    {id:'family',page:pages[1],label:'家里的物件，藏着日常的温度',note:'上下滑动，从一排晾衣走到一家人的饭桌。',
      names:['晾衣 · 晒过太阳的味道','灶台 · 一家人的饭香','电视柜 · 围坐着看一集','玄关 · 熟悉的脚步回来了','卧房 · 放下疲惫的地方','沙发 · 靠在一起说说话','餐桌 · 平常日子，也要好好吃饭'],art:[clothes,stove,television,entrance,bed,sofa,table]}
  ];
  const backdrop=document.createElement('div');
  backdrop.className='vertical-scenery-backdrop';
  backdrop.setAttribute('aria-hidden','true');
  document.body.prepend(backdrop);
  const picture=config=>`<svg class="vertical-scene-picture" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${config.art.map((art,index)=>`<g transform="translate(0 ${index*700})"><path d="M100 491q484-83 998 4l-53 73H145z" fill="${index%2?'#e3dcc6':'#e5d7c0'}" opacity=".65"/>${art}</g>`).join('')}</svg>`;
  for (const config of configs) {
    const panel=document.createElement('section');
    panel.className='vertical-scroll-story';
    panel.setAttribute('aria-label',config.id==='people'?'人物生活场景长卷':'家庭日常物件长卷');
    panel.innerHTML=`<div class="vertical-story-caption"><p class="vertical-story-chapter">${config.names[0]}</p><button type="button" class="vertical-story-motion" aria-pressed="false">暂停背景动效</button></div>`;
    const anchor=config.page.querySelector(config.id==='people'?'.section-head':'.book-tabs');
    if (!anchor) continue;
    anchor.after(panel);
    config.panel=panel;
    config.page.classList.add('vertical-scenery-page');
    config.caption=panel.querySelector('.vertical-story-chapter');
    config.button=panel.querySelector('button');
    config.canvases=[];
    config.progress=0;
    config.button.addEventListener('click',()=>{
      paused=!paused;
      try { sessionStorage.setItem(preference,paused?'yes':'no'); } catch { /* Optional preference. */ }
      sync();
    });
  }
  let active=null, frame=0, target=0, previousTime=0;
  function available() { return active && !paused && !reduce.matches && !document.hidden && !document.querySelector('dialog[open]'); }
  function paint(config,progress) {
    for (const canvas of config.canvases) {
      const y=clamp(progress*(config.art.length-1)*700 + canvas.offset,0,(config.art.length-1)*700);
      canvas.svg.setAttribute('viewBox',`0 ${y.toFixed(2)} 1200 700`);
    }
    config.caption.textContent=config.names[Math.round(progress*(config.names.length-1))];
  }
  function measure() {
    if (!active) return;
    paint(active,active.progress);
    queue();
  }
  function draw(time) {
    frame=0;
    if (!available()) { previousTime=0; return; }
    const dt=previousTime?Math.min(50,time-previousTime):16;
    previousTime=time;
    active.progress+=(target-active.progress)*(1-Math.exp(-dt/85));
    if (Math.abs(target-active.progress)<.0005) active.progress=target;
    paint(active,active.progress);
    if (active.progress!==target) frame=requestAnimationFrame(draw);
    else previousTime=0;
  }
  function queue() {
    if (!available()) return;
    const extent=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
    target=clamp(window.scrollY/extent);
    if (!frame) frame=requestAnimationFrame(draw);
  }
  function sync() {
    const next=configs.find(config=>config.panel && !config.page.classList.contains('hidden')) || null;
    const changed=next!==active;
    if(changed) {
      if(frame)cancelAnimationFrame(frame);
      frame=0;previousTime=0;
      if(active)active.canvases=[];
      active=next;
      if(active) {
        backdrop.innerHTML=`<div class="vertical-side-scene vertical-side-left">${picture(active)}</div><div class="vertical-side-scene vertical-side-right">${picture(active)}</div>`;
        active.canvases=[...backdrop.querySelectorAll('svg')].map((svg,index)=>({svg,offset:index ? 250 : 0}));
        backdrop.dataset.scene=active.id;
      }
    }
    document.body.classList.toggle('has-vertical-scenery',!!active);
    document.body.classList.toggle('vertical-scenery-running',!!available());
    for (const config of configs) {
      if(!config.panel)continue;
      config.button.disabled=reduce.matches;
      config.button.setAttribute('aria-pressed',String(paused || reduce.matches));
      config.button.textContent=reduce.matches?'已跟随系统减少动效':paused?'开启背景动效':'暂停背景动效';
    }
    if(!available() && frame) {cancelAnimationFrame(frame);frame=0;previousTime=0;}
    if(active && reduce.matches) {active.progress=0;paint(active,0);}
    if(changed)measure();
    if(available())queue();
  }
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',measure,{passive:true});
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener?.('change',sync);
  const routeObserver=new MutationObserver(sync);
  for(const config of configs)routeObserver.observe(config.page,{attributes:true,attributeFilter:['class']});
  const dialogObserver=new MutationObserver(records=>{if(records.some(record=>record.target.tagName==='DIALOG'))sync();});
  dialogObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  if(typeof ResizeObserver!=='undefined') {
    const observer=new ResizeObserver(measure);
    for(const config of configs) {
      observer.observe(config.page);
    }
  }
  window.addEventListener('pagehide',()=>{if(frame)cancelAnimationFrame(frame);frame=0;document.body.classList.remove('vertical-scenery-running');});
  window.addEventListener('pageshow',sync);
  sync();
})();
