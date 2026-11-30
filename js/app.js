/* Интерфейс редактора */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const S = {
  kind: localStorage.getItem('mf.kind') === 'item' ? 'item' : 'monster',
  lib: [], cur: null, sel: null, q: '', tag: '',
  hist: [], fut: [],
  zoom: +localStorage.getItem('mf.zoom') || 0.9,
  scale: +localStorage.getItem('mf.scale') || 2,
};
const getPath = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
function setPath(o, p, v) { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null) a[ks[i]] = {}; a = a[ks[i]]; } a[ks.at(-1)] = v; }
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ent = (name, text) => ({ id: uid(), name, text });

function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); }

/* ================= ШАБЛОНЫ ================= */
/* Пользовательские шаблоны способностей: { traits: [{id,name,text}], actions: [...], ... } */
function loadTpl() { let t = {}; try { t = JSON.parse(localStorage.getItem('mf.templates') || '{}'); } catch { } SECTIONS.forEach(s => { if (!Array.isArray(t[s.k])) t[s.k] = []; }); return t; }
function saveTpl() { localStorage.setItem('mf.templates', JSON.stringify(S.tpl)); }
S.tpl = loadTpl();

function sampleMonster() {
  const m = blankMonster();
  Object.assign(m, {
    name: 'Пепельный Вестник', size: 'large', type: 'нежить', alignment: 'нейтрально-злой', tags: ['пример', 'нежить', 'босс'],
    ac: 17, acNote: 'природный доспех', hp: { count: 15, die: 'auto', bonus: '', manual: '' }, speed: '40 фт., лазая 20 фт.',
    abilities: { str: 20, dex: 12, con: 18, int: 14, wis: 16, cha: 15 }, saves: { con: true, wis: true }, skills: { perception: 1, intimidation: 1 },
    vuln: 'излучение', res: 'дробящий, колющий и рубящий урон от немагических атак', imm: 'некротическая энергия, яд',
    condImm: 'истощение, очарование, отравление', senses: 'тёмное зрение 120 фт.', languages: 'Общий, Бездны', cr: '12',
  });
  m.sections.traits = [
    ent('Пепельный покров', 'Любое существо, начинающее ход в пределах 10 фт. от Вестника, должно преуспеть в спасброске Телосложения Сл {сл:тел}, иначе получит {3d6} некротического урона.'),
    ent('Легендарное сопротивление (3/день)', 'Если Вестник проваливает спасбросок, он может вместо этого сделать его успешным.'),
    ent('Сопротивление магии', 'Вестник совершает с преимуществом спасброски от заклинаний и прочих магических эффектов.'),
  ];
  m.sections.actions = [
    ent('Мультиатака', 'Вестник совершает две атаки Косой пепла.'),
    ent('Коса пепла', '*Рукопашная атака оружием:* {атака:сил} к попаданию, досягаемость 10 фт., одна цель. *Попадание:* {2d10+сил} рубящего урона плюс {3d8} некротического урона.'),
    ent('Дыхание тлена (перезарядка 5–6)', 'Вестник выдыхает пепел 30-футовым конусом. Каждое существо в этой области должно совершить спасбросок Телосложения Сл {сл:тел}, получая {8d8} некротического урона при провале или половину этого урона при успехе.\nСущество, проваливающее спасбросок, отравлено до конца своего следующего хода.'),
  ];
  m.sections.reactions = [ent('Рассыпаться пеплом', 'Когда по Вестнику попадает атака, он может уменьшить её урон вдвое и переместиться на 10 фт., не провоцируя атак.')];
  m.sections.legendary = [
    ent('Шаг сквозь пепел', 'Вестник телепортируется на расстояние до 30 фт. в свободное пространство, которое видит.'),
    ent('Взмах косы (стоит 2 действия)', 'Вестник совершает одну атаку Косой пепла.'),
  ];
  m.legendaryIntro = 'Вестник может совершить {N} легендарных действия, выбирая из представленных ниже вариантов. За один раз можно использовать только одно легендарное действие, и только в конце хода другого существа. Вестник восстанавливает использованные легендарные действия в начале своего хода.';
  m.lore = [
    { id: uid(), style: 'h1', title: 'Глашатай угасших костров', text: 'Там, где догорают погребальные костры, иногда остаётся слишком много пепла. Из него поднимается Вестник: высокая фигура в плаще из сажи, с косой, лезвие которой ещё тлеет.\nОн приходит туда, где скоро будет война или мор, и терпеливо ждёт. Деревни, над которыми видели его силуэт, редко доживают до следующей весны.' },
    { id: uid(), style: 'h2', title: 'Пепел помнит', text: 'Говорят, каждая крупица пепла в его теле хранит голос сожжённого. Те, кто подходит слишком близко, слышат шёпот и порой узнают в нём родных.' },
  ];
  m.page.footer = '';
  return m;
}

/* ================= ИСТОРИЯ / СОХРАНЕНИЕ ================= */
/* редакция не попадает в историю: она общая для всех существ и не отменяется Ctrl+Z */
const snap = m => ({ json: JSON.stringify({ ...m, edition: undefined, art: { ...m.art, src: '' } }), src: m.art.src });
const unsnap = s => { const m = JSON.parse(s.json); m.art.src = s.src; return m; };
const queueHist = debounce(() => {
  const s = snap(S.cur);
  if (S.hist.length && S.hist.at(-1).json === s.json && S.hist.at(-1).src === s.src) return;
  S.hist.push(s); if (S.hist.length > 150) S.hist.shift(); S.fut = [];
}, 450);
const queueSave = debounce(() => saveNow(), 400);
async function saveNow() {
  const m = S.cur;
  if (!m || !S.lib.includes(m)) return; // удалённое существо не сохраняем обратно
  try { await DB.put(m); $('#saved').textContent = DB.ok ? 'Сохранено' : 'Не сохраняется!'; }
  catch (e) { $('#saved').textContent = 'Ошибка сохранения'; console.error(e); }
}
function undo() {
  queueHist.flush?.();
  const curS = snap(S.cur);
  if (S.hist.length && S.hist.at(-1).json === curS.json && S.hist.at(-1).src === curS.src) S.hist.pop();
  const prev = S.hist.at(-1); if (!prev) return toast('Нечего отменять');
  S.fut.push(curS); applySnap(prev);
}
function redo() {
  const nx = S.fut.pop(); if (!nx) return toast('Нечего повторять');
  S.hist.push(nx); applySnap(nx);
}
function applySnap(s) {
  const m = unsnap(s); const i = S.lib.findIndex(x => x.id === m.id);
  applyEdition(m); if (i >= 0) S.lib[i] = m; S.cur = m;
  buildForm(); renderPreview(); syncTop(); renderLib(); queueSave();
}

/* ================= ИЗМЕНЕНИЯ ================= */
function change(opts = {}) {
  S.cur.updated = Date.now();
  $('#saved').textContent = '…';
  renderPreview(); updateCalc();
  if (opts.sync) fillForm();
  queueSave(); queueHist(); queueLib();
}
const queueLib = debounce(() => renderLib(), 300);

/* ================= ВЕРХНЯЯ ПАНЕЛЬ ================= */
/* Редакция правил (5e 2014 / 2024) общая для всех существ: хранится в mf.edition и
   при открытии записывается в поле edition карточки (поле остаётся, файлы совместимы). */
const getEdition = () => localStorage.getItem('mf.edition') === '2024' ? '2024' : '2014';
function applyEdition(m) { if (m && docKind(m) !== 'item') m.edition = getEdition(); return m; }
function setEdition(v) {
  if (v !== '2014' && v !== '2024') return;
  localStorage.setItem('mf.edition', v);
  for (const x of S.lib) applyEdition(x);
  applyEdition(S.cur);
  syncTop(); fillForm(); renderPreview(); updateCalc(); queueSave(); queueLib();
  toast(`Правила 5e ${v} для всех существ`);
}
function syncTop() {
  const m = S.cur;
  $$('#seg-mode button').forEach(b => b.classList.toggle('on', b.dataset.v === m.layout.mode));
  $$('#seg-ed button').forEach(b => b.classList.toggle('on', b.dataset.v === m.edition));
  $$('#seg-scale button').forEach(b => b.classList.toggle('on', +b.dataset.v === S.scale));
  $('#sel-theme').value = themeExists(m.layout.theme) ? m.layout.theme : 'parchment';
  $('#z-val').textContent = Math.round(S.zoom * 100) + '%';
  const ed = $('#editor'); ed.classList.toggle('ed-2014', m.edition !== '2024'); ed.classList.toggle('ed-2024', m.edition === '2024');
  ed.classList.toggle('mode-page', m.layout.mode !== 'block');
  const it = isItem(m);
  $('#seg-ed').hidden = it;
  $('#seg-mode [data-v="spread"]').hidden = it;
  $('#seg-mode [data-v="block"]').textContent = it ? 'Только карточка' : 'Только статблок';
  $('[data-exp="png-block"] b').textContent = `PNG — только ${it ? 'карточка' : 'статблок'}`;
  $('[data-exp="pdf-block"] b').textContent = `PDF — только ${it ? 'карточка' : 'статблок'}`;
  $$('#kind-tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === S.kind));
  $('#lib-q').placeholder = it ? 'Поиск по названию, редкости, тегам…' : 'Поиск по имени, типу, тегам…';
  $('#lib-new').title = it ? 'Новый предмет' : 'Новое существо';
}
function setZoom(z) { S.zoom = clamp(Math.round(z * 100) / 100, 0.25, 3); localStorage.setItem('mf.zoom', S.zoom); $('#stage').style.zoom = S.zoom; $('#z-val').textContent = Math.round(S.zoom * 100) + '%'; }
/* Масштаб вокруг точки (x, y в координатах окна): точка под курсором остаётся на месте */
function zoomAt(z, x, y) {
  const w = $('#stage-wrap'), r = w.getBoundingClientRect(), z0 = S.zoom;
  if (x == null) { x = r.left + w.clientWidth / 2; y = r.top + w.clientHeight / 2; }
  const px = (w.scrollLeft + x - r.left) / z0, py = (w.scrollTop + y - r.top) / z0;
  setZoom(z);
  w.scrollLeft = px * S.zoom - (x - r.left);
  w.scrollTop = py * S.zoom - (y - r.top);
}
function fitZoom() {
  const wrap = $('#stage-wrap'); const content = $('#stage .spread, #stage .pg, #stage .blk-root'); if (!content) return;
  const w = content.offsetWidth + 80; let z = Math.min(2, (wrap.clientWidth - 10) / w);
  // предмет: одна страница, вписываем её целиком и по высоте, чтобы арт и карточка были видны сразу
  if (S.cur && isItem(S.cur)) z = Math.min(z, (wrap.clientHeight - 60) / (content.offsetHeight + 40));
  setZoom(z);
}

/* ================= ПРЕВЬЮ ================= */
function renderPreview() {
  const m = S.cur, st = $('#stage');
  if (isItem(m) && m.layout.mode === 'spread') m.layout.mode = 'page';
  st.innerHTML = m.layout.mode !== 'block' ? pageRootHtml(m, true) : blockRootHtml(m, true);
  fitPages(st, m);
  st.style.zoom = S.zoom;
  markSel();
}
function markSel() {
  $$('#stage .pg-el').forEach(el => el.classList.toggle('sel', el.dataset.el === S.sel));
  const H = {
    art: 'Арт: тяните, чтобы переместить; угол справа внизу меняет размер. Shift+тянуть сдвигает картинку в рамке, колесо мыши её масштабирует.',
    lore: 'Описание: тяните, чтобы переместить; ручка справа меняет ширину. Стрелки сдвигают на 1 px, Shift+стрелки на 10 px.',
    block: 'Статблок: тяните, чтобы переместить; ручка справа меняет ширину. Клик по строке открывает её поле в редакторе.',
  };
  $('#hint').textContent = H[S.sel] || (S.cur.layout.mode !== 'block'
    ? 'Клик по элементу выделяет его и открывает нужное поле. Перетаскивайте арт, описание и статблок как в Canva. Ctrl+колесо: масштаб к курсору. Тяните пустое место или колесо мыши, чтобы двигать лист.'
    : 'Клик по строке статблока открывает её поле в редакторе. Ручка справа меняет ширину. Ctrl+колесо: масштаб к курсору. Тяните пустое место или колесо мыши, чтобы двигать лист.');
  if (isItem()) $('#hint').textContent = $('#hint').textContent.replace(/Статблок/g, 'Карточка').replace(/статблока/g, 'карточки').replace(/статблок/g, 'карточку');
}

function focusField(key) {
  const ed = $('#editor'); let el;
  if (key.startsWith('entry:') && key.endsWith(':spells')) el = $('[data-f="spells"]', ed);
  else if (key.startsWith('entry:')) { const [, , id] = key.split(':'); el = $(`.ent[data-id="${id}"] textarea`, ed); }
  else if (key.startsWith('prop:')) el = $(`.prop-item[data-pid="${key.slice(5)}"] textarea`, ed);
  else if (key === 'iprops') el = $('[data-act="prop-add"]', ed);
  else if (key.startsWith('lore:')) { const id = key.slice(5); el = $(`.lore-item[data-id="${id}"] textarea`, ed); }
  else if (key === 'lore') el = $('[data-act="lore-add"]', ed);
  else el = $(`[data-f="${key}"]`, ed);
  if (!el) return;
  let d = el.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); }
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  if (el.focus) el.focus({ preventScroll: true });
  const box = el.closest('.ent,.lore-item,.fld,.ab,.chips,.art-drop,.chk,summary') || el;
  box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
}

