/* Теги: контурные значки с выбранным цветом, список тегов, переименование и удаление,
   выбор тегов в редакторе. Мета в localStorage (mf.tagMeta): { "тег": { icon: "fire", color: "#e8590c" } }.
   Тег «существует», если он есть в мете или хотя бы у одного существа/предмета. */
'use strict';

const TI = {
  // существа
  skull: '<path d="M12 3a7 7 0 0 0-7 7c0 2.4 1.2 4.1 3 5.1V18h8v-2.9c1.8-1 3-2.7 3-5.1a7 7 0 0 0-7-7z"/><circle cx="9.3" cy="10.5" r="1.4"/><circle cx="14.7" cy="10.5" r="1.4"/><path d="M10 18v3M14 18v3"/>',
  ghost: '<path d="M6 20V10a6 6 0 0 1 12 0v10l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5z"/><circle cx="10" cy="11" r="1"/><circle cx="14" cy="11" r="1"/>',
  spider: '<circle cx="12" cy="13.5" r="3"/><circle cx="12" cy="8.5" r="1.8"/><path d="M9 12.5L4 9.5M9 14.5l-5 1M9.6 16L6 20.5M15 12.5l5-3M15 14.5l5 1M14.4 16l3.6 4.5"/>',
  paw: '<circle cx="6.5" cy="10" r="1.8"/><circle cx="10" cy="6" r="1.8"/><circle cx="14.5" cy="6" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M7.5 17.5c0-3 2.2-5.5 4.7-5.5s4.8 2.5 4.8 5.5c0 2-2.2 2.5-4.8 2.5s-4.7-.5-4.7-2.5z"/>',
  bat: '<path d="M2 9c3 0 5 1 6.5 3 .8-1 2-1.5 3.5-1.5s2.7.5 3.5 1.5C17 10 19 9 22 9c-1 2.5-1 5.5-1 8-2-1.5-4-1.5-5.5 0-1-1-2.2-1.5-3.5-1.5s-2.5.5-3.5 1.5C7 15.5 5 15.5 3 17c0-2.5 0-5.5-1-8z"/>',
  snake: '<path d="M4 18c3 3 7.5 1 7.5-2s-5.5-3-5.5-6.5S9 4 13 4c3.5 0 5.5 1.5 6.5 3.5"/><path d="M19.5 7.5l2-.5M19.5 7.5l.5 2"/>',
  eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  horns: '<path d="M4 4c0 5 3 7 5 7.5M20 4c0 5-3 7-5 7.5"/><path d="M7 11.5a5 5 0 0 0 10 0V18a5 5 0 0 1-10 0z"/><path d="M10 15h.01M14 15h.01"/>',
  heart: '<path d="M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z"/>',
  // стихии
  fire: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 .8 1.5 2 2 2 2 0-3 1-5 1-7z"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>',
  bolt: '<path d="M13.5 2L4.5 13.5h6.5L9.5 22l9-12h-6.5z"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  wave: '<path d="M2 10c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-3 5 0"/><path d="M2 16c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-3 5 0"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>',
  flask: '<path d="M9 3h6M10 3v5l-5 9.5A2 2 0 0 0 6.8 20h10.4a2 2 0 0 0 1.8-2.5L14 8V3"/><path d="M7.5 14h9"/>',
  // оружие и магия
  swords: '<path d="M4 3.5l12.5 12.5M20 3.5L7.5 16"/><path d="M13.5 18.5l5-5M5.5 13.5l5 5M17 17l3.5 3.5M7 17l-3.5 3.5"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/>',
  bow: '<path d="M6 3c7 2 13 8 15 15"/><path d="M6 3l15 15"/><path d="M3 21l8-8M3 21h4M3 21v-4"/>',
  axe: '<path d="M5 21L15.5 10.5"/><path d="M13 4.5c3.5-.5 7 3 6.5 6.5L16 12l-4-4z"/>',
  hammer: '<path d="M4 20l9-9"/><path d="M11.5 5.5l3-3 7 7-3 3z"/><path d="M13 7l4 4"/>',
  wand: '<path d="M4 20L15 9"/><path d="M15 3v3M18 6h3M17.5 4.5l2-2M19 10l1.5 1.5"/>',
  orb: '<circle cx="12" cy="10" r="6.5"/><path d="M7.5 21h9M9 16l-1.5 5M15 16l1.5 5"/><path d="M9.5 8.5A3 3 0 0 1 12 6.5"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8.5 7.5h7"/>',
  scroll: '<path d="M7 4h11a2 2 0 0 1 2 2v1h-4"/><path d="M16 7v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1h10v1a2 2 0 0 0 2 2"/><path d="M7 4a2 2 0 0 0-2 2v11M9 9h4M9 12h4"/>',
  // сокровища
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><path d="M5.5 21.5h13"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><path d="M12 9.5v5"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9.5 3L7.5 9 12 21l4.5-12-2-6"/>',
  key: '<circle cx="8" cy="8" r="4"/><path d="M11 11l9 9M16 16l2.5-2.5M18.5 18.5L21 16"/>',
  mask: '<path d="M4 5h16v6a8 8 0 0 1-16 0z"/><path d="M8 10h2M14 10h2M9 15c1.5 1 4.5 1 6 0"/>',
  chest: '<path d="M3 10a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v9H3z"/><path d="M3 12h18"/><path d="M10.5 11h3v3h-3z"/>',
  // места
  castle: '<path d="M3 21V9.5h3V6h3.5v3.5h5V6H18v3.5h3V21z"/><path d="M10 21v-4.5a2 2 0 0 1 4 0V21"/>',
  tree: '<path d="M12 3l6 8h-3l4 6H5l4-6H6z"/><path d="M12 17v4"/>',
  mountain: '<path d="M2.5 20l7-12 4 6 2.5-3.5 5.5 9.5z"/>',
  cave: '<path d="M3 20c0-8 4-14 9-14s9 6 9 14z"/><path d="M9 20c0-3 1.3-5 3-5s3 2 3 5"/>',
  tent: '<path d="M12 4L3 20h18z"/><path d="M12 4v16M9 20l3-6 3 6"/>',
  pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  // метки
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  flag: '<path d="M5 21V4M5 4h12l-2.5 4L17 12H5"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  d20: '<path d="M12 2.5l8.3 4.8v9.4L12 21.5l-8.3-4.8V7.3z"/><path d="M12 7.5l4.5 7.5h-9zM3.7 7.3L12 7.5l8.3-.2M7.5 15l-3.8 1.7M16.5 15l3.8 1.7M12 21.5V15"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v6M12 16.5v.01"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 16.5v.01"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
};
const TI_GROUPS = [
  ['Существа', 'skull ghost spider paw bat snake eye horns heart'],
  ['Стихии', 'fire snow bolt drop wave moon sun leaf flask'],
  ['Оружие и магия', 'swords shield bow axe hammer wand orb book scroll'],
  ['Сокровища', 'crown coin gem key mask chest'],
  ['Места', 'castle tree mountain cave tent pin'],
  ['Метки', 'star flag target d20 alert question check lock hourglass'],
];
const TAG_COLORS = ['#e2333d', '#ff7a45', '#f2b233', '#9fd356', '#38d6ae', '#4fb3d9', '#5b8def', '#a986d9', '#e86fb2', '#c9a46b', '#e9e4da', '#8d8a84'];
const TAG_DEFAULT_COLOR = '#c9c5bd';

