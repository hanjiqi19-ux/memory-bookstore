(() => {
  'use strict';
  const api=window.bookstore, key=api.storageKey;
  const photo=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const audio=/^data:audio\/[a-z0-9.+;=-]+;base64,[A-Za-z0-9+/=]+$/i;
  const read=(name,fallback='')=>{try{return localStorage.getItem(key(name))??fallback;}catch{return fallback;}};
  const put=(name,value)=>{try{localStorage.setItem(key(name),value);}catch{toast('这台设备未能保存偏好。');}};
  const action=(cmd,label,cls='plain')=>'<button type="button" class="'+cls+'" data-life="'+esc(cmd)+'">'+esc(label)+'</button>';
  const play=m=>audio.test(m.audio)?'<audio aria-label="回听原声" controls preload="none" src="'+esc(m.audio)+'"></audio>':'';
  const when=m=>m.timeLabel||m.date||m.year&&m.year+' 年'||'时间待补';
  const demo={title:'那辆借来的自行车',timeLabel:'1983 年 5 月 · 星期天',photo:'bike.png',narrator:'爸爸',body:'和你妈第一次去公园。她非要骑我的自行车，结果把我俩都摔了。',reply:'明明是你自己没扶稳。'};
  const groups={
    stories:['人生故事','当年第一次领工资，您给自己买了什么？',()=>true],
    photos:['老相册','这张照片是谁拍的？',m=>photo.test(m.photo)],
    voices:['原声磁带','您还记得小时候听过的叫卖声吗？',m=>audio.test(m.audio)],
    recipes:['我家的菜谱','您记得谁做的哪道菜？怎么做才是那个味道？',m=>m.category==='记忆里的味道','记忆里的味道'],
    words:['有声词典','用家乡话说一句家里人常挂在嘴边的话吧。',m=>m.category==='乡音与老话','乡音与老话'],
    letters:['一封家书','有句话，您一直想写给谁？',m=>m.category==='家书','家书'],
    objects:['旧物匣','那件舍不得扔的东西，是谁留下的？',m=>m.category==='老物件','老物件'],
    games:['童年游戏','放学之后，您和谁玩过什么游戏？',m=>m.category==='旧时娱乐','旧时娱乐'],
    later:['还没想起来的事','哪件事只记得一半？',m=>m.unfinished]
  };
  const spots=[
    ['window','窗户','再推一次窗',12,26],['recipes','餐桌','我家的菜谱',10,65],
    ['tv','电视机','家庭放映厅',25,40],['radio','收音机','声音杂货铺',35,45],
    ['frame','相框','照片与故事',54,19],['feed','沙发','家里的新鲜事',51,55],
    ['album','相册','家庭相册',48,79],['plan','挂历','家庭计划',77,20],
    ['phone','电话','留一段语音',74,41],['drawer','抽屉','家书和草稿',81,58],
    ['objects','针线盒','老物件与手艺',90,69]
  ];
  const room=document.createElement('section');
  room.className='life-room';
  room.innerHTML='<div class="life-pan" tabindex="0" aria-label="家里的客厅，可左右滑动"><div class="life-scene"><img class="life-picture" src="room.png" width="1942" height="810" alt="午后的客厅，沙发上睡着猫，地毯上趴着小狗"><div id="life-traces"></div>'+
    spots.map(([id,obj,label,x,y])=>'<button type="button" data-life="'+id+'" class="life-spot" style="left:'+x+'%;top:'+y+'%" aria-label="'+obj+' · '+label+'"><span>'+label+'</span></button>').join('')+'</div></div>'+
    '<div class="life-tools"><span><b>家里的客厅</b>　<span class="life-swipe">左右滑动，</span>点一点老物件</span><select aria-label="按名字找功能" id="life-choose"><option value="">直接选功能</option>'+
    spots.map(([id,obj,label])=>'<option value="'+id+'">'+obj+' · '+label+'</option>').join('')+'</select>'+action('arrange','布置客厅')+'</div>';
  $('.home-scroll-scene').prepend(room);
  room.querySelector('.life-tools').append($('.home-scene-motion'));
  const pan=room.querySelector('.life-pan');
  function center(){if(pan.clientWidth)pan.scrollLeft=(pan.scrollWidth-pan.clientWidth)/2;}
  requestAnimationFrame(center);
  $('#life-choose').onchange=e=>{const id=e.target.value;e.target.value='';if(id)run(id);};
  const shelf=document.createElement('section');
  shelf.className='life-shelf';
  $('#circle-library').prepend(shelf);
  const modal=document.createElement('dialog');
  modal.className='modal life-modal';
  modal.setAttribute('aria-labelledby','life-heading');
  modal.innerHTML='<div class="modal-head"><h2 id="life-heading"></h2><button type="button" class="close" aria-label="关闭" data-life="close">×</button></div><div id="life-content"></div>';
  document.body.append(modal);
  const host=$('#life-content');
  let revision=-1, speech=null, player=null, effectTimer, videoURL, book='stories',page=0,vertical=false;
  function quiet(){
    if(speech) {window.speechSynthesis?.cancel();speech=null;}
    if(player){player.close().catch(()=>{});player=null;}
    clearTimeout(effectTimer);
    host.querySelectorAll('audio,video').forEach(a=>a.pause());
    if(videoURL){URL.revokeObjectURL(videoURL);videoURL=null;}
  }
  function close(){quiet();if(modal.open)modal.close();host.replaceChildren();}
  modal.addEventListener('close',()=>{if(!modal.open)close();});
  function open(title,html) {
    quiet();
    host.classList.remove('life-zoom');
    $('#life-heading').textContent=title;
    host.innerHTML=html;
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
    modal.querySelector('.close').focus({preventScroll:true});
  }
  function examples(view) {
    return '<article class="life-sample"><button type="button" data-life="sample" class="life-print"><img src="bike.png" alt="公园里，两位年轻人推着一辆自行车"><span>一九八三年 · 五月</span></button><div><small>虚构示例 · AI 生成照片</small><h3>'+demo.title+'</h3><p>“'+demo.body+'”</p>'+action('sample','翻到照片背面 →','plain')+'</div></article>'+
    (view==='family'?'<article class="life-slip"><small>虚构示例 · 外婆的厨房</small><h3>那只蓝边碗</h3><p>“糖就搁半勺。多大一勺？你小时候喝汤的那把。”</p>'+action('recipes','翻翻我家的菜谱 →')+'</article>':'');
  }
  function update(){
    const session=api.circleContext().revision;
    if(revision!==session){close();revision=session;vertical=false;}
    const latest=$('#life-recent');
    if(latest){
      latest.innerHTML=memories.length?'<p>刚刚记下的　'+action('note:'+memories.at(-1).id,memories.at(-1).title)+' · '+action('wall:'+memories.at(-1).id,'看回忆墙')+'</p>':'';
    }
    const frame=memories.find(m=>m.id===read('frame')&&photo.test(m.photo));
    const active=read('traces','yes')==='yes';
    const plan=window.familyRoom?.hasPlans?.();
    const view=memories.find(m=>m.id===read('hometown')&&photo.test(m.photo));
    const garden=$('.porch-garden');
    if(garden)garden.style.backgroundImage=view?'url("'+view.photo+'")':'';
    $('#life-traces').innerHTML=(frame?'<img src="'+esc(frame.photo)+'" alt="我选的相框照片">':'')+
      (active ? (plan?'<i class="life-ring"></i>':'')+(memories.some(groups.voices[2])?'<i class="life-tape"></i>':'')+
      (memories.some(groups.letters[2])?'<i class="life-envelope"></i>':'')+(memories.some(groups.recipes[2])?'<i class="life-dish"></i>':''):'');
    shelf.innerHTML='<div class="section-head"><h2>记忆书房</h2>'+action('radio','听听声音杂货铺')+'</div><div class="life-books">'+Object.entries(groups).map(([id,[name,,filter]])=>
      '<button type="button" class="life-book life-'+id+'" data-life="'+id+'"><span>'+name+'</span><small>'+memories.filter(filter).length+' 篇</small></button>').join('')+'</div>';
    const copy=$('#life-backup');
    if(copy){
      const signed=api.circleContext().signedIn;
      copy.textContent=signed?'下载本账号的个人故事和人物资料。草稿只存在本机，共享空间内的资料不在包中。':'记录只保存在当前浏览器。档案包包含个人回忆、人物关系、本机家庭相册和挂历、访谈和草稿，请妥善保管。换设备前请先下载。「导入回忆备份」只恢复包内的个人回忆备份.json。';
      $('#book-export').textContent=signed?'下载我的档案包':'下载本机档案包';
    }
  }
  function saved(m) {
    const priv=!m.audience||m.audience==='private';
    open('已保存','<p class="life-stamp">'+(api.circleContext().signedIn?'已存入您的账号':'已存在这个浏览器')+' · '+(priv?'仅自己可见':esc($('#book-visibility').textContent))+'</p><h3>'+esc(m.title)+'</h3>'+play(m)+
      '<p>'+(m.unfinished?'已经贴在回忆墙上，也可以在「还没想起来的事」里接着写。':'已贴到记忆书房的「我的回忆墙」。')+'</p><div class="family-actions">'+action('wall:'+m.id,'去回忆墙看看','btn')+action('edit:'+m.id,'补充资料','btn secondary')+
      (priv?action('share:'+m.id,m.unfinished?'问问家里人':'选家人分享'):'')+action('close','完成','btn')+'</div>');
  }
  function flip(m,sample=false,back=false){
    const caption=[when(m),m.narrator||m.personLabel].filter(Boolean).join(' · ');
    open(m.title||'照片里的故事',(sample?'<p class="life-stamp">虚构示例 · AI 生成照片 · 设备合成朗读</p>':'')+
      '<button type="button" class="life-flip'+(back?' turned':'')+'" aria-pressed="'+back+'" aria-label="翻转照片" data-life="turn"><span class="life-front"><img src="'+esc(m.photo)+'" alt="'+esc(m.title)+'"></span><span class="life-back"><b>'+esc(caption)+'</b><span>'+esc(m.body||'背面还没有写字。')+'</span></span></button>'+
      '<div class="family-actions">'+action('turn',back?'看照片正面':'翻到背面','btn secondary')+action('zoom','放大照片')+(sample?action('speak','听爸爸的话（模拟朗读）'):play(m))+'</div>'+
      (sample?'<blockquote>妈妈补了一句　“'+m.reply+'”</blockquote>'+action('new:photos','我也有一张老照片','btn'):m.id?action('edit:'+m.id,'编辑照片背面的故事'):m.roomId?
        (m.additions||[]).map(a=>'<blockquote><b>'+esc(a.narrator)+'</b><p>'+esc(a.body)+'</p>'+play(a)+(photo.test(a.photo)?'<img src="'+esc(a.photo)+'" alt="家人补充的照片">':'')+'</blockquote>').join('')+
        action('addVoice:'+m.roomId,'我也记得这一天','btn'):''));
  }
  function record(id) {
    const [,question,,category]=groups[id];close();
    openEditor(question);
    if(category)$('#category').value=category;
    if(id==='later')$('#talk-unfinished').checked=true;
    if(id==='photos')window.conversation.begin('photo',question);
  }
  const items=id=>memories.filter(groups[id][2]).sort((a,b)=>String(a.year||a.timeLabel?.match(/\d{4}/)?.[0]||9999).padStart(4,'0').localeCompare(String(b.year||b.timeLabel?.match(/\d{4}/)?.[0]||9999).padStart(4,'0')));
  function article(m){
    return '<article class="life-page"><small>'+esc([when(m),m.narrator||m.personLabel,m.place].filter(Boolean).join(' · '))+'</small><h3>'+esc(m.title)+'</h3>'+
    (photo.test(m.photo)?'<button type="button" class="life-print" data-life="photo:'+esc(m.id)+'"><img src="'+esc(m.photo)+'" alt="翻看照片"><span>翻到背面 ↗</span></button>':'')+
    '<p>'+esc(m.body)+'</p>'+play(m)+action('edit:'+m.id,'补充资料')+(m.unfinished?action('share:'+m.id,'问问家里人'):'')+'</article>';
  }
  function browse(id,at){
    book=id;
    const list=items(id);
    page=Math.max(0,Math.min(list.length-1,at??list.findIndex(m=>m.id===read('bookmark-'+id))));
    if(list.length)put('bookmark-'+id,list[page].id);
    const hints={recipes:'外婆做红烧肉，糖是用哪一把勺量的？',words:'“食咗饭未呀？”　粤语里见面常问一句“吃饭了吗？”',letters:'那封没寄出去的信，您还记得开头吗？',later:'照片左边的那个人，大家都叫他小梁。全名呢？我一直没想起来。',objects:'那只饼干盒里，后来装的是纽扣还是针线？'};
    const extra=id==='games'?action('game','玩一局拍画片'):id==='voices'?action('radio','声音杂货铺'):id==='photos'?action('sample','翻看示例照片'):id==='later'?'<button class="plain" data-resume data-life="close">继续上次草稿</button>':'';
    open(groups[id][0],'<div class="family-actions">'+action('new:'+id,id==='later'?'留给以后再想':'记一段','btn')+extra+
      (list.length?action('layout',vertical?'逐页翻阅':'上下阅读')+action('print','打印成册'):'')+'</div>'+
      (!list.length?'<p class="life-slip">示例 · '+esc(hints[id]||groups[id][1])+'</p>':vertical?list.map(article).join(''):
      '<div class="life-pages">'+(page?action('prev','上一页'):'')+'<span>'+(page+1)+' / '+list.length+'</span>'+(page<list.length-1?action('next','下一页'):'')+'</div>'+article(list[page])));
  }
  // All short environmental sounds are synthesized locally after an explicit gesture.
  const sounds=['家里 · 老挂钟','老街 · 自行车铃','学校 · 上课铃','厨房 · 切菜','盛夏 · 蝉鸣','冬天 · 风吹窗','娱乐 · 放映机','窗边 · 插销与木窗','清晨 · 鸟叫','雨落屋檐'];
  function effect(n){
    quiet();
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return false;
    try{
      const ctx=player=new Audio();
      ctx.resume().catch(()=>{});
      const tone=(at,f,to,d,v,noise=false)=>{
        const t=ctx.currentTime+at,g=ctx.createGain();
        const o=noise?ctx.createBufferSource():ctx.createOscillator();
        const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.Q.value=1.6;
        if(noise){
          const buf=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*d),ctx.sampleRate);
          const data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
          o.buffer=buf;
        }
        const hz=noise?filter.frequency:o.frequency;
        hz.setValueAtTime(f,t);hz.exponentialRampToValueAtTime(to,t+d);
        g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+Math.min(.012,d/5));g.gain.exponentialRampToValueAtTime(.0001,t+d);
        o.connect(noise?filter:g);if(noise)filter.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+d);
      };
      if(n===7){tone(0,1900,1450,.15,.09);tone(.07,820,650,.17,.09);tone(.18,360,125,1.3,.18,true);for(let i=0;i<10;i++)tone(.2+.05*i,260-9*i,235-8*i,.15,.021);}
      if(n===0||n===3||n===6)for(let i=0;i<(n===0?4:n===3?8:29);i++){
        const t=i*(n===0?.77:n===3?.31:.09);tone(t,n===3?460:1200,130,.09,.17,true);tone(t,n===3?190:720+i%2*160,175,.08,.05);
      }
      if(n===1||n===2)for(const t of [0,.16,1.15,1.32])for(const f of [1,1.52,2.02])tone(t,f*(n===1?1260:760),f*(n===1?1260:760),1.45,.047/f);
      if(n===4)for(let i=0;i<45;i++)tone(.065*i,4200,3600,.105,.025+Math.sin(i*.34)*.014,true);
      if(n===5||n===9)for(let i=0;i<7;i++)tone(.4*i,n===5?330:3200,n===5?780:750,1.1,.084,true);
      if(n===9)for(let i=0;i<36;i++)tone(Math.random()*2.6,350+Math.random()*980,110,.13,.034);
      if(n===8)for(const t of [0,.18,.37,1.3,1.5])tone(t,1740,2950,.19,.027);
      effectTimer=setTimeout(()=>{quiet();const cue=$('#life-cue');if(cue)cue.textContent='您以前也听过这样的声音吗？那时住在哪里？';},n===7?1650:3350);
      return true;
    }catch{return false;}
  }
  function radio(){
    open('声音杂货铺','<p>这些声音由设备模拟，家人的录音单独放在原声磁带里。</p><div class="life-sounds">'+sounds.map((s,i)=>action('sound:'+i,'▷ '+s,'btn secondary')).join('')+'</div><p id="life-cue" role="status"></p><div class="family-actions">'+action('voices','听家人的原声')+action('words','有声词典')+action('new:voices','录下我记得的声音','btn')+'</div>');
  }
  function game(){
    open('拍画片','<p>点画片把它翻过来。试试三张都拍中！</p><div class="life-cards">'+['风筝','纸船','陀螺'].map((s,i)=>action('card:'+i,'第'+(i+1)+'张','life-playing')).join('')+'</div><p role="status" id="life-score">已翻开 0 / 3</p>'+action('game','再来一局')+action('new:games','讲讲我们那儿的玩法','btn'));
  }
  function run(cmd,button){
    const [id,...rest]=cmd.split(':'), arg=rest.join(':');
    const m=memories.find(m=>m.id===arg);
    if(Object.hasOwn(groups,id))return browse(id);
    switch(id){
      case 'close':close();break;
      case 'addVoice':close();window.familyRoom.addVoice(arg);break;
      case 'sample':flip(demo,true,true);break;
      case 'photo':if(m&&photo.test(m.photo))flip(m);break;
      case 'turn':{
        const face=$('.life-flip'),turned=face.classList.toggle('turned');
        face.setAttribute('aria-pressed',String(turned));
        host.querySelector('.family-actions [data-life=turn]').textContent=turned?'看照片正面':'翻到背面';break;
      }
      case 'speak':
        if(!window.speechSynthesis){button.textContent='设备不支持朗读';break;}
        if(speech){quiet();button.textContent='听爸爸的话（模拟朗读）';break;}
        speech=new SpeechSynthesisUtterance(demo.body);speech.lang='zh-CN';speech.rate=.86;
        speech.onend=()=>{speech=null;button.textContent='再听一次（模拟朗读）';};
        speech.onerror=()=>{speech=null;button.textContent='未能朗读，点此重试';};
        window.speechSynthesis.speak(speech);button.textContent='停止朗读';break;
      case 'zoom':host.classList.toggle('life-zoom');button.textContent=host.classList.contains('life-zoom')?'缩小照片':'放大照片';if($('.turned'))run('turn');break;
      case 'new':record(arg);break;
      case 'wall':
        close();
        if(location.hash!=='#book-room')location.hash='#book-room';
        window.familyCircle.choose('library');
        requestAnimationFrame(()=>window.memoryWall.focus($('#book-recent'),arg));
        break;
      case 'note':
        if(m)open('我的回忆墙',article(m)+'<div class="family-actions">'+
          action('share:'+m.id,'查看分享范围')+'<button class="plain" data-delete="'+esc(m.id)+'">删除这段回忆</button></div>');
        break;
      case 'edit':case 'share':
        if(!m)break;
        close();openEditor('',m.id);
        if(id==='share'){
          if(!api.circleContext().signedIn)window.conversation.warn('故事已保存在本机。登录并加入家庭后，才能选家人分享。');
          $('#book-audience').focus();
        }break;
      case 'prev':case 'next':browse(book,page+(id==='prev'?-1:1));break;
      case 'layout':vertical=!vertical;browse(book,page);break;
      case 'print':{
        const pages=document.createElement('section');pages.id='life-printout';
        pages.innerHTML='<h1>'+groups[book][0]+'</h1>'+items(book).map(article).join('');
        document.body.append(pages);
        try{window.print();}finally{pages.remove();}break;
      }
      case 'radio':radio();break;
      case 'sound':$('#life-cue').textContent=effect(+arg)?'正在播放 · '+sounds[arg]:'设备无法播放模拟音效。';break;
      case 'game':game();break;
      case 'card':
        if(Math.random()<.72){button.classList.add('turned');button.disabled=true;button.textContent=['风筝','纸船','陀螺'][arg];}
        const count=host.querySelectorAll('.turned').length;
        $('#life-score').textContent=count===3?'三张都翻过来了！':(button.disabled?'拍中了！':'差一点，再拍一下！')+' '+count+' / 3';break;
      case 'frame':{
        const pic=memories.find(m=>m.id===read('frame')&&photo.test(m.photo));
        if(pic)flip(pic);else if(memories.some(groups.photos[2]))browse('photos');else flip(demo,true);
        break;
      }
      case 'feed':$('#circle-feed-title').scrollIntoView({block:'center'});break;
      case 'window':$('.porch-replay').click();break;
      case 'phone':api.composeCircle('voice','今天想给家里人留句什么话？',$('#circle-space').value);break;
      case 'album':case 'plan':
        api.openFamilySpace(true);
        const tab=$('[data-room-tab='+id+']');
        if(tab){tab.click();tab.scrollIntoView({block:'start'});}else $('#sharedFamily').scrollIntoView();break;
      case 'drawer':open('抽屉里的信','<div class="family-actions">'+action('letters','读信与写信','btn')+'<button class="btn secondary" data-life="close" data-resume>继续上次草稿</button>'+action('later','还没想起来的事')+'</div>');break;
      case 'tv':
        open('家庭放映厅','<label for="life-video">从设备选择一段家庭录像</label><input id="life-video" type="file" accept="video/*"><video controls playsinline hidden></video><p>只在本次打开时播放，不上传。</p>'+action('games','童年游戏')+action('old','听戏、看电影、下盘棋'));
        $('#life-video').onchange=e=>{const file=e.target.files[0];if(!file)return;quiet();const v=host.querySelector('video');v.hidden=false;v.src=videoURL=URL.createObjectURL(file);};break;
      case 'old':close();window.familyCircle.choose('public');$('#old-days').scrollIntoView();break;
      case 'arrange':
        open('布置客厅','<p>仅改变您在这台设备上看到的客厅，不会改变分享范围。</p><label for="life-frame">挂在墙上的照片</label><select id="life-frame"><option value="">插画原貌</option>'+memories.filter(groups.photos[2]).map(m=>'<option value="'+esc(m.id)+'">'+esc(m.title)+'</option>').join('')+'</select><label class="room-check"><input type="checkbox" id="life-marks">有录音、计划、家书或菜谱时摆上小物件</label>'+action('set','保存布置','btn'));
        const select=$('#life-frame').cloneNode(true);
        select.id='life-yard';select.options[0].textContent='江南水巷';
        $('#life-frame').insertAdjacentHTML('afterend','<label for="life-yard">窗外的家乡 · 选一张自己的风景照</label>');
        $('#life-frame').nextElementSibling.after(select);select.value=read('hometown');
        $('#life-frame').value=read('frame');$('#life-marks').checked=read('traces','yes')==='yes';break;
      case 'set':put('hometown',$('#life-yard').value);put('frame',$('#life-frame').value);put('traces',$('#life-marks').checked?'yes':'no');close();update();break;
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-life]');
    if(b){run(b.dataset.life,b);}
  });
  $('#circle-composer').insertAdjacentHTML('afterend','<aside id="life-recent"></aside>');
  $('#book-export').insertAdjacentHTML('beforebegin','<p id="life-backup"></p>');
  document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet();});
  window.living={update,saved,examples,effect,quiet,flip};
  update();
  if(!api.circleContext().connected)window.familyCircle.refresh();
})();
