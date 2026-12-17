(() => {
  'use strict';
  const key = 'memory-bookstore-family-v1';
  const section = $('#family-archive');
  const form = $('#familyForm');
  const dialog = $('#familyEditor');
  const habits=['家里的小名','最喜欢吃','每天早上','常说的话','最拿手的事','不喜欢的东西','舍不得扔的东西','年轻时的愿望','最近想做的事'];
  $('#personDetails').insertAdjacentHTML('beforeend','<details class="book-details"><summary>生活里的小事（选填）</summary>'+habits.map((h,i)=>'<label for="life-habit-'+i+'">'+h+'</label><input maxlength="180" id="life-habit-'+i+'">').join('')+'</details>');
  let records = readGuest();
  let activeFamily = '';
  let editingRecord = null;
  let inspectedPerson = '';
  let tree = null;
  let treeView = window.matchMedia?.('(max-width: 720px)').matches ? 'list' : 'graph';
  let treeBranch = 'all';
  let treeFocus = '';
  let save = saveGuest;

  function readGuest() {
    try {
      const data = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(data) ? data : [];
    } catch { return []; }
  }
  function saveGuest(next) {
    try { localStorage.setItem(key, JSON.stringify(next)); return true; }
    catch { toast('家庭档案保存失败，请检查浏览器存储空间。'); return false; }
  }
  const options = (items, first) => '<option value="">' + esc(first) + '</option>' +
    items.map(item => '<option value="' + esc(item.id) + '">' + esc(item.name) + '</option>').join('');
  const entries = kind => records.filter(record => record.kind === kind);
  const name = id => records.find(record => record.id === id)?.name || '';
  function updateMemoryFields() {
    const person = $('#memoryPerson'), family = $('#memoryFamily');
    const personId = person.value, familyId = family.value;
    person.innerHTML = options(entries('person'), '未指定人物');
    family.innerHTML = options(entries('family'), '仅存入个人书架');
    person.value = personId;
    family.value = familyId;
  }
  function memoryList(items) {
    if (!items.length) return '<p class="hint">还没有归入这里的回忆。</p>';
    return '<ol class="family-timeline">' + [...items].sort((a,b) => (Number(a.year)||9999)-(Number(b.year)||9999))
      .map(item => '<li><span>' + esc(item.year || '年代待补') + '</span><button class="plain" data-edit="' +
        esc(item.id) + '">' + esc(item.title) + '</button></li>').join('') + '</ol>';
  }
  function renderArchive() {
    const families = entries('family');
    const people = entries('person');
    const family = families.find(item => item.id === activeFamily);
    const visiblePeople = family ? people.filter(person => person.familyId === family.id) : people;
    const peopleIds = new Set(visiblePeople.map(person => person.id));
    const relations = entries('relation').filter(relation => !family || peopleIds.has(relation.from) || peopleIds.has(relation.to));
    const linkedIds = new Set(relations.flatMap(relation => [relation.from, relation.to]));
    let treePeople = people.filter(person => peopleIds.has(person.id) || linkedIds.has(person.id));
    const focus = $('#treeFocus');
    focus.innerHTML = options(treePeople,'选择一位家人作为起点');
    if (!treePeople.some(person=>person.id===treeFocus)) { treeFocus=''; treeBranch='all'; }
    focus.value = treeFocus;
    $('#treeBranch').value = treeBranch;
    if (treeFocus && treeBranch!=='all') {
      const maternal = /^(母亲|妈妈|养母|继母|外祖父|外祖母|外公|外婆)$/;
      const paternal = /^(父亲|爸爸|养父|继父|祖父|祖母|爷爷|奶奶)$/;
      const child = /^(儿子|女儿|子女|孩子|养子|养女|继子|继女)$/;
      const lineage = new Set([treeFocus]), queue = [];
      for (const relation of relations) {
        if (relation.to === treeFocus && (treeBranch==='father'?paternal:maternal).test(relation.name.trim())) queue.push(relation.from);
        if (relation.from === treeFocus && child.test(relation.name.trim())) {
          const parent = people.find(person=>person.id===relation.to);
          if ((treeBranch==='father'?paternal:maternal).test(parent?.identity || '')) queue.push(relation.to);
        }
      }
      while (queue.length) {
        const person = queue.pop();
        if (lineage.has(person)) continue;
        lineage.add(person);
        for (const relation of relations) {
          if (relation.to===person && (paternal.test(relation.name.trim()) || maternal.test(relation.name.trim()))) queue.push(relation.from);
          if (relation.from===person && child.test(relation.name.trim())) queue.push(relation.to);
        }
      }
      treePeople = treePeople.filter(person=>lineage.has(person.id));
      $('#treeBranchStatus').textContent = treePeople.length===1 ? '这个分支还没有匹配的长辈关系，可在下方添加。' : '';
    } else $('#treeBranchStatus').textContent = '';
    $('#familyTree').classList.toggle('hidden',treeView!=='graph');
    $('#familyTreeList').classList.toggle('hidden',treeView!=='list');
    for (const [id,view] of [['#treeListButton','list'],['#treeGraphButton','graph']]) {
      $(id).classList.toggle('active',view===treeView);
      $(id).setAttribute('aria-pressed',String(view===treeView));
    }
    const rows = window.familyTreeRows?.(treePeople,relations) || [];
    $('#familyTreeList').innerHTML = rows.map(([level,row]) =>
      '<h4>第 '+ (level+1) +' 层</h4><div class="family-actions">'+row.map(person =>
      '<button class="btn secondary" data-tree-person="'+esc(person.id)+'">'+esc(person.name)+'</button>').join('')+'</div>').join('') ||
      '<p class="hint">添加人物后，这里会按辈分排列。</p>';
    const scope = family?.id || 'all';
    tree = window.drawFamilyTree?.(
      $('#familyTree'), treePeople, relations,
      {scope, async savePosition(id, position) {
        const next = records.map(person => person.id === id ? {
          ...person, treePositions: {...person.treePositions, [scope]: position}
        } : person);
        if (!await save(next)) return false;
        records = next;
        toast('已保存卡片位置。');
        return true;
      }}
    );
    const select = $('#archiveFamily');
    select.innerHTML = options(families, '全部人物与家庭');
    select.value = family?.id || '';
    $('#editFamily').classList.toggle('hidden', !family);
    $('#familyDescription').textContent = family?.note || '';
    $('#familyPeople').innerHTML = visiblePeople.length ? visiblePeople.map(person =>
      '<article class="family-card"><h3>' + esc(person.name) + '</h3><p class="hint">' + esc(name(person.familyId) || '个人档案') +
      '</p><p class="hint">' + esc([person.identity, person.birthday && '生日 ' + person.birthday].filter(Boolean).join(' · ')) +
      '</p><p class="family-note">' + esc(person.note) + '</p><div class="family-actions"><button class="plain" data-archive-edit="' +
      esc(person.id) + '">编辑人物</button><button class="btn secondary" data-person-memory="' + esc(person.id) +
      '">记一段回忆</button></div>' + memoryList(memories.filter(item => item.personId === person.id)) + '</article>').join('') :
      '<p class="empty">先为自己或一位家人建一张人物卡。</p>';
    $('#familyRelations').innerHTML = relations.length ? '<ul class="relation-list">' + relations.map(relation =>
      '<li><span>' + esc(name(relation.from)) + '</span><span class="relation-label">' + esc(relation.name) +
      '</span><span>' + esc(name(relation.to)) + '</span><button class="plain" data-archive-edit="' +
      esc(relation.id) + '">编辑</button>' + (relation.note ? '<p class="family-note">' + esc(relation.note) + '</p>' : '') + '</li>').join('') + '</ul>' :
      '<p class="hint">添加两位人物后，可以记下他们之间的关系。</p>';
    $('#familyHistory').innerHTML = memoryList(memories.filter(item =>
      family ? item.familyId === family.id : families.some(group => group.id === item.familyId)));
    updateMemoryFields();
  }
  function openRecord(kind, existing = null) {
    editingRecord = existing;
    form.reset();
    const isRelation = kind === 'relation';
    $('#familyRecordKind').value = kind;
    $('#familyFormHeading').textContent = (existing ? '编辑' : '添加') + {family:'家庭',person:'人物',relation:'关系'}[kind];
    $('#familyRecordLabel').textContent = {family:'家庭名称',person:'姓名',relation:'关系称谓（人物 A 是人物 B 的……）'}[kind];
    $('#familyRecordName').placeholder = {family:'例如：林家',person:'例如：外婆',relation:'例如：母亲、养父、伴侣、照顾者'}[kind];
    $('#familyRecordName').value = existing?.name || '';
    $('#familyRecordNote').value = existing?.note || '';
    $('#familyNoteLabel').textContent = kind === 'person' ? '人物介绍（选填）' : '补充说明（选填）';
    $('#familyRecordNote').placeholder = kind === 'person' ? '可以写下这位家人的经历、爱好或您记得的故事。' : '可以记下这个家庭或这段关系的来历。';
    $('#personDetails').classList.toggle('hidden', kind !== 'person');
    habits.forEach((h,i)=>$('#life-habit-'+i).value=existing?.habits?.[h]||'');
    $('#personIdentity').value = existing?.identity || '';
    $('#personBirthday').value = existing?.birthday || '';
    $('#familyMembership').classList.toggle('hidden', kind !== 'person');
    $('#familyRelationFields').classList.toggle('hidden', !isRelation);
    $('#familyRecordGroup').innerHTML = options(entries('family'), '暂不归入家庭');
    $('#familyRecordGroup').value = existing?.familyId ?? activeFamily;
    for (const [field, value] of [['#relationFrom', existing?.from], ['#relationTo', existing?.to]]) {
      $(field).innerHTML = options(entries('person'), '选择人物');
      $(field).disabled = !isRelation;
      $(field).required = isRelation;
      $(field).value = value || '';
    }
    dialog.showModal();
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const kind = $('#familyRecordKind').value;
    const label = $('#familyRecordName').value.trim();
    if (!label) { toast('请填写名称或称谓。'); return; }
    const from = $('#relationFrom').value, to = $('#relationTo').value;
    if (kind === 'relation' && (!from || !to || from === to)) { toast('请选择两位不同的人物。'); return; }
    const record = {...editingRecord, id: editingRecord?.id || crypto.randomUUID(), kind, name: label, note: $('#familyRecordNote').value.trim()};
    if (kind === 'person') Object.assign(record, {
      familyId: $('#familyRecordGroup').value,
      habits: Object.fromEntries(habits.map((h,i)=>[h,$('#life-habit-'+i).value.trim()]).filter(([,v])=>v)),
      identity: $('#personIdentity').value.trim(),
      birthday: $('#personBirthday').value
    });
    if (kind === 'relation') Object.assign(record, {from, to});
    const next = editingRecord ? records.map(item => item.id === record.id ? record : item) : [...records, record];
    const button = event.submitter || form.querySelector('button:not([type=button])');
    button.disabled = true;
    try {
      if (!await save(next)) return;
      records = next;
      if (kind === 'family') activeFamily = record.id;
      dialog.close();
      renderArchive();
      window.bookstore?.refreshPeople();
      toast('已保存到私人家庭档案。');
    } finally { button.disabled = false; }
  });
  $('#archiveFamily').addEventListener('change', event => { activeFamily = event.target.value; renderArchive(); });
  $('#treeListButton').onclick = () => { treeView='list'; renderArchive(); };
  $('#treeGraphButton').onclick = () => { treeView='graph'; renderArchive(); };
  $('#treeFocus').onchange = event => { treeFocus=event.target.value; renderArchive(); };
  $('#treeBranch').onchange = event => {
    if (!treeFocus && event.target.value!=='all') { event.target.value='all'; toast('请先选一位家人作为起点。'); return; }
    treeBranch=event.target.value; renderArchive();
  };
  section.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.treePerson) {
      const person = entries('person').find(item => item.id === target.dataset.treePerson);
      if (!person) return;
      inspectedPerson = person.id;
      $('#treePersonName').textContent = person.name;
      $('#treePersonIdentity').textContent = person.identity || '暂未填写';
      $('#treePersonBirthday').textContent = person.birthday || '暂未填写';
      $('#treePersonIntro').textContent = person.note || '暂未填写介绍。';
      $('#treePersonDialog').showModal();
      return;
    }
    const kind = target.dataset.archiveAdd;
    if (kind === 'relation' && entries('person').length < 2) { toast('请先添加两位人物。'); return; }
    if (kind) openRecord(kind);
    const record = records.find(item => item.id === (target.id === 'editFamily' ? activeFamily : target.dataset.archiveEdit));
    if (record) openRecord(record.kind, record);
    if (target.dataset.personMemory || target.id === 'addFamilyMemory') {
      if (target.id === 'addFamilyMemory' && !entries('family').length) {
        toast('请先添加一个家庭，再记录家庭往事。');
        return;
      }
      const person = entries('person').find(item => item.id === target.dataset.personMemory);
      openEditor('');
      $('#memoryPerson').value = person?.id || '';
      $('#memoryFamily').value = person ? person.familyId : activeFamily || (entries('family').length === 1 ? entries('family')[0].id : '');
    }
  });
  $('#treeEditPerson').onclick = () => {
    const person = entries('person').find(item => item.id === inspectedPerson);
    if (!person) return;
    $('#treePersonDialog').close();
    openRecord('person', person);
  };
  $('#treeMovePerson').onclick = () => {
    $('#treePersonDialog').close();
    if (treeView !== 'graph') { treeView='graph'; renderArchive(); }
    tree?.move(inspectedPerson);
  };
  $('#treeOpenProfile').onclick = () => {
    $('#treePersonDialog').close();
    window.bookstore?.openPerson(inspectedPerson);
  };
  $('#memoryPerson').addEventListener('change', event => {
    const person = entries('person').find(item => item.id === event.target.value);
    if (person?.familyId) $('#memoryFamily').value = person.familyId;
  });
  window.familyArchive = {
    readGuest,
    addPerson() { openRecord('person'); },
    editPerson(id) {
      const person = entries('person').find(item => item.id === id);
      if (person) openRecord('person', person);
    },
    getRecords() { return records; },
    setRecords(next) { records = next; activeFamily = ''; renderArchive(); },
    setSave(handler) { save = handler; },
    saveGuest,
    render: renderArchive
  };
  const renderShelf = render;
  render = function () { renderShelf(); renderArchive(); };
  const openMemoryEditor = openEditor;
  openEditor = function (prompt, id) {
    openMemoryEditor(prompt, id);
    const memory = memories.find(item => item.id === id);
    $('#memoryPerson').value = memory?.personId || '';
    $('#memoryFamily').value = memory?.familyId || '';
  };
  renderArchive();
})();
