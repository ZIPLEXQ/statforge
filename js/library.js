/* Библиотека: папки и подпапки, поиск по папкам, сортировка, меню существа/предмета,
   размер панели и карточек. Папки хранятся в localStorage (mf.folders) отдельно
   для существ и предметов: { id, name, open, parent }. У документа — только id папки (folder). */
'use strict';

const LIB_SORTS = [['updated', 'Сначала недавние'], ['name', 'По имени'], ['power', 'По CR / редкости']];
const ICO_DOTS = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.5" cy="12" r="1.9"/></svg>';
const ICO_FOLDER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
const ICO_FOLDER_ADD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10.5v5M9.5 13h5"/></svg>';
const ICO_FOLDER_FIND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 19H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2"/><circle cx="16.5" cy="15.5" r="3"/><path d="M18.7 17.7L21 20"/></svg>';

function loadFolders() {
  let f = {}; try { f = JSON.parse(localStorage.getItem('mf.folders') || '{}') || {}; } catch { }
  for (const k of ['monster', 'item']) {
    if (!Array.isArray(f[k])) f[k] = [];
    f[k].forEach(x => { if (typeof x.parent !== 'string') x.parent = ''; });
  }
  return f;
}
function saveFolders() { localStorage.setItem('mf.folders', JSON.stringify(S.folders)); }
function mergeFolders(src) {
  if (!src || typeof src !== 'object') return;
  for (const k of ['monster', 'item']) for (const f of (src[k] || [])) {
    if (f && f.id && !S.folders[k].some(x => x.id === f.id)) S.folders[k].push({ id: f.id, name: f.name || 'Папка', open: f.open !== false, parent: f.parent || '' });
  }
  saveFolders();
}
S.folders = loadFolders();
S.sort = localStorage.getItem('mf.sort') || 'updated';
S.libSize = localStorage.getItem('mf.libSize') || 'm';
S.renaming = null;
S.fq = '';           // поиск по папкам
S.fqOpen = false;    // показана ли строка поиска папок

/* ---- дерево папок ---- */
const FL = (k = S.kind) => S.folders[k];
function parentOf(f, k = S.kind) { return f.parent && FL(k).some(x => x.id === f.parent) ? f.parent : ''; }
const childrenOf = (id, k = S.kind) => FL(k).filter(f => parentOf(f, k) === id);
function descendants(id, k = S.kind) { const out = []; const walk = p => childrenOf(p, k).forEach(c => { out.push(c.id); walk(c.id); }); walk(id); return out; }
function folderDepth(f, k = S.kind) { let d = 0, p = parentOf(f, k); while (p && d < 20) { d++; p = parentOf(FL(k).find(x => x.id === p), k); } return d; }
function folderPath(f, k = S.kind) { const names = []; let cur = f; let guard = 0; while (cur && guard++ < 20) { names.unshift(cur.name); const p = parentOf(cur, k); cur = p && FL(k).find(x => x.id === p); } return names.join(' / '); }
/* все папки в порядке обхода дерева: [{f, depth}] */
function folderTree(k = S.kind) { const out = []; const walk = (p, d) => childrenOf(p, k).forEach(f => { out.push({ f, depth: d }); walk(f.id, d + 1); }); walk('', 0); return out; }

const CR_VAL = c => ({ '1/8': 0.125, '1/4': 0.25, '1/2': 0.5 })[c] ?? (parseFloat(c) || 0);
function libSub(m) {
  return isItem(m) ? `${(RARITIES.find(r => r.k === m.item.rarity) || {}).ru || ''} · ${m.item.cat || '—'}` : `CR ${m.cr} · ${m.type || '—'}`;
}
function sortDocs(list) {
  const by = {
    updated: (a, b) => b.updated - a.updated,
    name: (a, b) => (a.name || '').localeCompare(b.name || '', 'ru'),
    power: (a, b) => isItem(a)
      ? RARITIES.findIndex(r => r.k === b.item.rarity) - RARITIES.findIndex(r => r.k === a.item.rarity) || (a.name || '').localeCompare(b.name || '', 'ru')
      : CR_VAL(b.cr) - CR_VAL(a.cr) || (a.name || '').localeCompare(b.name || '', 'ru'),
  }[S.sort] || ((a, b) => b.updated - a.updated);
  return list.sort(by);
}
function liHtml(m) {
  const ic = typeof tagIconsHtml === 'function' ? tagIconsHtml(m.tags) : '';
  return `<div class="li ${m.id === S.cur?.id ? 'on' : ''}" data-id="${m.id}" draggable="true">
      <div class="th" style="${m.art.thumb ? `background-image:url('${m.art.thumb}')` : ''}">${m.art.thumb ? '' : isItem(m) ? '⚔' : '☠'}</div>
      <div class="li-t"><b>${esc(m.name || 'Без имени')}</b><small>${ic}${esc(libSub(m))}</small></div>
      <button type="button" class="li-more" data-more title="Действия (или правый клик)">${ICO_DOTS}</button></div>`;
}

