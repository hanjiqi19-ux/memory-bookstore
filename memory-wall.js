(() => {
  'use strict';
  document.body.insertAdjacentHTML('afterbegin','<div class="window-light" aria-hidden="true"><i></i></div>');
  const picture = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i;
  const sound = /^data:audio\/[a-z0-9.+;=-]+;base64,[a-z0-9+/=]+$/i;
  const ranges = {private:'仅自己',person:'指定家人',family:'家庭',clan:'家族',public:'公开'};
  const excerpt = (source,limit) => {
    const chars = Array.from(String(source||'').trim().replace(/\s+/g,' '));
    return chars.slice(0,limit).join('')+(chars.length>limit?'…':'');
  };
  // Keep the same piece of stationery when a new memory changes the order.
  function stationery(key) {
    let hash=2166136261;
    for(const ch of String(key)) hash=Math.imul(hash^ch.codePointAt(0),16777619);
    // Mix the higher bits too, for records whose IDs differ only in the last digit.
    const n=Math.imul(hash^(hash>>>16),0x45d9f3b)>>>0;
    return ' data-paper="'+((hash>>>0)%5)+'" data-strip="'+((n>>>8)%3)+'" data-lean="'+((n>>>20)%4)+'"'+
      ' style="--grain:'+(n%286)+'px '+((n>>>12)%285)+'px;--tear:'+((n>>>5)%251)+'px"';
  }
  const stock='<span class="memo-shadow" aria-hidden="true"></span><span class="memo-stock" aria-hidden="true"></span>';
  function sheet(m,attrs,caption,example=false) {
    const image = example?'bike.png':picture.test(m.photo)?m.photo:'';
    const recording=sound.test(m.audio);
    const title=excerpt(m.title,32)||'一段回忆';
    const date=m.timeLabel||m.date||(m.year?m.year+' 年':'');
    const stamp=date||(m.recordedAt?'记于 '+String(m.recordedAt).slice(0,10):'时间待补');
    const speaker=m.narrator||m.personLabel;
    const text=excerpt(m.body,image?32:78);
    return '<button type="button" '+attrs+stationery(m.id||attrs)+' class="memo-paper'+(image?' memo-with-photo':'')+'" aria-haspopup="dialog">'+stock+
      '<span class="memo-meta">'+esc(stamp)+(recording?'<span class="memo-sound">♫ 原声</span>':'')+'</span>'+
      (image?'<img loading="lazy" alt="" src="'+esc(image)+'">':'')+
      '<strong>'+esc(title)+'</strong>'+
      (text&&text!==title?'<span class="memo-preview">'+esc(text)+'</span>':'')+
      '<span class="memo-end"><span>'+esc([speaker,caption].filter(Boolean).join(' · '))+'</span><b>读全文 ↗</b></span></button>';
  }
  function board(cards,scope){
    const family=scope==='family';
    const labels={family:'家庭回忆墙',private:'我的回忆墙',shared:'家人分享的回忆'};
    const add=scope==='shared'?'':'<button type="button" class="memo-paper memo-add" '+
      (family?'data-room-action="new-story"':'data-record-mode="write"')+'>'+stock+'<span class="memo-plus" aria-hidden="true">＋</span><strong>贴一张回忆</strong><small>'+
      (family?'记下全家一起度过的一天':'写几句，也能加照片和原声')+'</small></button>';
    const sample=cards.length?'':sheet({timeLabel:'1983 年 5 月',title:'那辆借来的自行车',body:'第一次去公园，她非要骑我的自行车。'},'data-life="sample"','虚构示例',true);
    return '<section class="memo-wall" aria-label="'+labels[scope]+'"><div class="memo-papers">'+
      (cards.length?cards.join('')+add:add+sample)+'</div></section>';
  }
  window.memoryWall={
    personal(items){
      return board([...items].reverse().map(m=>sheet(m,'data-life="note:'+esc(m.id)+'"',ranges[m.audience]||'仅自己')),'private');
    },
    family(items,person){
      return board(items.map(item=>{
        const m=item.data, narrator=person(m.narratorId)?.data.title;
        return sheet({...m,narrator,recordedAt:item.createdAt},'data-room-item="'+esc(item.id)+'"',item.kind==='entry'?'计划总结':'家庭回忆');
      }),'family');
    },
    shared(items){
      return board(items.map(item=>sheet(item.content,'data-publication="'+esc(item.id)+'"',item.space_name||'家人分享')),'shared');
    },
    focus(host,id){
      const target=[...host.querySelectorAll('.memo-paper')].find(b=>b.dataset.life==='note:'+id||b.dataset.roomItem===id);
      if(!target)return;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      target.classList.add('memo-new');
      target.addEventListener('animationend',()=>target.classList.remove('memo-new'),{once:true});
    }
  };
})();
