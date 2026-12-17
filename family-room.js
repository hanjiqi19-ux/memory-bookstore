(() => {
  'use strict';
  const localKey = 'memory-bookstore:family-room-preview';
  const kinds = {role:'家人角色',entry:'日历记录',album:'相册',photo:'照片',story:'家庭回忆'};
  const types = {plan:'计划',goal:'目标',summary:'总结'};
  const faces = {short:'🧑',long:'👩',silver:'🧓',child:'👧',bald:'👨‍🦲'};
  const clothes = {burgundy:'枣红衫',navy:'藏蓝衫',green:'松绿衫',cream:'米白衫'};
  const imageData = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const audioData = /^data:audio\/[a-z0-9.+;=-]+;base64,[A-Za-z0-9+/=]+$/i;
  const today = () => {
    const parts = new Intl.DateTimeFormat('en-CA',{timeZone:space?.timeZone || 'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part=>[part.type,part.value]));
    return values.year+'-'+values.month+'-'+values.day;
  };
  const pad = value => String(value).padStart(2,'0');
  const dateKey = date => date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate());
  const parseDate = value => new Date(Number(value.slice(0,4)),Number(value.slice(5,7))-1,Number(value.slice(8,10)));
  const format = (value, range) => value.slice(0,4)+' 年'+(range==='year'?'':' '+Number(value.slice(5,7))+' 月'+(range==='month'?'':' '+Number(value.slice(8,10))+' 日'));
  const rangeKey = (value, range) => value.slice(0,range==='year'?4:range==='month'?7:10);
  const host = document.createElement('section');
  host.className = 'family-room';
  host.setAttribute('aria-label','家庭全家福与计划');
  const localMount = document.createElement('div');
  $('#sharedFamily').prepend(localMount);
  document.body.insertAdjacentHTML('beforeend', `
    <dialog id="family-room-editor" class="modal family-room-sheet" aria-labelledby="family-room-editor-title">
      <div class="modal-head"><h2 id="family-room-editor-title"></h2><button type="button" class="close" data-close="family-room-editor" aria-label="关闭">×</button></div>
      <form id="family-room-form"><div id="family-room-fields"></div>
        <p class="hint" id="family-room-form-status" role="status"></p>
        <div class="modal-actions"><button class="btn" id="family-room-save">保存到家庭空间</button></div>
      </form>
    </dialog>
    <dialog id="family-room-detail" class="modal family-room-sheet" aria-labelledby="family-room-detail-title">
      <div class="modal-head"><h2 id="family-room-detail-title"></h2><button type="button" class="close" data-close="family-room-detail" aria-label="关闭">×</button></div>
      <div id="family-room-detail-body"></div>
    </dialog>`);
  const editor = $('#family-room-editor'), detail = $('#family-room-detail');
  let space = null, records = [], publicationItems = [], tab = 'plan', view = 'month';
  let selected = today(), range = 'day', openAlbum = '', revision = 0, readRequest = 0;
  let editItem = null, loading = false, recording = null, writing = false;

  function list(kind) { return records.filter(item=>item.kind===kind); }
  function find(id) { return records.find(item=>item.id===id); }
  function opts(items, value = '', placeholder = '不关联') {
    return '<option value="">'+placeholder+'</option>'+items.map(item=>'<option value="'+esc(item.id)+'"'+
      (item.id===value?' selected':'')+'>'+esc(item.data.title)+'</option>').join('');
  }
  function avatar(person, compact = false) {
    if (!person) return '';
    const data = person.data;
    const photo = imageData.test(data.photo || '');
    const picture = photo ? '<img src="'+esc(data.photo)+'" alt="">' :
      '<span class="room-avatar-face">'+(faces[data.hair] || faces.short)+'</span>'+(data.glasses?'<span class="room-glasses">👓</span>':'');
    const outfit = Object.hasOwn(clothes,data.clothes) ? data.clothes : 'burgundy';
    return '<button type="button" class="room-avatar '+(photo?'has-photo ':'')+(compact?'room-avatar-small ':'')+outfit+'" data-room-item="'+esc(person.id)+
      '" aria-label="查看'+esc(data.title)+'" title="'+esc(data.title)+'">'+picture+'</button>';
  }
  function avatars(ids = []) { return '<div class="room-avatars">'+ids.map(id=>avatar(find(id),true)).join('')+'</div>'; }
  function asset(data) {
    return (imageData.test(data.photo || '')?'<img class="room-photo" src="'+esc(data.photo)+'" alt="'+esc(data.title || '家庭照片')+'">':'')+
      (audioData.test(data.audio || '')?'<audio controls preload="none" src="'+esc(data.audio)+'"></audio>':'');
  }
  const action = (command,label,style = 'plain') => '<button type="button" class="'+style+'" data-room-action="'+command+'">'+label+'</button>';
  const itemButton = (item,label = item.data.title) => '<button type="button" class="plain room-item-link" data-room-item="'+esc(item.id)+'">'+esc(label)+'</button>';
  function goalProgress(data) {
    if (Number.isInteger(data.completedCount) && Number.isInteger(data.targetCount)) return data.completedCount + ' / ' + data.targetCount;
    return data.progress === undefined ? '' : data.progress + '%';
  }
  function entryCard(item) {
    const data = item.data;
    const progress = data.type==='goal' ? goalProgress(data) : '';
    return '<article class="family-card room-entry"><p class="hint"><span class="room-type room-type-'+esc(data.type)+'">'+esc(types[data.type] || '')+'</span> '+esc(format(data.date,data.range))+
      (data.time?' · '+esc(data.time):'')+(data.done?' · 已完成':'')+(progress?' · '+esc(progress):'')+'</p>'+itemButton(item)+avatars(data.people)+'</article>';
  }
  function selectPeriod(date, nextRange) { selected=date; range=nextRange; render(); }
  function at(period, value = selected) {
    return list('entry').filter(item=>item.data.range===period && rangeKey(item.data.date,period)===rangeKey(value,period));
  }
  function mediaOn(date) {
    return records.filter(item=>['photo','story'].includes(item.kind) && item.data.date===date);
  }
  function dayMedia(date) {
    const items = mediaOn(date);
    return items.length ? '<h4>当天的照片与故事</h4><div class="room-cards">'+items.map(item=>
      '<article class="family-card">'+asset(item.data)+itemButton(item)+avatars(item.data.people)+'</article>').join('')+'</div>' : '';
  }
  let lunar;
  try { lunar=new Intl.DateTimeFormat('zh-CN-u-ca-chinese',{month:'long',day:'numeric'}); } catch {}
  function dayNote(date){
    const holiday={'01-01':'元旦','05-01':'劳动节','06-01':'儿童节','10-01':'国庆节'}[date.slice(5)];
    if(holiday)return holiday;
    if(lunar?.resolvedOptions().calendar!=='chinese')return '';
    const parts=Object.fromEntries(lunar.formatToParts(parseDate(date)).map(p=>[p.type,p.value]));
    const d=Number(parts.day), month=parts.month;
    if(!month||!d)return '';
    return {'正月1':'春节','正月15':'元宵','五月5':'端午','八月15':'中秋','九月9':'重阳'}[month+d] ||
      (d===1?month:d===10?'初十':d===20?'二十':d===30?'三十':['初','十','廿'][Math.floor(d/10)]+'一二三四五六七八九'[d%10-1]);
  }
  function birthdays(date){
    return list('role').filter(r=>r.data.birthday?.slice(5)===date.slice(5)&&r.data.birthday<=date).map(r=>r.data.title+'生日').join('、');
  }
  function revisits(date){
    const past=records.filter(r=>['photo','story','entry'].includes(r.kind)&&r.data.date?.slice(5)===date.slice(5)&&r.data.date<date&&(!r.data.range||r.data.range==='day'));
    return (birthdays(date)?'<p class="life-slip">'+esc(birthdays(date))+'</p>':'')+
      (past.length?'<h4>往年的今天</h4>'+past.map(r=>itemButton(r,r.data.date.slice(0,4)+' · '+r.data.title)).join(''):'');
  }
  function calendar() {
    const year = Number(selected.slice(0,4)), month = Number(selected.slice(5,7));
    const selectedRows = at(range);
    const heading = view==='year' ? year+' 年' : year+' 年 '+month+' 月';
    const scope = view==='year'?'year':'month';
    let calendarBody = '';
    if (view === 'year') {
      for (let number=1;number<=12;number++) {
        const date = year+'-'+pad(number)+'-01';
        const important = list('entry').filter(item=>item.data.range!=='year' && item.data.date.startsWith(date.slice(0,7))).sort((a,b)=>a.data.date.localeCompare(b.data.date));
        calendarBody += '<button type="button" class="room-month" data-room-month="'+date+'"><strong>'+number+' 月</strong>'+
          important.slice(0,2).map(item=>'<span>'+esc(item.data.title)+'</span>').join('')+
          (important.length?'':'<span class="hint">暂无安排</span>')+'</button>';
      }
      calendarBody = '<div class="room-year-grid">'+calendarBody+'</div>';
    } else {
      const start = (new Date(year,month-1,1).getDay()+6)%7;
      const count = new Date(year,month,0).getDate();
      calendarBody = ['一','二','三','四','五','六','日'].map(day=>'<span class="room-weekday">'+day+'</span>').join('')+'<span aria-hidden="true"></span>'.repeat(start);
      for (let day=1;day<=count;day++) {
        const date = year+'-'+pad(month)+'-'+pad(day);
        const entries = at('day',date);
        const datedMedia = mediaOn(date);
        const items = entries.concat(datedMedia);
        const birthday=birthdays(date), note=dayNote(date), thumb=items.find(r=>imageData.test(r.data.photo));
        const selectedDay = selected===date && range==='day';
        calendarBody += '<div class="room-day'+(birthday?' life-birthday':'')+(selectedDay?' is-selected':'')+(date===today()?' is-today':'')+'"><button type="button" data-room-day="'+date+
          '" aria-label="'+esc(format(date,'day')+' '+note+' '+birthday)+'，'+items.length+' 条记录" aria-pressed="'+selectedDay+'"><strong>'+day+'</strong><span class="life-lunar">'+esc(birthday||note)+'</span>'+
          (thumb?'<img class="life-thumb" src="'+esc(thumb.data.photo)+'" alt="">':'')+
          items.slice(0,2).map(item=>'<span>'+esc(item.data.title)+'</span>').join('')+
          (items.length>2?'<span>还有 '+(items.length-2)+' 条</span>':'')+
          (items.length?'<span class="room-day-count" aria-hidden="true">'+items.length+' 条</span>':'')+'</button>'+
          avatars([...new Set(entries.slice(0,2).flatMap(item=>item.data.people || []))].slice(0,3))+'</div>';
      }
      calendarBody = '<div class="room-month-grid">'+calendarBody+'</div>';
    }
    return '<div class="room-calendar-bar"><div class="family-actions">'+action('today','今天','btn secondary')+
      action('month','月历',view==='month'?'chip active':'chip')+action('year','年历',view==='year'?'chip active':'chip')+
      '</div><form id="room-date-search" class="family-actions"><label for="room-date">按日期查找</label><input id="room-date" type="date" min="1900-01-01" max="2100-12-31" value="'+esc(selected)+'" required><button class="btn secondary">跳转</button></form>'+
      action('new-entry','＋ 新建','btn')+'</div>'+
      '<div class="room-plan-layout"><section class="room-calendar" aria-label="家庭日历">'+
      '<div class="room-calendar-heading">'+action('previous',view==='year'?'上一年':'上个月')+'<h3>'+heading+'</h3>'+action('next',view==='year'?'下一年':'下个月')+'</div>'+
      '<div class="room-period-shortcut">'+action(scope==='year'?'this-year':'this-month',scope==='year'?'本年目标与总结':'这个月家里有什么事','btn secondary')+'</div>'+
      calendarBody+'</section>'+
      '<section class="room-period" id="room-period-detail" aria-labelledby="room-period-title"><div class="section-head"><h3 id="room-period-title">'+format(selected,range)+' · 记录</h3>'+action('new-entry','＋ 新建记录','btn secondary')+'</div>'+
      '<div class="room-cards">'+(selectedRows.map(entryCard).join('')||'<p class="hint">这一时段还没有日历记录。</p>')+'</div>'+
      (range==='day'?revisits(selected)+dayMedia(selected):'')+'</section></div>';
  }
  function albumPanel() {
    const album = find(openAlbum);
    if (album) {
      const photos = list('photo').filter(item=>item.data.albumId===album.id);
      const stories = list('story').concat(list('entry').filter(item=>item.data.includeMemory)).filter(item=>item.data.albumId===album.id);
      return '<div class="section-head"><div>'+action('all-albums','返回相册')+'<h3>'+esc(album.data.title)+'</h3><p>'+esc(album.data.body || '')+'</p></div>'+
        action('new-photo','＋ 上传照片','btn')+'</div><div class="room-cards">'+(photos.map(item=>
        '<article class="family-card">'+(imageData.test(item.data.photo)?'<button class="life-print" data-turn-room="'+esc(item.id)+'"><img src="'+esc(item.data.photo)+'" alt="'+esc(item.data.title)+'"><span>翻看照片 ↗</span></button>':asset(item.data))+itemButton(item)+'<p class="hint">'+esc(item.data.date || '拍摄时间待补')+'</p>'+avatars(item.data.people)+'</article>').join('')||
        '<p class="hint">这本相册还没有照片。</p>')+'</div><h3>相册里的故事</h3>'+stories.map(item=>itemButton(item)).join('');
    }
    return '<div class="section-head"><h3>家庭相册</h3>'+action('new-album','＋ 创建相册','btn')+'</div><div class="room-cards">'+
      (list('album').map(item=>'<article class="family-card">'+asset(list('photo').find(photo=>photo.data.albumId===item.id)?.data || {})+
        itemButton(item)+'<p class="hint">'+list('photo').filter(photo=>photo.data.albumId===item.id).length+' 张照片</p></article>').join('')||
        '<p class="hint"><button type="button" class="plain" data-life="sample">翻看一本示例相册 · 那辆借来的自行车</button></p>')+'</div>';
  }
  function memoriesPanel() {
    const stories = list('story').concat(list('entry').filter(item=>item.data.includeMemory)).sort((a,b)=>(b.data.date || '').localeCompare(a.data.date || ''));
    return '<div class="section-head"><div><h3>家庭回忆墙</h3><p class="hint">点开一张贴纸，读完整的故事。</p></div>'+
      action('new-story','＋ 收录回忆','btn')+'</div>'+window.memoryWall.family(stories,find);
  }
  function render() {
    if (!space) return;
    const legacyTimeline = $('#book-space-timeline');
    const people = list('role');
    const upcoming=list('entry').filter(r=>r.data.type==='plan'&&!r.data.done&&r.data.date>=today()).sort((a,b)=>a.data.date.localeCompare(b.data.date))[0];
    host.innerHTML = '<div class="room-portrait"><div class="section-head"><div><h2>'+esc(space.name)+'</h2><p class="hint">'+
      (space.local?'仅存于这台设备':'家庭成员可见')+'</p></div><div class="family-actions">'+action('new-role','添加一位家人','btn')+
      (!space.local && space.code?action('invite','邀请家人加入','btn secondary'):'')+
      (!space.local?action('refresh','刷新'):'')+'</div></div>'+
      (upcoming?'<div class="life-slip">下一次约定　'+itemButton(upcoming,format(upcoming.data.date,upcoming.data.range)+' · '+upcoming.data.title)+'</div>':'')+
      '<div class="room-portrait-people">'+(people.map(person=>'<article>'+avatar(person)+'<strong>'+esc(person.data.title)+'</strong><span>'+esc(person.data.identity || '')+'</span></article>').join('')||
      '<p class="hint">家里人都怎么称呼彼此？先添一位家人吧。</p>')+'</div></div>'+
      '<div class="book-tabs" role="group" aria-label="家庭空间板块">'+[['album','家庭相册'],['plan','家庭计划'],['memory','家庭回忆']].map(([value,label])=>
      '<button type="button" class="chip'+(tab===value?' active':'')+'" data-room-tab="'+value+'" aria-pressed="'+(tab===value)+'">'+label+'</button>').join('')+'</div>'+
      '<p class="hint" id="family-room-status" role="status">'+(loading?'正在读取家庭空间……':'')+'</p>'+
      '<div id="family-room-content">'+(tab==='plan'?calendar():tab==='album'?albumPanel():memoriesPanel())+'</div>';
    if (!space.local && legacyTimeline) {
      host.append(legacyTimeline);
      legacyTimeline.classList.toggle('hidden',tab!=='memory');
    }
    window.living?.update();
    const search = $('#room-date-search');
    if (search) search.onsubmit = event => {
      event.preventDefault();
      const date = $('#room-date').value;
      if (date) selectDay(date);
    };
  }
  function localItems() {
    try { return JSON.parse(localStorage.getItem(localKey) || '[]'); } catch { return []; }
  }
  async function refresh() {
    if (!space) return;
    const stamp = revision, request = ++readRequest;
    if (space.local) { records=localItems(); render(); return; }
    loading=true; render();
    try {
      const result = await space.rpc('family_room_read',{p_space:space.id});
      if (stamp === revision && request === readRequest) records=result || [];
    } catch {
      if (stamp !== revision || request !== readRequest) return;
      loading=false; render();
      $('#family-room-status').textContent='暂时无法读取家庭空间。请确认数据库已安装家庭空间脚本，再点击刷新。';
      return;
    }
    if (stamp===revision && request===readRequest) { loading=false; render(); }
  }
  function showDetail(title, html) {
    $('#family-room-detail-title').textContent = title;
    $('#family-room-detail-body').innerHTML = html;
    if (!detail.open) detail.showModal();
  }
  function selectDay(date) {
    view = 'month';
    selectPeriod(date,'day');
    if (window.matchMedia('(max-width: 720px)').matches) $('#room-period-detail')?.scrollIntoView({block:'nearest'});
  }
  function linkedTo(id) {
    return records.filter(item=>[item.data.entryId,item.data.relatedId,item.data.albumId,item.data.narratorId,item.data.chronicleParentId].includes(id) ||
      (item.data.people || []).includes(id));
  }
  function showItem(id) {
    const item = find(id);
    if (!item) return;
    const data = item.data;
    if (item.kind==='album') { openAlbum=id; tab='album'; if(detail.open) detail.close(); render(); return; }
    const links = linkedTo(id);
    const references = [...new Set([data.entryId,data.relatedId,data.albumId].filter(Boolean))].map(find).filter(Boolean);
    let buttons = item.editable ? '<button class="btn secondary" data-room-edit="'+esc(id)+'">编辑</button>' : '';
    if (item.kind==='entry' && (item.editable || item.canComplete) && data.type==='plan') buttons += '<button class="btn secondary" data-room-complete="'+esc(id)+'">'+(data.done?'重新打开':'标记完成')+'</button>';
    if (item.kind==='entry') buttons += (data.type!=='summary'?'<button class="plain" data-room-summary="'+esc(id)+'">写总结</button>':'')+'<button class="plain" data-room-link-photo="'+esc(id)+'">添加当天照片</button><button class="plain" data-room-link-story="'+esc(id)+'">收录相关回忆</button>';
    if (item.kind==='role' && !space.local) {
      if (!item.linked && !item.pending) buttons += '<button class="btn secondary" data-room-claim="request" data-room-role="'+esc(id)+'">这是我的角色</button>';
      if (item.myRequest) buttons += '<button class="plain" data-room-claim="cancel" data-room-role="'+esc(id)+'">撤回认领申请</button>';
      if (item.review) buttons += '<p>'+esc(item.claimantName)+' 申请关联这个角色。</p><button class="btn" data-room-claim="approve" data-room-role="'+esc(id)+'">同意关联</button><button class="plain" data-room-claim="reject" data-room-role="'+esc(id)+'">拒绝</button>';
    }
    if (item.kind==='photo'&&imageData.test(data.photo)) buttons+='<button class="plain" data-turn-room="'+esc(id)+'">翻看照片背面</button>';
    if (item.kind==='role') buttons += '<button class="plain" data-room-narrator="'+esc(id)+'">为这位家人收录回忆</button>';
    if (item.editable && (['photo','story'].includes(item.kind) || data.type==='summary')) buttons +=
      '<button class="plain" data-room-chronicle="'+esc(id)+'">'+(data.chronicleTime?'编辑年表收录':'收录到家族年表')+'</button>';
    if (data.chronicleTime || item.kind==='photo') buttons += '<button class="plain" data-room-chronicle-addition="'+esc(id)+'">补充一段讲述</button>';
    const published = publicationItems.find(story=>story.id===data.publicationId);
    const narrator = find(data.narratorId);
    showDetail(data.title,
      (item.kind==='role'?avatar(item)+'<p>'+esc(data.identity || '')+'</p>'+(item.linked?'<p class="hint">已关联家庭成员账号</p>':''):'')+
      (data.date?'<p class="hint">'+esc(format(data.date,data.range || 'day'))+'</p>':'')+
      (data.type==='goal' && goalProgress(data)?'<p>进度 '+esc(goalProgress(data))+'</p>':'')+
      (data.time || data.place?'<p>'+esc([data.time,data.place].filter(Boolean).join(' · '))+'</p>':'')+
      (data.ownerId && find(data.ownerId)?'<p>负责人：'+esc(find(data.ownerId).data.title)+'</p>':'')+
      (data.organizer?'<p class="hint">整理：'+esc(data.organizer)+'</p>':'')+
      (narrator?'<div class="family-actions">'+avatar(narrator,true)+'<span>'+esc(narrator.data.title)+' 讲述</span></div>':'')+
      '<p class="room-body">'+esc(data.body || '')+'</p>'+asset(data)+avatars(data.people)+
      (published?'<button class="btn secondary" data-publication="'+esc(published.id)+'">打开已分享的原故事</button>':'')+
      '<div class="family-actions">'+buttons+'</div>'+
      (references.length?'<h3>关联档案</h3>'+references.map(record=>itemButton(record)).join(''):'')+
      (links.length?'<h3>相关计划、照片与故事</h3>'+links.map(record=>itemButton(record)).join(''):''));
  }
  function field(id,label,value = '',type = 'text',extras = '') {
    return '<label for="room-'+id+'">'+label+'</label><input id="room-'+id+'" type="'+type+'" value="'+esc(value)+'" '+extras+'>';
  }
  function select(id,label,options) { return '<label for="room-'+id+'">'+label+'</label><select id="room-'+id+'">'+options+'</select>'; }
  function fixedOptions(values, current) {
    return Object.entries(values).map(([value,label])=>'<option value="'+value+'"'+(value===current?' selected':'')+'>'+label+'</option>').join('');
  }
  function openEditor(kind, defaults = {}, item = null) {
    if (loading || !space) return;
    if (detail.open) detail.close();
    editItem = item;
    const data = {...defaults,...item?.data};
    editor.dataset.kind = kind;
    $('#family-room-editor-title').textContent = (item?'编辑':'新建')+kinds[kind];
    let fields = field('title',kind==='role'?'姓名或昵称':'标题',data.title,'text','maxlength="100" required');
    if (kind==='role') {
      fields += field('birthday','生日（选填）',data.birthday,'date')+field('identity','对我的称谓',data.identity,'text','maxlength="60" placeholder="例如：我的外婆"')+
        select('hair','发型',fixedOptions({short:'短发',long:'长发',silver:'银发',child:'双辫',bald:'光头'},data.hair))+
        select('clothes','服装',fixedOptions(clothes,data.clothes))+
        '<label class="room-check"><input type="checkbox" id="room-glasses" '+(data.glasses?'checked':'')+'>戴眼镜</label>';
    }
    if (kind==='entry') {
      fields += '<p class="hint">记录范围：'+esc(format(data.date,data.range))+'</p>'+
        select('type','类型',fixedOptions(types,data.type))+
        field('time','具体时间',data.time,'time')+
        field('place','地点',data.place,'text','maxlength="100"')+
        select('ownerId','负责人',opts(list('role'),data.ownerId,'不指定负责人'))+
        field('completedCount','完成数量',data.completedCount,'number','min="0" max="999999" step="1"')+
        field('targetCount','目标数量',data.targetCount,'number','min="1" max="999999" step="1"')+
        field('organizer','整理人',data.organizer,'text','maxlength="60"')+
        select('relatedId','关联已有计划或目标',opts(list('entry').filter(entry=>entry.id!==item?.id && entry.data.type!=='summary'),data.relatedId))+
        select('albumId','关联相册',opts(list('album'),data.albumId));
    }
    if (['photo','story'].includes(kind)) {
      fields += field('date',kind==='photo'?'拍摄日期':'往事日期',data.date || selected,'date','min="1900-01-01" max="2100-12-31"')+
        select('entryId','关联日历记录',opts(list('entry'),data.entryId))+
        select('albumId','关联相册',opts(list('album'),data.albumId));
    }
    if (kind==='story' || kind==='photo' || kind==='entry') {
      fields += select('narratorId','讲述人',opts(list('role'),data.narratorId,'未指定讲述人'));
    }
    if (kind==='story' && !space.local) fields += select('publicationId','关联已经分享到这个家庭的原故事',
      opts(publicationItems.map(story=>({id:story.id,data:{title:story.content.title}})),data.publicationId,'不关联原故事'));
    if (['entry','photo','story'].includes(kind)) fields += '<fieldset class="room-people-picker"><legend>'+
      (kind==='photo'?'标记照片中的家人':'参与人')+'</legend>'+list('role').map(role=>
      '<label class="room-check"><input type="checkbox" name="room-people" value="'+esc(role.id)+'"'+((data.people || []).includes(role.id)?' checked':'')+'>'+esc(role.data.title)+'</label>').join('')+'</fieldset>';
    fields += '<label for="room-body">'+(kind==='role'?'人物介绍':'内容或说明')+'</label><textarea id="room-body" maxlength="6000">'+esc(data.body || '')+'</textarea>';
    if (kind!=='album') fields += '<label for="room-photo">'+(kind==='role'?'上传头像':'上传照片')+'（最多 2 MB）</label><input id="room-photo" type="file" accept="image/jpeg,image/png,image/webp">'+
      (data.photo?'<p class="hint">已保留之前上传的照片。</p><label class="room-check"><input type="checkbox" id="room-remove-photo">移除照片</label>':'');
    if (['photo','story','entry'].includes(kind)) fields += '<div class="family-actions"><button type="button" class="btn secondary" id="room-record">开始录音</button></div>'+
      '<audio id="room-audio" controls '+(audioData.test(data.audio || '')?'src="'+esc(data.audio)+'"':'class="hidden"')+'></audio>';
    if (kind==='entry') fields += '<label class="room-check"><input type="checkbox" id="room-include-memory" '+(data.includeMemory?'checked':'')+'>同时收录到家庭回忆</label>';
    if (['entry','photo','story'].includes(kind)) fields += '<details class="book-details" id="room-chronicle-fields"><summary>收录到家族年表</summary>'+
      field('chronicle-time','年表上的发生时间',data.chronicleTime,'text','maxlength="80" placeholder="约 1982 年、1980 年代、时间待补"')+
      '<p class="hint">填写后收录，留空则撤下年表入口。沿用此记录的阅读范围。</p></details>';
    $('#family-room-fields').innerHTML = fields;
    $('#family-room-form-status').textContent = space.local?'将保存到这台设备。':'这份记录将对这个家庭的成员可见。';
    $('#family-room-save').disabled = false;
    editor.showModal();
    const type = $('#room-type');
    if (type) {
      const sync = () => {
        const summary = type.value==='summary';
        for (const id of ['relatedId','albumId','include-memory']) {
          const control = $('#room-'+id);
          control.classList.toggle('hidden', !summary && id!=='include-memory');
          if (id==='include-memory') control.closest('label').classList.toggle('hidden',!summary);
          else document.querySelector('label[for="room-'+id+'"]').classList.toggle('hidden',!summary);
        }
        const visible = {time:type.value==='plan' && data.range==='day',place:type.value==='plan',ownerId:!summary,
          completedCount:type.value==='goal',targetCount:type.value==='goal',organizer:summary};
        for (const [id,show] of Object.entries(visible)) {
          $('#room-'+id).classList.toggle('hidden',!show);
          document.querySelector('label[for="room-'+id+'"]').classList.toggle('hidden',!show);
        }
      };
      type.onchange = sync;
      sync();
    }
    if ($('#room-record')) $('#room-record').onclick = recordAudio;
    $('#family-room-form').onsubmit = event => { event.preventDefault(); saveEditor(kind,data); };
  }
  let audioPending = false;
  async function recordAudio() {
    if (recording && recording.state!=='inactive') { recording.stop(); return; }
    if (audioPending) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('当前环境无法使用麦克风。');
    const control = $('#room-record'), stamp = revision;
    if($('#room-audio').getAttribute('src')&&!confirm('要重新录音并替换原声吗？'))return;
    audioPending = true;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      if (stamp!==revision || !editor.open || control!==$('#room-record')) { stream.getTracks().forEach(track=>track.stop()); return; }
      const recorder = new MediaRecorder(stream);
      recording = recorder;
      const chunks = [];
      let size = 0;
      recorder.ondataavailable = event => { chunks.push(event.data); size+=event.data.size; if (size>=1500000 && recorder.state==='recording') recorder.stop(); };
      recorder.onstop = async () => {
        stream.getTracks().forEach(track=>track.stop());
        try {
          const url = await readFile(new Blob(chunks,{type:recorder.mimeType || chunks[0]?.type || 'audio/webm'}));
          if (!editor.open || stamp!==revision || control!==$('#room-record')) return;
          if (!audioData.test(url)) throw Error('INVALID_AUDIO');
          $('#room-audio').src=url;
          $('#room-audio').classList.remove('hidden');
        } catch { if (editor.open && control===$('#room-record')) toast('录音未能保存，请重试。'); }
        finally { if (control===$('#room-record')) { control.textContent='重新录音'; $('#family-room-save').disabled=false; } }
      };
      recorder.start(500);
      $('#family-room-save').disabled=true;
      control.textContent='结束录音';
    } catch { stream?.getTracks().forEach(t=>t.stop()); $('#family-room-form-status').textContent='无法使用麦克风，请检查权限。'; }
    finally { audioPending=false; }
  }
  async function save(kind, data, item) {
    const stamp = revision, activeSpace = space;
    if (activeSpace.local) {
      const fresh = localItems();
      if (item && !fresh.some(record=>record.id===item.id && record.version===item.version)) throw Error('ITEM_CHANGED_OR_FORBIDDEN');
      const next = {id:item?.id || crypto.randomUUID(),kind,data,editable:true,version:(item?.version || 0)+1,createdAt:item?.createdAt || new Date().toISOString()};
      localStorage.setItem(localKey,JSON.stringify(item?fresh.map(record=>record.id===item.id?next:record):[...fresh,next]));
      if (stamp===revision) await refresh();
      return next.id;
    }
    const id = await activeSpace.rpc('family_room_save',{p_space:activeSpace.id,p_id:item?.id || null,p_kind:kind,p_data:data,p_version:item?.version || 0});
    if (stamp===revision) await refresh();
    return id;
  }
  async function saveEditor(kind, original) {
    if (!space || writing || recording?.state==='recording') return;
    const stamp = revision, item = editItem, button = $('#family-room-save');
    writing=button.disabled=true;
    const value = id => $('#room-'+id)?.value || '';
    try {
      const data = {...original,title:value('title').trim(),body:value('body').trim()};
      if (!data.title) throw Error('EMPTY_TITLE');
      if (kind==='role') Object.assign(data,{identity:value('identity').trim(),birthday:value('birthday'),hair:value('hair'),clothes:value('clothes'),glasses:$('#room-glasses').checked});
      if (kind==='entry') {
        const type = value('type');
        const completed = value('completedCount'), target = value('targetCount');
        if (type==='goal' && (completed || target)) {
          if (!completed || !target || !Number.isInteger(Number(completed)) || !Number.isInteger(Number(target)) ||
            Number(completed)<0 || Number(target)<1 || Number(completed)>Number(target)) throw Error('INVALID_GOAL');
          Object.assign(data,{completedCount:Number(completed),targetCount:Number(target)});
        } else { delete data.completedCount; delete data.targetCount; }
        Object.assign(data,{type,time:type==='plan' && data.range==='day'?value('time'):'',place:type==='plan'?value('place').trim():'',
          ownerId:type!=='summary'?value('ownerId'):'',organizer:type==='summary'?value('organizer').trim():'',
          relatedId:type==='summary'?value('relatedId'):'',albumId:type==='summary'?value('albumId'):'',
          includeMemory:type==='summary' && $('#room-include-memory').checked});
      }
      if (['photo','story'].includes(kind)) Object.assign(data,{date:value('date'),entryId:value('entryId'),albumId:value('albumId')});
      if (kind==='story') data.publicationId=value('publicationId');
      if (kind==='story' || kind==='photo' || kind==='entry') {
        data.narratorId=value('narratorId');
        const audio=$('#room-audio').getAttribute('src');
        data.audio=audioData.test(audio || '')?audio:'';
      }
      if (['entry','photo','story'].includes(kind)) data.people=[...editor.querySelectorAll('input[name="room-people"]:checked')].map(input=>input.value);
      if ($('#room-remove-photo')?.checked) data.photo='';
      const photo = $('#room-photo')?.files[0];
      if (photo) {
        if (!['image/jpeg','image/png','image/webp'].includes(photo.type) || photo.size>2*1024*1024) throw Error('INVALID_PHOTO');
        data.photo=await readFile(photo);
      }
      if (kind==='photo' && !data.photo) throw Error('PHOTO_REQUIRED');
      if (kind==='entry' && data.type==='summary' && !data.body && !data.photo && !data.audio) throw Error('EMPTY_SUMMARY');
      if (['photo','story'].includes(kind) || kind==='entry' && data.type==='summary') data.chronicleTime=value('chronicle-time').trim();
      else delete data.chronicleTime;
      if (stamp!==revision || !editor.open) return;
      const id = await save(kind,data,item);
      if (stamp!==revision) return;
      editor.close();
      const onWall=tab==='memory'&&(kind==='story'||data.includeMemory);
      toast(onWall?'已贴到家庭回忆墙。':'已保存到家庭空间。');
      if(onWall) window.memoryWall.focus(host,id);
      if (data.chronicleTime) window.familyChronicle?.reveal('room:'+id);
      window.bookstore?.refreshChronicle();
      if (kind==='album') { openAlbum=id; tab='album'; render(); }
    } catch (error) {
      if (stamp!==revision) return;
      const messages = {INVALID_PHOTO:'请选择 2 MB 内的 JPG、PNG 或 WebP 照片。',PHOTO_REQUIRED:'请选择要上传的照片。',EMPTY_TITLE:'请填写标题。',
        INVALID_GOAL:'请同时填写两个数量，完成数量须在 0 与目标数量之间。',
        EMPTY_SUMMARY:'请给总结写几句、附一张照片或录一段声音。',
        ITEM_CHANGED_OR_FORBIDDEN:'这份记录已被更新或您无法编辑。当前输入仍保留，请先复制内容再核对新版本。'};
      $('#family-room-form-status').textContent=messages[error.message] || '保存未完成，请检查权限、网络或设备空间。';
    } finally { if (stamp===revision) writing=button.disabled=false; }
  }
  editor.addEventListener('close', () => { if (recording?.state==='recording') recording.stop(); });
  function changeMonth(direction) {
    const date = parseDate(selected);
    const day = date.getDate();
    date.setDate(1);
    if (view==='year') date.setFullYear(date.getFullYear()+direction);
    else date.setMonth(date.getMonth()+direction);
    if (date.getFullYear()<1900 || date.getFullYear()>2100) return;
    date.setDate(Math.min(day,new Date(date.getFullYear(),date.getMonth()+1,0).getDate()));
    selectPeriod(dateKey(date),range);
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!space || !button || !(host.contains(button) || detail.contains(button))) return;
    const data = button.dataset;
    const stamp = revision;
    if(data.turnRoom){
      const pic=find(data.turnRoom);
      if(pic&&imageData.test(pic.data.photo)){
        const additions=linkedTo(pic.id).filter(r=>r.data.chronicleParentId===pic.id)
          .map(r=>({...r.data,narrator:find(r.data.narratorId)?.data.title||'家人'}));
        window.living?.flip({...pic.data,narrator:find(pic.data.narratorId)?.data.title,id:null,additions,roomId:pic.id},false,detail.open);
      }
      return;
    }
    if (data.roomTab) { tab=data.roomTab; render(); }
    if (data.roomDay) selectDay(data.roomDay);
    if (data.roomMonth) { view='month'; selectPeriod(data.roomMonth,'month'); }
    if (data.roomItem) showItem(data.roomItem);
    if (data.roomEdit) { const item=find(data.roomEdit); if(item?.editable) openEditor(item.kind,{},item); }
    if (data.roomChronicle) {
      const item=find(data.roomChronicle);
      if (item?.editable) {
        openEditor(item.kind,{},item);
        $('#room-chronicle-fields').open = true;
        $('#room-chronicle-time').focus();
      }
    }
    if (data.roomChronicleAddition) {
      const source=find(data.roomChronicleAddition);
      if(source)openEditor('story',{title:('关于'+source.data.title).slice(0,100),date:source.data.date||selected,albumId:source.data.albumId||'',chronicleParentId:source.id});
    }
    if (data.roomSummary) {
      const item=find(data.roomSummary);
      if (item) openEditor('entry',{date:item.data.date,range:item.data.range,type:'summary',relatedId:item.id,people:item.data.people});
    }
    if (data.roomLinkPhoto) openEditor('photo',{entryId:data.roomLinkPhoto,date:find(data.roomLinkPhoto)?.data.date || selected});
    if (data.roomLinkStory) openEditor('story',{entryId:data.roomLinkStory,date:find(data.roomLinkStory)?.data.date || selected});
    if (data.roomNarrator) openEditor('story',{narratorId:data.roomNarrator,date:selected});
    if (data.roomComplete) {
      const item=find(data.roomComplete);
      if (!item || (!item.editable && !item.canComplete) || button.disabled) return;
      button.disabled=true;
      const change = space.local ? save('entry',{...item.data,done:!item.data.done},item) :
        space.rpc('family_room_set_done',{p_space:space.id,p_id:item.id,p_done:!item.data.done,p_version:item.version})
          .then(()=>{if(stamp===revision) return refresh();});
      change.then(()=>{if(stamp===revision) showItem(item.id);}).catch(()=>toast('未能更新完成状态，请刷新后重试。')).finally(()=>{button.disabled=false;});
    }
    if (data.roomClaim) {
      button.disabled=true;
      space.rpc('family_room_claim',{p_space:space.id,p_role:data.roomRole,p_action:data.roomClaim})
        .then(refresh).then(()=>{if(stamp===revision) showItem(data.roomRole);}).catch(()=>toast('未能处理角色关联，请刷新后重试。')).finally(()=>{button.disabled=false;});
    }
    if (data.publication && detail.open) detail.close();
    switch(data.roomAction) {
      case 'today': view='month'; selectPeriod(today(),'day'); break;
      case 'month': view='month'; selectPeriod(selected,'month'); break;
      case 'year': view='year'; selectPeriod(selected,'year'); break;
      case 'this-month': selectPeriod(selected,'month'); break;
      case 'this-year': selectPeriod(selected,'year'); break;
      case 'previous': changeMonth(-1); break;
      case 'next': changeMonth(1); break;
      case 'new-entry': openEditor('entry',{date:selected,range,type:'plan'}); break;
      case 'new-role': openEditor('role'); break;
      case 'new-album': openEditor('album'); break;
      case 'new-photo': openEditor('photo',{albumId:openAlbum,date:selected}); break;
      case 'new-story': openEditor('story',{date:selected}); break;
      case 'all-albums': openAlbum=''; render(); break;
      case 'refresh': refresh(); break;
      case 'invite':
        showDetail('邀请家人加入','<p>把下面的邀请码发给家人。家人登录后，在「凭邀请码申请加入」中填写邀请码，再由您审批。</p><label for="room-invite-code">邀请码</label><input id="room-invite-code" readonly value="'+esc(space.code)+'">'+action('copy-invite','复制邀请码','btn'));
        break;
      case 'copy-invite':
        $('#room-invite-code').select();
        navigator.clipboard?.writeText(space.code).then(()=>toast('邀请码已复制。'),()=>toast('邀请码已选中，可以手动复制。'));
        break;
    }
  });
  function close() {
    revision++; space=null; records=[]; publicationItems=[]; loading=false; writing=false;
    if (detail.open) detail.close();
    if (editor.open) editor.close();
    $('#family-room-detail-body').replaceChildren();
    $('#family-room-fields').replaceChildren();
    editItem = null;
    const timeline = $('#book-space-timeline');
    if (timeline && host.contains(timeline)) {
      $('#sharedLibrary').prepend(timeline);
      timeline.classList.remove('hidden');
    }
    host.replaceChildren();
    host.remove();
  }
  function open(next, mount, initialRecords) {
    close();
    space=next; tab='plan'; view='month'; selected=today(); range='day'; openAlbum='';
    mount.prepend(host);
    if (Array.isArray(initialRecords)) {
      records = initialRecords;
      render();
      return;
    }
    return refresh();
  }
  function openLocal() {
    if (!space?.local) return open({local:true,name:'我们家'},localMount);
  }
  window.familyRoom = {
    open,
    close,
    openLocal,
    addVoice(id) {
      const pic=find(id);
      if(pic?.kind==='photo')openEditor('story',{title:('关于'+pic.data.title).slice(0,100),date:pic.data.date||selected,albumId:pic.data.albumId||'',chronicleParentId:id});
    },
    hasPlans() { return (space?records:localItems()).some(r=>r.kind==='entry'&&r.data.type==='plan'&&!r.data.done); },
    showPlan() { tab='plan'; if (space) render(); },
    backup() {
      try{
        const rows=JSON.parse(localStorage.getItem(localKey)||'[]');
        return Array.isArray(rows)?rows:null;
      }catch{return null;}
    },
    isLocal() { return !!space?.local; },
    isEditing() { return editor.open || detail.open; },
    localChronicle() {
      const items = localItems();
      return items.filter(item=>item.data.chronicleTime).map(item=>({
        id:item.id,branch:'本机家庭',data:item.data,recordedAt:item.createdAt,
        people:items.filter(role=>role.kind==='role' && (role.id===item.data.narratorId || (item.data.people || []).includes(role.id)))
          .map(role=>({id:role.id,name:role.data.title,photo:role.data.photo})),
        additions:items.filter(addition=>addition.data.chronicleParentId===item.id)
          .map(addition=>({data:addition.data,recordedAt:addition.createdAt,author:items.find(role=>role.id===addition.data.narratorId)?.data.title || '本机记录者'}))
      }));
    },
    openLocalRole(id) {
      openLocal();
      showItem(id);
    },
    showRole(id, spaceId) { if (space?.id===spaceId) showItem(id); },
    setPublications(id,items) { if (space?.id===id) publicationItems=items; }
  };
})();
