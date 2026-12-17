(() => {
  const encoder = new TextEncoder();
  const crcTable = Uint32Array.from({length:256}, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xEDB88320 : 0);
    return value >>> 0;
  });
  function crc32(bytes) {
    let value = 0xFFFFFFFF;
    for (const byte of bytes) value = (value >>> 8) ^ crcTable[(value ^ byte) & 255];
    return (value ^ 0xFFFFFFFF) >>> 0;
  }
  function header(size) {
    const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
    return {bytes, u16:(at,value)=>view.setUint16(at,value,true), u32:(at,value)=>view.setUint32(at,value,true)};
  }
  function zip(files) {
    const body = [], directory = [];
    let offset = 0, directorySize = 0;
    for (const {name,bytes} of files) {
      const filename = encoder.encode(name), checksum = crc32(bytes);
      const entry = header(30);
      entry.u32(0,0x04034b50); entry.u16(4,20); entry.u16(6,2048); entry.u16(12,33);
      entry.u32(14,checksum); entry.u32(18,bytes.length); entry.u32(22,bytes.length); entry.u16(26,filename.length);
      body.push(entry.bytes,filename,bytes);
      const central = header(46);
      central.u32(0,0x02014b50); central.u16(4,20); central.u16(6,20); central.u16(8,2048); central.u16(14,33);
      central.u32(16,checksum); central.u32(20,bytes.length); central.u32(24,bytes.length);
      central.u16(28,filename.length); central.u32(42,offset);
      directory.push(central.bytes,filename);
      offset += entry.bytes.length + filename.length + bytes.length;
      directorySize += central.bytes.length + filename.length;
    }
    const end = header(22);
    end.u32(0,0x06054b50); end.u16(8,files.length); end.u16(10,files.length);
    end.u32(12,directorySize); end.u32(16,offset);
    return new Blob([...body,...directory,end.bytes],{type:'application/zip'});
  }
  const decode = value => Uint8Array.from(atob(value.slice(value.indexOf(',')+1)), character => character.charCodeAt(0));
  const image = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const audio = /^data:audio\/(webm|ogg|wav|mpeg|mp4|aac|x-wav|x-m4a)(?:;[a-z0-9=.+-]+)*;base64,[A-Za-z0-9+/=]+$/i;
  const ext = {jpeg:'jpg',mpeg:'mp3',mp4:'m4a','x-wav':'wav','x-m4a':'m4a'};
  function exportArchive(memories, people, localFamily=null) {
    if (!memories.length && !people.length && !localFamily?.records.length && !localFamily?.archive.length && !localFamily?.topics.length && !localFamily?.draft) return toast('书架里还没有可导出的回忆。');
    const names = new Map(people.map(person=>[person.id,person.name]));
    const nameOf = memory => names.get(memory.personId) || memory.personLabel || '未指定人物';
    const order = memory => Number(memory.year || memory.timeLabel?.match(/\d{4}/)?.[0]) || 9999;
    const ordered = [...memories].sort((a,b)=>nameOf(a).localeCompare(nameOf(b),'zh-CN') || order(a)-order(b));
    const files = [], index = ['# 记忆书店档案目录',''];
    let previous = null;
    try {
      for (const [position,memory] of ordered.entries()) {
        const person = nameOf(memory);
        if (person !== previous) { index.push('## '+person,''); previous=person; }
        const basename = '记录/' + String(position+1).padStart(4,'0');
        const assets = [];
        for (const [field,pattern] of [['photo',image],['audio',audio]]) {
          const value = memory[field];
          const type = pattern.exec(value || '')?.[1]?.toLowerCase();
          if (!type) continue;
          const filename = basename + '.' + (ext[type] || type);
          files.push({name:filename,bytes:decode(value)});
          assets.push(filename);
        }
        const date = memory.timeLabel || (memory.year ? memory.year+' 年' : '时间待补');
        const filename = basename+'.txt';
        index.push('- '+date+' · '+memory.title+' — '+[filename,...assets].join('，'));
        files.push({name:filename,bytes:encoder.encode([
          memory.title, person+' · '+date, memory.place, memory.narrator && memory.narrator+'口述',
          memory.scribe && memory.scribe+'整理', '', memory.body || '', memory.verbatim && '原话（私人留存）\n'+memory.verbatim, memory.unfinished && '还没想起来的事', '', ...assets
        ].filter(line=>line !== undefined && line !== false).join('\n'))});
      }
      if(people.length) {
        index.push('## 人物档案','');
        for(const p of people){
          index.push('### '+p.name,[p.identity,p.birthday,p.note].filter(Boolean).join(' · '),...Object.entries(p.habits||{}).map(([k,v])=>'- '+k+'　'+v),'');
        }
      }
      if(localFamily) {
        files.push({name:'本机家庭资料.json',bytes:encoder.encode(JSON.stringify(localFamily,null,2))});
        index.push('## 我们家','','本机家庭资料.json 中另存有本浏览器的家庭记录、关系、访谈和草稿。','');
        const members=new Map(localFamily.records.filter(r=>r.kind==='role').map(r=>[r.id,r.data.title]));
        for(const [i,r] of localFamily.records.entries()){
          const data=r.data;
          const base='我们家/'+String(i+1).padStart(4,'0');
          const labels={photo:'照片',entry:'挂历',story:'回忆',role:'家人',album:'相册'};
          const caption=[data.date,labels[r.kind],data.title,members.get(data.narratorId)].filter(Boolean).join(' · ');
          index.push('- '+caption+' — '+base+'.txt');
          const note=[caption,data.identity,data.birthday,data.body,data.place,(data.people||[]).map(id=>members.get(id)).filter(Boolean).join('、')].filter(Boolean);
          for(const [field,re] of [['photo',image],['audio',audio]]){
            const type=re.exec(data[field]||'')?.[1].toLowerCase();
            if(!type)continue;
            const name=base+'.'+(ext[type]||type);
            files.push({name,bytes:decode(data[field])});
            note.push(name);
          }
          files.push({name:base+'.txt',bytes:encoder.encode(note.join('\n'))});
        }
      }
      files.push({name:'个人回忆备份.json',bytes:encoder.encode(JSON.stringify({format:'memory-bookstore',version:1,memories}))});
      files.unshift({name:'目录.md',bytes:encoder.encode(index.join('\n'))});
      const url = URL.createObjectURL(zip(files));
      const link = document.createElement('a');
      link.href=url; link.download='记忆书店-档案.zip'; link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      toast('已生成档案包。');
    } catch { toast('档案未能导出，请检查文件后重试。'); }
  }
  window.exportBookstoreArchive = exportArchive;
})();