/* ================= ФОРМА ================= */
const opt = (v, t, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`;
const F = (label, bind, cls = '', extra = '') => `<label class="fld ${cls}"><span>${label}</span><input type="text" data-bind="${bind}" data-f="${bind}" ${extra}></label>`;

const COMBO_LISTS = { types: TYPES, aligns: ALIGNS, icats: ITEM_CAT_NAMES };
const combo = (label, bind, list) => `<label class="fld s2"><span>${label}</span><div class="combo">
  <input type="text" data-bind="${bind}" data-f="${bind === 'type' ? 'meta' : bind}" placeholder="выберите или впишите">
  <button type="button" data-act="combo" data-bind-to="${bind}" data-list="${list}" title="Показать все варианты">▾</button></div></label>`;

const MULTI_LISTS = { damage: DAMAGE_LIST, conditions: CONDITIONS, languages: LANGUAGES };

/* Чувства: сначала тип, потом дистанция */
const BLIND_NOTE = 'слеп за пределами этого радиуса';
function parseSenses(text) {
  const map = {}, custom = [];
  for (const part of String(text || '').split(/\s*,\s*/)) {
    if (!part.trim()) continue;
    const r = part.match(/^(тёмное зрение|темное зрение|слепое зрение|чувство вибрации|истинное зрение)\s+(\d+)\s*фт\.?\s*(\(([^)]*)\))?$/i);
    if (r) { const t = r[1].toLowerCase().replace('темное', 'тёмное'); map[t] = { d: +r[2], blind: !!r[3] }; }
    else custom.push(part.trim());
  }
  return { map, custom };
}
function buildSenses({ map, custom }) {
  return [...SENSE_TYPES.filter(t => map[t]).map(t => `${t} ${map[t].d} фт.${t === 'слепое зрение' && map[t].blind ? ` (${BLIND_NOTE})` : ''}`), ...custom].join(', ');
}
function popSenses(anchor) {
  const p = $('#pop'), m = S.cur;
  const draw = () => {
    const { map, custom } = parseSenses(m.senses);
    p.innerHTML = `<div class="pop-title">Тип → дистанция</div>` + SENSE_TYPES.map(t => {
      const on = !!map[t], d = on ? map[t].d : 60;
      const dists = SENSE_DISTS.includes(d) ? SENSE_DISTS : [...SENSE_DISTS, d].sort((a, b) => a - b);
      return `<div class="sense-row ${on ? 'on' : ''}" data-t="${t}">
        <label class="chk-row"><input type="checkbox" data-role="on" ${on ? 'checked' : ''}> ${t}</label>
        <select data-role="d" ${on ? '' : 'disabled'}>${dists.map(x => `<option value="${x}" ${x === d ? 'selected' : ''}>${x} фт.</option>`).join('')}</select>
        ${t === 'слепое зрение' ? `<label class="chk-row sub"><input type="checkbox" data-role="blind" ${on && map[t].blind ? 'checked' : ''} ${on ? '' : 'disabled'}> ${BLIND_NOTE}</label>` : ''}
      </div>`;
    }).join('') +
      (custom.length ? `<div class="pop-note">Вписано вручную: ${esc(custom.join(', '))}</div>` : '') +
      `<div class="pop-note">Пассивная Внимательность добавляется в статблок автоматически.</div>` +
      `<div class="pop-foot"><button data-clear>Очистить</button><button data-close class="primary">Готово</button></div>`;
  };
  draw(); p.hidden = false;
  const r = anchor.getBoundingClientRect();
  p.style.left = Math.max(10, Math.min(r.right - p.offsetWidth, innerWidth - p.offsetWidth - 10)) + 'px';
  p.style.top = Math.max(10, Math.min(r.bottom + 4, innerHeight - p.offsetHeight - 10)) + 'px';
  const close = () => { p.hidden = true; document.removeEventListener('mousedown', off); p.onchange = p.onclick = null; };
  const off = ev => { if (!p.contains(ev.target) && ev.target !== anchor) close(); };
  setTimeout(() => document.addEventListener('mousedown', off), 0);
  p.onchange = e => {
    const row = e.target.closest('.sense-row'); if (!row) return;
    const t = row.dataset.t, s = parseSenses(m.senses);
    const d = +$('[data-role="d"]', row).value, blind = $('[data-role="blind"]', row)?.checked || false;
    if (e.target.dataset.role === 'on' && !e.target.checked) delete s.map[t];
    else s.map[t] = { d, blind };
    m.senses = buildSenses(s); change({ sync: true }); draw();
  };
  p.onclick = e => {
    if (e.target.closest('[data-close]')) close();
    else if (e.target.closest('[data-clear]')) { m.senses = buildSenses({ map: {}, custom: parseSenses(m.senses).custom }); change({ sync: true }); draw(); }
  };
}
const multi = (label, bind, list, ph = '') => `<label class="fld wide"><span>${label}</span><div class="combo">
  <input type="text" data-bind="${bind}" data-f="${bind}" placeholder="${esc(ph)}">
  <button type="button" data-act="multi" data-bind-to="${bind}" data-list="${list}" title="Выбрать из списка">▾</button></div></label>`;

/* Текст поля ↔ список пунктов. Пункты с запятыми внутри отделяются «; », как в книгах. */
function parseMulti(text, presets) {
  const out = [];
  for (const seg of String(text || '').split(/\s*;\s*/)) {
    if (!seg.trim()) continue;
    if (presets.includes(seg.trim())) out.push(seg.trim());
    else out.push(...seg.split(/\s*,\s*/).filter(Boolean));
  }
  return out;
}
function buildMulti(items) {
  const simple = items.filter(i => !i.includes(',')), complex = items.filter(i => i.includes(','));
  return [simple.join(', '), ...complex].filter(Boolean).join('; ');
}
function popChecks(anchor, bind, presets) {
  const p = $('#pop'), m = S.cur;
  const title = anchor.closest('.fld')?.querySelector('span')?.textContent || 'Выбор';
  const searchable = presets.length > 14;
  let q = '';
  const lbl = v => PRESET_SHORT[v] || v;
  const shortOnes = presets.map((v, i) => [v, i]).filter(([v]) => lbl(v).length <= 28);
  const longOnes = presets.map((v, i) => [v, i]).filter(([v]) => lbl(v).length > 28);
  const draw = () => {
    const cur = parseMulti(getPath(m, bind), presets);
    const custom = cur.filter(c => !presets.includes(c));
    const vis = ([v]) => !q || (v + ' ' + lbl(v)).toLowerCase().includes(q);
    const chip = ([v, i]) => `<button type="button" class="pk-chip${cur.includes(v) ? ' on' : ''}" data-i="${i}"${lbl(v) !== v ? ` title="${esc(v)}"` : ''}>${esc(lbl(v))}</button>`;
    const row = ([v, i]) => `<button type="button" class="pk-row${cur.includes(v) ? ' on' : ''}" data-i="${i}"><i class="pk-box"></i><span>${esc(v)}</span></button>`;
    const sc = p.querySelector('.pk-body')?.scrollTop || 0;
    p.innerHTML = `<div class="pk-head"><b>${esc(title)}</b><em>${cur.length ? 'выбрано: ' + cur.length : ''}</em></div>` +
      (searchable ? `<input class="pk-q" type="search" placeholder="Найти…" value="${esc(q)}">` : '') +
      `<div class="pk-body"><div class="pk-chips">${shortOnes.filter(vis).map(chip).join('')}</div>` +
      (longOnes.some(vis) ? `<div class="pk-rows">${longOnes.filter(vis).map(row).join('')}</div>` : '') +
      (custom.length ? `<div class="pk-note">Вписано вручную: ${esc(custom.join(', '))}</div>` : '') + '</div>' +
      `<div class="pk-foot"><button type="button" data-clear>Очистить</button><button type="button" data-close class="primary">Готово</button></div>`;
    p.querySelector('.pk-body').scrollTop = sc;
  };
  p.classList.add('pk');
  draw(); p.hidden = false;
  const r = anchor.getBoundingClientRect();
  p.style.left = Math.max(10, Math.min(r.right - p.offsetWidth, innerWidth - p.offsetWidth - 10)) + 'px';
  p.style.top = Math.max(10, Math.min(r.bottom + 4, innerHeight - p.offsetHeight - 10)) + 'px';
  if (searchable) p.querySelector('.pk-q').focus();
  const close = () => { p.hidden = true; p.classList.remove('pk'); document.removeEventListener('mousedown', off); p.oninput = p.onchange = p.onclick = null; };
  const off = ev => { if (!p.contains(ev.target) && ev.target !== anchor) close(); };
  setTimeout(() => document.addEventListener('mousedown', off), 0);
  p.onchange = null;
  p.oninput = e => {
    if (!e.target.classList.contains('pk-q')) return;
    q = e.target.value.trim().toLowerCase(); const pos = e.target.selectionStart;
    draw(); const qi = p.querySelector('.pk-q'); qi.focus(); qi.setSelectionRange(pos, pos);
  };
  p.onclick = e => {
    const it = e.target.closest('[data-i]');
    if (it) {
      const v = presets[+it.dataset.i]; let cur = parseMulti(getPath(m, bind), presets);
      cur = cur.includes(v) ? cur.filter(c => c !== v) : [...cur, v];
      setPath(m, bind, buildMulti(cur)); change({ sync: true }); draw();
      if (searchable) p.querySelector('.pk-q').focus();
    } else if (e.target.closest('[data-close]')) close();
    else if (e.target.closest('[data-clear]')) { setPath(m, bind, ''); change({ sync: true }); draw(); }
  };
}

/* ---------- значки разделов ---------- */
const ICONS = {
  main: '<path d="M12 3a7 7 0 0 0-7 7c0 2.4 1.2 4.1 3 5.1V18h8v-2.9c1.8-1 3-2.7 3-5.1a7 7 0 0 0-7-7z"/><circle cx="9.3" cy="10.5" r="1.4" fill="currentColor"/><circle cx="14.7" cy="10.5" r="1.4" fill="currentColor"/><path d="M10 18v3M14 18v3"/>',
  defense: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M12 7v10M8.5 11h7"/>',
  stats: '<path d="M12 2.5l8.3 4.8v9.4L12 21.5l-8.3-4.8V7.3z"/><path d="M12 7.5l4.5 7.5h-9z"/><path d="M3.7 7.3L12 7.5l8.3-.2M7.5 15L3.7 16.7M16.5 15l3.8 1.7M12 21.5V15"/>',
  skills: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  senses: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  traits: '<path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z"/><path d="M19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z"/>',
  actions: '<path d="M4 3.5l12.5 12.5M20 3.5L7.5 16"/><path d="M4 3.5h3M4 3.5v3M20 3.5h-3M20 3.5v3"/><path d="M13.5 18.5l5-5M5.5 13.5l5 5M17 17l3.5 3.5M7 17l-3.5 3.5"/>',
  bonus: '<path d="M13.5 2L4.5 13.5h6.5L9.5 22l9-12h-6.5z"/>',
  reactions: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.5V8h-4.5"/><path d="M12 8v4.5l3 2"/>',
  legendary: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><path d="M5.5 21.5h13"/>',
  lair: '<path d="M3 21V9.5h3V6h3.5v3.5h5V6H18v3.5h3V21z"/><path d="M10 21v-4.5a2 2 0 0 1 4 0V21"/>',
  art: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9.5" r="2"/><path d="M21 16l-5-5-9.5 9"/>',
  spells: '<path d="M4 20.5L14.5 10"/><path d="M14 3l1.1 2.4L17.5 6.5l-2.4 1.1L14 10l-1.1-2.4L10.5 6.5l2.4-1.1z"/><path d="M19.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/><path d="M6.5 4l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5z"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9.5h18M11 9.5V21"/>',
  help: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.6.6.8 1.3.8 2.4h6c0-1.1.2-1.8.8-2.4A6 6 0 0 0 12 3z"/>',
  expand: '<path d="M7 9l5-5 5 5M7 15l5 5 5-5"/>',
  collapse: '<path d="M7 4l5 5 5-5M7 20l5-5 5 5"/>',
};
const CARD_META = {
  main: { t: 'Основное', c: '#d8a548', open: true },
  defense: { t: 'Защита и скорость', c: '#6f9bd1', open: true },
  stats: { t: 'Характеристики и спасброски', c: '#e08a4a', open: true },
  skills: { t: 'Навыки', c: '#7fb35c', open: false },
  senses: { t: 'Сопротивления, чувства, языки', c: '#4fb3a9', open: false },
  traits: { t: 'Особенности', c: '#a986d9', open: true },
  actions: { t: 'Действия', c: '#d9573f', open: true },
  bonus: { t: 'Бонусные действия', c: '#e6a23c', open: false },
  reactions: { t: 'Реакции', c: '#4fa3d9', open: false },
  legendary: { t: 'Легендарные действия', c: '#f0c66e', open: false },
  lair: { t: 'Действия логова', c: '#a07a55', open: false },
  spells: { t: 'Заклинания', c: '#5b8def', open: false },
  art: { t: 'Обложка и лор', c: '#d978a8', open: true },
  layout: { t: 'Раскладка', c: '#9aa3b2', open: false },
  help: { t: 'Подсказки: авторасчёт в тексте', c: '#c8c07a', open: false },
};
const NAV_GROUPS = [
  ['Существо', ['main', 'defense', 'stats', 'skills', 'senses']],
  ['Способности', ['traits', 'actions', 'bonus', 'reactions', 'legendary', 'lair', 'spells']],
  ['Оформление', ['art', 'layout', 'help']],
];
Object.assign(ICONS, ITEM_ICONS); Object.assign(CARD_META, ITEM_META);
const isItem = (m = S.cur) => !!m && m.kind === 'item';
const docKind = m => m.kind === 'item' ? 'item' : 'monster';
const svgIco = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`;
S.open = JSON.parse(localStorage.getItem('mf.open') || '{}');
function cardHead(k, { cnt = '', f = '', cls = '', extra = '' } = {}) {
  const md = CARD_META[k];
  const open = S.open[k] ?? (k === 'art' ? S.cur.layout.mode !== 'block' : md.open);
  return `<details class="card ${cls}" data-nav="${k}" id="card-${k}" style="--c:${md.c}" ${open ? 'open' : ''} ${extra}>
    <summary ${f ? `data-f="${f}"` : ''}><i class="ico">${svgIco(k)}</i><span class="ttl">${md.t}</span>${cnt ? `<em class="cnt" data-cnt="${cnt}"></em>` : ''}</summary>`;
}
const groupHead = t => `<div class="grp-head">${t}</div>`;

function buildRail() {
  $('#rail').innerHTML = (S.kind === 'item' ? ITEM_NAV : NAV_GROUPS).map(([g, keys]) =>
    `<div class="rail-grp" title="${g}">${keys.map(k => `<button class="rail-btn" data-go="${k}" style="--c:${CARD_META[k].c}" title="${CARD_META[k].t}">${svgIco(k)}<b class="badge" data-badge="${k}"></b></button>`).join('')}</div>`).join('') +
    `<div class="rail-sp"></div>
    <button class="rail-btn tool" data-rail="expand" title="Развернуть все разделы">${svgIco('expand')}</button>
    <button class="rail-btn tool" data-rail="collapse" title="Свернуть все разделы">${svgIco('collapse')}</button>`;
}
function goCard(k, only) {
  const card = $('#card-' + k); if (!card) return;
  if (only) $$('#editor details.card').forEach(d => { if (d !== card) d.open = false; });
  card.open = true;
  const ed = $('#editor');
  ed.scrollTo({ top: card.offsetTop - 8, behavior: 'smooth' });
  card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
}
function spyRail() {
  const ed = $('#editor'); let cur = null;
  for (const c of $$('#editor details.card')) { if (c.offsetTop - ed.scrollTop <= 60) cur = c.dataset.nav; else break; }
  if (!cur) cur = isItem() ? 'item' : 'main';
  $$('#rail .rail-btn[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === cur));
}
function updateBadges() {
  const m = S.cur;
  if (isItem(m)) { const b = $('[data-badge="iprops"]'); if (b) b.textContent = m.item.props.length || ''; return; }
  SECTIONS.forEach(s => { const b = $(`[data-badge="${s.k}"]`); if (b) b.textContent = m.sections[s.k].length || ''; });
  const sk = $('[data-badge="skills"]'); if (sk) sk.textContent = Object.values(m.skills).filter(Boolean).length || '';
}

function buildForm() {
  const m = S.cur;
  $('#editor').classList.toggle('k-item', isItem(m));
  if (isItem(m)) return buildItemForm();
  const secCard = s => `
  ${cardHead(s.k, { cnt: s.k, f: 'sec:' + s.k, extra: `data-secbox="${s.k}"` })}
    <div class="body">
      <p class="note empty-note">Пустой раздел не попадёт в статблок.</p>
      ${s.k === 'legendary' ? `<div class="grid" style="margin-bottom:8px"><label class="fld s1"><span>Кол-во</span><input type="number" min="0" max="9" data-bind="legendaryCount" data-type="num"></label>
        <label class="fld s4" style="grid-column:span 5"><span>Вступление (пусто = стандартное)</span><textarea class="auto" rows="2" data-bind="legendaryIntro" id="leg-intro"></textarea></label></div>` : ''}
      ${s.k === 'lair' ? `<label class="fld wide" style="margin-bottom:8px"><span>Вступление (пусто = стандартное)</span><textarea class="auto" rows="2" data-bind="lairIntro" placeholder="${esc(DEFAULT_LAIR)}"></textarea></label>` : ''}
      <div class="ents" data-dnd="ent" data-list="${s.k}"></div>
      <div class="ent-actions">
        <button data-act="ent-add" data-sec="${s.k}">+ Добавить</button>
        ${['actions', 'bonus', 'reactions', 'legendary'].includes(s.k) ? `<button data-act="attack" data-sec="${s.k}">⚔ Атака…</button>` : ''}
        <button data-act="presets" data-sec="${s.k}">Шаблоны ▾</button>
      </div>
    </div>
  </details>`;

  $('#editor').innerHTML = `
  ${groupHead('Существо')}${cardHead('main')}<div class="body grid">
    ${F('Имя', 'name', 's4')}
    ${F('Короткое имя', 'shortName', 's2', 'id="short-name" title="Подставляется в текст вместо {имя}. Пусто — подставится полное имя."')}
    <label class="fld s2"><span>Размер</span><select data-bind="size" data-f="meta">${SIZES.map(s => opt(s.k, s.ru)).join('')}</select></label>
    ${combo('Тип', 'type', 'types')}
    ${combo('Мировоззрение', 'alignment', 'aligns')}
    ${F('Подзаголовок вручную (если авто не подходит)', 'metaOverride', 'wide', 'id="meta-ovr"')}
    <label class="fld s2"><span>Опасность (CR)</span><select data-bind="cr" data-f="cr">${CR_LIST.map(c => opt(c, c)).join('')}</select></label>
    <div class="fld s4"><span>&nbsp;</span><div class="calc" data-calc="cr" style="padding-top:6px"></div></div>
    <label class="chk only14"><input type="checkbox" data-bind="showPb"> Показывать строку «Бонус мастерства»</label>
    <label class="fld wide"><span>Теги для библиотеки (через запятую)</span><div class="combo"><input type="text" data-bind="tags" data-type="tags" placeholder="босс, нежить, кампания Пепел"><button type="button" data-act="tagpick" title="Выбрать из списка тегов">▾</button></div></label>
  </div></details>

  ${cardHead('defense')}<div class="body grid">
    <label class="fld s1"><span>КД</span><input type="number" data-bind="ac" data-f="ac" data-type="num"></label>
    ${F('Источник КД', 'acNote', 's2', 'placeholder="природный доспех"')}
    <label class="fld s1 only24"><span>Иниц.</span><input type="text" data-bind="init" placeholder="авто"></label>
    <div class="fld s2 only14"></div>
    <div class="fld s2 only24"></div>
    <label class="fld s1"><span>Кости хитов</span><input type="number" min="0" data-bind="hp.count" data-f="hp" data-type="num"></label>
    <label class="fld s1"><span>Кость</span><select data-bind="hp.die"><option value="auto">авто</option>${[4, 6, 8, 10, 12, 20].map(d => opt(d, 'к' + d)).join('')}</select></label>
    <label class="fld s1"><span>Бонус</span><input type="text" data-bind="hp.bonus" placeholder="авто"></label>
    <div class="fld" style="grid-column:span 3"><span>Хиты</span><div class="calc" data-calc="hp" style="padding-top:6px"></div></div>
    ${F('Хиты вручную (перекрывает расчёт)', 'hp.manual', 'wide', 'placeholder="например: 230 (20к10 + 120)"')}
    ${F('Скорость', 'speed', 'wide', 'placeholder="30 фт., летая 60 фт."')}
  </div></details>

  ${cardHead('stats')}<div class="body">
    <div class="abils">${ABIL.map((a, i) => `<div class="ab"><b>${ABIL_RU[a]}</b>
      <input type="number" min="1" max="30" data-bind="abilities.${a}" data-type="num" ${i === 0 ? 'data-f="abilities"' : ''}>
      <div class="mod" data-calc="mod:${a}"></div>
      <label title="Владение спасброском"><input type="checkbox" data-bind="saves.${a}" ${i === 0 ? 'data-f="saves"' : ''}><span class="sv-t">спас</span><em data-calc="save:${a}"></em></label></div>`).join('')}</div>
  </div></details>

  ${cardHead('skills', { cnt: 'skills' })}<div class="body">
    <p class="note" style="margin-bottom:6px">Клик: владение → компетентность → снять.</p>
    <div class="chips" data-f="skills" tabindex="-1">${SKILLS.map(s => `<button class="chip" data-act="skill" data-k="${s.k}" title="${ABIL_RU[s.ab]}">${s.ru}<em data-calc="skill:${s.k}"></em></button>`).join('')}</div>
  </div></details>

  ${cardHead('senses')}<div class="body grid">
    <p class="note">Кнопка ▾ открывает список с галочками. Вписывать вручную тоже можно.</p>
    ${multi('Уязвимость к урону', 'vuln', 'damage')}
    ${multi('Сопротивление урону', 'res', 'damage')}
    ${multi('Иммунитет к урону', 'imm', 'damage')}
    ${multi('Иммунитет к состояниям', 'condImm', 'conditions')}
    ${multi('Чувства (пассивные значения добавятся сами)', 'senses', 'senses', 'тёмное зрение 60 фт.')}
    <label class="chk" style="grid-column:span 3"><input type="checkbox" data-bind="passInsight"> Пассивная Проницательность <em class="calc" data-calc="pins"></em></label>
    <label class="chk" style="grid-column:span 3"><input type="checkbox" data-bind="passInvest"> Пассивный Анализ <em class="calc" data-calc="pinv"></em></label>
    ${multi('Языки', 'languages', 'languages', 'Общий, Драконий')}
  </div></details>

  ${groupHead('Способности')}${SECTIONS.map(secCard).join('')}${spellsCardHtml()}

  ${groupHead('Оформление')}${ART_CARD_HTML()}

  ${cardHead('layout')}<div class="body grid">
    <div class="fld wide"><span>Урон в тексте статблока</span></div>
    <label class="chk" style="grid-column:span 3"><input type="checkbox" data-bind="layout.dmgColor" data-f="dmg"> Цвет урона по типу</label>
    <label class="chk" style="grid-column:span 3"><input type="checkbox" data-bind="layout.dmgIcons"> Значки у урона</label>
    <p class="note" style="margin-top:-4px">🔥 огонь, 💀 некротический, ❄ холод и т. д. Цвета меняются в «⚙ Настройки → Цвета урона».</p>
    <label class="fld s2"><span>Колонки статблока</span><select data-bind="layout.columns" data-type="num"><option value="1">Одна</option><option value="2">Две</option></select></label>
    <label class="fld s4"><span>Ширина статблока (режим «Только статблок»)</span><input type="range" min="280" max="1100" step="10" data-bind="layout.sbWidth" data-type="num"></label>
    <div class="fld wide"><span>Порядок разделов (перетаскивайте) · «с новой колонки» переносит раздел вправо</span></div>
    <div class="ord-list fld wide" data-dnd="order" id="ord-list"></div>
    <div class="fld wide"><span>Элементы страницы</span></div>
    <label class="chk" style="grid-column:span 2"><input type="checkbox" data-bind="page.showArt"> Арт</label>
    <label class="chk" style="grid-column:span 2"><input type="checkbox" data-bind="page.showLore"> Описание</label>
    <label class="chk" style="grid-column:span 2"><input type="checkbox" data-bind="page.showBlock"> Статблок</label>
    <label class="fld s3"><span>Колонки описания на развороте</span><select data-bind="spread.loreCols" data-type="num"><option value="1">Одна</option><option value="2">Две</option></select></label>
    <label class="fld s3"><span>Мин. высота страницы, px</span><input type="number" min="300" step="10" data-bind="page.minH" data-type="num"></label>
    <div class="fld s3"><span>&nbsp;</span><button data-act="layout-reset">Сбросить раскладку страницы</button></div>
  </div></details>

  ${cardHead('help', { cls: 'help' })}<div class="body">
    <p>В описаниях способностей можно писать вставки в фигурных скобках, по-русски или по-английски. Они пересчитываются при изменении характеристик и CR:</p>
    <ul>
      <li><code>{атака:сил}</code> или <code>{attack:str}</code> → бонус атаки, например «+14»</li>
      <li><code>{2d8+сил}</code> или <code>{2d8+str}</code> → средний урон, например «17 (2к8 + 8)»; <code>{6d8}</code> → «27 (6к8)»</li>
      <li><code>{сл:тел}</code> или <code>{dc:con}</code> → Сл спасброска (8 + БМ + мод.), например «20»</li>
      <li><code>{мод:лов}</code> или <code>{mod:dex}</code> → модификатор; <code>{бм}</code> или <code>{pb}</code> → бонус мастерства</li>
      <li><code>{имя}</code> или <code>{name}</code> → короткое имя существа (если не задано — полное); <code>{N}</code> → число легендарных действий</li>
      <li><code>*курсив*</code>, <code>**жирный**</code>; новая строка начинает абзац, строка с «- » становится пунктом списка.</li>
    </ul>
    <p>Характеристики: сил, лов, тел, инт, мдр, хар или str, dex, con, int, wis, cha. Короткие варианты тоже работают: <code>{atk:str}</code>, <code>{save:con}</code>, <code>{prof}</code>.</p>
    <p>Горячие клавиши: Ctrl+Z / Ctrl+Y (вне полей ввода), Ctrl+S сохраняет, стрелки двигают выделенный элемент страницы.</p>
  </div></details>

`;

  fillForm();
  SECTIONS.forEach(s => renderEnts(s.k));
  renderLore(); renderOrder(); syncTop(); renderSpellsBody(); updateCalc();
  requestAnimationFrame(spyRail);
}

const ART_CARD_HTML = () => `
${cardHead('art')}<div class="body grid">
    <div class="art-drop" data-f="art">
      <div class="pv-wrap"><div class="pv" id="art-pv"></div></div>
      <div class="btns">
        <button data-act="art-upload" class="primary">Загрузить арт</button>
        <button data-act="art-fit" title="Заполнить рамку картинкой">Заполнить рамку</button>
        <button data-act="art-del" class="danger">Убрать</button>
        <p class="note">Можно перетащить файл в окно или вставить через Ctrl+V.</p>
        <p class="note lock-note">🔒 Арт закреплён. Чтобы менять его, откройте замок над левым верхним углом рамки арта.</p>
      </div>
    </div>
    <label class="fld s2"><span>Масштаб</span><input type="range" min="10" max="500" step="1" data-bind="art.zoom" data-type="num"></label>
    <label class="fld s2"><span>Сдвиг X</span><input type="range" min="-50" max="150" step="0.5" data-bind="art.x" data-type="num"></label>
    <label class="fld s2"><span>Сдвиг Y</span><input type="range" min="-50" max="150" step="0.5" data-bind="art.y" data-type="num"></label>
    <label class="fld s2"><span>Переход в фон</span><select data-bind="art.edge"><option value="brush">Мазки кистью</option><option value="fade">Мягкая растушёвка</option><option value="torn">Рваная бумага</option><option value="none">Без перехода</option></select></label>
    <label class="fld s2"><span>С каких сторон</span><select data-bind="art.sides"><option value="rb">Справа и снизу</option><option value="r">Только справа</option><option value="b">Только снизу</option><option value="lb">Слева и снизу</option><option value="l">Только слева</option><option value="rbl">Справа, снизу, слева</option><option value="all">Со всех сторон</option></select></label>
    <label class="fld s2"><span>Ширина перехода</span><input type="range" min="0" max="100" step="1" data-bind="art.soft" data-type="num"></label>
    <div class="fld s2"><span>&nbsp;</span><button data-act="art-seed" title="Сгенерировать другой рисунок мазков">🎲 Другой узор</button></div>
    ${F('Подпись на арте', 'art.credit', 'wide','placeholder="Имя существа by Художник"')}
    <div class="fld wide"><span>Блоки описания (перетаскивайте за ⋮⋮)</span></div>
    <div class="ents fld wide" data-dnd="lore" id="lore-list"></div>
    <div class="ent-actions fld wide" style="flex-direction:row"><button data-act="lore-add">+ Блок описания</button></div>
    ${F((isItem() ? 'Подпись внизу страницы' : 'Подпись внизу страницы (на развороте — правой)'), 'page.footer', 'wide', 'placeholder="20"')}
    ${F('Подпись внизу левой страницы разворота', 'spread.footerLeft', 'wide mon-only', 'placeholder="19"')}
  </div></details>`;

function fillForm() {
  const m = S.cur;
  $$('#editor [data-bind]').forEach(el => {
    if (el === document.activeElement && el.type !== 'range') return;
    const v = getPath(m, el.dataset.bind);
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el.dataset.type === 'tags') el.value = (v || []).join(', ');
    else el.value = v ?? '';
  });
  const li = $('#leg-intro'); if (li) li.placeholder = defaultLegIntro(m);
  const mo = $('#meta-ovr'); if (mo) mo.placeholder = 'Авто: ' + autoMeta(m);
  const sn = $('#short-name'); if (sn) sn.placeholder = m.name || '';
  $('#card-art')?.classList.toggle('art-locked', !!m.art.locked);
  $('#art-pv').style.backgroundImage = m.art.thumb || m.art.src ? `url("${m.art.thumb || m.art.src}")` : '';
  $$('#editor textarea').forEach(autosize);
}

function updateCalc() {
  if (isItem()) { updateBadges(); return; }
  const m = S.cur, c = calc(m);
  const set = (k, v) => $$(`[data-calc="${k}"]`).forEach(el => el.textContent = v);
  ABIL.forEach(a => { set('mod:' + a, sign(c.mods[a])); set('save:' + a, sign(c.saves[a])); });
  SKILLS.forEach(s => set('skill:' + s.k, m.skills[s.k] ? sign(c.skill(s.k)) : ''));
  $$('.chip[data-k]').forEach(b => { const v = m.skills[b.dataset.k] || 0; b.classList.toggle('p1', v === 1); b.classList.toggle('p2', v === 2); });
  set('hp', (m.hp.manual || '').trim() ? `вручную: ${m.hp.manual}` : c.hpAuto);
  set('cr', `БМ ${sign(c.pb)} · ${fmtNum(c.xp)} опыта`);
  const sk = Object.values(m.skills).filter(Boolean).length; const cnt = $('[data-cnt="skills"]'); if (cnt) cnt.textContent = sk || '';
  const pm = $('#meta-ovr'); if (pm) pm.placeholder = 'Авто: ' + autoMeta(m);
  set('pins', c.passInsight); set('pinv', c.passInvest);
  updateBadges(); updateSpellsCalc();
}

function autosize(t) { if (!t || t.tagName !== 'TEXTAREA') return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }

function entCard(k, e) {
  return `<div class="ent dnd-item" data-sec="${k}" data-id="${e.id}">
    <div class="ent-top"><span class="drag" title="Перетащить (можно в другой раздел)">⋮⋮</span>
      <input data-ef="name" value="${esc(e.name)}" placeholder="Название">
      <button data-act="ent-move" title="Переместить в другой раздел">⇄</button>
      <button data-act="ent-tpl" title="Сохранить как шаблон">☆</button>
      <button data-act="ent-dup" title="Дублировать">⧉</button>
      <button data-act="ent-del" title="Удалить">✕</button></div>
    <textarea data-ef="text" rows="2" placeholder="Описание… Пример: {атака:сил} к попаданию, {2d6+сил} рубящего урона">${esc(e.text)}</textarea></div>`;
}
function renderEnts(k) {
  const box = $(`[data-list="${k}"]`); if (!box) return;
  box.innerHTML = S.cur.sections[k].map(e => entCard(k, e)).join('');
  $$('textarea', box).forEach(autosize);
  const c = $(`[data-cnt="${k}"]`); if (c) c.textContent = S.cur.sections[k].length || '';
}
function renderLore() {
  $('#lore-list').innerHTML = S.cur.lore.map(l => `<div class="lore-item dnd-item" data-id="${l.id}">
    <div class="ent-top"><span class="drag">⋮⋮</span>
      <select data-lf="style">${opt('h1', 'Крупный заголовок', l.style)}${opt('h2', 'Подзаголовок', l.style)}${opt('none', 'Без заголовка', l.style)}</select>
      <input data-lf="title" value="${esc(l.title)}" placeholder="Заголовок">
      <button data-act="lore-del" title="Удалить">✕</button></div>
    <textarea data-lf="text" rows="3" placeholder="Текст. Каждая новая строка начинает абзац.">${esc(l.text)}</textarea></div>`).join('');
  $$('#lore-list textarea').forEach(autosize);
}
function renderOrder() {
  const m = S.cur;
  $('#ord-list').innerHTML = m.layout.order.map(k => `<div class="ord dnd-item" data-k="${k}"><span class="drag">⋮⋮</span><span class="t">${SECTIONS.find(s => s.k === k).ru}</span>
    <label><input type="checkbox" data-bind="layout.breaks.${k}" ${m.layout.breaks[k] ? 'checked' : ''}> с новой колонки</label></div>`).join('');
}

function findEnt(id) { for (const k in S.cur.sections) { const i = S.cur.sections[k].findIndex(e => e.id === id); if (i >= 0) return { k, i, e: S.cur.sections[k][i] }; } return null; }

/* ---- события формы ---- */
function onInput(e) {
  const t = e.target, m = S.cur;
  if (t.tagName === 'TEXTAREA') autosize(t);
  if (t.dataset.sp) { spellsInput(t); return; }
  if (t.dataset.bind) {
    const ty = t.dataset.type; let v;
    if (t.type === 'checkbox') v = t.checked;
    else if (ty === 'num') v = t.value === '' ? '' : +t.value;
    else if (ty === 'tags') v = t.value.split(',').map(s => s.trim()).filter(Boolean);
    else v = t.value;
    setPath(m, t.dataset.bind, v);
    if (t.dataset.bind === 'layout.columns') m.layout.sbWidth = v === 1 ? 400 : 760;
    if (t.dataset.bind === 'spells.kind') { change(); renderSpellsBody(); return; }
    if (t.dataset.bind === 'name') { const sn = $('#short-name'); if (sn) sn.placeholder = v; }
    change(); return;
  }
  if (t.dataset.pf) {
    const p = m.item.props.find(x => x.id === t.closest('.prop-item').dataset.pid);
    if (p) { p[t.dataset.pf] = t.value; change(); }
    return;
  }
  if (t.dataset.ef) { const f = findEnt(t.closest('.ent').dataset.id); if (f) { f.e[t.dataset.ef] = t.value; change(); } return; }
  if (t.dataset.lf) { const l = m.lore.find(x => x.id === t.closest('.lore-item').dataset.id); if (l) { l[t.dataset.lf] = t.value; change(); } }
}

function onClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const m = S.cur, act = b.dataset.act;
  const card = b.closest('.ent');
  switch (act) {
    case 'ent-add': {
      const k = b.dataset.sec; const n = ent('', ''); m.sections[k].push(n); renderEnts(k); change();
      $(`.ent[data-id="${n.id}"] input`).focus(); break;
    }
    case 'ent-del': {
      const f = findEnt(card.dataset.id); m.sections[f.k].splice(f.i, 1); renderEnts(f.k); change();
      toast('Удалено. Ctrl+Z, чтобы вернуть.'); break;
    }
    case 'ent-dup': { const f = findEnt(card.dataset.id); m.sections[f.k].splice(f.i + 1, 0, { ...f.e, id: uid() }); renderEnts(f.k); change(); break; }
    case 'ent-move': {
      const f = findEnt(card.dataset.id);
      popMenu(b, SECTIONS.filter(s => s.k !== f.k).map(s => ({
        label: s.ru, fn: () => { m.sections[f.k].splice(f.i, 1); m.sections[s.k].push(f.e); renderEnts(f.k); renderEnts(s.k); $(`[data-secbox="${s.k}"]`).open = true; change(); },
      }))); break;
    }
    case 'presets': {
      const k = b.dataset.sec;
      const nm = String(m.shortName || '').trim() || m.name;
      const short = s => { s = (s || '').replace(/\{(имя|name)\}/gi, nm); return s.slice(0, 80) + (s.length > 80 ? '…' : ''); };
      const add = t => { m.sections[k].push(ent(t.name, t.text)); renderEnts(k); change(); };
      const mine = S.tpl[k].map(t => ({ label: t.name || '(без названия)', sub: short(t.text), fn: () => add(t) }));
      const std = (BUILTIN_TPL[k] || []).map(t => builtinTpl(t, m.edition)).map(t => ({ label: t.name, sub: short(t.text), fn: () => add(t) }));
      const items = [];
      if (mine.length) items.push({ title: 'Мои шаблоны' }, ...mine);
      if (std.length) items.push({ title: 'Стандартные' + (m.edition === '2024' ? ' (2024)' : '') }, ...std);
      if (!items.length) items.push({ label: 'Шаблонов пока нет', sub: 'Нажмите ☆ у любой способности или создайте шаблон в настройках', fn: () => openSettings(k) });
      items.push({ label: '⚙ Настроить шаблоны…', fn: () => openSettings(k) });
      popMenu(b, items);
      break;
    }
    case 'ent-tpl': {
      const f = findEnt(card.dataset.id);
      if (!f.e.name.trim() && !f.e.text.trim()) { toast('Сначала заполните способность'); break; }
      const ex = S.tpl[f.k].find(t => t.name.trim() && t.name.trim() === f.e.name.trim());
      if (ex) {
        if (!confirm(`Шаблон «${ex.name}» уже есть в разделе «${SECTIONS.find(s => s.k === f.k).ru}». Заменить его текст?`)) break;
        ex.text = f.e.text;
      } else S.tpl[f.k].push({ id: uid(), name: f.e.name, text: f.e.text });
      saveTpl(); toast(`Сохранено в шаблоны раздела «${SECTIONS.find(s => s.k === f.k).ru}»`);
      break;
    }
    case 'combo': {
      e.preventDefault();
      const bind = b.dataset.bindTo;
      popMenu(b, COMBO_LISTS[b.dataset.list].map(v => ({ label: v, fn: () => { setPath(m, bind, v); change({ sync: true }); } })));
      break;
    }
    case 'multi': {
      e.preventDefault();
      const p = $('#pop');
      if (!p.hidden && p._from === b) { p.hidden = true; break; }
      if (b.dataset.list === 'senses') popSenses(b); else popChecks(b, b.dataset.bindTo, MULTI_LISTS[b.dataset.list]);
      p._from = b;
      break;
    }
    case 'attack': attackDialog(b.dataset.sec); break;
    case 'tagpick': e.preventDefault(); tagPicker(b); break;
    case 'prop-add': {
      const n = { id: uid(), name: '', text: '', mode: b.dataset.mode || 'passive' }; m.item.props.push(n); renderProps(); change();
      $(`.prop-item[data-pid="${n.id}"] input`).focus(); break;
    }
    case 'prop-del': { const id = b.closest('.prop-item').dataset.pid; m.item.props = m.item.props.filter(p => p.id !== id); renderProps(); change(); toast('Удалено. Ctrl+Z, чтобы вернуть.'); break; }
    case 'prop-dup': { const id = b.closest('.prop-item').dataset.pid; const i = m.item.props.findIndex(p => p.id === id); m.item.props.splice(i + 1, 0, { ...m.item.props[i], id: uid() }); renderProps(); change(); break; }
    case 'item-layout-reset': { if (m.art.src && artLocked()) break; const b0 = blankItem(); Object.assign(m.page, { width: b0.page.width, minH: b0.page.minH }); applyItemLayout(m); change({ sync: true }); break; }
    case 'sp-add': case 'sp-del': spellsClick(act, b); break;
    case 'skill': { const k = b.dataset.k; const v = ((m.skills[k] || 0) + 1) % 3; if (v) m.skills[k] = v; else delete m.skills[k]; change(); break; }
    case 'art-upload': if (artLocked()) break; $('#file-art').click(); break;
    case 'art-fit': if (artLocked()) break; if (m.art.src) { Object.assign(m.art, { zoom: coverZoom(m), x: 50, y: 50 }); change({ sync: true }); } break;
    case 'art-seed': m.art.seed = 1 + Math.floor(Math.random() * 999); change(); break;
    case 'art-del': if (artLocked()) break; Object.assign(m.art, { src: '', thumb: '' }); change({ sync: true }); break;
    case 'lore-add': m.lore.push({ id: uid(), style: m.lore.length ? 'h2' : 'h1', title: '', text: '' }); renderLore(); change(); $$('#lore-list input').at(-1)?.focus(); break;
    case 'lore-del': { const id = b.closest('.lore-item').dataset.id; m.lore = m.lore.filter(l => l.id !== id); renderLore(); change(); break; }
    case 'layout-reset': {
      const b0 = blankMonster();
      if (m.layout.mode === 'spread') Object.assign(m.spread, { art: b0.spread.art, lore: b0.spread.lore, block: b0.spread.block });
      else Object.assign(m.page, { art: b0.page.art, lore: b0.page.lore, block: b0.page.block, minH: b0.page.minH });
      change({ sync: true }); break;
    }
  }
}