function renderLib() {
  const q = S.q.toLowerCase(), fq = S.fq.trim().toLowerCase();
  const pool = S.lib.filter(m => docKind(m) === S.kind);
  const tags = [...new Set(pool.flatMap(m => m.tags || []))].sort((a, b) => a.localeCompare(b, 'ru'));
  if (S.tag && !tags.includes(S.tag)) S.tag = '';
  $('#lib-tags').innerHTML = tags.map(t => `<button data-tag="${esc(t)}" class="${t === S.tag ? 'on' : ''}">${(typeof tagIconHtml === 'function' && tagIconHtml(t)) || '#'}${esc(t)}</button>`).join('') +
    `<button class="tg-set" data-tagset title="Настроить теги: значки, новые, удалить">${tags.length ? '⚙' : '⚙ Теги'}</button>`;
  const filtering = !!(q || S.tag);
  const list = sortDocs(pool.filter(m => (!S.tag || (m.tags || []).includes(S.tag)) &&
    (!q || [m.name, libSub(m), ...(m.tags || [])].join(' ').toLowerCase().includes(q))));
  const folders = FL();
  const fids = new Set(folders.map(f => f.id));

  // поиск по папкам: совпавшие папки, их предки (для пути) и всё содержимое совпавших
  let showF = null, fullF = null;
  if (fq) {
    showF = new Set(); fullF = new Set();
    for (const f of folders) if (f.name.toLowerCase().includes(fq)) {
      fullF.add(f.id); descendants(f.id).forEach(id => { fullF.add(id); showF.add(id); });
      let p = f.id; let g = 0; while (p && g++ < 20) { showF.add(p); p = parentOf(folders.find(x => x.id === p)); }
    }
  }
  const docsIn = id => list.filter(m => m.folder === id);
  const subtreeCount = id => [id, ...descendants(id)].reduce((n, x) => n + docsIn(x).length, 0);
  const renderF = (f, depth) => {
    if (showF && !showF.has(f.id)) return '';
    const items = showF && !fullF.has(f.id) ? [] : docsIn(f.id);
    const total = subtreeCount(f.id);
    if (filtering && !total) return '';
    const open = filtering || fq || f.open !== false;
    const hit = fq && f.name.toLowerCase().includes(fq);
    const name = S.renaming === f.id
      ? `<input class="fold-in" value="${esc(f.name)}" maxlength="60">`
      : `<span class="fold-n">${hit ? esc(f.name).replace(new RegExp(fq.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), s => `<mark>${s}</mark>`) : esc(f.name)}</span>`;
    const kids = childrenOf(f.id).map(c => renderF(c, depth + 1)).join('');
    return `<div class="fold${open ? ' open' : ''}" data-fid="${f.id}">
      <div class="fold-h" draggable="${S.renaming === f.id ? 'false' : 'true'}"><i class="fold-car"></i><i class="fold-ico">${ICO_FOLDER}</i>${name}<em>${total || ''}</em>
        <button type="button" class="li-more" data-fmore title="Папка: подпапка, переименовать, удалить">${ICO_DOTS}</button></div>
      ${open ? `<div class="fold-b">${kids}${items.map(liHtml).join('')}${!kids && !items.length && !fq ? '<p class="fold-empty">Перетащите сюда существ или папки</p>' : ''}</div>` : ''}</div>`;
  };
  let h = childrenOf('').map(f => renderF(f, 0)).join('');
  if (fq && !h) h = '<p class="note" style="padding:10px">Папок с таким названием нет</p>';
  const loose = list.filter(m => !fids.has(m.folder));
  if (!fq) {
    if (folders.length && (loose.length || !filtering)) h += `<div class="fold-loose" data-fid=""><div class="loose-h">Без папки</div>${loose.map(liHtml).join('')}</div>`;
    else if (!folders.length) h += `<div class="fold-loose" data-fid="">${loose.map(liHtml).join('')}</div>`;
    if (!list.length && (filtering || !folders.length)) h = '<p class="note" style="padding:10px">Ничего не найдено</p>' + (filtering ? '' : h);
  }
  const box = $('#lib-list');
  box.innerHTML = h;
  box.className = 'lib-list sz-' + S.libSize;
  $('#lib-sort').value = S.sort;
  { const sz = $('#lib-size'); sz.textContent = S.libSize.toUpperCase(); sz.title = 'Размер карточек: ' + { s: 'компактно', m: 'обычно', l: 'крупно' }[S.libSize] + '. Нажмите, чтобы сменить'; }
  $('#lib-folder').title = S.kind === 'item' ? 'Новая папка для предметов' : 'Новая папка для существ';
  $('#lib-ffind').classList.toggle('on', S.fqOpen);
  $('#lib-fsearch').hidden = !S.fqOpen;
  const fi = $('.fold-in', box);
  if (fi) { fi.focus(); fi.select(); }
}

