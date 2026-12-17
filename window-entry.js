(() => {
  'use strict';
  const home = document.getElementById('book-room');
  if (!home || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  // Show the canal entrance once even to visitors who saw the old courtyard.
  const seenKey = 'memory-bookstore-stories:window-entered:canal-v2';
  const pauseKey = 'memory-bookstore-stories:window-paused:v1';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const read = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { sessionStorage.setItem(key, value); } catch { /* The entrance also works without browser storage. */ } };
  let paused = read(pauseKey) === 'yes';
  let state = 'closed', timers = new Set(), returnFocus = null;

  const stillLife = `<svg class="porch-still-life" viewBox="0 0 220 126" aria-hidden="true">
    <defs>
      <linearGradient id="tin"><stop stop-color="#526762"/><stop offset=".3" stop-color="#d3c9a1"/><stop offset=".7" stop-color="#9c9473"/><stop offset="1" stop-color="#4f5a4d"/></linearGradient>
      <linearGradient id="binding" x2=".35" y2="1"><stop stop-color="#886048"/><stop offset="1" stop-color="#3f3325"/></linearGradient>
    </defs>
    <ellipse cx="110" cy="118" rx="108" ry="7" fill="#462711" opacity=".22"/>
    <path d="M14 72h44l-3 41q-20 8-38 0z" fill="url(#tin)" stroke="#47493a"/><ellipse cx="36" cy="72" rx="22" ry="4" fill="#503823" stroke="#e8d8b0"/>
    <path d="M15 80q17 6 42 0l-1 24q-19 6-40 0" fill="#9d3c2b" opacity=".8"/><path d="M18 90l35 3m-25 1 16 4" stroke="#e4c08a" stroke-width="3"/>
    <g stroke="#3f5937" fill="#738942"><path fill="none" stroke-width="2" d="M35 72Q42 45 29 17M36 72Q17 51 15 31M38 72Q46 35 62 33"/>
      <path d="M36 54Q6 20 3 48Q14 59 36 54M39 62Q45 37 70 50Q66 67 39 62M34 40Q47 18 52 26T34 40M30 30Q4 24 15 13Q29 15 30 30"/>
    </g><g fill="#bc3926"><circle cx="30" cy="14" r="9"/><circle cx="20" cy="15" r="6"/><circle cx="15" cy="32" r="8"/><circle cx="61" cy="32" r="10"/><circle cx="68" cy="25" r="5"/></g><path d="M21 13l6-2m31 19 7-2" stroke="#ff9264" stroke-width="4"/>
    <path d="M70 104l106-11 25 21-111 10z" fill="#455d4f"/>
    <path d="M89 111l109-10 1 11-110 10-17-10v-11" fill="#e8d7ad" stroke="#8f7350"/>
    <path d="M71 102l103-10 24 10-109 12z" fill="#617b68"/>
    <path d="M77 96l97-9 14 13-98 10-13-5z" fill="url(#binding)"/>
    <path d="M90 101l97-9v7l-97 9z" fill="#f4e2ba"/>
    <path d="M74 93l99-10 17 10-101 10z" fill="#795139"/>
    <path d="M146 99l32-3 23 8-31 4z" fill="#647978" stroke="#fffbef" stroke-width="3"/>
    <g stroke="#513c2c" stroke-width="2.5" fill="#def0f450" transform="rotate(-6 132 86)"><ellipse cx="110" cy="89" rx="17" ry="7"/><ellipse cx="151" cy="89" rx="17" ry="7"/><path d="M126 88q4-5 9 0m31-2-49-7-12 4m-10 3 52-7 11 4" fill="none"/></g>
  </svg>`;

  const dialog = document.createElement('dialog');
  dialog.className = 'memory-porch';
  dialog.setAttribute('aria-labelledby', 'porch-title');
  dialog.setAttribute('aria-describedby', 'porch-description');
  dialog.innerHTML = `<div class="porch-top"><div class="porch-sign"><span class="porch-seal" aria-hidden="true">记忆<br>书店</span><span class="porch-sign-name">家人故事</span></div><button type="button" class="porch-skip">直接进店 →</button></div>
    <div class="porch-layout"><div class="porch-copy"><div class="porch-kicker">记忆书店　/　家人故事</div><h2 id="porch-title">推开窗，<br><em>家就在这儿。</em></h2><p id="porch-description">石桥下，水面一闪一闪的。<br>您小时候的窗外是什么样子？</p><p class="porch-handnote">轻点窗户，或从中间向外推。</p></div>
    <div><div class="porch-view"><button type="button" class="porch-window" aria-label="推开双扇木窗，进入记忆书店" autofocus><span class="porch-garden"><canvas width="800" height="640" class="porch-landscape" aria-hidden="true"></canvas></span>
      <span class="porch-shutter porch-shutter-left" aria-hidden="true">${'<span class="porch-pane"></span>'.repeat(6)}<span class="porch-handle"></span></span><span class="porch-shutter porch-shutter-right" aria-hidden="true">${'<span class="porch-pane"></span>'.repeat(6)}<span class="porch-handle"></span></span><span class="porch-touch" aria-hidden="true"><span>↔</span>轻点推开窗</span></button>
      <span class="porch-sill" aria-hidden="true"></span>${stillLife}<span class="life-curtain" aria-hidden="true"></span><svg class="life-keys" viewBox="0 0 48 115" aria-hidden="true"><circle cx="29" cy="7" r="5" fill="#513725"/><path d="M29 7l-7 41 9-4z" fill="#a54834"/><circle cx="24" cy="51" r="12" fill="none" stroke="#dcc380" stroke-width="3"/><path d="M15 58L6 93l10 2m11-33 5 39 10-2-1-8-7 1" stroke="#674321" stroke-width="7" fill="none"/><path d="M14 57L5 92l10 2m11-33 5 39 10-2-1-8-7 1" stroke="#c4a368" stroke-width="4" fill="none"/></svg><span class="life-tea" aria-hidden="true"><i></i></span><canvas class="porch-incoming-bird" width="800" height="640" aria-hidden="true"></canvas></div><span class="porch-status" role="status" aria-live="polite">柳枝轻轻摇，等您来推窗。</span></div></div>
    <div class="porch-foot"><button type="button" class="porch-sound">打开音效</button><button type="button" class="porch-rain">听雨模式</button><button type="button" class="porch-motion" aria-pressed="false">暂停窗外动效</button></div>`;
  document.body.append(dialog);
  window.living?.update();
  const windowButton = dialog.querySelector('.porch-window');
  const pauseButton = dialog.querySelector('.porch-motion');
  const status = dialog.querySelector('.porch-status');
  const scene = window.CanvasRenderingContext2D ? window.canalScene?.(dialog) : null;
  const insideBird = dialog.querySelector('.porch-incoming-bird');

  const invitation = document.createElement('aside');
  invitation.className = 'porch-invitation';
  invitation.setAttribute('aria-label', '窗边小景');
  invitation.innerHTML = `<p><svg viewBox="0 0 60 40" fill="none" aria-hidden="true"><path d="M8 4q24-5 46 7M25 4q-9 13-4 30M39 6q-8 12-4 26" stroke="#8e9b72" stroke-width="1.5"/><path d="M22 13q-12-2-11 8 10 0 11-8m0 11q-12 1-9 10 9-3 9-10M36 15q-10-1-10 8 9-1 10-8m0 10q8 0 7 8-9-1-7-8" fill="#9ba67a"/></svg>家里的窗</p><button class="porch-replay" type="button">再推一次窗 <span aria-hidden="true">↗</span></button>`;
  home.prepend(invitation);

  const soundButton=dialog.querySelector('.porch-sound'), rainButton=dialog.querySelector('.porch-rain');
  let sounds=read('porch:sounds')==='yes', rain=false, drag=null;
  function controls(){
    soundButton.setAttribute('aria-pressed',String(sounds));
    soundButton.textContent=sounds?'关闭音效':'打开音效';
    rainButton.setAttribute('aria-pressed',String(rain));
    rainButton.textContent=rain?'换回晴天':'窗外下雨';
    dialog.classList.toggle('rainy',rain);
  }
  controls();
  soundButton.addEventListener('click',()=>{
    sounds=!sounds;write('porch:sounds',sounds?'yes':'no');controls();
    if(!sounds)window.living?.quiet();
    else if(!window.living?.effect(rain?9:8))status.textContent='当前设备未能播放音效。';
  });
  rainButton.addEventListener('click',()=>{
    rain=!rain;controls();scene?.sync(still());
    if(sounds)window.living?.effect(rain?9:8);
  });
  windowButton.addEventListener('pointerdown',event=>{
    if(state!=='waiting')return;
    drag=event.clientX;
    windowButton.setPointerCapture?.(event.pointerId);
  });
  windowButton.addEventListener('pointermove',event=>{
    if(drag!==null&&Math.abs(event.clientX-drag)>40){drag=null;enter();}
  });
  for(const type of ['pointercancel','pointerup','lostpointercapture'])windowButton.addEventListener(type,()=>{drag=null;});
  function later(callback, delay) {
    const timer = setTimeout(() => { timers.delete(timer); callback(); }, delay);
    timers.add(timer);
    return timer;
  }
  function clearTimers() { timers.forEach(clearTimeout); timers.clear(); }
  function still() { return motion.matches || paused; }
  function updateMotion() {
    dialog.classList.toggle('is-paused', paused);
    dialog.classList.toggle('is-still', still());
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.textContent = motion.matches ? '已跟随系统减少动效' : paused ? '开启窗外动效' : '暂停窗外动效';
    pauseButton.disabled = motion.matches;
    if(dialog.open)scene?.sync(still());
  }
  function show() {
    if (dialog.open || document.querySelector('dialog[open]')) return;
    clearTimers();
    returnFocus = document.activeElement;
    state = 'waiting';
    const hour=new Date().getHours();
    const period=hour<5||hour>=20?5:hour<8?0:hour<11?1:hour<14?2:hour<17?3:4;
    dialog.setAttribute('data-hour',String(period));
    dialog.querySelector('#porch-description').textContent=[
      '桥那头响起了车铃。您家早饭常吃什么？','风吹过柳梢。您小时候，推开窗能看见什么？','厨房传来切菜声。今天谁掌勺？',
      '树荫刚好遮住门口。放学后，您常去谁家玩？','天快黑了。小时候谁喊您回家吃饭？','窗外静下来了。睡前想听一段谁的故事？'
    ][period];
    windowButton.classList.remove('is-open');
    windowButton.removeAttribute('aria-disabled');
    insideBird.classList.remove('is-flying');
    dialog.classList.remove('is-leaving');
    status.textContent = still() ? '轻点木窗，进来坐坐。' : '柳枝轻轻摇，等您来推窗。';
    updateMotion();
    try { dialog.showModal(); } catch { state = 'closed'; return; }
    document.body.classList.add('porch-is-active');
    windowButton.focus({preventScroll: true});
    scene?.show(still());
  }
  function finish() {
    scene?.stop();
    clearTimers();
    state = 'closed';
    write(seenKey, 'yes');
    if(sounds)window.living?.quiet();
    dialog.close();
  }
  function cleanup() {
    scene?.stop();
    clearTimers();
    state = 'closed';
    document.body.classList.remove('porch-is-active');
    write(seenKey, 'yes');
    insideBird.classList.remove('is-flying');
    if (returnFocus?.isConnected && returnFocus !== document.body) returnFocus.focus({preventScroll: true});
  }
  function enter() {
    if (state !== 'waiting') return;
    clearTimers();
    state = 'opening';
    if(sounds){
      window.living?.effect(7);
      later(()=>window.living?.effect(rain?9:[1,8,3,4,0,5][Number(dialog.getAttribute('data-hour'))]),1140);
    }
    windowButton.classList.add('is-open');
    windowButton.setAttribute('aria-disabled', 'true');
    status.textContent = '窗开了，欢迎回到记忆书店。';
    if (still()) { finish(); return; }
    later(() => {
      if (still()) return;
      insideBird.classList.add('is-flying');
      scene?.visit();
    }, 650);
    if(scene)later(()=>{status.textContent='一只小麻雀落在了窗台上。';},1950);
    later(() => {
      if (still()) { finish(); return; }
      state = 'leaving';
      dialog.classList.add('is-leaving');
      later(finish, 650);
    }, 4220);
  }
  windowButton.addEventListener('click', enter);
  dialog.querySelector('.porch-skip').addEventListener('click', finish);
  dialog.addEventListener('cancel', event => { event.preventDefault(); finish(); });
  dialog.addEventListener('close', cleanup);
  invitation.querySelector('button').addEventListener('click', show);
  pauseButton.addEventListener('click', () => {
    paused = !paused;
    write(pauseKey, paused ? 'yes' : 'no');
    updateMotion();
    insideBird.classList.remove('is-flying');
    if (paused && state === 'opening') finish();
  });
  motion.addEventListener?.('change', () => {
    updateMotion();
    if (motion.matches && (state === 'opening' || state === 'leaving')) finish();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'opening') finish();
    else if (dialog.open) scene?.sync(still());
  });
  window.addEventListener('pagehide', () => { if (dialog.open) finish(); });
  updateMotion();
  const authenticationReturn = /(?:access_token|refresh_token|token_hash|type=recovery|error_description)=?/.test(location.hash + location.search) || new URLSearchParams(location.search).has('code');
  if ((!read(seenKey) || location.hash==='#open-window') && !authenticationReturn) requestAnimationFrame(show);
  window.addEventListener('hashchange',()=>{if(location.hash==='#open-window')show();});
})();
