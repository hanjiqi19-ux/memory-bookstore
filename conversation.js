(() => {
  'use strict';
  const form = $('#memoryForm'), modal = $('#editor');
  const mic = $('#record').parentElement, save = $('#saveButton').parentElement;
  const head = modal.querySelector('h2');
  modal.querySelector(':scope > .hint').hidden = true;
  form.querySelector('.record-modes').remove();
  $('#book-record-hint').remove();
  const button = (cmd,label,cls='plain') => '<button class="'+cls+'" type="button" data-talk="'+cmd+'">'+label+'</button>';
  const block = (name, html='') => {
    const el = document.createElement('section');
    el.className = 'talk-'+name;
    el.innerHTML = html;
    form.append(el);
    return el;
  };
  const intro = block('intro','<h3 id="talk-question"></h3><p id="talk-lead">想到哪里，就说到哪里。</p>');
  const voice = block('voice');
  voice.append(mic,$('#recordStatus'),$('#audioPreview'));
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  const option=document.createElement('label');
  option.hidden=true;
  option.className='room-check';
  option.innerHTML='<input type="checkbox">同时在本机转成中文草稿（需核对）';
  voice.append(option);
  const dictation=option.firstChild;
  let recognition=null, transcript='', finalizing=false;
  async function checkDictation(){
    if(!Recognition?.available || !('processLocally' in Recognition.prototype))return;
    try{
      if(await Recognition.available({langs:['zh-CN'],processLocally:true})==='available')option.hidden=false;
    }catch{ /* Keep the recorder usable without a local language pack. */ }
  }
  checkDictation();
  function stopDictation(){
    const active=recognition;
    recognition=null;
    finalizing=false;
    try{active?.abort();}catch{}
  }
  function finishDictation(){
    const active=recognition;
    if(!active)return;
    finalizing=true;
    return new Promise(resolve=>{
      const done=()=>{
        clearTimeout(timer);
        if(active===recognition)stopDictation();
        resolve();
      };
      const timer=setTimeout(done,1300);
      active.onend=done;
      try{active.stop();}catch{done();}
    });
  }
  function startDictation(){
    if(option.hidden || !dictation.checked || !modal.open || recorder?.state!=='recording')return;
    stopDictation();
    try {
      const active=new Recognition();
      active.processLocally=true;
      if(active.processLocally!==true)return;
      recognition=active;
      active.lang='zh-CN';
      active.continuous=true;
      active.interimResults=false;
      active.onresult=e=>{
        if(active!==recognition||!modal.open||(!finalizing&&recorder?.state!=='recording'))return;
        for(let i=e.resultIndex;i<e.results.length;i++){
          if(!e.results[i].isFinal)continue;
          const line=e.results[i][0].transcript.trim();
          if(!line)continue;
          transcript+=line+'\n';
          $('#body').value+=($('#body').value?'\n':'')+line;
          if(stage==='tell')showMode('write');
        }
      };
      active.onerror=()=>{if(recognition===active)warn('本机转写暂停了，原声仍在录制。');};
      active.start();
    }catch{stopDictation();warn('本机转写未能开启，可以继续录音。');}
  }
  const picture = block('photo');
  picture.append($('label[for=photo]'),$('#photo'),$('#photoStatus'));
  const writing = block('write');
  writing.append($('label[for=body]'),$('#body'));
  const modes = block('modes',button('photo','拿张照片来说')+button('write','我想自己写')+button('voice','也说一段'));
  const next = block('next',button('ask','再问我一句')+button('review','讲好了，看看这一页','btn'));
  const page = block('page','<p class="talk-date"></p><h3></h3><div class="talk-medium"></div><p class="talk-copy"></p>'+button('revise','修改整理稿')+button('more','再补充一点'));
  const extras = block('extras');
  extras.append($('label[for=title]'),$('#title'),...form.querySelectorAll('.memory-fields'),$('#book-story-details'),$('#book-chronicle-fields'));
  extras.insertAdjacentHTML('beforeend','<details class="book-details" id="talk-original"><summary>原话 · 仅自己可见</summary><p></p></details>');
  const finish = block('finish','<label class="room-check"><input type="checkbox" id="talk-unfinished">还没想起来，留给以后再想</label>');
  finish.append($('label[for=book-audience]'),$('#book-audience'),$('#book-target-field'),$('#book-visibility'));
  finish.insertAdjacentHTML('beforeend','<p class="hint" id="book-record-hint"></p>');
  const notice = block('notice');
  notice.setAttribute('role','status');
  const foot = block('foot');
  foot.append($('#book-draft-save'),save);
  form.querySelector(':scope > p.hint')?.remove();
  $('#saveButton').textContent='就这样保存';
  $('#body').placeholder='比如，那天我还没学会骑车……';
  $('label[for=body]').textContent='我记得……';
  $('label[for=book-audience]').textContent='给谁看？';
  let original='', prompt='', stage='', follow=0, busy=false, pending=null, revising=false;
  const title = m => (m.body || '').split(/[。！？！\n]/)[0].trim().slice(0,26) || (m.photo?'一张照片':'一段原声');
  const time = body => {
    const found=String(body).match(/(?:大约|大概|约)?(?:1[89]|20)\d{2}\s*年(?:代|(?:1[0-2]|0?[1-9])月(?:\d{1,2}[日号])?)?/g);
    return found?.length===1 ? found[0] : '';
  };
  function warn(text) { notice.textContent=text; if(text) notice.scrollIntoView({block:'nearest'}); }
  function filled() { return !!(audioData || photoData || $('#body').value.trim()); }
  function controls() {
    const ready=filled() && !pending;
    next.hidden=stage!=='tell'||(!ready&&!busy);
    next.querySelector('[data-talk=review]').disabled=busy||!!pending;
    foot.hidden=stage==='tell'&&!ready;
    save.hidden=stage==='tell';
    $('#book-draft-save').disabled=busy||!!pending;
    $('#book-record-paused').disabled=false;
    $('#record').textContent=busy ? (recorder?.state==='recording'?'结束录音':'正在准备…') : audioData?'重新录音':'点一下，开始讲';
    $('#saveButton').disabled=busy||!!pending;
  }
  function showMode(mode) {
    ({voice,picture,writing,photo:picture,write:writing})[mode].hidden=false;
    modes.querySelector('[data-talk='+mode+']').hidden=true;
    if(mode==='photo' && !prompt) $('#talk-question').textContent='这张照片是在哪里拍的？';
  }
  function display(state,mode='voice') {
    stage=state;
    const edit=state==='edit', tell=state==='tell';
    head.textContent=edit?'补充资料与分享':tell?'您想讲点什么？':'看看这一页';
    intro.hidden=!tell;
    extras.hidden=!edit;
    finish.hidden=tell;
    page.hidden=tell||edit;
    modes.hidden=!tell;
    voice.hidden=picture.hidden=writing.hidden=!edit;
    for(const b of modes.children) b.hidden=false;
    if(tell) {
      showMode(mode);
      if($('#body').value) showMode('write');
      if(photoData) showMode('photo');
      if(audioData) showMode('voice');
    }
    if(state==='review') {
      const body=$('#body').value.trim();
      if(!original) original=transcript.trim()||body;
      page.querySelector('h3').textContent=$('#title').value||title({body,photo:photoData});
      page.querySelector('.talk-date').textContent=$('#book-time').value||$('#year').value||time(body)||'时间待补';
      page.querySelector('.talk-copy').textContent=body;
      page.querySelector('.talk-medium').innerHTML=(photoData?'<img alt="选中的照片" src="'+esc(photoData)+'">':'')+
        (audioData?'<p>听听我的原话</p><audio controls src="'+esc(audioData)+'"></audio>':'');
    } else page.querySelector('.talk-medium').replaceChildren();
    $('#talk-original').hidden=!original;
    $('#talk-original p').textContent=original;
    $('#book-record-hint').textContent=window.bookstore.circleContext().signedIn?'整理稿、照片和录音按上述范围分享。原话文字单独留给自己。':'只保存在这个浏览器。家人还看不到，请记得备份。';
    $('#editor').scrollTop=0;
    notice.textContent='';
    controls();
  }
  const prompts=[
    [/自行车|骑车/,['那时候骑的是什么样的自行车呀？','还记得第一次骑它去了哪里吗？']],
    [/吃|菜|味|饭|锅|厨房/,['谁做这道菜最拿手？','用的哪口锅？调味又是怎么拿捏的？','最后一口，通常留给谁？']],
    [/方言|乡音|口头禅|家乡话/,['这句话换成普通话，是什么意思？','谁最常说？一般在什么场合说？']],
    [/游戏|画片|放学/,['您那里管它叫什么？','你们那时的玩法有什么不同？']],
    [/信|写给/,['以前写信，您怎么称呼对方？','有什么话当时没说出口？']],
    [/照片|合影/,['站在旁边的那个人是谁？','拍完照，你们去了哪儿？']]
  ];
  function ask() {
    const text=$('#body').value+' '+prompt+' '+(photoData?'照片':'')+$('#category').value;
    const pool=[...(prompts.find(([re])=>re.test(text))?.[1]||[]),'那会儿您住在哪里？','身边还有谁？','现在想起来，您是什么心情？'];
    $('#talk-question').textContent=pool[follow++%pool.length];
    $('#talk-lead').textContent='可以接着讲，也可以到这里就好。';
    if(audioData && !busy) showMode('write');
    modal.scrollTop=0;
  }
  form.addEventListener('input',()=>{if(stage==='tell')controls();});
  form.addEventListener('click',e=>{
    const cmd=e.target.closest('[data-talk]')?.dataset.talk;
    if(!cmd)return;
    if(cmd==='ask') return ask();
    if(cmd==='review') {
      if(!filled()||busy||pending)return;
      $('#audioPreview').pause();
      display('review');
      form.dispatchEvent(new Event('input'));
      return;
    }
    if(cmd==='more'||cmd==='revise') {
      revising=cmd==='revise';
      display('tell','write');
      if(!revising) ask();
      else $('#talk-question').textContent='哪一句想换个说法？';
      $('#body').focus();
      return;
    }
    showMode(cmd);
    if(cmd==='photo')$('#photo').click();
    else $(cmd==='write'?'#body':'#record').focus();
  });
  $('#removeAudio').addEventListener('click',()=>{controls();form.dispatchEvent(new Event('input'));});
  modal.addEventListener('cancel',e=>{if(busy||pending)e.preventDefault();});
  modal.addEventListener('close',()=>{stopDictation();page.querySelector('.talk-medium').replaceChildren();});
  function lock(value) {
    busy=value;
    dictation.disabled=value;
    if(!value)stopDictation();
    for(const b of modal.querySelectorAll('[data-close=editor],#removeAudio')) b.disabled=busy||!!pending;
    controls();
  }
  window.conversation={
    title,time,warn,busy:lock,startDictation,stopDictation,finishDictation,
    loading(file){pending=file;lock(busy);},
    loaded(file){if(file===pending){pending=null;lock(busy);}},
    ready(){if(stage==='tell'){if(filled()&&!busy&&!pending)display('review');return false;}return !pending&&!busy;},
    fields(){return {verbatim:original||transcript.trim(),unfinished:$('#talk-unfinished').checked};},
    begin(mode='voice',question='',memory={}){
      prompt=String(question||'');
      stopDictation();transcript='';dictation.checked=false;
      follow=0;pending=null;revising=false;
      original=memory.verbatim||memory.body||'';
      $('#talk-unfinished').checked=!!memory.unfinished;
      $('#talk-question').textContent=prompt||'您刚刚想起了什么？';
      $('#talk-lead').textContent='想到哪里，就说到哪里。';
      $('#body').placeholder='从想得起来的那一句写起……';
      $('#recordStatus').textContent='录音时可以暂停、继续，结束后可以回听。';
      $('#book-story-details').open=false;
      $('#talk-original').open=false;
      lock(false);
      display(mode==='edit'||mode==='resume'?'edit':'tell',mode);
      if(stage==='tell') $(mode==='write'?'#body':mode==='photo'?'#photo':'#record').focus({preventScroll:true});
    }
  };
})();
