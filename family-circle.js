(() => {
  'use strict';
  const home = document.getElementById('book-room'), api = window.bookstore;
  if (!home || !api?.circleContext) return;
  const q = selector => home.querySelector(selector);
  const escape = text => String(text ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const photo = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const audio = /^data:audio\/[a-z0-9.+;=-]+;base64,[A-Za-z0-9+/=]+$/i;
  const questions = ['小时候天黑了，家里人是怎么喊您回去吃饭的？','第一次领工资，您给自己买了什么？','以前家里的钥匙一般藏在哪里？','有没有一道菜，您现在还记得小时候的味道？','放学后，您通常和谁一起玩？','有没有一种声音，您已经很多年没听到了？','您第一次一个人出远门，带了些什么？'];
  let view = 'family', space = '', offset = 0, request = 0, signature = '', question = Math.floor(Date.now()/86400000)%questions.length, loading = false;
  let context = api.circleContext();
  const library = document.createElement('section');
  library.id = 'circle-library';
  library.className = 'hidden';
  library.setAttribute('aria-label','记忆书房');
  while (home.firstChild) library.append(home.firstChild);
  home.append(library);
  const shell = document.createElement('section');
  shell.className = 'family-circle';
  shell.innerHTML = `<div class="circle-nav" role="group" aria-label="家人圈与记忆书房">
    <button class="circle-tab" type="button" data-circle-view="family">家人圈</button><button class="circle-tab" type="button" data-circle-view="public">去串门</button><button class="circle-tab" type="button" data-circle-view="library">记忆书房</button></div>
    <div id="circle-social"><div class="circle-heading"><div><p class="circle-eyebrow" id="circle-eyebrow">属于家人的小日常</p><h1 id="circle-title">今天碰到什么有意思的事了？</h1><p id="circle-intro">一顿饭、一段路、忽然想起的一件事，都可以成为聊天的开始。</p></div><button class="btn" type="button" data-circle-compose="write">分享一件小事</button></div>
    <div id="circle-visits" class="hidden"></div>
    <button type="button" class="btn secondary hidden" id="circle-browse" aria-expanded="false" aria-controls="circle-stream">浏览公开故事</button>
    <div class="circle-layout"><div class="circle-main"><section class="circle-composer" id="circle-composer" aria-label="分享给家人"><button class="circle-compose-prompt" type="button" data-circle-compose="write"><span class="circle-compose-icon" aria-hidden="true">＋</span><span>今天有什么想让家人知道的？<small>不用准备一篇故事，说几句就好。</small></span></button><div class="circle-compose-modes"><button type="button" data-circle-compose="photo">拍张照片</button><button type="button" data-circle-compose="voice">说段语音</button><button type="button" data-circle-compose="write">写几句话</button></div></section>
    <div class="circle-feed-bar"><h2 id="circle-feed-title">家里的新鲜事</h2><div><label class="circle-space-label" for="circle-space">查看家庭</label><select id="circle-space"><option value="">全部已加入家庭</option></select><button class="plain" type="button" id="circle-refresh">刷新</button></div></div><p class="circle-feed-status" id="circle-status" role="status" aria-live="polite"></p><div id="circle-feed" aria-label="故事列表"></div><div class="circle-pages hidden" id="circle-pages"><button class="btn secondary" type="button" id="circle-prev">上一页</button><span>按最新发布排列</span><button class="btn secondary" type="button" id="circle-next">下一页</button></div></div>
    <aside class="circle-side"><section class="circle-question" id="circle-question"><p class="circle-side-label">一家人，接着聊</p><h2 id="circle-question-text"></h2><p>没有标准答案，听听彼此怎么说。</p><button class="btn secondary" type="button" id="circle-answer">把我的答案留给家人</button><button class="plain" type="button" id="circle-question-next">换个话题</button></section><section class="circle-together"><span class="circle-side-label">从屏幕里，走到生活里</span><h2>一起做件小事</h2><p>约顿饭、翻本相册，或只是一起散散步。把下一次相聚放进家庭计划。</p><button class="btn secondary" type="button" id="circle-plan">打开家庭计划</button></section><section class="circle-boundary"><h3 id="circle-boundary-title">家人圈，只给选定的家人</h3><p id="circle-boundary-copy">亲属关系串起故事，邀请和分享范围决定谁能看见。</p><button class="plain" type="button" id="circle-family">创建家庭 / 邀请家人</button></section></aside></div></div>`;
  home.prepend(shell);
  q('#circle-visits').append(document.getElementById('old-days'));
  const stream = q('.circle-layout'), browse = q('#circle-browse');
  stream.id = 'circle-stream';
  function showStream(expanded) {
    const visiting = view === 'public';
    q('#circle-visits').classList.toggle('hidden', !visiting);
    browse.classList.toggle('hidden', !visiting || !context.connected);
    browse.setAttribute('aria-expanded', String(expanded));
    browse.textContent = expanded ? '收起公开故事' : '浏览公开故事';
    stream.classList.toggle('hidden', visiting && !expanded);
  }
  browse.addEventListener('click', () => {
    const opening = stream.classList.contains('hidden');
    showStream(opening);
    if (opening) refresh();
    else { request++; stopAudio(); loading=false; }
  });

  const stopAudio = () => q('#circle-feed').querySelectorAll('audio').forEach(player=>player.pause());
  function setQuestion() { q('#circle-question-text').textContent = questions[question]; }
  function empty(message, detail, action='') {
    if (window.living && !offset && !loading && !message.includes('稍后')) {
      q('#circle-feed').innerHTML=window.living.examples(view);
      return;
    }
    q('#circle-feed').innerHTML = `<section class="circle-empty"><span class="circle-empty-window" aria-hidden="true"><i></i><i></i><i></i><i></i></span><h3>${escape(message)}</h3><p>${escape(detail)}</p>${action}</section>`;
  }
  function card(item) {
    const content = item.content;
    const speaker = content.narrator || content.personLabel || '一位记录者';
    const published = /^\d{4}-\d{2}-\d{2}/.test(item.published_at || '') ? item.published_at.slice(0,10) : '';
    const credit = [content.narrator && content.narrator+'讲述',content.scribe && content.scribe+'整理'].filter(Boolean).join(' · ');
    return `<article class="circle-story"><div class="circle-story-top"><span class="circle-avatar" aria-hidden="true">${escape(String(speaker).slice(0,1))}</span><div><strong>${escape(item.audience==='family' ? item.space_name || '家人分享' : '公开故事')}</strong><p>${escape([credit,published && '发布于 '+published].filter(Boolean).join(' · '))}</p></div><span class="circle-audience">${item.audience==='family' ? '家人可见' : '主动公开'}</span></div>${photo.test(content.photo || '') ? `<img class="circle-photo" src="${escape(content.photo)}" alt="${escape(content.title || '故事中的照片')}" loading="lazy">` : ''}<div class="circle-story-text"><h3>${escape(content.title || '一件小事')}</h3><p>${escape(String(content.body || '').slice(0,260))}${String(content.body || '').length>260 ? '…' : ''}</p>${audio.test(content.audio || '') ? `<p class="circle-audio-label">听听这段原声</p><audio controls preload="none" src="${escape(content.audio)}"></audio>` : ''}<div class="circle-story-actions"><button class="circle-read" type="button" data-circle-story="${escape(item.id)}">${item.audience==='family' ? '读一读，接句话' : '读完整故事'}</button>${content.personKey && content.personLabel ? `<span>${escape(content.personLabel)}的故事</span>` : ''}</div></div></article>`;
  }
  async function refresh() {
    const stamp = ++request;
    if (view==='library' || (view==='public' && stream.classList.contains('hidden'))) return;
    const selectedView = view;
    stopAudio();
    loading = true;
    q('#circle-pages').classList.add('hidden');
    q('#circle-feed').replaceChildren();
    q('#circle-status').textContent = '';
    if (!context.connected || (view==='family' && !context.signedIn)) {
      loading = false;
      const noService = !context.connected;
      q('#circle-status').textContent = noService ? '记录只存在这个浏览器，尚未连接云端，家人还看不到。请定期在「我的」备份。' : '登录并加入家庭后，就能看到分享到家人圈的小事。';
      if (view==='family') empty('从一句“今天怎么样”开始', noService ? '现在可以先留下自己的记录。连接服务后，再创建家庭、邀请家人，彼此接上话。' : '家人的日常，会在这里慢慢聚起来。', `<button class="btn secondary" type="button" data-circle-compose="write">先留下一件小事</button><button class="plain" type="button" id="circle-login">登录 / 注册</button>`);
      else empty('去别家，读一段生活', noService ? '连接服务后，这里会展示记录者主动公开的故事。家人圈内的内容不会自动出现在这里。' : '公开故事会展示在这里。');
      return;
    }
    q('#circle-status').textContent = '正在打开'+(view==='family' ? '家人的日常' : '公开故事')+'……';
    try {
      const items = await api.circleFeed(view,space,offset);
      if (stamp!==request || selectedView!==view) return;
      loading = false;
      q('#circle-status').textContent = items.length ? '这一页 '+items.length+' 条'+(view==='family'?'家人分享':'公开故事')+'。' : '';
      if (!items.length) empty(view==='family'?'家里的第一条小事，等你来写':'这里还没有公开故事', view==='family'?'今天的一顿饭、窗边的一束光，都值得和家人说说。':'只有记录者主动选择公开的内容，才会出现在这里。');
      else q('#circle-feed').innerHTML = '<div class="circle-feed-grid">'+items.map(card).join('')+'</div>';
      q('#circle-pages').classList.toggle('hidden',offset===0 && items.length<12);
      q('#circle-prev').disabled = offset===0;
      q('#circle-next').disabled = items.length<12;
    } catch {
      if (stamp!==request || selectedView!==view) return;
      loading = false;
      q('#circle-status').textContent = '这会儿没能读到故事，请点“刷新”再试试。';
      empty('故事还在，稍后再来看看','当前页面不展示缓存的家人内容，避免权限变化后继续显示。');
    }
  }
  function choose(next, reload=true) {
    if (!['family','public','library'].includes(next)) return;
    stopAudio();
    request++;
    loading = false;
    view = next;
    home.dataset.circleView = view;
    offset = 0;
    library.classList.toggle('hidden',view!=='library');
    q('#circle-social').classList.toggle('hidden',view==='library');
    for (const button of shell.querySelectorAll('[data-circle-view]')) {
      const active = button.dataset.circleView===view;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    }
    const family = view==='family';
    showStream(false);
    q('#circle-eyebrow').textContent = family ? '属于家人的小日常' : '带着故事，去别家坐坐';
    q('#circle-title').textContent = family ? '今天碰到什么有意思的事了？' : '每一家，都有自己的故事。';
    q('#circle-intro').textContent = family ? '一顿饭、一段路、忽然想起的一件事，都可以成为聊天的开始。' : '看看别人家的拿手菜、相聚和往事，也把灵感带回自己家。';
    shell.querySelector('.circle-heading [data-circle-compose]').textContent = family ? '分享一件小事' : '写一段公开故事';
    q('#circle-feed-title').textContent = family ? '家里的新鲜事' : '公开故事';
    q('#circle-composer').classList.toggle('hidden',!family);
    q('#circle-space').classList.toggle('hidden',!family);
    q('.circle-space-label').classList.toggle('hidden',!family);
    q('#circle-boundary-title').textContent = family ? '家人圈，只给选定的家人' : '公开前，再选一次范围';
    q('#circle-boundary-copy').textContent = family ? '亲属关系串起故事，邀请和分享范围决定谁能看见。' : '家人圈里的记录不会自动公开。在这里分享时，新建一条适合让所有人阅读的故事。';
    if (view!=='library' && reload) refresh();
  }
  function update() {
    context = api.circleContext();
    const next = JSON.stringify([context.revision,context.connected,context.signedIn,context.families]);
    if (next===signature) return;
    signature = next;
    showStream(false);
    if (space && !context.families.some(item=>item.id===space)) space='';
    q('#circle-space').innerHTML = '<option value="">全部已加入家庭</option>'+context.families.map(item=>'<option value="'+escape(item.id)+'">'+escape(item.name)+'</option>').join('');
    q('#circle-space').value = space;
    request++;
    stopAudio();
    q('#circle-feed').replaceChildren();
    if (view!=='library') refresh();
  }
  const chapterView = hash => ['old-days','book-days'].includes(hash) ? 'public' : hash==='entrance' ? 'library' : null;
  const onRoute = hash => {
    const next = chapterView(hash);
    if (next) choose(next);
    if (home.classList.contains('hidden')) stopAudio();
  };
  shell.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    if (control.dataset.circleView) { choose(control.dataset.circleView); return; }
    if (control.dataset.circleCompose) {
      api.composeCircle(control.dataset.circleCompose,'',space,view==='public'?'public':'family'); return;
    }
    if (control.dataset.circleStory) { api.openCircleStory(control.dataset.circleStory); return; }
    if (control.id==='circle-login') document.getElementById('accountButton').click();
  });
  q('#circle-space').addEventListener('change', () => { space=q('#circle-space').value; offset=0; refresh(); });
  q('#circle-refresh').addEventListener('click',refresh);
  q('#circle-prev').addEventListener('click',()=>{if(loading)return;offset=Math.max(0,offset-12);refresh();});
  q('#circle-next').addEventListener('click',()=>{if(loading)return;offset+=12;refresh();});
  q('#circle-answer').addEventListener('click',()=>api.composeCircle('write',questions[question],space));
  q('#circle-question-next').addEventListener('click',()=>{question=(question+1)%questions.length;setQuestion();});
  q('#circle-plan').addEventListener('click',()=>api.openFamilySpace(true));
  q('#circle-family').addEventListener('click',()=>api.openFamilySpace());
  window.familyCircle = {update,refresh,onRoute,choose};
  setQuestion();
  choose(chapterView(location.hash.slice(1)) || 'family',false);
  update();
})();