/* ---- перетаскивание в списках ---- */
let drag = null;
function initDnd() {
  const ed = $('#editor');
  ed.addEventListener('mousedown', e => { const h = e.target.closest('.drag'); if (h) h.closest('.dnd-item').draggable = true; });
  document.addEventListener('mouseup', () => { if (!drag) $$('.dnd-item[draggable="true"]').forEach(x => x.draggable = false); });
  ed.addEventListener('dragstart', e => {
    const it = e.target.closest?.('.dnd-item'); if (!it || !it.draggable) return;
    drag = { el: it, group: it.parentElement.dataset.dnd }; it.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'mf');
  });
  ed.addEventListener('dragover', e => {
    if (!drag) return;
    let list = e.target.closest(`[data-dnd="${drag.group}"]`);
    if (!list && drag.group === 'ent') { const box = e.target.closest('[data-secbox]'); if (box) list = $('[data-dnd="ent"]', box); }
    if (!list) return;
    e.preventDefault();
    const after = [...list.children].filter(c => c !== drag.el).find(c => { const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
    if (after) { if (drag.el.nextSibling !== after) list.insertBefore(drag.el, after); } else if (list.lastElementChild !== drag.el) list.appendChild(drag.el);
  });
  ed.addEventListener('drop', e => { if (drag) e.preventDefault(); });
  ed.addEventListener('dragend', () => {
    if (!drag) return; const { el, group } = drag; drag = null;
    el.draggable = false; el.classList.remove('dragging');
    const m = S.cur;
    if (group === 'ent') {
      const all = {}; for (const k in m.sections) m.sections[k].forEach(x => all[x.id] = x);
      $$('[data-dnd="ent"]').forEach(l => { m.sections[l.dataset.list] = $$('.ent', l).map(c => all[c.dataset.id]).filter(Boolean); });
      SECTIONS.forEach(s => renderEnts(s.k));
    } else if (group === 'lore') {
      const map = Object.fromEntries(m.lore.map(l => [l.id, l])); m.lore = $$('#lore-list .lore-item').map(c => map[c.dataset.id]);
    } else if (group === 'prop') {
      const map = Object.fromEntries(m.item.props.map(p => [p.id, p])); m.item.props = $$('#prop-list .prop-item').map(c => map[c.dataset.pid]);
    } else if (group === 'order') {
      m.layout.order = $$('#ord-list .ord').map(c => c.dataset.k);
    }
    change();
  });
}

/* ---- всплывающее меню ---- */
function popMenu(anchor, items) {
  const p = $('#pop'); p.classList.remove('pk');
  if (!items.length) { toast('Шаблонов для этого раздела нет'); return; }
  p.innerHTML = items.map((it, i) => it.title ? `<div class="pop-title">${esc(it.title)}</div>` : `<button data-i="${i}"${it.cls ? ` class="${it.cls}"` : ''}>${esc(it.label)}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button>`).join('');
  p.hidden = false;
  const r = anchor.getBoundingClientRect();
  p.style.left = Math.min(r.left, innerWidth - p.offsetWidth - 10) + 'px';
  p.style.top = Math.min(r.bottom + 4, innerHeight - p.offsetHeight - 10) + 'px';
  p.onclick = e => { const b = e.target.closest('button'); if (!b) return; p.hidden = true; items[+b.dataset.i].fn(); };
  setTimeout(() => document.addEventListener('mousedown', function off(ev) { if (!p.contains(ev.target)) { p.hidden = true; document.removeEventListener('mousedown', off); } }), 0);
}

/* ---- модалка ---- */
function modal(title, body, okLabel, onOk, onRender) {
  const md = $('#modal');
  md.innerHTML = `<div class="mbox"><h3>${title}</h3><div class="mbody">${body}</div><div class="mfoot"><button data-m="cancel">Отмена</button><button class="primary" data-m="ok">${okLabel}</button></div></div>`;
  md.hidden = false;
  const close = () => { md.hidden = true; md.innerHTML = ''; document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); if (e.key === 'Enter' && e.ctrlKey) { onOk(md); close(); } };
  document.addEventListener('keydown', key);
  md.onclick = e => { if (e.target === md || e.target.dataset.m === 'cancel') close(); if (e.target.dataset.m === 'ok') { if (onOk(md) !== false) close(); } };
  onRender && onRender(md);
}

