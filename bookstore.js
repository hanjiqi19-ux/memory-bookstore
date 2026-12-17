(() => {
  'use strict';
  const main = $('main');
  const tabs = [['room','家人圈'],['people','人物'],['family','家庭'],['mine','我的']];
  const audienceNames = {private:'仅自己',person:'指定家人',family:'这个家庭',clan:'这个家族',public:'公开'};
  const photoPattern = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const audioPattern = /^data:audio\/[a-z0-9.+;=-]+;base64,[A-Za-z0-9+/=]+$/i;
  let client = null, user = null, session = 0, targets = {spaces:[],people:[]};
  let inbox = [], spaceStories = [], personStories = [], shownPerson = '', openPublication = null;
  const scopedFeeds = {
    family: {items:[], offset:0, request:0, label:'家庭'},
    clan: {items:[], offset:0, request:0, label:'家族'}
  };
  let familyPage = 'space', detailRequest = 0, saving = false;
  let personLinks = [];
  let chronicleRoom = [], chronicleShared = [], chronicleRequest = 0;
  let circlePublications = [], circleFeedRequest = 0;
  let draftTimer = null;

  function page(id, markup) {
    const section = document.createElement('section');
    section.id = 'book-' + id;
    section.className = 'book-page hidden';
    section.innerHTML = markup;
    main.append(section);
    return section;
  }
  const room = page('room', `
    <section class="book-section"><div class="section-head"><h2>我的回忆墙</h2>
      <button class="btn secondary" data-resume>继续上次记录</button></div><div id="book-recent"></div></section>
    <section class="book-section"><h2>常看的家人</h2><div id="book-favorites"></div></section>
    <section class="book-section"><h2>家人分享给我的故事</h2><div id="book-inbox"></div></section>`);
  page('people', `<div class="section-head"><div><h1 class="book-title">人物</h1><p class="sub">从家人的名字开始，收拢散落的照片、声音和故事。</p></div>
    <button class="btn" id="book-add-person">＋ 添加人物</button></div><div id="book-person-invitations"></div><div id="book-person-index"></div><section id="book-person-profile"></section>`);
  page('family', `<h1 class="book-title">家庭</h1><div class="book-tabs" role="group" aria-label="家庭与家族视图">
    <button class="chip" data-family-page="space">家庭空间</button><button class="chip" data-family-page="relations">亲属关系</button><button class="chip" data-family-page="history">家族年表</button>
    </div><section id="book-family-space">
      <section class="book-section" aria-labelledby="family-feed-heading">
        <h2 id="family-feed-heading">家庭往事</h2>
        <p class="hint" id="book-family-feed-status" role="status"></p>
        <div id="book-family-feed"></div>
        <div class="family-actions hidden" id="book-family-feed-pages">
          <button type="button" class="plain" id="book-family-feed-prev">上一页</button>
          <button type="button" class="plain" id="book-family-feed-next">下一页</button>
        </div>
      </section>
    </section><section id="book-family-relations"></section>
    <section id="book-family-history-view" class="book-section">
      <div id="book-family-history"></div>
      <section class="book-section" aria-labelledby="clan-feed-heading">
        <h2 id="clan-feed-heading">家族往事</h2>
        <p class="hint" id="book-clan-feed-status" role="status"></p>
        <div id="book-clan-feed"></div>
        <div class="family-actions hidden" id="book-clan-feed-pages">
          <button type="button" class="plain" id="book-clan-feed-prev">上一页</button>
          <button type="button" class="plain" id="book-clan-feed-next">下一页</button>
        </div>
      </section>
    </section>`);
  const mine = page('mine', `<h1 class="book-title">我的</h1>
    <div class="family-actions"><button class="btn secondary" data-resume>继续草稿</button><button class="plain" id="book-font">调整阅读字号</button><button class="plain" id="book-account">账号设置</button></div>
    <section class="book-section"><h2>谁能看到我的故事</h2><div id="book-shares"></div></section>
    <section class="book-section"><h2>把照片和故事保存下来</h2><button class="btn secondary" id="book-export">导出文字、照片和录音</button></section>`);
  $('#book-family-space').prepend($('#sharedFamily'));
  $('#book-family-relations').append($('#family-archive'));
  mine.append($('#my-shelf'));
  $('#my-shelf').classList.add('book-section');
  const prompts = document.createElement('section');
  prompts.className = 'book-section';
  prompts.append($('.daily'));
  room.append(prompts);
  room.prepend($('.hero'), $('.ribbon'));
  const recordChoices = $('#entrance');
  recordChoices.classList.add('hidden');
  const nav = $('header nav');
  nav.classList.add('book-nav');
  const link = ([id,label]) => '<a href="#book-' + id + '" data-book-page="' + id + '">' + label + '</a>';
  nav.innerHTML = tabs.map(link).join('');
  const desktopRecord = $('.tools [data-write]');
  desktopRecord.id = 'book-desktop-record';
  desktopRecord.removeAttribute('data-write');
  desktopRecord.dataset.recordMode = 'voice';
  desktopRecord.textContent = '＋ 记一段';
  const mobile = document.createElement('nav');
  mobile.className = 'book-bottom';
  mobile.setAttribute('aria-label','底部导航');
  mobile.innerHTML = tabs.slice(0,2).map(link).join('') + '<button class="btn" data-record-mode="voice">记一段</button>' + tabs.slice(2).map(link).join('');
  document.body.append(mobile);

  const form = $('#memoryForm');
  form.insertAdjacentHTML('afterbegin', `<div class="record-modes" role="group" aria-label="记录方式">
    <button class="chip" type="button" data-input-mode="voice">说一段</button>
    <button class="chip" type="button" data-input-mode="write">写几句</button>
    <button class="chip" type="button" data-input-mode="photo">上传照片</button></div>
    <p id="book-record-hint" class="hint"></p>`);
  $('#year').closest('.memory-fields').insertAdjacentHTML('afterend', `
    <details class="book-details" id="book-story-details"><summary>补上时间、地点和讲述人</summary>
      <label for="book-time">发生时间</label><input id="book-time" maxlength="80" placeholder="约 1980 年、上小学时、时间待补">
      <label for="book-place">发生地点</label><input id="book-place" maxlength="120" placeholder="例如：老屋门口">
      <label for="book-narrator">讲述人</label><input id="book-narrator" maxlength="60" placeholder="例如：外婆">
      <label for="book-scribe">整理人</label><input id="book-scribe" maxlength="60" placeholder="例如：我">
    </details>`);
  $('#book-story-details').insertAdjacentHTML('afterend',`<details class="book-details" id="book-chronicle-fields"><summary>收录到家族年表</summary>
    <label for="book-chronicle-time">年表上的发生时间</label><input id="book-chronicle-time" maxlength="80" placeholder="约 1982 年、1980 年代、时间待补">
    <p class="hint">填写发生时间即可收录。家族年表沿用下方的可见范围。</p>
    <fieldset class="room-people-picker"><legend>补充相关家人</legend><div id="book-chronicle-people"></div></fieldset>
    <fieldset class="room-people-picker"><legend>家庭分支</legend><div id="book-chronicle-branches"></div></fieldset></details>`);
  $('#saveButton').closest('.modal-actions').insertAdjacentHTML('beforebegin', `
    <label for="book-audience">谁能看到</label><select id="book-audience">
      <option value="private">仅自己</option><option value="person">指定家人</option>
      <option value="family">这个家庭</option><option value="clan">这个家族</option><option value="public">公开</option>
    </select><div id="book-target-field" class="hidden"><label for="book-target">选择分享对象</label><select id="book-target"></select></div>
    <p class="share-confirm" id="book-visibility" role="status"></p>
    <button class="plain" type="button" id="book-draft-save">保存草稿</button>`);
  $('#record').insertAdjacentHTML('afterend','<button class="btn secondary hidden" type="button" id="book-record-paused">暂停录音</button>');
  document.body.insertAdjacentHTML('beforeend', `<dialog class="modal" id="book-publication">
    <div class="modal-head"><h2 id="book-publication-title"></h2><button class="close" data-close="book-publication" aria-label="关闭">×</button></div>
    <div id="book-publication-content"></div><section id="book-additions"><h3>家人的补充</h3><div id="book-addition-list"></div>
    <form id="book-addition-form"><label for="book-addition-narrator">讲述人</label><input id="book-addition-narrator" maxlength="60">
      <label for="book-addition-text">补充这件往事</label><textarea id="book-addition-text" maxlength="6000"></textarea>
      <label for="book-addition-photo">补充照片（可选）</label><input type="file" id="book-addition-photo" accept="image/jpeg,image/png,image/webp">
      <label for="book-addition-audio">从我的书架附上一段原声（可选）</label><select id="book-addition-audio"></select>
      <div class="modal-actions"><button class="btn">保存补充</button></div></form></section>
  </dialog>`);

  function local(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
  }
  const userKey = suffix => 'memory-bookstore:' + (user?.id || 'guest') + ':' + suffix;
  const personRecords = () => (window.familyArchive?.getRecords() || []).filter(item => item.kind === 'person');
  const familyRecords = () => (window.familyArchive?.getRecords() || []).filter(item => item.kind === 'family');
  const dateText = memory => memory.timeLabel || (memory.year ? memory.year + ' 年' : '时间待补');
  function credits(memory) {
    return [memory.narrator && memory.narrator + '口述', memory.scribe && memory.scribe + '整理', memory.place].filter(Boolean).join(' · ');
  }
  function media(memory) {
    const photo = photoPattern.test(memory.photo || '') ? '<img alt="往事照片" loading="lazy" src="' + esc(memory.photo) + '">' : '';
    const audio = audioPattern.test(memory.audio || '') ? '<audio controls preload="none" aria-label="回听原声" src="' + esc(memory.audio) + '"></audio>' : '';
    return photo + audio;
  }
  function card(memory, actions = '', full = false) {
    const details = credits(memory);
    return '<article class="saved book-card"><span class="memory-era">' + esc(dateText(memory)) + '</span><h3>' +
      esc(memory.title || '一段补充') + '</h3>' + media(memory) + (details ? '<p class="hint">' + esc(details) + '</p>' : '') +
      '<p>' + esc(full ? memory.body : String(memory.body || '').slice(0,100)) + '</p>' + actions + '</article>';
  }
  const grid = (html, empty) => html ? '<div class="saved-grid">' + html + '</div>' : '<p class="hint">' + esc(empty) + '</p>';
  const ownCard = memory => card(memory, '<button class="plain" data-edit="' + esc(memory.id) + '">打开记录</button>');
  const sharedCard = item => card(item.content,
    '<p class="hint">' + esc([item.space_name,audienceNames[item.audience],item.content.personLabel].filter(Boolean).join(' · ')) +
    '</p><button class="plain" data-publication="' + esc(item.id) + '">读完整故事</button>' +
    (item.content.personKey && item.content.personLabel ? '<button class="plain" data-shared-person="' +
      esc(item.id) + '">查看' + esc(item.content.personLabel) + '的档案</button>' : ''));
  const historySort = (a,b) => (Number(a.year || a.timeLabel?.match(/\d{4}/)?.[0]) || 9999) -
    (Number(b.year || b.timeLabel?.match(/\d{4}/)?.[0]) || 9999);
  function personButton(person) {
    return '<button class="btn secondary book-person-button" data-book-person="' + esc(person.id) + '">' +
      esc(person.name) + (person.identity ? ' · ' + esc(person.identity) : '') + '</button>';
  }
  function renderProfile() {
    const person = personRecords().find(item => item.id === shownPerson);
    const host = $('#book-person-profile');
    if (personStories.length) {
      const profile = personStories[0].content;
      const cover = personStories.find(story => photoPattern.test(story.content.photo || ''))?.content.photo;
      host.innerHTML = '<section class="book-section"><h2 class="profile-name">' + esc(profile.personLabel) + '</h2>' +
        (cover ? '<img class="profile-photo" alt="人物档案照片" src="' + esc(cover) + '">' : '') +
        '<h3>家人分享的故事</h3>' + grid([...personStories].sort((a,b)=>historySort(a.content,b.content)).map(sharedCard).join(''),'') + '</section>';
      return;
    }
    if (!person) { host.innerHTML = ''; return; }
    const items = memories.filter(memory => memory.personId === person.id).sort(historySort);
    const cover = items.find(memory => photoPattern.test(memory.photo || ''))?.photo;
    const linked = personLinks.find(item=>!item.incoming && item.personId===person.id);
    const invitation = !user ? '' : linked?.status==='accepted' ? '<p class="hint">家人已确认这是自己的档案。</p>' :
      '<details class="book-details"><summary>邀请家人确认这份档案</summary><form id="book-link-person">' +
      '<label for="book-link-target">选择已经加入家庭的家人</label><select id="book-link-target" required><option value="">请选择</option>' +
      targets.people.map(target=>'<option value="'+esc(target.space+'|'+target.id)+'">'+esc(target.name+'（'+target.group+'）')+'</option>').join('') +
      '</select><button class="btn secondary">发出邀请</button>' +
      (linked?.status==='pending' ? '<p class="hint">等待家人确认。</p>' : '') + '</form></details>';
    host.innerHTML = '<section class="book-section"><h2 class="profile-name">' + esc(person.name) +
      (person.identity ? ' · ' + esc(person.identity) : '') + '</h2>' +
      (cover ? '<img class="profile-photo" alt="' + esc(person.name) + '的档案照片" src="' + esc(cover) + '">' : '') +
      (person.birthday ? '<p class="hint">生日 ' + esc(person.birthday) + '</p>' : '') +
      '<dl class="life-habits">'+Object.entries(person.habits||{}).map(([label,value])=>'<dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd>').join('')+'</dl>'+
      '<p>' + esc(person.note || '') + '</p><div class="family-actions"><button class="btn" data-person-record="' +
      esc(person.id) + '">为这位家人记一段</button><button class="plain" data-person-edit="' + esc(person.id) +
      '">编辑人物</button></div>' + invitation + '<h3>按年代读 TA 的故事</h3>' + grid(items.map(ownCard).join(''),'还没有归入此人物的记录。') + '</section>';
    const invitationForm = $('#book-link-person');
    if (invitationForm) invitationForm.onsubmit = async event => {
      event.preventDefault();
      const [space,recipient] = $('#book-link-target').value.split('|');
      if (!space || !recipient) return;
      event.submitter.disabled = true;
      try { await rpc('bookstore_invite_person',{p_person:person.id,p_space:space,p_recipient:recipient}); await loadAccount(); toast('已发出档案确认邀请。'); }
      catch { toast('邀请未能发送，请确认家人已通过加入审批。'); }
      finally { event.submitter.disabled = false; }
    };
  }
  function renderViews() {
    const people = personRecords();
    const favorite = local(userKey('people'), []);
    $('#book-recent').innerHTML = window.memoryWall.personal(memories);
    $('#book-favorites').innerHTML = grid(favorite.map(id => people.find(item => item.id === id)).filter(Boolean).slice(0,4).map(personButton).join(''),'打开人物档案后，常看的家人会留在这里。');
    $('#book-person-index').innerHTML = grid(people.map(personButton).join(''),'先添加一位家人，再为 TA 留下一段记忆。');
    if(!people.length)$('#book-person-index').insertAdjacentHTML('beforeend','<article class="life-slip"><small>人物示例 · 虚构</small><h3>外婆 · 陈秀兰</h3><p>大家都叫她阿兰，早上六点就出门买菜。最近想约老朋友去喝早茶。</p><button type="button" class="plain" data-life="recipes">她做菜时说过什么？</button></article>');
    $('#book-person-invitations').innerHTML = personLinks.filter(item=>item.incoming && item.status!=='declined').map(item =>
      '<article class="family-card"><p>' + esc(item.name) + (item.status==='pending' ? ' · 有家人邀请您确认这是自己的档案' : ' · 已确认是您的档案') +
      '</p>' + (item.status==='pending' ? '<div class="family-actions"><button class="btn" data-link-accept="'+esc(item.id)+
      '">确认关联</button><button class="plain" data-link-decline="'+esc(item.id)+'">拒绝</button></div>' :
      '<button class="plain" data-linked-profile="'+esc(item.personKey)+'">查看档案中分享给我的故事</button>') + '</article>').join('');
    $('#book-inbox').innerHTML = grid(inbox.filter(item => !item.own && item.audience !== 'public').slice(0,3).map(sharedCard).join(''),'家人分享给您的故事会出现在这里。');
    $('#book-shares').innerHTML = grid(memories.filter(item => item.audience && item.audience !== 'private').map(item =>
      card(item,'<p class="hint">' + esc(audienceNames[item.audience]) + '</p><button class="plain" data-edit="' + esc(item.id) + '">修改或撤回分享</button>')).join(''),'您的记录默认仅自己可见。');
    renderChronicle();
    renderProfile();
    window.familyCircle?.update();
    window.living?.update();
  }
  function renderChronicle() {
    const localRoom = !user || window.familyRoom?.isLocal() ? window.familyRoom?.localChronicle() || [] : [];
    window.familyChronicle?.render({
      memories, shared:chronicleShared, room:chronicleRoom.concat(localRoom),
      people:personRecords(), families:familyRecords(), audiences:audienceNames,
      newEvent(time) {
        openEditor('');
        window.conversation?.begin('edit');
        $('#book-chronicle-fields').open=true;
        $('#book-chronicle-time').value=time;
        $('#book-chronicle-time').required=true;
        $('#title').focus();
      },
      readStory:id=>rpc('bookstore_read_story',{p_id:id}),
      readAdditions:id=>rpc('bookstore_read_additions',{p_id:id}),
      async openPerson(event,id) {
        if (event.kind==='mine') { window.bookstore.openPerson(id); return; }
        if (event.kind==='shared') { openSharedProfile(id); return; }
        await openChronicleRoom(event,id);
      },
      openRoomEvent:event=>openChronicleRoom(event,event.id)
    });
  }
  async function openChronicleRoom(event,id) {
    if (event.space) await window.sharedFamily?.openLibrary(event.space);
    familyPage='space';
    location.hash='#book-family';
    navigate();
    if (event.space) window.familyRoom?.showRole(id,event.space);
    else window.familyRoom?.openLocalRole(id);
  }
  async function loadChronicle() {
    const request=++chronicleRequest;
    if (!user || !client) { chronicleRoom=[]; chronicleShared=[]; renderChronicle(); return; }
    const room = rpc('family_room_chronicle').then(items=>items || [],()=>null);
    const shared = (async()=>{
      const items=[];
      for (let offset=0; request===chronicleRequest; offset+=12) {
        const batch=await rpc('bookstore_read_feed',{p_layer:'chronicle',p_offset:offset});
        items.push(...(batch || []));
        if ((batch || []).length<12) break;
      }
      return items;
    })().catch(()=>null);
    const [roomItems,sharedItems]=await Promise.all([room,shared]);
    if (request!==chronicleRequest) return;
    chronicleRoom=roomItems || []; chronicleShared=sharedItems || [];
    renderChronicle();
    if (!roomItems || !sharedItems) $('#chronicle-load-status').textContent='部分家族事件暂时无法读取，请稍后重新打开年表。';
  }
  function navigate() {
    const hash = location.hash.slice(1);
    const aliases = {'family-archive':'family',sharedFamily:'family','my-shelf':'mine','old-days':'room','book-days':'room',entrance:'room'};
    const current = tabs.some(([id])=>'book-'+id===hash) ? hash.slice(5) : aliases[hash] || 'room';
    if (hash === 'family-archive') familyPage = 'relations';
    for (const [id] of tabs) {
      $('#book-' + id).classList.toggle('hidden', id !== current);
      document.querySelectorAll('[data-book-page="'+id+'"]').forEach(a => id === current ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
    }
    showFamilyPage();
    if (current === 'family') loadFamilyPageFeed();
    window.familyCircle?.onRoute(hash);
  }
  function showFamilyPage() {
    for (const id of ['space','relations','history']) {
      const panel = id === 'history' ? '#book-family-history-view' : '#book-family-'+id;
      $(panel).classList.toggle('hidden', id !== familyPage);
    }
    for (const button of document.querySelectorAll('[data-family-page]')) {
      const active = button.dataset.familyPage===familyPage;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    }
    window.sharedFamily?.setSpaceActive(familyPage === 'space' && !$('#book-family').classList.contains('hidden'));
    if (familyPage !== 'history' || $('#book-family').classList.contains('hidden')) window.familyChronicle?.stopSpeech();
  }
  function loadFamilyPageFeed() {
    if (familyPage === 'space') loadScopedFeed('family');
    if (familyPage === 'history') { loadScopedFeed('clan'); loadChronicle(); }
  }
  async function rpc(name, args) {
    if (!client) throw Error('SERVICE_UNAVAILABLE');
    const stamp = session;
    const response = await client.rpc(name,args);
    if (stamp !== session) throw Error('SESSION_CHANGED');
    if (response.error) throw response.error;
    return response.data;
  }
  async function loadScopedFeed(scope) {
    const state = scopedFeeds[scope];
    const request = ++state.request;
    const selector = '#book-' + scope + '-feed';
    const status = $(selector+'-status');
    const host = $(selector);
    const pager = $(selector+'-pages');
    state.items = [];
    host.replaceChildren();
    pager.classList.add('hidden');
    if (!client || !user) {
      status.textContent = client ? '登录后可阅读分享到'+state.label+'的往事。' : '连接云端服务后，可在这里阅读'+state.label+'往事。';
      return;
    }
    status.textContent = '正在读取'+state.label+'往事……';
    try {
      const items = await rpc('bookstore_read_feed', {p_layer:scope, p_offset:state.offset});
      if (request !== state.request) return;
      state.items = (items || []).filter(item => item.audience === scope);
      status.textContent = '';
      host.innerHTML = scope==='family' && state.items.length ? window.memoryWall.shared(state.items) : grid(state.items.map(sharedCard).join(''), '这一页还没有可阅读的'+state.label+'往事。');
      pager.classList.toggle('hidden', state.offset === 0 && state.items.length < 12);
      $(selector+'-prev').disabled = state.offset === 0;
      $(selector+'-next').disabled = state.items.length < 12;
    } catch {
      if (request === state.request) status.textContent = '暂时无法读取'+state.label+'往事，请稍后重试。';
    }
  }
  async function loadAccount() {
    const stamp = session;
    try {
      const [available, stories, links] = await Promise.all([rpc('bookstore_share_targets'),rpc('bookstore_read_feed',{p_layer:'inbox'}),rpc('bookstore_list_person_links')]);
      if (stamp !== session) return;
      targets = available || {people:[],spaces:[]};
      inbox = stories || [];
      personLinks = links || [];
      renderViews();
      syncAudience();
    } catch {
      if (stamp === session) $('#book-inbox').textContent = '暂时无法读取分享。可刷新页面重试。';
    }
  }
  window.bookstore = {
    storageKey: userKey,
    refreshPeople: renderViews,
    circleContext() {
      return {revision:session, connected:!!client, signedIn:!!user,
        families:targets.spaces.filter(space=>space.kind==='family').map(({id,name})=>({id,name}))};
    },
    async circleFeed(layer, space, offset) {
      if (!['family','public'].includes(layer) || (layer==='family' && !user)) throw Error('ACCESS_DENIED');
      const request = ++circleFeedRequest;
      const items = await rpc('bookstore_read_feed',{p_layer:layer,p_space:layer==='family' ? space || null : null,p_offset:offset});
      if (request !== circleFeedRequest) return [];
      const approved = (Array.isArray(items) ? items : []).filter(item=>item.audience===layer && item.content && typeof item.content==='object');
      circlePublications = approved;
      return approved;
    },
    openCircleStory(id) { return showPublication(id); },
    composeCircle(input, prompt, space, audience='family') {
      startRecord(['write','photo','voice'].includes(input) ? input : 'write');
      globalThis.conversation?.begin(input,prompt);
      const available = targets.spaces.filter(item=>item.kind==='family');
      const destination = available.find(item=>item.id===space) || (available.length===1 ? available[0] : null);
      if (user && (audience==='public' || available.length)) {
        $('#book-audience').value = audience==='public' ? 'public' : 'family';
        syncAudience(destination?.id || '');
      }
      $('#book-record-hint').textContent = !user ? '先记下来。当前仅保存在自己这里；连接服务、登录并加入家庭后才能分享。' :
        audience==='public' ? '这是一条新建的公开故事。保存前请确认文字、照片和原声适合让所有人看见。' :
        available.length ? '拍一张、说一段、写几句都可以。下方会显示您选定的家庭，请确认后保存。' :
        '先留在自己的书架。创建或加入家庭后，可以再选择分享给家人。';
      $('#body').placeholder = '今天看到了什么、吃了什么、想起了谁？和家人说几句。';
    },
    openFamilySpace(plan=false) {
      familyPage='space'; location.hash='#book-family'; navigate();
      if (plan) window.familyRoom?.showPlan();
    },
    refreshChronicle() {
      if (familyPage==='history') loadChronicle();
      else renderChronicle();
    },
    openPerson(id) {
      shownPerson = id;
      personStories = [];
      const list = local(userKey('people'),[]);
      try { localStorage.setItem(userKey('people'),JSON.stringify([id,...list.filter(item=>item!==id)].slice(0,12))); } catch {}
      location.hash = '#book-people';
      navigate();
      renderViews();
      $('#book-person-profile').scrollIntoView({block:'start'});
    },
    async showSpace(id, kind) {
      const host = $('#book-space-timeline');
      if (!host) return;
      const request = ++spaceRequest;
      spaceStories = [];
      host.textContent = '正在打开共同记忆……';
      try {
        const items = await rpc('bookstore_read_feed',{p_layer:kind,p_space:id});
        if (request !== spaceRequest) return;
        spaceStories = items || [];
        window.familyRoom?.setPublications(id, spaceStories);
        const cover = spaceStories.find(item=>photoPattern.test(item.content.photo || ''))?.content.photo;
        host.innerHTML = (cover ? '<img class="profile-photo" alt="家庭相册照片" src="' + esc(cover) + '">' : '') +
          '<h3>共同记忆时间线</h3>' + grid([...spaceStories].sort((a,b)=>historySort(a.content,b.content)).map(sharedCard).join(''),
          '还没有分享到这个记忆库的故事。发布记录时选择这个记忆库，即可加入时间线。');
      } catch { if (request === spaceRequest) host.textContent = '暂时无法读取共同记忆。'; }
    },
    setSession(connection, account) {
      session++; client = connection; user = account;
      clearTimeout(draftTimer); draftTimer = null;
      saving = false;
      targets = {spaces:[],people:[]}; inbox = []; spaceStories = []; personStories = []; personLinks = [];
      circlePublications = []; circleFeedRequest++;
      chronicleRequest++; chronicleRoom=[]; chronicleShared=[];
      window.familyChronicle?.reset();
      for (const scope of Object.keys(scopedFeeds)) {
        scopedFeeds[scope].offset = 0;
        loadScopedFeed(scope);
      }
      spaceRequest++; openPublication = null; shownPerson = '';
      $('#saveButton').disabled = false;
      $('#book-publication-content').replaceChildren();
      $('#book-addition-list').replaceChildren();
      $('#book-addition-form').reset();
      renderViews();
      if (user) loadAccount();
      if (familyPage==='history') loadChronicle();
    }
  };
  let spaceRequest = 0;

  function audienceOptions() {
    const audience = $('#book-audience').value;
    if (audience === 'person') return targets.people.map(target => ({
      value:target.space+'|'+target.id, label:target.name+'（'+target.group+'）', space:target.space, recipient:target.id
    }));
    if (audience === 'family' || audience === 'clan') return targets.spaces.filter(target => target.kind === audience)
      .map(target=>({value:target.id,label:target.name,space:target.id}));
    return [];
  }
  function syncAudience(value = $('#book-target').value) {
    const audience = $('#book-audience').value;
    const requires = ['person','family','clan'].includes(audience);
    const options = audienceOptions();
    $('#book-target-field').classList.toggle('hidden', !requires);
    $('#book-target').required = requires;
    $('#book-target').innerHTML = '<option value="">请选择</option>' + options.map(option =>
      '<option value="'+esc(option.value)+'">'+esc(option.label)+'</option>').join('');
    $('#book-target').value = options.some(option=>option.value===value) ? value : '';
    const chosen = options.find(option=>option.value===value);
    $('#book-visibility').textContent = audience === 'private' ? '可见范围：仅您自己。' :
      !user ? '请登录后发布或分享。' :
      audience === 'public' ? '可见范围：任何访客，包括未登录的人。' :
      chosen ? '可见范围：' + chosen.label + (audience==='person'?' 与您。':'的获准成员与您。') :
      options.length ? '请选择可以阅读这段故事的人。' : '暂无可选对象，请先创建或加入一个家庭或家族。';
  }
  $('#book-audience').onchange = () => { syncAudience(''); if (user) loadAccount(); };
  $('#book-target').onchange = () => syncAudience();
  const originalEditor = openEditor;
  let mode = 'write';
  function inputMode(next) {
    mode = next;
    for (const button of document.querySelectorAll('[data-input-mode]')) {
      button.classList.toggle('active', button.dataset.inputMode === mode);
      button.setAttribute('aria-pressed', String(button.dataset.inputMode === mode));
    }
    $('#book-record-hint').textContent = mode==='voice' ? '点击「开始录音」，说完后可以回听。' :
      mode==='photo' ? '你还记得这张照片是在哪里拍的吗？' : '想起多少，就先写下多少。';
  }
  function fillMeta(memory = {}) {
    $('#book-time').value = memory.timeLabel || '';
    $('#book-place').value = memory.place || '';
    $('#book-narrator').value = memory.narrator || '';
    $('#book-scribe').value = memory.scribe || '';
    $('#book-chronicle-time').value = memory.chronicleTime || '';
    $('#book-chronicle-time').required = false;
    $('#book-chronicle-fields').open=!!memory.chronicleTime;
    const checklist=(kind,items,chosen)=>items.map(item=>'<label class="room-check"><input type="checkbox" name="'+kind+'" value="'+esc(item.id)+'"'+
      ((chosen || []).includes(item.id)?' checked':'')+'>'+esc(item.name)+'</label>').join('') || '<p class="hint">暂无可选档案。</p>';
    $('#book-chronicle-people').innerHTML=checklist('book-chronicle-person',personRecords(),memory.chroniclePeople);
    $('#book-chronicle-branches').innerHTML=checklist('book-chronicle-branch',familyRecords(),memory.chronicleBranches);
    $('#book-audience').value = memory.audience || 'private';
    syncAudience(memory.audience==='person' ? (memory.space || '')+'|'+(memory.recipient || '') : memory.space || '');
  }
  openEditor = function(prompt, id) {
    originalEditor('', id);
    $('#body').placeholder = '那时候，住在哪里？身边有谁？最难忘的是什么？';
    const found = memories.find(memory => memory.id === id);
    fillMeta(found);
    inputMode('write');
    window.conversation?.begin(id ? 'edit' : 'voice',prompt,found);
  };
  function startRecord(next) {
    openEditor('');
    inputMode(next);
    window.conversation?.begin(next);
    if (next==='voice') $('#record').focus();
    if (next==='photo') $('#photo').focus();
  }
  function collect() {
    const original = memories.find(memory=>memory.id===editing);
    const personId = $('#memoryPerson').value;
    const target = audienceOptions().find(option=>option.value===$('#book-target').value);
    return {...original, ...window.conversation?.fields(), id:editing || crypto.randomUUID(), title:$('#title').value.trim(), year:$('#year').value,
      category:$('#category').value, body:$('#body').value.trim(), personId, familyId:$('#memoryFamily').value,
      personLabel:personRecords().find(person=>person.id===personId)?.name || '', photo:photoData, audio:audioData,
      timeLabel:$('#book-time').value.trim(), place:$('#book-place').value.trim(), narrator:$('#book-narrator').value.trim(),
      scribe:$('#book-scribe').value.trim(), recordedAt:original?.recordedAt || new Date().toISOString(),
      chronicleTime:$('#book-chronicle-time').value.trim(),
      chroniclePeople:[...document.querySelectorAll('input[name="book-chronicle-person"]:checked')].map(input=>input.value),
      chronicleBranches:[...document.querySelectorAll('input[name="book-chronicle-branch"]:checked')].map(input=>input.value),
      audience:$('#book-audience').value, space:target?.space || '', recipient:target?.recipient || ''};
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (saving || recorder && recorder.state !== 'inactive') return;
    const memory = collect();
    if (askingForMicrophone || preparingAudio || !window.conversation?.ready()) return;
    if (!(memory.body || memory.photo || memory.audio)) return window.conversation.warn('请写几句、放一张照片或录一段声音。');
    if (!memory.title) memory.title = window.conversation.title(memory);
    if (!memory.year && !memory.timeLabel) memory.timeLabel = window.conversation.time(memory.body);
    if (!user && memory.audience !== 'private') return window.conversation.warn('暂时无法分享。请选「仅自己」保存，登录后再分享。');
    if (['person','family','clan'].includes(memory.audience) && !memory.space) return window.conversation.warn('请先选择分享对象。');
    const before = memories.find(item=>item.id===editing);
    if (memory.audience==='public' && !confirm('公开后任何访客都能阅读这条记录，包括文字、照片和录音。确认发布？')) return;
    if (before?.audience && before.audience!=='private' &&
      [before.audience,before.space,before.recipient].join('|') !== [memory.audience,memory.space,memory.recipient].join('|') &&
      !confirm('修改可见范围会撤下原分享及家人留在该分享下的补充。确认保存？')) return;
    const next = before ? memories.map(item=>item.id===memory.id ? memory : item) : [...memories,memory];
    const publishing = memory.audience!=='private' || (before?.audience && before.audience!=='private');
    saving = true;
    clearTimeout(draftTimer); draftTimer = null;
    const stamp = session;
    const button = $('#saveButton');
    button.disabled = true;
    // Do not require quota for two copies of the same photo or audio.
    const draftKey=userKey('draft');
    let displaced=null;
    if(!user){
      try{
        if(local(draftKey,null)?.editing===editing){
          displaced=localStorage.getItem(draftKey);
          localStorage.removeItem(draftKey);
        }
      }catch{}
    }
    try {
      if (!await persist(next,publishing ? memory : undefined) || stamp !== session) {
        if(displaced){try{localStorage.setItem(draftKey,displaced);}catch{}}
        if(stamp===session) window.conversation.warn($('#toast').textContent || '未能保存，请检查剩余空间。');
        return;
      }
      const draft = local(userKey('draft'), null);
      if (draft?.editing === editing) { try { localStorage.removeItem(userKey('draft')); } catch {} }
      $('#editor').close();
      toast(memory.audio ? '录音已保存，可在故事卡片上回听。' : '已保存这段记忆。');
      if (!before && !memory.chronicleTime) window.living?.saved(memory);
      if (memory.chronicleTime) window.familyChronicle?.reveal('mine:'+memory.id,
        familyPage==='history' && !$('#book-family').classList.contains('hidden'));
      if (familyPage==='history') loadChronicle();
      if (user && publishing) {
        window.familyCircle?.refresh();
        loadAccount();
        for (const scope of Object.keys(scopedFeeds)) {
          if (memory.audience !== scope && before?.audience !== scope) continue;
          scopedFeeds[scope].offset = 0;
          loadScopedFeed(scope);
        }
      }
    } finally { if (stamp === session) { saving = false; button.disabled = false; } }
  };
  function saveDraft(announce = false) {
    if (recorder && recorder.state !== 'inactive') {
      if (announce) toast('请先结束录音，再保存草稿。');
      return;
    }
    const memory = collect();
    if (!memory.title && !memory.body && !memory.photo && !memory.audio) {
      if (announce) toast('请先写几句、上传照片或录一段。');
      return;
    }
    try {
      localStorage.setItem(userKey('draft'), JSON.stringify({editing,mode,memory}));
      if (announce) window.conversation.warn('草稿已保存在这台设备。');
    } catch { window.conversation?.warn('浏览器空间不足，草稿暂未保存。请先备份已有内容。'); }
  }
  function queueDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => { draftTimer = null; if ($('#editor').open && !saving) saveDraft(); }, 650);
  }
  $('#book-draft-save').onclick = () => saveDraft(true);
  form.addEventListener('input', queueDraft);
  $('#photo').onchange = async () => {
    const file = $('#photo').files[0], stamp = session;
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 2*1024*1024) {
      $('#photo').value = '';
      window.conversation.warn('请选择 2MB 内的 JPG、PNG 或 WebP 照片。');
      return;
    }
    try {
      window.conversation.loading(file);
      const value = await readFile(file);
      if (stamp !== session || !$('#editor').open || $('#photo').files[0] !== file) return;
      photoData = value;
      $('#photoStatus').textContent = '已选照片：' + file.name;
      queueDraft();
    } catch { window.conversation.warn('无法读取这张照片，请重新选择。'); } finally {window.conversation.loaded(file);}
  };
  function resume() {
    const draft = local(userKey('draft'),null);
    if (!draft?.memory) { startRecord('write'); toast('还没有草稿，可以开始一段新记录。'); return; }
    const memory = draft.memory;
    openEditor('',memories.some(item=>item.id===draft.editing) ? draft.editing : null);
    for (const [field,key] of [['title','title'],['body','body'],['year','year'],['category','category'],['memoryPerson','personId'],['memoryFamily','familyId']]) $('#'+field).value = memory[key] || '';
    photoData = memory.photo || ''; audioData = memory.audio || '';
    if (photoData) $('#photoStatus').textContent = '已载入草稿中的照片。';
    if (audioData) showAudio();
    fillMeta(memory);
    inputMode(draft.mode || 'write');
    window.conversation?.begin('resume','',memory);
  }
  let recordingRequest = 0, askingForMicrophone = false, preparingAudio = false;
  $('#record').onclick = async () => {
    if (recorder && recorder.state !== 'inactive') { stopRecording(); return; }
    if (askingForMicrophone || preparingAudio) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return window.conversation.warn('这里无法录音，请在支持录音的安全页面打开。也可以先写几句。');
    if (audioData && !confirm('重新录音会替换这一段原声，继续吗？')) return;
    const request = ++recordingRequest;
    const pause = $('#book-record-paused');
    const button = $('#record');
    const status = $('#recordStatus');
    let microphone;
    askingForMicrophone = true;
    window.conversation.busy(true);
    try {
      microphone = await navigator.mediaDevices.getUserMedia({audio:true});
      if (request !== recordingRequest || !$('#editor').open) {
        microphone.getTracks().forEach(track=>track.stop());
        return;
      }
      stream = microphone;
      const activeRecorder = new MediaRecorder(microphone);
      recorder = activeRecorder;
      const chunks = [];
      let bytes = 0;
      activeRecorder.ondataavailable = event => {
        chunks.push(event.data);
        bytes += event.data.size;
        if (bytes >= 1500000 && activeRecorder.state === 'recording') stopRecording();
      };
      activeRecorder.onstop = async () => {
        microphone.getTracks().forEach(track=>track.stop());
        if (request !== recordingRequest || !$('#editor').open) return;
        preparingAudio = true;
        pause.classList.add('hidden');
        try {
          button.textContent='正在整理…';
          await window.conversation.finishDictation();
          const value = await readFile(new Blob(chunks,{type:activeRecorder.mimeType || chunks[0]?.type || 'audio/webm'}));
          if (request !== recordingRequest || !$('#editor').open) return;
          audioData = value;
          showAudio();
          queueDraft();
          status.textContent = '录音完成，可以回听。点击保存后会收入书架。';
        } catch { if (request === recordingRequest) status.textContent = '录音未能生成，请重试。'; }
        finally {
          if (request === recordingRequest) {
            preparingAudio = false;
            window.conversation.busy(false);
            $('#saveButton').disabled = false;
            button.textContent = '重新录音';
          }
        }
      };
      activeRecorder.start(500);
      window.conversation.startDictation();
      pause.classList.remove('hidden');
      pause.textContent = '暂停录音';
      button.textContent = '结束录音';
      status.textContent = '正在录音……';
      $('#saveButton').disabled = true;
    } catch {
      microphone?.getTracks().forEach(track=>track.stop());
      if (request === recordingRequest) {window.conversation.busy(false);status.textContent = '无法使用麦克风，请检查权限。也可以先写几句。';}
    } finally { if (request === recordingRequest) askingForMicrophone = false; }
  };
  $('#editor').addEventListener('close', () => {
    if (draftTimer !== null) {
      clearTimeout(draftTimer); draftTimer = null;
      if (!saving) saveDraft();
    }
    $('#audioPreview').pause();
    recordingRequest++;
    askingForMicrophone = preparingAudio = false;
    $('#book-record-paused').classList.add('hidden');
    $('#record').textContent = '开始录音';
    $('#saveButton').disabled = false;
  });
  $('#book-record-paused').onclick = () => {
    if (recorder?.state === 'recording') {
      recorder.pause();window.conversation.stopDictation();
      $('#book-record-paused').textContent = '继续录音';
      $('#recordStatus').textContent='已暂停。准备好了就继续讲。';
    }
    else if (recorder?.state === 'paused') {
      recorder.resume();window.conversation.startDictation();
      $('#book-record-paused').textContent = '暂停录音';
      $('#recordStatus').textContent='正在录音……';
    }
  };
  const findPublication = id => [...inbox,...spaceStories,...personStories,...scopedFeeds.family.items,...scopedFeeds.clan.items,...chronicleShared,...circlePublications].find(story=>story.id===id);
  async function showPublication(id) {
    const source = findPublication(id);
    if (!source) return;
    const request = ++detailRequest;
    let item;
    try { item = await rpc('bookstore_read_story',{p_id:id}); }
    catch { if (request === detailRequest) toast('暂时无法读取这个故事。'); return; }
    if (request !== detailRequest) return;
    if (!item) {
      toast('这条故事已撤回，或您的阅读权限已变化。');
      window.familyCircle?.refresh();
      if (Object.hasOwn(scopedFeeds, source.audience)) loadScopedFeed(source.audience);
      if (user) loadAccount();
      return;
    }
    openPublication = item;
    $('#book-publication-title').textContent = item.content.title;
    $('#book-publication-content').innerHTML = card(item.content,
      item.own && source.source_id && memories.some(memory=>memory.id===source.source_id) ?
        '<button class="plain" data-book-add-chronicle="'+esc(source.source_id)+'">收录到家族年表</button>' : '', true);
    $('#book-additions').classList.toggle('hidden', item.audience === 'public');
    $('#book-addition-form').classList.toggle('hidden', !user || item.audience === 'public');
    $('#book-addition-list').textContent = '正在读取补充……';
    $('#book-addition-audio').innerHTML = '<option value="">不附录音</option>' + memories.filter(memory=>audioPattern.test(memory.audio || '')).map(memory=>
      '<option value="'+esc(memory.id)+'">'+esc(memory.title)+'</option>').join('');
    if (!$('#book-publication').open) $('#book-publication').showModal();
    if (item.audience === 'public') return;
    try {
      const additions = await rpc('bookstore_read_additions',{p_id:id});
      if (request !== detailRequest || openPublication?.id !== id) return;
      $('#book-addition-list').innerHTML = grid(additions.map(({content,recordedAt}) =>
        card(content,'<p class="hint">记录于 '+esc(String(recordedAt).slice(0,10))+'</p>',true)).join(''),'还没有家人补充。');
    } catch { if (openPublication?.id === id) $('#book-addition-list').textContent = '暂时无法读取补充。'; }
  }
  $('#book-publication').addEventListener('close',()=>{openPublication=null;detailRequest++;$('#book-addition-form').reset();});
  $('#book-addition-form').onsubmit = async event => {
    event.preventDefault();
    const item = openPublication, stamp = session;
    const body = $('#book-addition-text').value.trim();
    const file = $('#book-addition-photo').files[0];
    const audio = memories.find(memory=>memory.id===$('#book-addition-audio').value)?.audio || '';
    if (!item || !user || (!body && !file && !audio)) return toast('请写几句话，或选一张照片、一段原声。');
    if (file && (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 2*1024*1024)) return toast('请选择 2MB 内的 JPG、PNG 或 WebP 照片。');
    event.submitter.disabled = true;
    try {
      const content = {body, narrator:$('#book-addition-narrator').value.trim(), photo:file ? await readFile(file) : '', audio, timeLabel:dateText(item.content)};
      if (stamp !== session) return;
      await rpc('bookstore_add_to_event',{p_id:item.id,p_content:content});
      if (openPublication?.id !== item.id) return;
      event.target.reset();
      await showPublication(item.id);
      toast('已添加到这件往事。');
    } catch { toast('补充未能保存，请稍后重试。'); }
    finally { event.submitter.disabled = false; }
  };
  async function openSharedProfile(key) {
    try {
      const items = await rpc('bookstore_read_feed',{p_layer:'all',p_person:key});
      if (!items.length) { toast('这个档案暂时没有分享给您的故事。'); return; }
      personStories = items;
      shownPerson = '';
      location.hash = '#book-people';
      navigate();
      renderViews();
      $('#book-person-profile').scrollIntoView({block:'start'});
    } catch { toast('暂时无法打开人物档案。'); }
  }
  document.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    const data = control.dataset;
    if (data.recordMode) startRecord(data.recordMode);
    if (data.inputMode) {
      inputMode(data.inputMode);
      if (mode==='voice') $('#record').focus();
      if (mode==='photo') $('#photo').focus();
      if (mode==='write') $('#body').focus();
    }
    if (Object.hasOwn(data,'resume')) resume();
    if (data.familyPage) {
      familyPage = data.familyPage;
      showFamilyPage();
      loadFamilyPageFeed();
    }
    if (data.publication) showPublication(data.publication);
    if (data.bookAddChronicle && memories.some(memory=>memory.id===data.bookAddChronicle)) {
      $('#book-publication').close();
      openEditor('',data.bookAddChronicle);
      $('#book-chronicle-fields').open=true;
      const memory=memories.find(item=>item.id===data.bookAddChronicle);
      $('#book-chronicle-time').value=memory.chronicleTime || dateText(memory);
      $('#book-chronicle-time').focus();
    }
    if (data.bookPerson) window.bookstore.openPerson(data.bookPerson);
    if (data.sharedPerson) {
      const source = findPublication(data.sharedPerson);
      if (source?.content.personKey) openSharedProfile(source.content.personKey);
    }
    if (data.linkedProfile) openSharedProfile(data.linkedProfile);
    if (data.linkAccept || data.linkDecline) rpc('bookstore_answer_person_link',{
      p_id:data.linkAccept || data.linkDecline,p_accept:!!data.linkAccept
    }).then(loadAccount).catch(()=>toast('这份邀请暂时无法处理。'));
    if (data.personRecord) {
      startRecord('write');
      const person = personRecords().find(item=>item.id===data.personRecord);
      $('#memoryPerson').value = person.id;
      window.conversation?.begin('voice', '关于'+person.name+'，您想先讲哪件事？');
      $('#memoryFamily').value = person.familyId || '';
    }
    if (data.personEdit) window.familyArchive.editPerson(data.personEdit);
  });
  $('#book-add-person').onclick = () => window.familyArchive.addPerson();
  for (const [scope,state] of Object.entries(scopedFeeds)) {
    $('#book-'+scope+'-feed-prev').onclick = () => {state.offset=Math.max(0,state.offset-12);loadScopedFeed(scope);};
    $('#book-'+scope+'-feed-next').onclick = () => {state.offset+=12;loadScopedFeed(scope);};
  }
  $('#book-font').onclick = () => $('#fontToggle').click();
  $('#book-account').onclick = () => $('#accountButton').click();
  $('#book-export').onclick = () => {
    const family=user?null:window.familyRoom?.backup();
    if(!user && !family)return toast('本机家庭资料未能读取，请勿清除浏览器数据。');
    window.exportBookstoreArchive?.(memories,personRecords(),user?null:{
      records:family,archive:window.familyArchive.getRecords(),topics,draft:local(userKey('draft'),null)
    });
  };
  const originalRender = render;
  render = () => { originalRender(); renderViews(); };
  window.addEventListener('hashchange',navigate);
  navigate();
  renderViews();
  syncAudience();
})();
