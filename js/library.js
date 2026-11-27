/* Библиотека: папки, сортировка, меню существа/предмета, размер панели и карточек.
   Папки хранятся в localStorage (mf.folders) отдельно для существ и предметов,
   у самого документа хранится только id папки (поле folder). */
'use strict';

const LIB_SORTS = [['updated', 'Сначала недавние'], ['name', 'По имени'], ['power', 'По CR / редкости']];
const ICO_DOTS = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.5" cy="12" r="1.9"/></svg>';
const ICO_FOLDER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
const ICO_FOLDER_ADD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10.5v5M9.5 13h5"/></svg>';

function loadFolders() {
  let f = {}; try { f = JSON.parse(localStorage.getItem('mf.folders') || '{}') || {}; } catch { }
  for (const k of ['monster', 'item']) if (!Array.isArray(f[k])) f[k] = [];
  return f;
}
function saveFolders() { localStorage.setItem('mf.folders', JSON.stringify(S.folders)); }
function mergeFolders(src) {
  if (!src || typeof src !== 'object') return;
  for (const k of ['monster', 'item']) for (const f of (src[k] || [])) {
    if (f && f.id && !S.folders[k].some(x => x.id === f.id)) S.folders[k].push({ id: f.id, name: f.name || 'Папка', open: f.open !== false });
  }
  saveFolders();
}
S.folders = loadFolders();
S.sort = localStorage.getItem('mf.sort') || 'updated';
S.libSize = localStorage.getItem('mf.libSize') || 'm';
S.renaming = null;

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
  return `<div class="li ${m.id === S.cur?.id ? 'on' : ''}" data-id="${m.id}" draggable="true">
      <div class="th" style="${m.art.thumb ? `background-image:url('${m.art.thumb}')` : ''}">${m.art.thumb ? '' : isItem(m) ? '⚔' : '☠'}</div>
      <div class="li-t"><b>${esc(m.name || 'Без имени')}</b><small>${esc(libSub(m))}</small></div>
      <button type="button" class="li-more" data-more title="Действия (или правый клик)">${ICO_DOTS}</button></div>`;
}
function folderHtml(f, items, filtering) {
  const open = filtering || f.open !== false;
  const name = S.renaming === f.id
    ? `<input class="fold-in" value="${esc(f.name)}" maxlength="60">`
    : `<span class="fold-n">${esc(f.name)}</span>`;
  return `<div class="fold${open ? ' open' : ''}" data-fid="${f.id}">
    <div class="fold-h" draggable="${S.renaming === f.id ? 'false' : 'true'}"><i class="fold-car"></i><i class="fold-ico">${ICO_FOLDER}</i>${name}<em>${items.length || ''}</em>
      <button type="button" class="li-more" data-fmore title="Папка: переименовать, удалить">${ICO_DOTS}</button></div>
    ${open ? `<div class="fold-b">${items.map(liHtml).join('') || '<p class="fold-empty">Перетащите сюда существ</p>'}</div>` : ''}</div>`;
}