/* ---- действия с документами ---- */
function dupDoc(m) {
  const c = normalize(JSON.parse(JSON.stringify(m)));
  c.id = uid(); c.name += ' (копия)'; c.created = c.updated = Date.now();
  addMonster(c); toast('Создана копия');
}
async function deleteDoc(m) {
  if (!confirm(`Удалить «${m.name}» из библиотеки?\nЭто действие нельзя отменить. Если сомневаетесь, сначала сделайте Экспорт → JSON.`)) return;
  S.lib = S.lib.filter(x => x.id !== m.id); await DB.del(m.id);
  if (S.cur && S.cur.id === m.id) {
    const k = docKind(m); S.cur = null;
    const nx = pickOfKind(k);
    if (nx) loadMonster(nx); else addMonster(newOfKind(k));
  } else renderLib();
  toast('Удалено');
}
function moveDoc(m, fid) {
  m.folder = fid || '';
  DB.put(m); renderLib();
  const f = FL(docKind(m)).find(x => x.id === fid);
  toast(f ? `Перемещено в «${f.name}»` : 'Перемещено: без папки');
}
function newFolder(parent = '', kind = S.kind) {
  const f = { id: uid(), name: parent ? 'Новая подпапка' : 'Новая папка', open: true, parent };
  if (parent) { const p = FL(kind).find(x => x.id === parent); if (p) p.open = true; }
  FL(kind).push(f); saveFolders();
  S.renaming = f.id; renderLib();
  return f;
}
function commitRename(input, cancel) {
  const id = S.renaming; if (!id) return;
  const f = FL().find(x => x.id === id);
  if (f && !cancel) f.name = input.value.trim() || f.name;
  S.renaming = null; saveFolders(); renderLib();
}
async function deleteFolder(f) {
  const up = parentOf(f);
  const docs = S.lib.filter(m => docKind(m) === S.kind && m.folder === f.id);
  const kids = childrenOf(f.id);
  const where = up ? `в папку «${FL().find(x => x.id === up).name}»` : 'в «Без папки»';
  const what = [docs.length ? `${docs.length} шт. существ/предметов` : '', kids.length ? `подпапки (${kids.length})` : ''].filter(Boolean).join(' и ');
  if (!confirm(`Удалить папку «${f.name}»?` + (what ? `\n${what} переедут ${where}, ничего не удалится.` : ''))) return;
  kids.forEach(c => { c.parent = up; });
  S.folders[S.kind] = FL().filter(x => x.id !== f.id); saveFolders();
  for (const m of docs) { m.folder = up; DB.put(m); }
  renderLib();
}

