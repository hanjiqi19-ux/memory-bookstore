(() => {
  'use strict';
  const root = $('#sharedFamily');
  let client = null, user = null, revision = 0, busy = false, selected = '';
  let spaceActive = false;
  let overview = {spaces: [], applications: [], reviews: []};
  const titles = {family:'家庭',clan:'家族'};
  const states = {pending:'等待创建者审批',approved:'已同意',rejected:'未通过'};
  const notices = {
    INVALID_INVITE:'邀请码无效，请核对后再提交。',
    ALREADY_MEMBER:'您已经可以进入这个记忆库。',
    INVALID_SOURCE_FAMILY:'请选择自己创建的另一个家庭。',
    APPLICATION_EXISTS:'已有该申请，可在申请记录中查看。',
    REVIEW_NOT_AVAILABLE:'这份申请已处理，或您没有审批权限。',
    ACCESS_DENIED:'您需要获得创建者批准才能进入这个记忆库。'
  };
  root.innerHTML = `
    <h2>家庭与家族记忆库</h2>
    <p>创建家庭或家族后，把邀请码分享给家人。创建者批准申请后，成员才能进入记忆库。</p>
    <p class="hint" id="sharedStatus" role="status">登录后可以创建家庭、申请加入和查看共享记忆。</p>
    <button type="button" class="btn" id="sharedLogin">登录后使用</button>
    <div id="sharedWorkspace" class="hidden">
      <div class="family-panels">
        <section><h3>创建记忆库</h3><form id="createSharedFamily">
          <label for="sharedKind">类型</label><select id="sharedKind"><option value="family">家庭</option><option value="clan">家族</option></select>
          <label for="sharedName">名称</label><input id="sharedName" required maxlength="60" placeholder="例如：林家、林氏家族">
          <div class="modal-actions"><button class="btn" id="createSharedButton">创建家庭</button></div>
        </form></section>
        <section><h3>凭邀请码申请加入</h3><form id="joinSharedFamily">
          <label for="sharedCode">邀请码</label><input id="sharedCode" required maxlength="32" autocomplete="off" autocapitalize="off" spellcheck="false">
          <label for="sharedApplicant">申请身份</label><select id="sharedApplicant"><option value="">以个人身份申请</option></select>
          <div id="applicantNameField"><label for="sharedApplicantName">您的姓名或称呼</label><input id="sharedApplicantName" required maxlength="60"></div>
          <div class="modal-actions"><button class="btn secondary">提交申请</button></div>
        </form></section>
      </div>
      <div class="section-head" style="margin-top:24px"><h3>我的记忆库</h3><button type="button" class="plain" id="refreshShared">刷新申请和记忆库</button></div>
      <div id="sharedSpaces" class="family-grid"></div>
      <h3>我提交的申请</h3><div id="sharedApplications"></div>
      <h3>待我审批</h3><div id="sharedReviews"></div>
      <section id="sharedLibrary" class="hidden">
        <h3 id="sharedLibraryName" tabindex="-1"></h3>
        <p id="sharedMembers"></p>
        <div id="book-space-timeline"></div>
        <div class="modal-actions"><button class="btn" data-record-mode="write">记一段</button></div>
        <details class="book-details" id="legacy-shares"><summary>以前分享的回忆副本</summary><div id="sharedMemories" class="family-grid"></div></details>
      </section>
    </div>`;
  root.prepend($('#sharedLibrary'));
  function resetLibrary() {
    window.familyRoom?.close();
    selected = '';
    $('#sharedLibrary').classList.add('hidden');
    $('#sharedMemories').replaceChildren();
    $('#sharedLibraryName').textContent = '';
    $('#sharedMembers').textContent = '';
    $('#book-space-timeline').replaceChildren();
  }
  function showApplicant() {
    const person = !$('#sharedApplicant').value;
    $('#applicantNameField').classList.toggle('hidden', !person);
    $('#sharedApplicantName').required = person;
  }
  function renderOverview() {
    const families = overview.spaces.filter(space => space.owner && space.kind === 'family');
    const applicant = $('#sharedApplicant');
    const value = applicant.value;
    applicant.innerHTML = '<option value="">以个人身份申请</option>' + families.map(space =>
      '<option value="' + esc(space.id) + '">代表家庭：' + esc(space.name) + '</option>').join('');
    applicant.value = families.some(space => space.id === value) ? value : '';
    showApplicant();
    $('#sharedSpaces').innerHTML = overview.spaces.map(space =>
      '<article class="family-card"><h4>' + esc(space.name) + '</h4><p class="hint">' + titles[space.kind] +
      (space.owner ? ' · 创建者' : ' · 已加入') + '</p>' +
      (space.code ? '<label for="invite-' + esc(space.id) + '">分享给家人的邀请码</label><input id="invite-' +
        esc(space.id) + '" readonly value="' + esc(space.code) + '"><button class="plain" data-copy="' + esc(space.id) + '">复制邀请码</button>' : '') +
      '<button class="btn secondary" data-space="' + esc(space.id) + '">进入记忆库</button></article>').join('') ||
      '<p class="hint">可以创建一个记忆库，或凭家人发来的邀请码申请加入。</p>';
    $('#sharedApplications').innerHTML = overview.applications.map(item => '<p>' + esc(item.name) + ' · ' +
      (item.group ? '家庭申请' : '个人申请') + ' · ' + states[item.state] + '</p>').join('') || '<p class="hint">暂无申请。</p>';
    $('#sharedReviews').innerHTML = overview.reviews.map(item =>
      '<article class="family-card"><p>' + esc(item.label) + ' 申请加入 ' + esc(item.space) + '（' +
      (item.group ? '以家庭身份，该家庭创建者及获批个人成员均可进入' : '以个人身份') + '）</p><div class="family-actions"><button class="btn" data-approve="' +
      esc(item.id) + '">同意加入</button><button class="plain" data-reject="' + esc(item.id) +
      '">拒绝</button></div></article>').join('') || '<p class="hint">暂无待审批申请。</p>';
    if (selected && !overview.spaces.some(space => space.id === selected)) resetLibrary();
  }
  async function run(action) {
    if (!user || busy) return;
    busy = true;
    const current = revision;
    const connected = client;
    $('#sharedStatus').textContent = '正在处理……';
    const rpc = async (name, args) => {
      if (current !== revision) throw Error('SESSION_CHANGED');
      const {data, error} = await connected.rpc(name, args);
      if (current !== revision) throw Error('SESSION_CHANGED');
      if (error) throw error;
      return data;
    };
    try {
      const message = await action(rpc);
      if (current === revision) $('#sharedStatus').textContent = message || '已更新家庭与家族记忆库。';
    } catch (error) {
      if (current === revision) $('#sharedStatus').textContent = notices[error.message] ||
        '操作未完成，请检查网络或确认已执行家庭记忆库数据库脚本。';
    } finally { if (current === revision) busy = false; }
  }
  async function refresh(rpc) {
    overview = await rpc('list_family_spaces');
    renderOverview();
    if (spaceActive && !selected) {
      window.familyRoom?.openLocal();
      await openDefaultFamily(rpc);
    }
  }
  function openDefaultFamily(rpc) {
    if (!spaceActive || selected || window.familyRoom?.isEditing()) return;
    const family = overview.spaces.find(item => item.kind === 'family');
    if (family) return showLibrary(rpc, family.id, true);
  }
  const photoPattern = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const audioPattern = /^data:audio\/[a-z0-9.+;-]+;base64,[A-Za-z0-9+/=]+$/i;
  async function showLibrary(rpc, id, automatic = false) {
    const space = overview.spaces.find(item => item.id === id);
    if (!space) return;
    if (!automatic) resetLibrary();
    const library = await rpc('list_family_space_memories', {p_space:id});
    let initialRecords;
    if (automatic) {
      initialRecords = await rpc('family_room_read', {p_space:id});
      if (!spaceActive || selected || window.familyRoom?.isEditing()) return;
      resetLibrary();
    }
    selected = id;
    $('#sharedLibraryName').textContent = space.name + ' · 私人记忆库';
    $('#sharedMembers').textContent = '获准加入：' + (library.members.map(member => member.name + (member.group ? '（家庭）' : '')).join('、') || '目前仅创建者');
    $('#legacy-shares').classList.toggle('hidden', !library.memories.length);
    $('#sharedMemories').innerHTML = library.memories.map(({id:memoryId,memory,own}) =>
      '<article class="family-card"><h4>' + esc(memory.title) + '</h4><p class="hint">' + esc(memory.year) + '</p><p>' +
      esc(memory.body) + '</p>' + (photoPattern.test(memory.photo || '') ? '<img alt="回忆照片" src="' + esc(memory.photo) + '">' : '') +
      (audioPattern.test(memory.audio || '') ? '<audio controls src="' + esc(memory.audio) + '"></audio>' : '') +
      (own ? '<button class="plain" data-withdraw="' + esc(memoryId) + '">撤回这段共享回忆</button>' : '') + '</article>').join('') ||
      '<p class="hint">这里还没有共享回忆。</p>';
    $('#sharedLibrary').classList.remove('hidden');
    if (space.kind === 'family') await window.familyRoom?.open({...space,rpc}, $('#sharedLibrary'), initialRecords);
    window.bookstore?.showSpace(id, space.kind);
    if (!automatic) $('#sharedLibraryName').focus();
  }
  $('#sharedLogin').onclick = () => $('#accountButton').click();
  $('#sharedKind').onchange = () => { $('#createSharedButton').textContent = '创建' + titles[$('#sharedKind').value]; };
  $('#sharedApplicant').onchange = showApplicant;
  $('#refreshShared').onclick = () => run(async rpc => { await refresh(rpc); if (selected) await showLibrary(rpc, selected); });
  $('#createSharedFamily').onsubmit = event => {
    event.preventDefault();
    run(async rpc => {
      await rpc('create_family_space', {p_kind:$('#sharedKind').value,p_name:$('#sharedName').value.trim()});
      event.target.reset();
      $('#sharedKind').onchange();
      await refresh(rpc);
      return '已创建记忆库。邀请码只显示给创建者。';
    });
  };
  $('#joinSharedFamily').onsubmit = event => {
    event.preventDefault();
    run(async rpc => {
      await rpc('request_family_space', {p_code:$('#sharedCode').value.trim(),p_name:$('#sharedApplicantName').value.trim(),p_source_family:$('#sharedApplicant').value || null});
      event.target.reset();
      await refresh(rpc);
      return '申请已提交，等待创建者批准。';
    });
  };
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const {space, approve, reject, copy, withdraw} = button.dataset;
    if (space) run(rpc => showLibrary(rpc, space));
    if (approve || reject) run(async rpc => {
      await rpc('review_family_request', {p_request:approve || reject,p_approve:!!approve});
      await refresh(rpc);
      return approve ? '已同意加入。' : '已拒绝申请。';
    });
    if (copy) {
      const field = document.getElementById('invite-' + copy);
      field.select();
      navigator.clipboard?.writeText(field.value).then(() => toast('邀请码已复制。'), () => toast('邀请码已选中，可手动复制。'));
    }
    if (withdraw && confirm('从这个记忆库撤回回忆副本？')) {
      const target = selected;
      run(async rpc => { await rpc('remove_family_space_memory', {p_memory:withdraw}); await showLibrary(rpc,target); });
    }
  });
  window.sharedFamily = {
    openLibrary(id) { return run(rpc=>showLibrary(rpc,id)); },
    setSpaceActive(active) {
      spaceActive = active;
      if (!active || selected) return;
      window.familyRoom?.openLocal();
      if (user && overview.spaces.some(item => item.kind === 'family')) run(openDefaultFamily);
    },
    setSession(connection, account) {
      revision++; client = connection; user = account; busy = false;
      overview = {spaces:[], applications:[], reviews:[]};
      resetLibrary();
      $('#createSharedFamily').reset();
      $('#joinSharedFamily').reset();
      $('#sharedKind').onchange();
      renderOverview();
      $('#sharedWorkspace').classList.toggle('hidden', !user);
      $('#sharedLogin').classList.toggle('hidden', !!user);
      if (spaceActive) window.familyRoom?.openLocal();
      if (user) run(refresh);
      else $('#sharedStatus').textContent = '登录后可以创建家庭、申请加入和查看共享记忆。';
    }
  };
})();