function attackDialog(sec) {
  const m = S.cur;
  const abOpts = (cur, none) => (none ? opt('', '— без мод.', cur) : '') + ABIL.map(a => opt(ABIL_RU[a], ABIL_RU[a], cur)).join('');
  const xRow = (dice = '', type = 'некротического урона', ab = '') => `<div class="xrow">
      <input data-x="dice" value="${esc(dice)}" placeholder="2d6">
      <select data-x="type">${DMG_TYPES.map(d => opt(d, d, type)).join('')}</select>
      <select data-x="ab" title="Прибавить модификатор характеристики к этому урону">${abOpts(ab, true)}</select>
      <button type="button" data-x-del title="Убрать этот источник">✕</button></div>`;
  const body = `<div class="grid">
    <label class="fld wide"><span>Название</span><input id="a-name" value="Удар"></label>
    <label class="fld s3"><span>Вид</span><select id="a-kind"><option value="melee">Рукопашная</option><option value="ranged">Дальнобойная</option><option value="both">Рукопашная или дальнобойная</option></select></label>
    <label class="fld s3"><span>Источник</span><select id="a-src"><option value="оружием">оружием</option><option value="заклинанием">заклинанием</option></select></label>
    <label class="fld s2"><span>Характеристика</span><select id="a-ab">${abOpts('СИЛ')}</select></label>
    <label class="fld s2"><span>Досягаемость, фт.</span><input id="a-reach" value="5"></label>
    <label class="fld s2"><span>Дальность, фт.</span><input id="a-range" value="80/320"></label>
    <label class="fld wide"><span>Цель</span><input id="a-target" value="одна цель"></label>
    <div class="sub-h">Основной урон</div>
    <label class="fld s2"><span>Кости урона</span><input id="a-dice" value="1d8"></label>
    <label class="fld s4"><span>Тип урона</span><select id="a-type">${DMG_TYPES.map(d => opt(d, d)).join('')}</select></label>
    <label class="chk"><input type="checkbox" id="a-addmod" checked> Прибавлять модификатор характеристики к урону</label>
    <div class="sub-h">Модификаторы атаки</div>
    <label class="fld s3"><span>Бонус к попаданию (магическое оружие и т.п.)</span><input id="a-hit" type="number" value="0" step="1"></label>
    <label class="fld s3"><span>Бонус к основному урону</span><input id="a-dmgb" type="number" value="0" step="1"></label>
    <div class="sub-h">Дополнительный урон <small>сколько угодно источников</small></div>
    <div class="xlist" id="a-xlist"></div>
    <div class="fld wide"><button type="button" id="a-xadd">+ Источник доп. урона</button></div>
    <label class="fld wide"><span>Дополнительный эффект (необязательно)</span><input id="a-extra" placeholder="Цель должна преуспеть в спасброске Силы Сл {сл:сил}, иначе сбивается с ног."></label>
  </div><div class="mprev" id="a-prev"></div>`;
  const num = n => n ? (n > 0 ? '+' + n : String(n)) : '';
  const joinRu = arr => arr.length < 2 ? arr.join('') : arr.slice(0, -1).join(', ') + ' и ' + arr.at(-1);
  const build = md => {
    const v = id => $('#' + id, md).value.trim();
    const kind = v('a-kind'), ab = v('a-ab');
    const hit = parseInt(v('a-hit')) || 0, dmgB = parseInt(v('a-dmgb')) || 0;
    const reach = kind === 'melee' ? `досягаемость ${v('a-reach')} фт.` : kind === 'ranged' ? `дальнобойность ${v('a-range')} фт.` : `досягаемость ${v('a-reach')} фт. или дальнобойность ${v('a-range')} фт.`;
    const dice = v('a-dice').replace(/\s/g, '') || '1d4';
    const dmg = `{${dice}${$('#a-addmod', md).checked ? '+' + ab : ''}${num(dmgB)}} ${v('a-type')}`;
    const extras = $$('.xrow', md).map(r => {
      const d = $('[data-x="dice"]', r).value.replace(/\s/g, ''); if (!d) return '';
      const xa = $('[data-x="ab"]', r).value;
      return `{${d}${xa ? '+' + xa : ''}} ${$('[data-x="type"]', r).value}`;
    }).filter(Boolean);
    const extra = extras.length ? ` плюс ${joinRu(extras)}` : '';
    const tail = v('a-extra') ? ' ' + v('a-extra') : '';
    const atk = `{атака:${ab}${num(hit)}}`;
    let text;
    if (m.edition === '2024') {
      const k24 = { melee: 'Бросок рукопашной атаки', ranged: 'Бросок дальнобойной атаки', both: 'Бросок рукопашной или дальнобойной атаки' }[kind];
      text = `*${k24}:* ${atk}, ${reach} *Попадание:* ${dmg}${extra}.${tail}`;
    } else {
      const k14 = { melee: 'Рукопашная', ranged: 'Дальнобойная', both: 'Рукопашная или дальнобойная' }[kind];
      text = `*${k14} атака ${v('a-src')}:* ${atk} к попаданию, ${reach}, ${v('a-target')}. *Попадание:* ${dmg}${extra}.${tail}`;
    }
    return { name: v('a-name'), text };
  };
  modal('⚔ Конструктор атаки', body, 'Добавить', md => {
    const r = build(md); m.sections[sec].push(ent(r.name, r.text)); $(`[data-secbox="${sec}"]`).open = true; renderEnts(sec); change();
  }, md => {
    const upd = () => { const r = build(md); $('#a-prev', md).innerHTML = entryHtml({ id: 'x', ...r }, { m, c: calc(m) }, sec); };
    $('#a-xadd', md).onclick = () => { $('#a-xlist', md).insertAdjacentHTML('beforeend', xRow()); $$('.xrow [data-x="dice"]', md).at(-1).focus(); upd(); };
    $('#a-xlist', md).onclick = e => { const b = e.target.closest('[data-x-del]'); if (b) { b.closest('.xrow').outerHTML = ''; upd(); } };
    md.addEventListener('input', upd); md.addEventListener('change', upd); upd(); $('#a-name', md).select();
  });
}

