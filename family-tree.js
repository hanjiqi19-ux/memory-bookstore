(() => {
  const older = /^(父亲|母亲|爸爸|妈妈|父母|养父|养母|继父|继母|公公|婆婆|岳父|岳母|伯父|叔父|姑姑|舅舅|姨妈)$/;
  const younger = /^(儿子|女儿|子女|孩子|养子|养女|继子|继女|侄子|侄女|外甥|外甥女)$/;
  const grandparent = /^(爷爷|奶奶|外公|外婆|祖父|祖母|外祖父|外祖母)$/;
  const grandchild = /^(孙子|孙女|外孙|外孙女)$/;
  const sameGeneration = /^(配偶|夫妻|伴侣|丈夫|妻子|兄弟|姐妹|兄弟姐妹|哥哥|姐姐|弟弟|妹妹)$/;
  const cardWidth = 160, cardHeight = 64, columnGap = 56, rowGap = 108, padding = 24;

  function arrange(people, relations) {
    const group = new Map(people.map(person => [person.id, person.id]));
    for (const relation of relations) {
      if (!sameGeneration.test(relation.name.trim())) continue;
      const from = group.get(relation.from), to = group.get(relation.to);
      for (const [id, value] of group) if (value === to) group.set(id, from);
    }
    const groups = [...new Set(group.values())];
    const descendants = new Map(groups.map(id => [id, []]));
    function reaches(start, target, seen = new Set()) {
      if (start === target) return true;
      if (seen.has(start)) return false;
      seen.add(start);
      return descendants.get(start).some(edge => reaches(edge.id, target, seen));
    }
    for (const relation of relations) {
      const label = relation.name.trim();
      const reverse = younger.test(label) || grandchild.test(label);
      const distance = grandparent.test(label) || grandchild.test(label) ? 2 : older.test(label) || reverse ? 1 : 0;
      if (!distance) continue;
      const parent = group.get(reverse ? relation.to : relation.from);
      const child = group.get(reverse ? relation.from : relation.to);
      if (!reaches(child, parent)) descendants.get(parent).push({id: child, distance});
    }
    const levels = new Map(groups.map(id => [id, 0]));
    for (let pass = 0; pass < groups.length - 1; pass++) {
      for (const [parent, edges] of descendants) {
        for (const edge of edges) levels.set(edge.id, Math.max(levels.get(edge.id), levels.get(parent) + edge.distance));
      }
    }
    const rows = new Map();
    for (const person of people) {
      const level = levels.get(group.get(person.id));
      if (!rows.has(level)) rows.set(level, []);
      rows.get(level).push(person);
    }
    for (const row of rows.values()) row.sort((a,b) => groups.indexOf(group.get(a.id)) - groups.indexOf(group.get(b.id)));
    return rows;
  }

  function draw(host, people, relations, {scope = 'all', savePosition} = {}) {
    if (!people.length) {
      host.innerHTML = '<p class="hint">添加人物后，族谱会在这里显示。</p>';
      return;
    }
    const ids = new Set(people.map(person => person.id));
    const links = relations.filter(relation => ids.has(relation.from) && ids.has(relation.to) && relation.from !== relation.to);
    const rows = arrange(people, links);
    const positions = new Map();
    let width = Math.max(320, Math.max(...Array.from(rows.values(), row => row.length)) *
      (cardWidth + columnGap) - columnGap + 2 * padding);
    let height = Math.max(...rows.keys()) * (cardHeight + rowGap) + cardHeight + 2 * padding + 72;
    for (const [level, row] of rows) {
      const rowWidth = row.length * (cardWidth + columnGap) - columnGap;
      row.forEach((person, column) => positions.set(person.id, {
        x: (width - rowWidth) / 2 + column * (cardWidth + columnGap),
        y: padding + 72 + level * (cardHeight + rowGap)
      }));
    }
    for (const person of people) {
      const saved = person.treePositions?.[scope];
      if (!Number.isFinite(saved?.x) || !Number.isFinite(saved?.y) || saved.x < 0 || saved.y < 0) continue;
      positions.set(person.id, {x:saved.x, y:saved.y});
      width = Math.max(width, saved.x + cardWidth + padding);
      height = Math.max(height, saved.y + cardHeight + padding);
    }
    function renderLines() {
      const lanes = new Map();
      return links.map(link => {
      const from = positions.get(link.from), to = positions.get(link.to);
      const key = [link.from, link.to].sort().join('|');
      const lane = lanes.get(key) || 0;
      lanes.set(key, lane + 1);
      const startX = from.x + cardWidth / 2, endX = to.x + cardWidth / 2;
      let path, labelX = (startX + endX) / 2, labelY;
      if (from.y === to.y) {
        const bend = from.y - 26 - Math.min(lane, 3) * 12;
        path = `M ${startX} ${from.y} V ${bend} H ${endX} V ${to.y - 4}`;
        labelY = bend - 8;
      } else {
        const down = from.y < to.y;
        const startY = down ? from.y + cardHeight : from.y;
        const endY = down ? to.y - 4 : to.y + cardHeight + 4;
        const bend = startY + (down ? 1 : -1) * (40 + Math.min(lane, 3) * 12);
        const turnX = Math.abs(from.y - to.y) > cardHeight + rowGap ? width - 10 : endX;
        if (turnX === endX) {
          path = `M ${startX} ${startY} V ${bend} H ${endX} V ${endY}`;
        } else {
          const approach = endY + (down ? -24 : 24);
          path = `M ${startX} ${startY} V ${bend} H ${turnX} V ${approach} H ${endX} V ${endY}`;
          labelX = (startX + turnX) / 2;
        }
        labelY = bend - 8;
      }
      const label = Array.from(link.name).slice(0, 12).join('');
      return `<path d="${path}" marker-end="url(#familyTreeArrow)"/><text x="${labelX}" y="${labelY}">${esc(label)}</text>`;
      }).join('');
    }
    const cards = people.map(person => {
      const {x, y} = positions.get(person.id);
      return `<button type="button" class="tree-person" data-tree-person="${esc(person.id)}" style="left:${x}px;top:${y}px" aria-label="查看${esc(person.name)}的资料">
        <strong>${esc(person.name)}</strong><span>${esc(person.identity || '查看人物资料')}</span></button>`;
    }).join('');
    host.innerHTML = `<p class="hint">点击人物查看资料。箭头从称谓所属的人指向另一位成员，完整称谓见下方关系记录。</p>
      <div class="family-actions hidden" data-tree-controls><p class="hint" role="status">拖动高亮卡片，也可以用键盘方向键移动。</p><button type="button" class="btn" data-tree-save>保存位置</button><button type="button" class="plain" data-tree-cancel>取消移动</button></div>
      <div class="tree-scroll" tabindex="0" role="region" aria-label="家庭族谱，可横向滑动">
        <div class="tree-canvas" style="width:${width}px;height:${height}px">
          <svg width="${width}" height="${height}" aria-hidden="true"><defs><marker id="familyTreeArrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 Z"/></marker></defs><g>${renderLines()}</g></svg>
          ${cards}
        </div>
      </div>`;
    if (!savePosition) return;
    const controls = host.querySelector('[data-tree-controls]');
    const saveButton = host.querySelector('[data-tree-save]');
    const cancelButton = host.querySelector('[data-tree-cancel]');
    const lineLayer = host.querySelector('svg g');
    const buttons = [...host.querySelectorAll('[data-tree-person]')];
    let moving = null, start = null, drag = null, saving = false;

    function place(x, y) {
      const position = {
        x: Math.max(padding, Math.min(width - cardWidth - padding, Math.round(x))),
        y: Math.max(72, Math.min(height - cardHeight - padding, Math.round(y)))
      };
      positions.set(moving.dataset.treePerson, position);
      moving.style.left = position.x + 'px';
      moving.style.top = position.y + 'px';
      lineLayer.innerHTML = renderLines();
    }
    function finish(restore) {
      if (!moving) return;
      if (restore) place(start.x, start.y);
      moving.classList.remove('is-moving');
      controls.classList.add('hidden');
      const previous = moving;
      moving = null;
      drag = null;
      previous.focus({preventScroll:true});
    }
    cancelButton.onclick = () => { if (!saving) finish(true); };
    saveButton.onclick = async () => {
      if (!moving || saving || drag) return;
      const id = moving.dataset.treePerson;
      saving = saveButton.disabled = cancelButton.disabled = true;
      try {
        if (await savePosition(id, positions.get(id))) finish(false);
      } finally { saving = saveButton.disabled = cancelButton.disabled = false; }
    };
    for (const card of buttons) {
      card.addEventListener('click', event => { if (moving) event.stopPropagation(); });
      card.addEventListener('pointerdown', event => {
        if (moving !== card || saving || drag || event.button !== 0) return;
        const position = positions.get(card.dataset.treePerson);
        drag = {pointer:event.pointerId, x:event.clientX, y:event.clientY, position};
        card.setPointerCapture(event.pointerId);
      });
      card.addEventListener('pointermove', event => {
        if (moving !== card || !drag || drag.pointer !== event.pointerId) return;
        place(drag.position.x + event.clientX - drag.x, drag.position.y + event.clientY - drag.y);
      });
      const endDrag = event => { if (drag?.pointer === event.pointerId) drag = null; };
      card.addEventListener('pointerup', endDrag);
      card.addEventListener('pointercancel', endDrag);
      card.addEventListener('lostpointercapture', endDrag);
      card.addEventListener('keydown', event => {
        if (moving !== card || saving) return;
        if (event.key === 'Escape') { event.preventDefault(); finish(true); return; }
        const step = event.shiftKey ? 32 : 8;
        const delta = {ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[event.key];
        if (!delta) return;
        event.preventDefault();
        const position = positions.get(card.dataset.treePerson);
        place(position.x + delta[0], position.y + delta[1]);
      });
    }
    return {
      move(id) {
        if (saving) return;
        const card = buttons.find(button => button.dataset.treePerson === id);
        if (!card) return;
        finish(true);
        moving = card;
        start = positions.get(id);
        card.classList.add('is-moving');
        controls.classList.remove('hidden');
        card.focus({preventScroll:true});
        card.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    };
  }
  window.drawFamilyTree = draw;
  window.familyTreeRows = (people,relations) => {
    const ids = new Set(people.map(person=>person.id));
    return [...arrange(people,relations.filter(item=>ids.has(item.from) && ids.has(item.to)))].sort(([a],[b])=>a-b);
  };
})();