const ptAnchor = (x, y) => ({ getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y }) });
function docMenu(m, anchor) {
  popMenu(anchor, [
    { label: 'Открыть', fn: () => { if (S.cur?.id !== m.id) loadMonster(m); } },
    { label: 'Дублировать', fn: () => dupDoc(m) },
    { label: 'Переместить в папку…', fn: () => folderPick(m, anchor) },
    { label: 'Удалить…', cls: 'danger', fn: () => deleteDoc(m) },
  ]);
}
const indent = d => ' '.repeat(d);
function folderPick(m, anchor) {
  const k = docKind(m), fl = FL(k);
  const inSome = m.folder && fl.some(f => f.id === m.folder);
  popMenu(anchor, [
    { label: (inSome ? '' : '✓ ') + 'Без папки', fn: () => moveDoc(m, '') },
    ...folderTree(k).map(({ f, depth }) => ({ label: indent(depth) + (m.folder === f.id ? '✓ ' : '📁 ') + f.name, fn: () => moveDoc(m, f.id) })),
    { label: '+ Новая папка', fn: () => { const f = newFolder('', k); m.folder = f.id; DB.put(m); renderLib(); } },
  ]);
}
function folderMenu(f, anchor) {
  popMenu(anchor, [
    { label: '+ Подпапка', fn: () => newFolder(f.id) },
    { label: 'Переименовать', fn: () => { S.renaming = f.id; renderLib(); } },
    { label: 'Переместить в…', fn: () => folderMovePick(f, anchor) },
    { label: f.open === false ? 'Развернуть' : 'Свернуть', fn: () => { f.open = f.open === false; saveFolders(); renderLib(); } },
    { label: 'Удалить папку…', cls: 'danger', fn: () => deleteFolder(f) },
  ]);
}
function moveFolder(f, parent) {
  if (parent === f.id || descendants(f.id).includes(parent)) return toast('Нельзя положить папку в саму себя');
  f.parent = parent || '';
  if (parent) { const p = FL().find(x => x.id === parent); if (p) p.open = true; }
  saveFolders(); renderLib();
}
function folderMovePick(f, anchor) {
  const bad = new Set([f.id, ...descendants(f.id)]);
  popMenu(anchor, [
    { label: (parentOf(f) ? '' : '✓ ') + 'В корень (верхний уровень)', fn: () => moveFolder(f, '') },
    ...folderTree().filter(({ f: x }) => !bad.has(x.id)).map(({ f: x, depth }) => ({ label: indent(depth) + (parentOf(f) === x.id ? '✓ ' : '📁 ') + x.name, fn: () => moveFolder(f, x.id) })),
  ]);
}