/* ================= НАСТРОЙКИ: ШАБЛОНЫ ================= */
function mergeTemplates(src) {
  let n = 0;
  for (const s of SECTIONS) {
    for (const t of (src?.[s.k] || [])) {
      if (!t || (!t.name && !t.text)) continue;
      if (S.tpl[s.k].some(x => x.name === t.name && x.text === t.text)) continue;
      S.tpl[s.k].push({ id: uid(), name: String(t.name || ''), text: String(t.text || '') }); n++;
    }
  }
  saveTpl(); return n;
}

const SET_ICO = {
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  update: '<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18.5 3v4.2h-4.2M5.5 21v-4.2h4.2"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
};
const setIco = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${SET_ICO[k]}</svg>`;
/* текст стандартного шаблона для чтения: курсив *…* и подсвеченные вставки {…} */
const tplPreview = s => esc(s).replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/\{[^{}]+\}/g, x => `<span class="tok">${x}</span>`);

function updPanel() {
  const where = { desktop: 'программа для Windows', sw: 'сайт (работает и без интернета)', file: 'копия, открытая с диска' }[UPD.mode];
  const how = {
    desktop: 'Программа сама проверяет обновления каждые 30 минут и скачивает их в фоне.',
    sw: 'Сайт сам проверяет обновления каждые 20 минут и при возвращении на вкладку.',
    file: 'Копия с диска раз в час сверяет свою версию с сайтом.',
  }[UPD.mode];
  return `<div class="set-title" style="--c:#38d6ae"><i class="ico">${setIco('update')}</i>Обновления</div>
    <div class="upd-info">
      <div><span>Установлена версия</span><b>${esc(APP_VERSION)}</b></div>
      <div><span>Где работает</span><b>${where}</b></div>
    </div>
    <p class="note">${how} Кнопка ниже проверяет сразу.</p>
    <div class="ent-actions"><button class="primary upd-chk" data-s="updchk"><i class="bi">${setIco('update')}</i>Проверить обновления</button></div>
    <div class="upd-res" id="upd-res" hidden></div>`;
}

function openSettings(tab = 'actions') {
  const md = $('#modal'); let cur = tab;
  let ed = S.cur?.edition === '2024' ? '2024' : '2014';
  const secName = k => SECTIONS.find(s => s.k === k).ru;
  const hasMine = t => (S.tpl[cur] || []).some(x => x.name.trim() === t.name.trim() && x.text.trim() === t.text.trim());
  const stdCard = (t, i) => {
    const have = hasMine(t);
    return `<div class="ent tpl-std" data-si="${i}">
    <div class="ent-top"><b class="tpl-n">${esc(t.name)}</b>
      ${have ? `<span class="tpl-have" title="Такой шаблон уже есть в разделе «Мои»"><i class="bi">${setIco('check')}</i>Есть в моих</span>`
        : `<button data-s="copy" class="tpl-copy" title="Скопировать в «Мои», чтобы изменить"><i class="bi">${setIco('copy')}</i>В мои</button>`}</div>
    <div class="tpl-text">${tplPreview(t.text)}</div></div>`;
  };
  const stdList = () => (BUILTIN_TPL[cur] || []).map(t => builtinTpl(t, ed));
  const tplCard = (t, i, arr) => `<div class="ent" data-tid="${t.id}">
    <div class="ent-top"><input data-tf="name" value="${esc(t.name)}" placeholder="Название, например: Мультиатака">
      <button data-s="up" title="Выше" ${i === 0 ? 'disabled' : ''}>↑</button>
      <button data-s="down" title="Ниже" ${i === arr.length - 1 ? 'disabled' : ''}>↓</button>
      <button data-s="del" title="Удалить шаблон">✕</button></div>
    <textarea data-tf="text" rows="2" placeholder="Текст способности. Можно использовать {атака:сил}, {2d6+сил}, {сл:тел}, {имя}">${esc(t.text)}</textarea></div>`;
  const tplPanel = () => {
    const list = S.tpl[cur] || [], std = stdList();
    return `<div class="set-title" style="--c:${CARD_META[cur].c}"><i class="ico">${svgIco(cur)}</i>${secName(cur)}</div>
          <p class="note">Шаблоны общие для всех существ. В редакторе их вставляет кнопка «Шаблоны ▾» в этом разделе, а ☆ у любой способности сохраняет её в «Мои».</p>
          <div class="tpl-grp">
            <div class="tpl-gh"><span>Мои</span><em>${list.length}</em></div>
            <div class="tpl-list">${list.map(tplCard).join('') || '<div class="tpl-empty">Своих шаблонов в этом разделе пока нет. Создайте новый или скопируйте стандартный.</div>'}</div>
            <div class="ent-actions"><button class="primary" data-s="add">+ Новый шаблон</button></div>
          </div>
          <div class="tpl-grp">
            <div class="tpl-gh"><span>Стандартные</span><em>${std.length}</em>
              <i class="tpl-lock" title="Стандартные шаблоны нельзя изменить или удалить">${setIco('lock')}</i>
              <span class="seg mini tpl-ed" title="Текст по правилам редакции">${['2014', '2024'].map(v => `<button data-sed="${v}" class="${v === ed ? 'on' : ''}">5e ${v}</button>`).join('')}</span></div>
            <p class="note">Частые способности из бестиария SRD. Они только для чтения: нажмите «В мои», чтобы получить копию и изменить её.</p>
            <div class="tpl-list">${std.map(stdCard).join('') || '<div class="tpl-empty">Для этого раздела стандартных шаблонов нет.</div>'}</div>
          </div>`;
  };
  const draw = () => {
    const keepScroll = $('.set-main', md)?.scrollTop || 0;
    md.innerHTML = `<div class="mbox settings">
      <h3><span>⚙ Настройки</span><button class="x" data-s="close" title="Закрыть">✕</button></h3>
      <div class="set-body">
        <nav class="set-nav">
          <div class="set-cap">Шаблоны способностей</div>
          ${SECTIONS.map(s => `<button data-tab="${s.k}" class="${s.k === cur ? 'on' : ''}" style="--c:${CARD_META[s.k].c}"><i class="ico">${svgIco(s.k)}</i><span>${s.ru}</span><em>${S.tpl[s.k].length || ''}</em></button>`).join('')}
          <div class="set-cap" style="margin-top:14px">Оформление</div>
          <button data-tab="dmg" class="${cur === 'dmg' ? 'on' : ''}" style="--c:#e8590c"><i class="ico">${dmgIcon('fire', '#e8590c')}</i><span>Цвета урона</span></button>
          <button data-s="tags" style="--c:#38d6ae"><i class="ico" style="font-style:normal">🏷</i><span>Теги и значки</span></button>
          <div class="set-cap" style="margin-top:14px">Программа</div>
          <button data-tab="upd" class="${cur === 'upd' ? 'on' : ''}" style="--c:#38d6ae"><i class="ico">${setIco('update')}</i><span>Обновления</span></button>
          <div class="set-cap" style="margin-top:14px">Перенос шаблонов</div>
          <button data-s="exp">⭳ Экспорт в файл</button>
          <button data-s="imp">⭱ Импорт из файла</button>
        </nav>
        <div class="set-main">${cur === 'dmg' ? dmgPanel() : cur === 'upd' ? updPanel() : tplPanel()}</div>
      </div>
      <div class="mfoot"><span class="note" style="margin-right:auto">Изменения сохраняются сразу.</span><button class="primary" data-s="close">Готово</button></div></div>`;
    $$('textarea', md).forEach(autosize);
    return keepScroll;
  };
  const redraw = () => { const y = draw(); const sm = $('.set-main', md); if (sm) sm.scrollTop = y; };
  const close = () => { md.hidden = true; md.innerHTML = ''; md.oninput = md.onclick = null; document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  md.hidden = false; draw();

  md.oninput = e => {
    const t = e.target;
    if (t.dataset.dc) { DMG_CUSTOM[t.dataset.dc] = t.value; saveDmgColors(); const row = t.closest('.dmg-row'); if (row) { $('.dmg-sample', row).innerHTML = dmgSample(t.dataset.dc); } renderPreview(); return; }
    if (t.dataset.dt) { S.cur.layout[t.dataset.dt] = t.checked; change({ sync: true }); return; }
    if (!t.dataset.tf) return;
    const item = S.tpl[cur].find(x => x.id === t.closest('[data-tid]').dataset.tid);
    item[t.dataset.tf] = t.value; saveTpl();
    if (t.tagName === 'TEXTAREA') autosize(t);
    const em = $(`[data-tab="${cur}"] em`, md); if (em) em.textContent = S.tpl[cur].length || '';
  };
  md.onclick = e => {
    if (e.target === md) return close();
    const tb = e.target.closest('[data-tab]'); if (tb) { cur = tb.dataset.tab; draw(); return; }
    const se = e.target.closest('[data-sed]'); if (se) { ed = se.dataset.sed; redraw(); return; }
    const b = e.target.closest('[data-s]'); if (!b) return;
    const list = S.tpl[cur] || [], card = b.closest('[data-tid]'), i = card ? list.findIndex(x => x.id === card.dataset.tid) : -1;
    switch (b.dataset.s) {
      case 'close': close(); break;
      case 'tags': close(); openTagManager(); break;
      case 'dreset': delete DMG_CUSTOM[b.dataset.k]; saveDmgColors(); renderPreview(); draw(); break;
      case 'dreset-all': DMG_CUSTOM = {}; saveDmgColors(); renderPreview(); draw(); break;
      case 'copy': {
        const t = stdList()[+b.closest('[data-si]').dataset.si]; if (!t) break;
        list.push({ id: uid(), name: t.name, text: t.text }); saveTpl(); redraw();
        toast(`«${t.name}» скопирован в «Мои». Теперь его можно изменить.`); break;
      }
      case 'updchk': runUpdateCheck(b); break;
      case 'add': list.push({ id: uid(), name: '', text: '' }); saveTpl(); draw(); $$('.tpl-list input', md).at(-1).focus(); break;
      case 'del': if (confirm(`Удалить шаблон «${list[i].name || 'без названия'}»?`)) { list.splice(i, 1); saveTpl(); draw(); } break;
      case 'up': if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; saveTpl(); draw(); } break;
      case 'down': if (i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; saveTpl(); draw(); } break;
      case 'exp': download(new Blob([JSON.stringify({ app: 'monster-forge', templates: S.tpl }, null, 1)], { type: 'application/json' }), 'шаблоны-способностей.json'); break;
      case 'imp': {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
        inp.onchange = async () => {
          try {
            const d = JSON.parse(await inp.files[0].text());
            if (!d?.templates) { toast('В файле нет шаблонов'); return; }
            const n = mergeTemplates(d.templates); draw(); toast(`Добавлено шаблонов: ${n}`);
          } catch { toast('Не удалось прочитать файл'); }
        };
        inp.click(); break;
      }
    }
  };
}

/* ---------- проверка обновлений по кнопке ---------- */
async function runUpdateCheck(btn) {
  const res = $('#upd-res');
  btn.disabled = true;
  res.hidden = false; res.className = 'upd-res'; res.innerHTML = '<span class="upd-spin"></span><div><b>Проверяю…</b></div>';
  let r;
  try { r = await checkUpdatesNow(); } catch { r = { state: 'error' }; }
  if (!res.isConnected) return;
  btn.disabled = false;
  renderUpdRes(res, r);
  // новая версия ещё скачивается: как только будет готова, показываем кнопку прямо здесь
  if (r.state === 'downloading') {
    const onBar = () => {
      if (!res.isConnected) { document.removeEventListener('mf:upd-bar', onBar); return; }
      document.removeEventListener('mf:upd-bar', onBar);
      renderUpdRes(res, { state: 'available', version: UPD.barVersion || r.version, notes: UPD.barNotes || r.notes });
    };
    document.addEventListener('mf:upd-bar', onBar);
  }
}
function renderUpdRes(res, r) {
  const v = r.version ? ' ' + esc(r.version) : '';
  const notes = (r.notes || []).slice(0, 6).map(n => `<li>${esc(n)}</li>`).join('');
  const btns = r.state === 'available' ? (UPD.buttons || []) : [];
  const msg = {
    available: ['ok', `Доступна новая версия${v}.`, btns.length ? '' : 'Нажмите кнопку обновления в полосе внизу окна.'],
    downloading: ['ok', `Найдена новая версия${v}.`, UPD.mode === 'desktop' ? 'Она скачивается в фоне. Когда загрузится, здесь появится кнопка «Обновить и перезапустить».' : 'Она загружается в фоне. Когда загрузится, здесь появится кнопка «Обновить».'],
    manual: ['ok', `На сайте есть версия${v}.`, 'Скачайте новый установщик со страницы выпусков на GitHub.'],
    latest: ['latest', `У вас последняя версия${v}.`, 'Обновлений нет.'],
    offline: ['bad', 'Не удалось проверить.', 'Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.'],
    error: ['bad', 'Не удалось проверить.', 'Попробуйте ещё раз чуть позже.'],
  }[r.state] || ['bad', 'Не удалось проверить.', ''];
  res.className = 'upd-res ' + msg[0];
  res.innerHTML = (r.state === 'downloading' ? '<span class="upd-spin"></span>' : `<i class="bi">${setIco(msg[0] === 'bad' ? 'alert' : msg[0] === 'ok' ? 'update' : 'check')}</i>`) +
    `<div><b>${msg[1]}</b>${msg[2] ? `<span>${msg[2]}</span>` : ''}` +
    (notes && msg[0] === 'ok' ? `<ul>${notes}</ul>` : '') +
    (btns.length ? `<div class="upd-acts">${btns.map((b, i) => `<button class="${i === 0 ? 'primary' : ''}" data-ua="${i}" type="button">${esc(b.label)}</button>`).join('')}</div>` : '') +
    (r.state === 'manual' ? `<a href="${UPDATE.repo}/releases/latest" target="_blank" rel="noopener">Открыть страницу выпусков</a>` : '') + '</div>';
  res.onclick = e => { const b = e.target.closest('[data-ua]'); if (b) btns[+b.dataset.ua]?.fn(); };
}

/* ---------- цвета урона ---------- */
function loadDmgColors() { try { DMG_CUSTOM = JSON.parse(localStorage.getItem('mf.dmgColors') || '{}') || {}; } catch { DMG_CUSTOM = {}; } }
function saveDmgColors() { localStorage.setItem('mf.dmgColors', JSON.stringify(DMG_CUSTOM)); }
function dmgSample(k) {
  const d = DMG_DEFS.find(x => x.k === k), c = dmgColor(k);
  return `${dmgIcon(k, c)}<b style="color:${c}">${d.ru}</b>`;
}
function dmgPanel() {
  const L = S.cur.layout;
  return `<div class="set-title" style="--c:#e8590c"><i class="ico">${dmgIcon('fire', '#e8590c')}</i>Цвета и значки урона</div>
    <p class="note">Приложение находит урон в тексте статблока («7 (2к6) урона огнём», «некротического урона», строки сопротивлений и иммунитетов) и красит его по типу. Цвета общие для всех существ.</p>
    <div class="dmg-toggles">
      <label class="chk"><input type="checkbox" data-dt="dmgColor" ${L.dmgColor ? 'checked' : ''}> Цвет урона по типу у «${esc(S.cur.name)}»</label>
      <label class="chk"><input type="checkbox" data-dt="dmgIcons" ${L.dmgIcons ? 'checked' : ''}> Значки у урона у «${esc(S.cur.name)}»</label>
    </div>
    <div class="dmg-grid">${DMG_DEFS.map(d => `<div class="dmg-row">
        <input type="color" data-dc="${d.k}" value="${dmgColor(d.k)}">
        <span class="dmg-sample">${dmgSample(d.k)}</span>
        ${DMG_CUSTOM[d.k] ? `<button data-s="dreset" data-k="${d.k}" title="Вернуть стандартный цвет">↺</button>` : '<span></span>'}
      </div>`).join('')}</div>
    <div class="ent-actions"><button data-s="dreset-all">Вернуть все стандартные цвета</button></div>`;
}

/* ================= АРТ ================= */
function coverZoom(m) { const f = posOf(m, 'art'); return Math.round(100 * Math.max(1, (f.h / f.w) / (m.art.ar || 1))); }
const artLocked = () => { if (!S.cur?.art.locked) return false; toast('🔒 Арт закреплён. Откройте замок над левым верхним углом рамки арта'); return true; };
async function setArtFromFile(file) {
  if (artLocked()) return;
  try {
    const d = await processImageFile(file);
    const m = S.cur;
    const relayout = docKind(m) === 'item' && m.layout.mode !== 'spread' && itemLayoutUntouched(m);
    Object.assign(m.art, d); Object.assign(m.art, { zoom: coverZoom(m), x: 50, y: 50 });
    if (relayout) applyItemLayout(m);
    if (!m.page.showArt) m.page.showArt = true;
    change({ sync: true }); toast('Арт загружен');
  } catch (e) { console.error(e); toast('Не удалось прочитать картинку'); }
}

/* ================= ВЗАИМОДЕЙСТВИЕ С ПРЕВЬЮ ================= */
function initStage() {
  const st = $('#stage');
  const wrap = $('#stage-wrap');
  wrap.addEventListener('pointerdown', e => {
    const onEl = e.target.closest('[data-el],[data-artlock],button,input,a');
    if (!(e.button === 1 || (e.button === 0 && !onEl))) return;
    if (e.button === 0 && e.target !== wrap && e.target !== st && !e.target.closest('.spread-root,.pg-root,.blk-root,.spread')) return;
    const sx = e.clientX, sy = e.clientY, l0 = wrap.scrollLeft, t0 = wrap.scrollTop; let moved = false;
    if (e.button === 1) e.preventDefault();
    const mv = ev => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      moved = true; wrap.classList.add('panning');
      wrap.scrollLeft = l0 - (ev.clientX - sx); wrap.scrollTop = t0 - (ev.clientY - sy);
    };
    const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); wrap.classList.remove('panning'); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
  });
  wrap.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
  st.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (e.target.closest('[data-artlock]')) {
      e.preventDefault(); e.stopPropagation();
      S.cur.art.locked = !S.cur.art.locked; change({ sync: true });
      toast(S.cur.art.locked ? '🔒 Арт закреплён' : 'Арт откреплён'); return;
    }
    const el = e.target.closest('[data-el]');
    if (!el) { if (S.sel) { S.sel = null; markSel(); } return; }
    const key = el.dataset.el, m = S.cur, z = S.zoom, handle = e.target.closest('.h');
    let mode = handle ? (handle.classList.contains('h-rb') ? 'rb' : 'r') : (e.shiftKey && key === 'art' && m.art.src ? 'pan' : 'move');
    if (key === 'sbw' && mode === 'move') mode = 'none';
    if (key === 'art' && m.art.locked) mode = 'none';
    const orig = key === 'sbw' ? { w: m.layout.sbWidth } : { ...posOf(m, key) };
    const origArt = { x: m.art.x, y: m.art.y };
    const sx = e.clientX, sy = e.clientY, downTarget = e.target; let moved = false;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const img = el.querySelector('.art-img');
    const mv = ev => {
      const dx = (ev.clientX - sx) / z, dy = (ev.clientY - sy) / z;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      if (mode === 'none') return;
      moved = true;
      const sn = v => ev.altKey ? Math.round(v) : Math.round(v / 4) * 4;
      if (mode === 'move') {
        el.style.left = sn(orig.x + dx) + 'px'; el.style.top = sn(orig.y + dy) + 'px';
        if (key === 'art') { const lk = el.closest('.pg-anchor')?.querySelector('.art-lock'); if (lk) { const p = artLockPos(m, { x: sn(orig.x + dx), y: sn(orig.y + dy) }); lk.style.left = p.x + 'px'; lk.style.top = p.y + 'px'; } }
      }
      else if (mode === 'r') { el.style.width = Math.max(key === 'block' || key === 'sbw' ? 260 : 120, sn(orig.w + dx)) + 'px'; }
      else if (mode === 'rb') { el.style.width = Math.max(60, sn(orig.w + dx)) + 'px'; el.style.height = Math.max(60, sn(orig.h + dy)) + 'px'; }
      else if (mode === 'pan' && img) { img.style.left = (origArt.x + dx / orig.w * 100) + '%'; img.style.top = (origArt.y + dy / orig.h * 100) + '%'; }
    };
    const up = ev => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up);
      if (!moved) {
        if (key !== 'sbw') { S.sel = key; markSel(); }
        const f = downTarget.closest('[data-focus]'); if (f) focusField(f.dataset.focus);
        return;
      }
      if (key === 'sbw') m.layout.sbWidth = parseInt(el.style.width);
      else if (mode === 'pan') { m.art.x = Math.round(parseFloat(img.style.left) * 10) / 10; m.art.y = Math.round(parseFloat(img.style.top) * 10) / 10; }
      else {
        const p = posOf(m, key);
        p.x = parseInt(el.style.left); p.y = parseInt(el.style.top); p.w = parseInt(el.style.width);
        if (key === 'art') p.h = parseInt(el.style.height);
      }
      S.sel = key === 'sbw' ? null : key;
      change({ sync: true });
    };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
  });
  $('#stage-wrap').addEventListener('wheel', e => {
    if (e.ctrlKey) { e.preventDefault(); zoomAt(S.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX, e.clientY); return; }
    const art = e.target.closest('[data-el="art"]');
    if (art && S.sel === 'art' && S.cur.art.src && !S.cur.art.locked) {
      e.preventDefault(); S.cur.art.zoom = Math.round(clamp(S.cur.art.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06), 10, 800));
      change({ sync: true });
    }
  }, { passive: false });
}

/* ================= БИБЛИОТЕКА ================= */
/* renderLib и всё про папки: js/library.js */
function loadMonster(m) {
  if (S.cur && S.cur.id !== m.id) saveNow();
  applyEdition(m); S.cur = m; S.sel = null; S.hist = [snap(m)]; S.fut = [];
  S.kind = docKind(m); localStorage.setItem('mf.kind', S.kind);
  localStorage.setItem(S.kind === 'item' ? 'mf.lastItem' : 'mf.last', m.id);
  if (S.railKind !== S.kind) { S.railKind = S.kind; buildRail(); }
  buildForm(); renderPreview(); renderLib();
}
/* последний открытый документ нужного вида (существо / предмет) */
function pickOfKind(k) {
  const last = localStorage.getItem(k === 'item' ? 'mf.lastItem' : 'mf.last');
  const pool = S.lib.filter(m => docKind(m) === k);
  return pool.find(m => m.id === last) || pool.sort((a, b) => b.updated - a.updated)[0] || null;
}
function newOfKind(k, sample) {
  const m = k === 'item' ? (sample ? sampleItem() : blankItem()) : blankMonster();
  if (S.cur) { m.layout.theme = S.cur.layout.theme; }
  applyEdition(m);
  return m;
}
function switchKind(k) {
  if (S.kind === k && S.cur && docKind(S.cur) === k) return;
  S.q = ''; S.tag = ''; $('#lib-q').value = '';
  const m = pickOfKind(k);
  if (m) loadMonster(m); else addMonster(newOfKind(k, true));
  setTimeout(fitZoom, 40);
}
function addMonster(m, open = true) { S.lib.push(m); DB.put(m); if (open) loadMonster(m); else renderLib(); }

/* ================= ИМПОРТ / ЭКСПОРТ ================= */
async function importFiles(files) {
  for (const f of files) {
    try {
      if (/\.json$/i.test(f.name) || f.type === 'application/json') {
        const d = JSON.parse(await f.text());
        if (Array.isArray(d?.themes)) { const n0 = USER_THEMES.length; d.themes.forEach(adoptTheme); if (!d.library && !d.templates) { toast(`Добавлено тем: ${USER_THEMES.length - n0}`); continue; } }
        if (d?.templates) { const n = mergeTemplates(d.templates); if (!d.library) { toast(`Добавлено шаблонов: ${n}`); continue; } }
        if (d?.folders) mergeFolders(d.folders);
        if (d?.tagMeta) mergeTagMeta(d.tagMeta);
        const arr = Array.isArray(d?.library) ? d.library : Array.isArray(d) ? d : [d];
        let n = 0; for (const x of arr) { if (importOne(x, arr.length === 1)) n++; }
        if (arr.length > 1) { renderLib(); toast(`Импортировано существ: ${n}`); }
      } else if (/^image\//.test(f.type) || /\.(png|jpe?g|webp|gif)$/i.test(f.name)) {
        const d = f.type === 'image/png' || /\.png$/i.test(f.name) ? await readPngData(f) : null;
        if (d) importOne(d, true);
        else await setArtFromFile(f);
      } else toast('Неизвестный формат: ' + f.name);
    } catch (e) { console.error(e); toast('Не удалось импортировать ' + f.name); }
  }
}
function importOne(raw, open) {
  if (!raw || typeof raw !== 'object' || !raw.abilities) { toast('Это не файл существа'); return false; }
  if (raw._theme) adoptTheme(raw._theme);
  const { _theme, ...rawClean } = raw;
  let m = normalize(rawClean);
  const ex = S.lib.find(x => x.id === m.id);
  if (ex) {
    if (open && confirm(`«${m.name}» уже есть в библиотеке.\nОК — заменить его, Отмена — добавить как копию.`)) {
      m.updated = Date.now(); S.lib[S.lib.indexOf(ex)] = m; DB.put(m); if (open) loadMonster(m); toast('Существо обновлено'); return true;
    }
    m.id = uid(); m.name += ' (копия)';
  }
  m.updated = Date.now(); addMonster(m, open); if (open) toast(`Импортировано: ${m.name}`); return true;
}

const blockSuffix = m => isItem(m) ? ' — карточка' : ' — статблок';
async function exportPng(kind) {
  const m = S.cur; toast('Рисую картинку…', 8000);
  try {
    const { root, w, h, cleanup } = await buildExportDom(m, kind);
    const blob = await nodeToPng(root, w, h, S.scale); cleanup();
    const out = await embedPngData(blob, withTheme(m));
    download(out, `${safeName(m.name)}${kind === 'block' ? blockSuffix(m) : ''}.png`);
    toast('PNG сохранён в «Загрузки». Его можно импортировать обратно.');
  } catch (e) { console.error(e); toast('Ошибка экспорта: ' + e.message); }
}
async function exportPdf(kind) {
  const m = S.cur; toast('Собираю PDF…', 8000);
  try {
    const pdf = await makePdf(m, kind, Math.max(2, S.scale));
    download(pdf, `${safeName(m.name)}${kind === 'block' ? blockSuffix(m) : ''}.pdf`);
    toast('PDF сохранён в «Загрузки». Текст в нём можно выделять и копировать.');
  } catch (e) { console.error(e); toast('Ошибка экспорта PDF: ' + e.message); }
}

/* Печать на принтер через окно печати браузера */
async function doPrint(kind) {
  const m = S.cur, pr = $('#print-root');
  kind = kind || (m.layout.mode !== 'block' ? 'page' : 'block');
  pr.innerHTML = kind === 'page' ? pageRootHtml(m, false) : blockRootHtml(m, false);
  fitPages(pr, m);
  await Promise.all($$('img', pr).map(i => i.decode().catch(() => { })));
  const r = pr.firstElementChild.getBoundingClientRect();
  $('#print-page').textContent = `@page{size:${Math.ceil(r.width)}px ${Math.ceil(r.height) + 2}px;margin:0}`;
  // имя файла по умолчанию в «Сохранить как PDF» берётся из заголовка страницы
  const oldTitle = document.title;
  document.title = safeName(m.name) + (kind === 'block' ? blockSuffix(m) : '');
  const done = () => { document.title = oldTitle; pr.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  toast('В окне печати выберите принтер «Сохранить как PDF»', 6000);
  await new Promise(r => setTimeout(r, 150));
  window.print();
}
function handleExport(kind) {
  $('#menu-export').hidden = true; const m = S.cur;
  if (kind === 'png-page') exportPng('page');
  else if (kind === 'png-block') exportPng('block');
  else if (kind === 'json') download(new Blob([JSON.stringify(withTheme(m), null, 1)], { type: 'application/json' }), safeName(m.name) + '.json');
  else if (kind === 'pdf-page') exportPdf('page');
  else if (kind === 'pdf-block') exportPdf('block');
  else if (kind === 'print') doPrint();
  else if (kind === 'lib') download(new Blob([JSON.stringify({ app: 'monster-forge', library: S.lib, folders: S.folders, tagMeta: S.tagMeta, templates: S.tpl, themes: USER_THEMES })], { type: 'application/json' }), `библиотека-существ-${new Date().toISOString().slice(0, 10)}.json`);
}

/* ================= СТАРТ ================= */
async function init() {
  const st = document.createElement('style'); st.textContent = PREVIEW_CSS; document.head.appendChild(st);
  loadUserThemes(); refreshThemeCss(); fillThemeSelect(); loadDmgColors(); initSpellAutocomplete(); initLibrary();
  $('#btn-theme-edit').onclick = () => openThemeEditor();
  document.body.classList.add('ui-new'); localStorage.removeItem('mf.ui');

  try { await DB.open(); S.lib = ((await DB.all()) || []).map(normalize); }
  catch (e) { console.error(e); toast('Хранилище браузера недоступно: изменения не будут сохраняться!', 6000); }
  if (!S.lib.some(m => docKind(m) === 'monster')) { const s = sampleMonster(); S.lib.push(s); DB.put(s); }
  if (S.kind === 'item' && !pickOfKind('item')) { const s = sampleItem(); S.lib.push(s); DB.put(s); }
  if (!localStorage.getItem('mf.edition')) localStorage.setItem('mf.edition', pickOfKind('monster')?.edition === '2024' ? '2024' : '2014');
  loadMonster(pickOfKind(S.kind) || pickOfKind('monster'));
  setTimeout(fitZoom, 50);

  const ed = $('#editor');
  updateBadges(); spyRail();
  $('#kind-tabs').onclick = e => { const b = e.target.closest('[data-k]'); if (b) switchKind(b.dataset.k); };
  $('#rail').addEventListener('click', e => {
    const b = e.target.closest('.rail-btn'); if (!b) return;
    if (b.dataset.go) goCard(b.dataset.go, e.altKey);
    else {
      const open = b.dataset.rail === 'expand';
      $$('#editor details.card').forEach(d => { d.open = open; });
    }
  });
  $('#rail').addEventListener('dblclick', e => { const b = e.target.closest('[data-go]'); if (b) goCard(b.dataset.go, true); });
  ed.addEventListener('scroll', () => requestAnimationFrame(spyRail), { passive: true });
  ed.addEventListener('toggle', e => {
    const k = e.target.dataset?.nav; if (!k) return;
    S.open[k] = e.target.open; localStorage.setItem('mf.open', JSON.stringify(S.open));
    requestAnimationFrame(spyRail);
  }, true);
  ed.addEventListener('input', onInput);
  ed.addEventListener('click', onClick);
  initDnd(); initStage();

  // верхняя панель
  $('#seg-mode').onclick = e => { const v = e.target.dataset.v; if (!v) return; S.cur.layout.mode = v; S.sel = null; syncTop(); change(); setTimeout(fitZoom, 30); };
  $('#seg-ed').onclick = e => { const v = e.target.dataset.v; if (!v || v === getEdition()) return; setEdition(v); };
  $('#sel-theme').onchange = e => { S.cur.layout.theme = e.target.value; change(); };
  $('#z-in').onclick = () => zoomAt(S.zoom * 1.15);
  $('#z-out').onclick = () => zoomAt(S.zoom / 1.15);
  $('#z-fit').onclick = fitZoom;
  $('#btn-undo').onclick = undo; $('#btn-redo').onclick = redo;
  // меню экспорта живёт в body: верхняя панель прокручивается по горизонтали и обрезала бы его
  document.body.appendChild($('#menu-export'));
  const placeMenu = () => {
    const mm = $('#menu-export'), r = $('#btn-export').getBoundingClientRect();
    mm.style.top = Math.round(r.bottom + 6) + 'px';
    mm.style.right = Math.max(8, Math.round(innerWidth - r.right)) + 'px';
    mm.style.maxHeight = Math.max(200, innerHeight - r.bottom - 16) + 'px';
  };
  $('#btn-export').onclick = e => { e.stopPropagation(); const mm = $('#menu-export'); mm.hidden = !mm.hidden; if (!mm.hidden) placeMenu(); syncTop(); };
  window.addEventListener('resize', () => { if (!$('#menu-export').hidden) placeMenu(); });
  $('#menu-export').onclick = e => {
    const sc = e.target.closest('#seg-scale button'); if (sc) { S.scale = +sc.dataset.v; localStorage.setItem('mf.scale', S.scale); syncTop(); return; }
    const b = e.target.closest('[data-exp]'); if (b) handleExport(b.dataset.exp);
  };
  document.addEventListener('click', e => { if (!e.target.closest('.menu-wrap, #menu-export')) $('#menu-export').hidden = true; });
  $('#btn-import').onclick = () => $('#file-import').click();
  $('#btn-settings').onclick = () => openSettings();
  $('#file-import').onchange = e => { importFiles([...e.target.files]); e.target.value = ''; };
  $('#file-art').onchange = e => { if (e.target.files[0]) setArtFromFile(e.target.files[0]); e.target.value = ''; };

  // библиотека
  $('#lib-q').oninput = e => { S.q = e.target.value; renderLib(); };
  $('#lib-tags').onclick = e => {
    if (e.target.closest('[data-tagset]')) return openTagManager();
    const b = e.target.closest('[data-tag]'); if (!b) return;
    const t = b.dataset.tag; S.tag = S.tag === t ? '' : t; renderLib();
  };
  $('#lib-new').onclick = () => { addMonster(newOfKind(S.kind)); focusField('name'); $('[data-f="name"]').select(); };

  // файлы: перетаскивание и вставка
  let dragDepth = 0; const ov = $('#drop-ov');
  const hasFiles = e => !drag && [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', e => { if (hasFiles(e)) { dragDepth++; ov.hidden = false; } });
  window.addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; ov.hidden = true; } });
  window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth = 0; ov.hidden = true; importFiles([...e.dataTransfer.files]); });
  document.addEventListener('paste', e => {
    const it = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
    if (it) { e.preventDefault(); setArtFromFile(it.getAsFile()); }
  });

  // клавиатура
  document.addEventListener('keydown', e => {
    const inField = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    if (e.ctrlKey && e.code === 'KeyS') { e.preventDefault(); saveNow().then(() => toast('Сохранено')); return; }
    if (inField || !$('#modal').hidden) return;
    if (e.ctrlKey && e.code === 'KeyZ' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (e.ctrlKey && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) { e.preventDefault(); redo(); }
    else if (S.sel && posOf(S.cur, S.sel) && e.key.startsWith('Arrow') && !(S.sel === 'art' && S.cur.art.locked)) {
      e.preventDefault(); const d = e.shiftKey ? 10 : 1, p = posOf(S.cur, S.sel);
      if (e.key === 'ArrowLeft') p.x -= d; if (e.key === 'ArrowRight') p.x += d; if (e.key === 'ArrowUp') p.y -= d; if (e.key === 'ArrowDown') p.y += d;
      change();
    } else if (e.key === 'Escape') { S.sel = null; markSel(); }
  });
  window.addEventListener('beforeunload', () => saveNow());
  initUpdates();
}

// library.js подключается после app.js, поэтому стартуем, когда загружены все скрипты
document.addEventListener('DOMContentLoaded', init);
