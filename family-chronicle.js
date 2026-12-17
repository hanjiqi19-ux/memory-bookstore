(() => {
  'use strict';
  const photo = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const audio = /^data:audio\/[a-z0-9.+;=-]+;base64,[A-Za-z0-9+/=]+$/i;
  const yearOf = value => {
    const time = String(value || '');
    return Number(time.match(/\b([0-9]{1,4})\s*年/)?.[1] || time.match(/\b[0-9]{4}\b/)?.[0]) || null;
  };
  const dateName = item => item.chronicleTime || item.timeLabel || (item.year ? item.year+' 年' : item.date || '时间待补');
  function occurrence(value) {
    const match = String(value).match(/[0-9]{4}(?:\s*年\s*|[-/])([0-9]{1,2})(?:(?:\s*月\s*|[-/])([0-9]{1,2}))?/);
    const month = Number(match?.[1]) || 0, day = Number(match?.[2]) || 0;
    return (yearOf(value) ?? 10000)*10000 + (month<=12?month:0)*100 + (day<=31?day:0);
  }
  const timeOrder = (a,b) => occurrence(a.time)-occurrence(b.time) ||
    String(a.recordedAt || '').localeCompare(String(b.recordedAt || '')) || a.key.localeCompare(b.key);
  const host = () => $('#book-family-history');
  let options, selected = '', branch = '', person = '', request = 0;
  const phoneLayout = window.matchMedia?.('(max-width: 720px)');
  let direction = phoneLayout?.matches ? 'vertical' : 'horizontal';
  let inputMode = 'date', eventDate = '', eventYear = '', fontSize = '20';
  let dialogRequest = 0, spoken = null;
  let items = [], activeItems = [];
  function unique(values) { return [...new Set(values.filter(Boolean))]; }
  function media(data) {
    const picture = photo.test(data.photo || '') ? '<figure class="chronicle-photo"><img src="'+esc(data.photo)+'" alt="'+esc(data.title || '事件照片')+'"></figure>' : '';
    return picture + (audio.test(data.audio || '') ? '<audio controls preload="none" aria-label="回听原声" src="'+esc(data.audio)+'"></audio>' : '');
  }
  function optionsHtml(values, current, placeholder) {
    return '<option value="">'+placeholder+'</option>'+values.map(value=>
      '<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(value)+'</option>').join('');
  }
  function personLink(event, entry) {
    const picture = photo.test(entry.photo || '') ? '<img alt="" src="'+esc(entry.photo)+'">' :
      '<span aria-hidden="true">'+esc(Array.from(entry.name || '?')[0])+'</span>';
    return '<button class="plain chronicle-person" type="button" data-chronicle-person="'+esc(entry.id)+'" data-chronicle-event="'+esc(event.key)+'">'+
      picture+'<span>'+esc(entry.name)+'</span></button>';
  }
  function makeEvents(input) {
    const byPerson = new Map(input.people.map(item=>[item.id,item]));
    const byFamily = new Map(input.families.map(item=>[item.id,item.name]));
    const fromMine = input.memories.filter(item=>item.familyId || item.chronicleTime).map(item=>{
      const people = unique([item.personId,...(item.chroniclePeople || [])]).map(id=>byPerson.get(id)).filter(Boolean)
        .map(entry=>({id:entry.id,name:entry.name,photo:entry.photo}));
      const branches = unique([item.familyId,...(item.chronicleBranches || [])]).map(id=>byFamily.get(id)).filter(Boolean);
      return {key:'mine:'+item.id,kind:'mine',id:item.id,data:item,people,branches,
        recordedAt:item.recordedAt,time:dateName(item),year:yearOf(dateName(item)),audience:input.audiences[item.audience] || '仅自己'};
    });
    const ownedIds = new Set(fromMine.map(item=>item.id));
    const fromShared = input.shared.filter(item=>!item.own || !ownedIds.has(item.source_id)).map(item=>{
      const data = item.content;
      return {key:'shared:'+item.id,kind:'shared',id:item.id,data,branches:[item.space_name || '家族共享'],
        people:data.personLabel && data.personKey ? [{id:data.personKey,name:data.personLabel}] : [],
        recordedAt:data.recordedAt || item.published_at,time:dateName(data),year:yearOf(dateName(data)),audience:input.audiences[item.audience]};
    });
    const fromRoom = input.room.map(item=>({
      key:'room:'+item.id,kind:'room',id:item.id,data:item.data,people:item.people || [],branches:[item.branch],
      recordedAt:item.recordedAt,author:item.author || (!item.space?'本机记录者':''),time:dateName(item.data),year:yearOf(dateName(item.data)),audience:item.space?'此家庭成员':'仅此浏览器',
      space:item.space, additions:item.additions || []
    }));
    return fromMine.concat(fromShared,fromRoom).sort(timeOrder);
  }
  function originalButton(event) {
    return event.kind==='mine'?'<button class="plain" data-edit="'+esc(event.id)+'">编辑原记录</button>':
      event.kind==='shared'?'<button class="plain" data-publication="'+esc(event.id)+'">打开原故事与补充</button>':
        '<button class="plain" data-chronicle-original="'+esc(event.key)+'">打开家庭原记录与补充</button>';
  }
  function eventMeta(event) {
    return '<p class="memory-era">'+esc(event.time)+'</p><p class="hint">'+
      esc([event.recordedAt && '记录于 '+String(event.recordedAt).slice(0,10),event.author,event.audience].filter(Boolean).join(' · '))+
      '</p><div class="chronicle-people">'+event.people.map(entry=>personLink(event,entry)).join('')+'</div>';
  }
  function storyText(event) {
    const credits = [event.data.narrator && event.data.narrator+'口述',
      (event.data.organizer || event.data.scribe) && (event.data.organizer || event.data.scribe)+'整理'].filter(Boolean);
    return '<div class="chronicle-prose">'+esc(event.data.body || '')+'</div>'+
      (credits.length?'<p class="hint">'+esc(credits.join(' · '))+'</p>':'');
  }
  function renderDetail(event) {
    const index = activeItems.indexOf(event);
    const pager = '<div class="chronicle-page-controls"><button class="plain" data-chronicle-step="-1" '+(index<=0?'disabled':'')+
      '>上一页</button><span class="hint">第 '+(index+1)+' 页 / 共 '+activeItems.length+' 页</span><button class="plain" data-chronicle-step="1" '+
      (index>=activeItems.length-1?'disabled':'')+'>下一页</button></div>';
    return '<div class="chronicle-book">'+pager+'<div class="chronicle-spread">'+
      '<article class="chronicle-leaf chronicle-left">'+eventMeta(event)+'<h3>'+esc(event.data.title)+'</h3>'+media(event.data)+
      originalButton(event)+'</article>'+
      '<article class="chronicle-leaf chronicle-right"'+(index<activeItems.length-1?' data-chronicle-right-page':'')+'>'+
      storyText(event)+'<div id="chronicle-additions"></div>'+
      (index<activeItems.length-1?'<button class="plain chronicle-page-corner" data-chronicle-step="1">翻到下一页 ↗</button>':'')+
      '</article></div></div>';
  }
  function showAdditions(hostElement, additions) {
    hostElement.innerHTML = additions.length ? '<section class="chronicle-additions"><h4>家人的补充</h4>'+
      additions.map(item=>'<article><p class="hint">'+esc([item.author || item.data.narrator || '家庭成员',String(item.recordedAt || '').slice(0,10)].filter(Boolean).join(' · '))+
      '</p>'+media(item.data)+'<div class="chronicle-prose">'+esc(item.data.body || '')+'</div></article>').join('')+'</section>' : '';
  }
  async function refreshEvent(event) {
    if (event.kind !== 'shared') return event;
    const fresh = await options.readStory(event.id);
    return fresh ? {...event,data:fresh.content} : null;
  }
  async function getAdditions(event) {
    if (event.kind==='room') return event.additions;
    if (event.kind!=='shared') return [];
    const additions=await options.readAdditions(event.id);
    return (additions || []).map(item=>({data:item.content,recordedAt:item.recordedAt}));
  }
  function stopSpeech() {
    if (!spoken) return;
    spoken = null;
    window.speechSynthesis?.cancel();
    const button = $('#chronicle-speak');
    if (button) button.textContent = '朗读本页';
  }
  function speakPage() {
    if (spoken) { stopSpeech(); return; }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return toast('当前浏览器不支持朗读。');
    const event = activeItems.find(item=>item.key===selected);
    const page = $('#chronicle-detail');
    if (!event || !page?.querySelector('.chronicle-spread')) return toast('请先打开一页记录。');
    const voice = window.speechSynthesis.getVoices().find(item=>item.localService && /^zh(?:-|_|$)/i.test(item.lang));
    if (!voice) return toast('当前未找到可用的本机中文语音，请在设备上启用后重试。');
    const text = [event.time,event.data.title,...Array.from(page.querySelectorAll('.chronicle-prose'),item=>item.textContent)].filter(Boolean).join('。');
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = voice.lang;
    utterance.voice = voice;
    utterance.rate = .9;
    const done = () => {
      if (spoken!==utterance) return;
      spoken = null;
      $('#chronicle-speak').textContent = '朗读本页';
    };
    utterance.onend = done;
    utterance.onerror = () => { if (spoken===utterance) toast('未能出声，请检查设备是否启用中文语音。'); done(); };
    spoken = utterance;
    $('#chronicle-speak').textContent = '停止朗读';
    window.speechSynthesis.speak(utterance);
  }
  async function select(event, scroll = false) {
    if (!event) return;
    stopSpeech();
    selected = event.key;
    const stamp = ++request;
    const page = $('#chronicle-detail');
    for (const button of host().querySelectorAll('[data-chronicle-pick]')) button.setAttribute('aria-pressed',String(button.dataset.chroniclePick===selected));
    if (event.kind === 'shared') {
      page.textContent = '正在打开书页……';
      try {
        const fresh = await refreshEvent(event);
        if (stamp!==request) return;
        if (!fresh) { page.textContent='这段故事已撤回，或阅读权限已变化。'; return; }
        event.data = fresh.data;
      } catch { if (stamp===request) page.textContent='暂时无法读取这段故事。'; return; }
    }
    if (stamp!==request) return;
    page.innerHTML = renderDetail(event);
    if (scroll) $('#chronicle-book-heading').scrollIntoView({block:'start'});
    const additionsHost = $('#chronicle-additions');
    try {
      const additions = await getAdditions(event);
      if (stamp===request) showAdditions(additionsHost,additions);
    } catch { if (stamp===request) additionsHost.textContent='暂时无法读取家人的补充。'; }
  }
  function eventDialog() {
    let dialog = $('#chronicle-event-dialog');
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.id = 'chronicle-event-dialog';
    dialog.className = 'modal chronicle-dialog';
    dialog.setAttribute('aria-labelledby','chronicle-dialog-title');
    dialog.innerHTML = '<div class="modal-head"><h2 id="chronicle-dialog-title">时间轴记录</h2>'+
      '<button class="close" type="button" data-close="chronicle-event-dialog" aria-label="关闭">×</button></div>'+
      '<div id="chronicle-dialog-content"></div>';
    dialog.addEventListener('close',()=>{dialogRequest++;$('#chronicle-dialog-content').replaceChildren();});
    dialog.addEventListener('click', event=>{
      if (event.target.closest('[data-edit],[data-publication]')) dialog.close();
    });
    document.body.append(dialog);
    return dialog;
  }
  async function openEvent(event) {
    if (!event) return;
    stopSpeech();
    const stamp = ++dialogRequest;
    const dialog = eventDialog();
    const content = $('#chronicle-dialog-content');
    $('#chronicle-dialog-title').textContent = event.data.title;
    content.textContent = '正在打开记录……';
    if (!dialog.open) dialog.showModal();
    try {
      const fresh = await refreshEvent(event);
      if (stamp!==dialogRequest) return;
      if (!fresh) { content.textContent='这段记录已撤回，或阅读权限已变化。'; return; }
      content.innerHTML = eventMeta(fresh)+media(fresh.data)+storyText(fresh)+
        '<div id="chronicle-dialog-additions"></div><div class="modal-actions"><button class="btn" type="button" data-chronicle-read="'+esc(event.key)+'">在书中阅读</button>'+
        originalButton(fresh)+'</div>';
      const additions = await getAdditions(fresh);
      if (stamp===dialogRequest) showAdditions($('#chronicle-dialog-additions'),additions);
    } catch {
      if (stamp===dialogRequest) content.textContent='暂时无法打开这段记录。';
    }
  }
  function rememberTime() {
    eventDate = $('#chronicle-event-date')?.value ?? eventDate;
    eventYear = $('#chronicle-event-year')?.value ?? eventYear;
  }
  function drawAxis() {
    const groups = new Map();
    for (const item of activeItems) {
      const year = item.year ?? 'unknown';
      if (!groups.has(year)) groups.set(year,[]);
      groups.get(year).push(item);
    }
    $('#chronicle-axis').className = 'chronicle-axis chronicle-axis-'+direction;
    $('#chronicle-axis').innerHTML = [...groups].map(([year,records])=>
      '<section class="chronicle-axis-year"><h3>'+ (year==='unknown'?'时间待补':year+' 年')+'</h3><ol>'+
      records.map(item=>'<li><button type="button" class="chronicle-node" data-chronicle-pick="'+esc(item.key)+'" title="'+esc(item.data.title)+
        '" aria-label="'+esc(item.time+'，'+item.data.title)+'" aria-pressed="'+(item.key===selected)+'"><span class="chronicle-node-date">'+esc(item.time)+
        '</span><span class="chronicle-node-title">'+esc(item.data.title)+'</span></button></li>').join('')+'</ol></section>'
    ).join('') || '<p class="hint">这个范围还没有事件，可以在下方选择日期或年份记录一件大事。</p>';
    for (const button of host().querySelectorAll('[data-chronicle-axis]')) {
      const active = button.dataset.chronicleAxis===direction;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    }
  }
  function draw() {
    request++;
    stopSpeech();
    rememberTime();
    const matching = items.filter(item=>(!branch || item.branches.includes(branch)) && (!person || item.people.some(entry=>entry.name===person)));
    activeItems = matching;
    const branches = unique(items.flatMap(item=>item.branches)).sort((a,b)=>a.localeCompare(b,'zh-CN'));
    const names = unique(items.flatMap(item=>item.people.map(entry=>entry.name))).sort((a,b)=>a.localeCompare(b,'zh-CN'));
    host().innerHTML = '<div class="section-head"><h2>家族年表</h2><div class="book-tabs" role="group" aria-label="时间轴方向">'+
      '<button type="button" class="chip" data-chronicle-axis="horizontal">横轴</button><button type="button" class="chip" data-chronicle-axis="vertical">竖轴</button></div></div>'+
      '<div class="chronicle-filters"><div><label for="chronicle-branch">家庭分支</label><select id="chronicle-branch">'+optionsHtml(branches,branch,'全部分支')+
      '</select></div><div><label for="chronicle-person">相关家人</label><select id="chronicle-person">'+optionsHtml(names,person,'全部家人')+'</select></div>'+
      '</div><p class="hint" id="chronicle-load-status" role="status"></p><div id="chronicle-axis" role="region" aria-label="家族事件时间轴" tabindex="0"></div>'+
      '<form id="chronicle-create" class="chronicle-create"><div><label for="chronicle-input-mode">时间节点</label>'+
      '<select id="chronicle-input-mode"><option value="date">日期</option><option value="year">年份</option></select></div>'+
      '<div id="chronicle-date-field"><label for="chronicle-event-date">发生日期</label><input id="chronicle-event-date" type="date" min="0001-01-01" max="9999-12-31" value="'+esc(eventDate)+'"></div>'+
      '<div id="chronicle-year-field"><label for="chronicle-event-year">发生年份</label><input id="chronicle-event-year" type="number" min="1" max="9999" step="1" value="'+esc(eventYear)+'" placeholder="例如 1982"></div>'+
      '<button class="btn" type="submit">＋ 记录大事</button></form>'+
      '<section class="chronicle-history" aria-labelledby="chronicle-book-heading"><div class="section-head"><h2 id="chronicle-book-heading">家族历史书</h2>'+
      '<div class="chronicle-reading-tools"><label for="chronicle-font">字号</label><select id="chronicle-font"><option value="18">标准</option><option value="20">大字</option><option value="24">特大</option></select>'+
      '<button type="button" class="btn secondary" id="chronicle-speak">朗读本页</button></div></div>'+
      '<div id="chronicle-detail" aria-label="事件书页" tabindex="-1"><p class="hint">记录一件家族大事，历史书就会打开第一页。</p></div></section>';
    drawAxis();
    const mode = $('#chronicle-input-mode');
    function updateMode() {
      inputMode = mode.value;
      $('#chronicle-date-field').classList.toggle('hidden',inputMode!=='date');
      $('#chronicle-year-field').classList.toggle('hidden',inputMode!=='year');
      $('#chronicle-event-date').required = inputMode==='date';
      $('#chronicle-event-year').required = inputMode==='year';
    }
    mode.value = inputMode;
    mode.onchange = updateMode;
    updateMode();
    $('#chronicle-create').onsubmit = event => {
      event.preventDefault();
      rememberTime();
      if (inputMode==='date') {
        if (!eventDate) return toast('请先选择发生日期。');
        const [year,month,day]=eventDate.split('-');
        options.newEvent(year+' 年 '+Number(month)+' 月 '+Number(day)+' 日');
      } else {
        const year = Number(eventYear);
        if (!Number.isInteger(year) || year<1 || year>9999) return toast('请输入有效的发生年份。');
        options.newEvent(String(year).padStart(4,'0')+' 年');
      }
    };
    $('#chronicle-branch').onchange = event => { stopSpeech(); branch=event.target.value; selected=''; draw(); };
    $('#chronicle-person').onchange = event => { stopSpeech(); person=event.target.value; selected=''; draw(); };
    const font = $('#chronicle-font');
    font.value = fontSize;
    font.onchange = () => { fontSize=font.value; $('#chronicle-detail').style.setProperty('--chronicle-font-size',fontSize+'px'); };
    font.onchange();
    $('#chronicle-speak').onclick = speakPage;
    const active = matching.find(item=>item.key===selected) || matching[0];
    if (active) select(active);
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-chronicle-pick],[data-chronicle-step],[data-chronicle-person],[data-chronicle-original],[data-chronicle-axis],[data-chronicle-read],[data-chronicle-right-page]');
    if (!trigger || !(host()?.contains(trigger) || $('#chronicle-event-dialog')?.contains(trigger))) return;
    const data = trigger.dataset;
    if (data.chronicleAxis) { direction=data.chronicleAxis; drawAxis(); }
    if (data.chroniclePick) openEvent(items.find(item=>item.key===data.chroniclePick));
    if (data.chronicleRead) {
      $('#chronicle-event-dialog').close();
      select(activeItems.find(item=>item.key===data.chronicleRead),true);
    }
    if (data.chronicleStep) {
      const index = activeItems.findIndex(item=>item.key===selected);
      select(activeItems[index+Number(data.chronicleStep)],phoneLayout?.matches);
    }
    if (Object.hasOwn(data,'chronicleRightPage') && !event.target.closest('button,a,input,select,audio,video,img') &&
        !String(window.getSelection?.() || '').trim()) {
      const index = activeItems.findIndex(item=>item.key===selected);
      select(activeItems[index+1],phoneLayout?.matches);
    }
    if (data.chroniclePerson) {
      const item=items.find(eventItem=>eventItem.key===data.chronicleEvent);
      if (item) { if ($('#chronicle-event-dialog')?.open) $('#chronicle-event-dialog').close(); options.openPerson(item,data.chroniclePerson); }
    }
    if (data.chronicleOriginal) {
      const item=items.find(eventItem=>eventItem.key===data.chronicleOriginal);
      if (item) { if ($('#chronicle-event-dialog')?.open) $('#chronicle-event-dialog').close(); options.openRoomEvent(item); }
    }
  });
  let pendingPage = '';
  window.familyChronicle = {
    render(input) {
      options=input; items=makeEvents(input);
      if (branch && !items.some(item=>item.branches.includes(branch))) branch='';
      if (person && !items.some(item=>item.people.some(entry=>entry.name===person))) person='';
      draw();
      if (pendingPage && items.some(item=>item.key===pendingPage)) this.reveal(pendingPage);
    },
    reveal(key, scroll = false) {
      const item=items.find(event=>event.key===key);
      if (!item) { pendingPage=key; return; }
      pendingPage='';
      if (!activeItems.includes(item)) { branch=''; person=''; selected=key; draw(); }
      else select(item,scroll);
    },
    stopSpeech,
    reset() {
      stopSpeech();
      selected=''; branch=''; person=''; pendingPage=''; request++; dialogRequest++;
      if ($('#chronicle-event-dialog')?.open) $('#chronicle-event-dialog').close();
    }
  };
})();