/* ---- события ---- */
function initLibrary() {
  const box = $('#lib-list');
  const docOf = el => S.lib.find(m => m.id === el.closest('.li')?.dataset.id);
  const folderOf = el => FL().find(f => f.id === el.closest('.fold')?.dataset.fid);
  box.addEventListener('click', e => {
    if (e.target.closest('.fold-in')) return;
    const more = e.target.closest('[data-more]');
    if (more) { e.stopPropagation(); return docMenu(docOf(more), more); }
    const fmore = e.target.closest('[data-fmore]');
    if (fmore) { e.stopPropagation(); return folderMenu(folderOf(fmore), fmore); }
    const fh = e.target.closest('.fold-h');
    if (fh) { const f = folderOf(fh); f.open = f.open === false; saveFolders(); return renderLib(); }
    const li = e.target.closest('.li');
    if (li && li.dataset.id !== S.cur.id) loadMonster(docOf(li));
  });
  box.addEventListener('dblclick', e => { const n = e.target.closest('.fold-n'); if (n) { S.renaming = folderOf(n).id; renderLib(); } });
  box.addEventListener('contextmenu', e => {
    const li = e.target.closest('.li'), fh = e.target.closest('.fold-h');
    if (!li && !fh) return;
    e.preventDefault();
    if (li) docMenu(docOf(li), ptAnchor(e.clientX, e.clientY)); else folderMenu(folderOf(fh), ptAnchor(e.clientX, e.clientY));
  });
  box.addEventListener('keydown', e => {
    if (!e.target.classList.contains('fold-in')) return;
    if (e.key === 'Enter') commitRename(e.target); else if (e.key === 'Escape') commitRename(e.target, true);
  });
  box.addEventListener('focusout', e => { if (e.target.classList.contains('fold-in')) commitRename(e.target); });

  // перетаскивание: существо в папку; папку — до/после другой или внутрь (середина заголовка)
  let ld = null;
  const clear = () => $$('.drop-in,.drop-before,.drop-after', box).forEach(x => x.classList.remove('drop-in', 'drop-before', 'drop-after'));
  const zone = (e, fold) => {
    const r = $('.fold-h', fold).getBoundingClientRect();
    if (e.clientY > r.bottom) return 'in';
    const t = (e.clientY - r.top) / r.height;
    return t < 0.28 ? 'before' : t > 0.72 ? 'after' : 'in';
  };
  box.addEventListener('dragstart', e => {
    const fh = e.target.closest?.('.fold-h'), li = e.target.closest?.('.li');
    if (fh) ld = { type: 'fold', id: fh.closest('.fold').dataset.fid };
    else if (li) ld = { type: 'doc', id: li.dataset.id };
    else return;
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'mf-lib');
    (fh ? fh.closest('.fold') : li).classList.add('dragging');
  });
  box.addEventListener('dragover', e => {
    if (!ld) return;
    clear();
    if (ld.type === 'doc') {
      const t = e.target.closest('.fold, .fold-loose'); if (!t) return;
      e.preventDefault(); t.classList.add('drop-in');
    } else {
      const t = e.target.closest('.fold'), loose = e.target.closest('.fold-loose');
      if (loose && !t) { e.preventDefault(); loose.classList.add('drop-in'); return; }
      if (!t || t.dataset.fid === ld.id || descendants(ld.id).includes(t.dataset.fid)) return;
      e.preventDefault();
      t.classList.add('drop-' + zone(e, t));
    }
  });
  box.addEventListener('drop', e => {
    if (!ld) return; e.preventDefault();
    if (ld.type === 'doc') {
      const t = e.target.closest('.fold, .fold-loose'); const m = S.lib.find(x => x.id === ld.id);
      if (t && m && (m.folder || '') !== t.dataset.fid) moveDoc(m, t.dataset.fid);
    } else {
      const fl = FL(), moving = fl.find(f => f.id === ld.id);
      const t = e.target.closest('.fold'), loose = e.target.closest('.fold-loose');
      if (loose && !t) { moveFolder(moving, ''); return; }
      if (!t || t.dataset.fid === ld.id || descendants(ld.id).includes(t.dataset.fid)) return;
      const z = zone(e, t), target = fl.find(f => f.id === t.dataset.fid);
      if (z === 'in') { moveFolder(moving, target.id); return; }
      fl.splice(fl.indexOf(moving), 1);
      moving.parent = parentOf(target);
      const i = fl.indexOf(target); fl.splice(z === 'after' ? i + 1 : i, 0, moving);
      saveFolders(); renderLib();
    }
  });
  box.addEventListener('dragend', () => { ld = null; clear(); $$('.dragging', box).forEach(x => x.classList.remove('dragging')); });

  // панель инструментов
  $('#lib-sort').innerHTML = LIB_SORTS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
  $('#lib-sort').onchange = e => { S.sort = e.target.value; localStorage.setItem('mf.sort', S.sort); renderLib(); };
  $('#lib-size').onclick = () => { S.libSize = { s: 'm', m: 'l', l: 's' }[S.libSize] || 'm'; localStorage.setItem('mf.libSize', S.libSize); renderLib(); };
  $('#lib-folder').innerHTML = ICO_FOLDER_ADD;
  $('#lib-folder').onclick = () => newFolder();
  $('#lib-ffind').innerHTML = ICO_FOLDER_FIND;
  $('#lib-ffind').onclick = () => {
    S.fqOpen = !S.fqOpen; if (!S.fqOpen) { S.fq = ''; $('#lib-fq').value = ''; }
    renderLib(); if (S.fqOpen) $('#lib-fq').focus();
  };
  $('#lib-fq').oninput = e => { S.fq = e.target.value; renderLib(); };
  $('#lib-fq').onkeydown = e => { if (e.key === 'Escape') $('#lib-ffind').click(); };

  // ширина панели: тянуть за правый край
  const app = $('.app');
  const setW = w => { app.style.setProperty('--lib-w', Math.round(clamp(w, 200, 520)) + 'px'); };
  const saved = +localStorage.getItem('mf.libW'); if (saved) setW(saved);
  $('#lib-resize').addEventListener('pointerdown', e => {
    e.preventDefault();
    const lib = $('.lib'), x0 = e.clientX, w0 = lib.getBoundingClientRect().width;
    document.body.classList.add('resizing');
    const mv = ev => setW(w0 + ev.clientX - x0);
    const up = () => {
      document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up);
      document.body.classList.remove('resizing');
      localStorage.setItem('mf.libW', Math.round($('.lib').getBoundingClientRect().width)); fitZoom();
    };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
  });
  $('#lib-resize').addEventListener('dblclick', () => { app.style.removeProperty('--lib-w'); localStorage.removeItem('mf.libW'); fitZoom(); });
}