function renderLib() {
  const q = S.q.toLowerCase();
  const pool = S.lib.filter(m => docKind(m) === S.kind);
  const tags = [...new Set(pool.flatMap(m => m.tags || []))].sort((a, b) => a.localeCompare(b, 'ru'));
  if (S.tag && !tags.includes(S.tag)) S.tag = '';
  $('#lib-tags').innerHTML = tags.map(t => `<button data-tag="${esc(t)}" class="${t === S.tag ? 'on' : ''}">#${esc(t)}</button>`).join('');
  const filtering = !!(q || S.tag);
  const list = sortDocs(pool.filter(m => (!S.tag || (m.tags || []).includes(S.tag)) &&
    (!q || [m.name, libSub(m), ...(m.tags || [])].join(' ').toLowerCase().includes(q))));
  const folders = S.folders[S.kind];
  const fids = new Set(folders.map(f => f.id));
  let h = '';
  for (const f of folders) {
    const items = list.filter(m => m.folder === f.id);
    if (filtering && !items.length) continue;
    h += folderHtml(f, items, filtering);
  }
  const loose = list.filter(m => !fids.has(m.folder));
  if (folders.length && (loose.length || !filtering)) h += `<div class="fold-loose" data-fid=""><div class="loose-h">Без папки</div>${loose.map(liHtml).join('')}</div>`;
  else if (!folders.length) h += `<div class="fold-loose" data-fid="">${loose.map(liHtml).join('')}</div>`;
  if (!list.length && (filtering || !folders.length)) h = '<p class="note" style="padding:10px">Ничего не найдено</p>' + (filtering ? '' : h);
  const box = $('#lib-list');
  box.innerHTML = h;
  box.className = 'lib-list sz-' + S.libSize;
  $('#lib-sort').value = S.sort;
  $$('#lib-size button').forEach(b => b.classList.toggle('on', b.dataset.v === S.libSize));
  $('#lib-folder').title = S.kind === 'item' ? 'Новая папка для предметов' : 'Новая папка для существ';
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
  const f = S.folders[docKind(m)].find(x => x.id === fid);
  toast(f ? `Перемещено в «${f.name}»` : 'Перемещено: без папки');
}
function newFolder(kind = S.kind) {
  const f = { id: uid(), name: 'Новая папка', open: true };
  S.folders[kind].push(f); saveFolders();
  S.renaming = f.id; renderLib();
  return f;
}
function commitRename(input, cancel) {
  const id = S.renaming; if (!id) return;
  const f = S.folders[S.kind].find(x => x.id === id);
  if (f && !cancel) f.name = input.value.trim() || f.name;
  S.renaming = null; saveFolders(); renderLib();
}
async function deleteFolder(f) {
  const docs = S.lib.filter(m => docKind(m) === S.kind && m.folder === f.id);
  if (!confirm(`Удалить папку «${f.name}»?` + (docs.length ? `\n${docs.length} шт. внутри останутся в библиотеке, просто без папки.` : ''))) return;
  S.folders[S.kind] = S.folders[S.kind].filter(x => x.id !== f.id); saveFolders();
  for (const m of docs) { m.folder = ''; DB.put(m); }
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
function folderPick(m, anchor) {
  const fl = S.folders[docKind(m)];
  popMenu(anchor, [
    { label: (m.folder && fl.some(f => f.id === m.folder) ? '' : '✓ ') + 'Без папки', fn: () => moveDoc(m, '') },
    ...fl.map(f => ({ label: (m.folder === f.id ? '✓ ' : '') + f.name, fn: () => moveDoc(m, f.id) })),
    { label: '+ Новая папка', fn: () => { const f = newFolder(docKind(m)); m.folder = f.id; DB.put(m); renderLib(); } },
  ]);
}
function folderMenu(f, anchor) {
  popMenu(anchor, [
    { label: 'Переименовать', fn: () => { S.renaming = f.id; renderLib(); } },
    { label: f.open === false ? 'Развернуть' : 'Свернуть', fn: () => { f.open = f.open === false; saveFolders(); renderLib(); } },
    { label: '+ Новая папка', fn: () => newFolder() },
    { label: 'Удалить папку…', cls: 'danger', fn: () => deleteFolder(f) },
  ]);
}

/* ---- события ---- */
function initLibrary() {
  const box = $('#lib-list');
  const docOf = el => S.lib.find(m => m.id === el.closest('.li')?.dataset.id);
  const folderOf = el => S.folders[S.kind].find(f => f.id === el.closest('.fold')?.dataset.fid);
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

  // перетаскивание: существо в папку, папку на новое место
  let ld = null;
  const clear = () => $$('.drop-in,.drop-before,.drop-after', box).forEach(x => x.classList.remove('drop-in', 'drop-before', 'drop-after'));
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
      const t = e.target.closest('.fold'); if (!t || t.dataset.fid === ld.id) return;
      e.preventDefault();
      const r = t.getBoundingClientRect();
      t.classList.add(e.clientY < r.top + Math.min(r.height, 40) / 2 ? 'drop-before' : 'drop-after');
    }
  });
  box.addEventListener('drop', e => {
    if (!ld) return; e.preventDefault();
    if (ld.type === 'doc') {
      const t = e.target.closest('.fold, .fold-loose'); const m = S.lib.find(x => x.id === ld.id);
      if (t && m && (m.folder || '') !== t.dataset.fid) moveDoc(m, t.dataset.fid);
    } else {
      const t = e.target.closest('.fold'); const fl = S.folders[S.kind];
      if (t && t.dataset.fid !== ld.id) {
        const after = t.classList.contains('drop-after');
        const moving = fl.find(f => f.id === ld.id); fl.splice(fl.indexOf(moving), 1);
        const i = fl.findIndex(f => f.id === t.dataset.fid); fl.splice(after ? i + 1 : i, 0, moving);
        saveFolders(); renderLib();
      }
    }
  });
  box.addEventListener('dragend', () => { ld = null; clear(); $$('.dragging', box).forEach(x => x.classList.remove('dragging')); });

  // панель инструментов
  $('#lib-sort').innerHTML = LIB_SORTS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
  $('#lib-sort').onchange = e => { S.sort = e.target.value; localStorage.setItem('mf.sort', S.sort); renderLib(); };
  $('#lib-size').onclick = e => { const v = e.target.closest('[data-v]')?.dataset.v; if (!v) return; S.libSize = v; localStorage.setItem('mf.libSize', v); renderLib(); };
  $('#lib-folder').innerHTML = ICO_FOLDER_ADD;
  $('#lib-folder').onclick = () => newFolder();

  // ширина панели: тянуть за правый край
  const app = $('.app');
  const setW = w => { app.style.setProperty('--lib-w', Math.round(clamp(w, 190, 520)) + 'px'); };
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