function loadTagMeta() { try { return JSON.parse(localStorage.getItem('mf.tagMeta') || '{}') || {}; } catch { return {}; } }
function saveTagMeta() { localStorage.setItem('mf.tagMeta', JSON.stringify(S.tagMeta)); }
function mergeTagMeta(src) { if (!src || typeof src !== 'object') return; for (const t in src) if (!S.tagMeta[t]) S.tagMeta[t] = { icon: src[t]?.icon || '', color: src[t]?.color || '' }; saveTagMeta(); }
S.tagMeta = loadTagMeta();

const tagMeta = t => S.tagMeta[t] || {};
const tagIcon = t => tagMeta(t).icon || '';
/* значок: svg из набора (или текст, если это эмодзи из старой версии) */
function iconSvg(icon, color, cls = 'tg-svg') {
  if (!icon) return '';
  const c = color || TAG_DEFAULT_COLOR;
  if (TI[icon]) return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TI[icon]}</svg>`;
  return `<span class="${cls} tg-txt">${esc(icon)}</span>`;
}
const tagIconHtml = t => iconSvg(tagIcon(t), tagMeta(t).color);
function tagIconsHtml(tags) {
  const seen = new Set(); let h = '';
  for (const t of tags || []) { const k = tagIcon(t) + '|' + (tagMeta(t).color || ''); if (!tagIcon(t) || seen.has(k)) continue; seen.add(k); h += tagIconHtml(t); if (seen.size >= 4) break; }
  return h ? `<span class="li-tg">${h}</span>` : '';
}
function allTags() {
  const set = new Set(Object.keys(S.tagMeta));
  S.lib.forEach(m => (m.tags || []).forEach(t => set.add(t)));
  return [...set].sort((a, b) => a.localeCompare(b, 'ru'));
}
const tagCount = t => S.lib.filter(m => (m.tags || []).includes(t)).length;

function afterTagsChanged() { renderLib(); if (S.cur) { fillForm(); renderPreview(); } }
function renameTag(old, nw) {
  nw = nw.trim().replace(/,/g, ' ');
  if (!nw || nw === old) return false;
  for (const m of S.lib) {
    if (!(m.tags || []).includes(old)) continue;
    m.tags = [...new Set(m.tags.map(t => t === old ? nw : t))]; DB.put(m);
  }
  S.tagMeta[nw] = { ...(S.tagMeta[nw] || {}), ...(S.tagMeta[old] || {}) };
  delete S.tagMeta[old];
  if (S.tag === old) S.tag = nw;
  saveTagMeta(); afterTagsChanged(); return true;
}
function deleteTag(t) {
  const n = tagCount(t);
  if (!confirm(`Удалить тег «${t}»?` + (n ? `\nОн уберётся у ${n} шт. существ и предметов. Сами они останутся.` : ''))) return false;
  for (const m of S.lib) if ((m.tags || []).includes(t)) { m.tags = m.tags.filter(x => x !== t); DB.put(m); }
  delete S.tagMeta[t]; if (S.tag === t) S.tag = '';
  saveTagMeta(); afterTagsChanged(); return true;
}

/* ---- выбор значка и цвета ---- */
function iconPop(anchor, meta, onChange) {
  const p = $('#pop'); p.classList.add('pk', 'stk');
  let icon = meta.icon && TI[meta.icon] ? meta.icon : '', color = meta.color || TAG_COLORS[4];
  const draw = () => {
    const sc = p.querySelector('.pk-body')?.scrollTop || 0;
    p.innerHTML = `<div class="pk-head"><b>Значок тега</b><em>${icon ? iconSvg(icon, color, 'stk-prev') : ''}</em></div>
      <div class="stk-colors">${TAG_COLORS.map(c => `<button type="button" class="stk-c${c === color ? ' on' : ''}" data-c="${c}" style="--c:${c}" title="${c}"></button>`).join('')}
        <label class="stk-c own${TAG_COLORS.includes(color) ? '' : ' on'}" title="Свой цвет" style="--c:${color}"><input type="color" value="${color}"></label></div>
      <div class="pk-body">${TI_GROUPS.map(([g, list]) => `<div class="stk-g">${g}</div><div class="stk-grid">${list.split(' ').map(k => `<button type="button" class="stk${k === icon ? ' on' : ''}" data-i="${k}" title="${k}">${iconSvg(k, color, 'stk-svg')}</button>`).join('')}</div>`).join('')}</div>
      <div class="pk-foot"><button type="button" data-none>Без значка</button><button type="button" class="primary" data-close>Готово</button></div>`;
    p.querySelector('.pk-body').scrollTop = sc;
  };
  draw(); p.hidden = false;
  const r = anchor.getBoundingClientRect();
  p.style.left = Math.max(10, Math.min(r.left, innerWidth - p.offsetWidth - 10)) + 'px';
  p.style.top = Math.max(10, Math.min(r.bottom + 6, innerHeight - p.offsetHeight - 10)) + 'px';
  const emit = () => onChange({ icon, color: icon ? color : '' });
  const close = () => { p.hidden = true; p.classList.remove('pk', 'stk'); document.removeEventListener('mousedown', off, true); p.onclick = p.oninput = null; };
  const off = ev => { if (!p.contains(ev.target) && ev.target !== anchor) close(); };
  setTimeout(() => document.addEventListener('mousedown', off, true), 0);
  p.oninput = e => { if (e.target.type === 'color') { color = e.target.value; if (icon) emit(); draw(); } };
  p.onclick = e => {
    const ic = e.target.closest('[data-i]'), cl = e.target.closest('[data-c]');
    if (ic) { icon = ic.dataset.i; emit(); draw(); }
    else if (cl) { color = cl.dataset.c; if (icon) emit(); draw(); }
    else if (e.target.closest('[data-none]')) { icon = ''; emit(); close(); }
    else if (e.target.closest('[data-close]')) close();
  };
}

/* ---- окно «Теги» ---- */
function openTagManager() {
  const md = $('#modal');
  const draw = () => {
    const tags = allTags();
    md.innerHTML = `<div class="mbox tagman">
      <h3><span>🏷 Теги</span><button class="x" data-t="close" title="Закрыть">✕</button></h3>
      <div class="mbody">
        <p class="note">Значок и его цвет показываются у тега в библиотеке и у существ и предметов в списке. Изменения сохраняются сразу.</p>
        <div class="tm-add"><input id="tm-new" maxlength="40" placeholder="Новый тег, например: нежить"><button class="primary" data-t="add">Добавить</button></div>
        <div class="tm-list">${tags.map(t => `<div class="tm-row" data-tag="${esc(t)}">
            <button type="button" class="tm-ico${tagIcon(t) ? '' : ' empty'}" data-t="ico" title="Выбрать значок и цвет">${tagIcon(t) ? tagIconHtml(t) : '＋'}</button>
            <input class="tm-name" value="${esc(t)}" maxlength="40" title="Переименовать: у всех существ тег поменяется тоже">
            <em>${tagCount(t) ? tagCount(t) + ' шт.' : 'не используется'}</em>
            <button type="button" class="tm-del" data-t="del" title="Удалить тег">✕</button></div>`).join('') || '<div class="tpl-empty">Тегов пока нет. Добавьте первый.</div>'}</div>
      </div>
      <div class="mfoot"><button class="primary" data-t="close">Готово</button></div></div>`;
  };
  const close = () => { md.hidden = true; md.innerHTML = ''; md.onclick = md.onkeydown = md.onchange = null; document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape' && $('#pop').hidden) close(); };
  document.addEventListener('keydown', key);
  md.hidden = false; draw();
  // курсор сразу в поле нового тега: можно печатать без клика
  const focusNew = () => { const i = $('#tm-new', md); if (i && !md.hidden && document.activeElement?.closest?.('.tm-row') == null) i.focus(); };
  focusNew(); setTimeout(focusNew, 30); setTimeout(focusNew, 150);
  const add = () => {
    const inp = $('#tm-new', md), v = inp.value.trim().replace(/,/g, ' ');
    if (!v) return inp.focus();
    if (!allTags().includes(v)) { S.tagMeta[v] = { icon: '', color: '' }; saveTagMeta(); renderLib(); }
    draw(); $('#tm-new', md).focus();
  };
  md.onkeydown = e => {
    if (e.key === 'Enter' && e.target.id === 'tm-new') add();
    if (e.key === 'Enter' && e.target.classList.contains('tm-name')) e.target.blur();
  };
  md.onchange = e => {
    if (!e.target.classList.contains('tm-name')) return;
    const old = e.target.closest('.tm-row').dataset.tag, v = e.target.value.trim();
    if (v && v !== old && allTags().includes(v) && !confirm(`Тег «${v}» уже есть. Объединить «${old}» с ним?`)) { e.target.value = old; return; }
    renameTag(old, v); draw();
  };
  md.onclick = e => {
    if (e.target === md) return close();
    const b = e.target.closest('[data-t]'); if (!b) return;
    const row = b.closest('.tm-row'), t = row?.dataset.tag;
    switch (b.dataset.t) {
      case 'close': close(); break;
      case 'add': add(); break;
      case 'del': if (deleteTag(t)) draw(); break;
      case 'ico': iconPop(b, tagMeta(t), nm => {
        S.tagMeta[t] = { ...tagMeta(t), ...nm }; saveTagMeta(); renderLib();
        const btn = $(`.tm-row[data-tag="${CSS.escape(t)}"] .tm-ico`, md);
        if (btn) { btn.innerHTML = tagIcon(t) ? tagIconHtml(t) : '＋'; btn.classList.toggle('empty', !tagIcon(t)); }
      }); break;
    }
  };
}

/* ---- выбор тегов в редакторе (кнопка ▾ у поля «Теги») ---- */
function tagPicker(anchor) {
  const p = $('#pop'), m = S.cur;
  p.classList.add('pk');
  const draw = () => {
    const tags = allTags();
    p.innerHTML = `<div class="pk-head"><b>Теги</b><em>${m.tags.length ? 'выбрано: ' + m.tags.length : ''}</em></div>
      <div class="pk-body"><div class="pk-chips">${tags.map(t => `<button type="button" class="pk-chip${m.tags.includes(t) ? ' on' : ''}" data-tg="${esc(t)}">${tagIconHtml(t)}${esc(t)}</button>`).join('') || '<p class="pk-note">Тегов пока нет: впишите их в поле через запятую или создайте в настройках тегов.</p>'}</div></div>
      <div class="pk-foot"><button type="button" data-tm>⚙ Настроить теги</button><button type="button" class="primary" data-close>Готово</button></div>`;
  };
  draw(); p.hidden = false;
  const r = anchor.getBoundingClientRect();
  p.style.left = Math.max(10, Math.min(r.right - p.offsetWidth, innerWidth - p.offsetWidth - 10)) + 'px';
  p.style.top = Math.max(10, Math.min(r.bottom + 4, innerHeight - p.offsetHeight - 10)) + 'px';
  const close = () => { p.hidden = true; p.classList.remove('pk'); document.removeEventListener('mousedown', off); p.onclick = null; };
  const off = ev => { if (!p.contains(ev.target) && ev.target !== anchor) close(); };
  setTimeout(() => document.addEventListener('mousedown', off), 0);
  p.onclick = e => {
    const b = e.target.closest('[data-tg]');
    if (b) { const t = b.dataset.tg; m.tags = m.tags.includes(t) ? m.tags.filter(x => x !== t) : [...m.tags, t]; change({ sync: true }); draw(); }
    else if (e.target.closest('[data-tm]')) { close(); openTagManager(); }
    else if (e.target.closest('[data-close]')) close();
  };
}
