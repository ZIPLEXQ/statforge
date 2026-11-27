/* Свои темы и редактор тем */
'use strict';

/* ---------- хранение ---------- */
let USER_THEMES = [];
function loadUserThemes() {
  try { USER_THEMES = JSON.parse(localStorage.getItem('mf.themes') || '[]'); } catch { USER_THEMES = []; }
  USER_THEMES = USER_THEMES.filter(t => t && t.k && t.vars).map(normTheme);
}
const saveUserThemes = (() => { let h; return () => { clearTimeout(h); h = setTimeout(() => localStorage.setItem('mf.themes', JSON.stringify(USER_THEMES)), 250); }; })();
function normTheme(t) {
  const base = JSON.parse(JSON.stringify(BUILTIN_THEMES[0]));
  const n = { ...base, ...t, builtin: false };
  n.vars = { ...base.vars, ...(t.vars || {}) };
  n.tex = { ...base.tex, ...(t.tex || {}) };
  n.pattern = { ...base.pattern, ...(t.pattern || {}) };
  n.fonts = { ...base.fonts, ...(t.fonts || {}) };
  return n;
}
const allThemes = () => [...BUILTIN_THEMES, ...USER_THEMES];
const getTheme = k => allThemes().find(t => t.k === k);
function themeExists(k) { return !!getTheme(k); }
function userThemesCss(onlyKey) {
  return USER_THEMES.filter(t => !onlyKey || t.k === onlyKey).map(themeCss).join('');
}
function refreshThemeCss() {
  let st = document.getElementById('user-theme-css');
  if (!st) { st = document.createElement('style'); st.id = 'user-theme-css'; document.head.appendChild(st); }
  st.textContent = userThemesCss();
}
function fillThemeSelect() {
  const sel = document.getElementById('sel-theme'); if (!sel) return;
  const o = t => `<option value="${t.k}">${esc(t.ru)}</option>`;
  sel.innerHTML = `<optgroup label="Встроенные">${BUILTIN_THEMES.map(o).join('')}</optgroup>` +
    (USER_THEMES.length ? `<optgroup label="Мои темы">${USER_THEMES.map(o).join('')}</optgroup>` : '');
  if (S.cur) sel.value = themeExists(S.cur.layout.theme) ? S.cur.layout.theme : 'parchment';
}
/* Тема едет вместе с существом в PNG/JSON */
function withTheme(m) {
  const t = USER_THEMES.find(x => x.k === m.layout.theme);
  return t ? { ...m, _theme: t } : m;
}
function adoptTheme(t) {
  if (!t || !t.k || !t.vars) return;
  if (getTheme(t.k)) return;
  USER_THEMES.push(normTheme(t)); saveUserThemes(); refreshThemeCss(); fillThemeSelect();
}

/* ---------- цвет ---------- */
const C = {
  rgb: h => [1, 3, 5].map(i => parseInt(String(h).slice(i, i + 2), 16) || 0),
  hex: (r, g, b) => '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join(''),
  mix(a, b, t) { const A = C.rgb(a), B = C.rgb(b); return C.hex(...A.map((x, i) => x + (B[i] - x) * t)); },
  lum(h) { const [r, g, b] = C.rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; },
  contrast(a, b) { const x = C.lum(a), y = C.lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); },
  sat(h) { const [r, g, b] = C.rgb(h).map(v => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; },
  /* подтянуть цвет к нужному контрасту, сдвигая к чёрному или белому */
  ensure(fg, bg, ratio) {
    const toward = C.lum(bg) > 0.35 ? '#000000' : '#ffffff'; let c = fg;
    for (let i = 0; i < 20 && C.contrast(c, bg) < ratio; i++) c = C.mix(c, toward, 0.12);
    return c;
  },
  valid: h => /^#[0-9a-f]{6}$/i.test(h),
};

/* Палитра из картинки: простой k-means */
async function extractPalette(src, k = 10) {
  const img = new Image(); img.src = src; await img.decode();
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data, px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
  if (!px.length) return [];
  let cent = Array.from({ length: k }, (_, i) => px[Math.floor(i * px.length / k)].slice());
  let cnt = [];
  for (let it = 0; it < 10; it++) {
    const sum = cent.map(() => [0, 0, 0]); cnt = cent.map(() => 0);
    for (const p of px) {
      let bi = 0, bd = 1e9;
      cent.forEach((c, i) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < bd) { bd = dd; bi = i; } });
      sum[bi][0] += p[0]; sum[bi][1] += p[1]; sum[bi][2] += p[2]; cnt[bi]++;
    }
    cent = cent.map((c, i) => cnt[i] ? sum[i].map(v => v / cnt[i]) : c);
  }
  const out = cent.map((c, i) => ({ hex: C.hex(...c), n: cnt[i] })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
  const uniq = [];
  for (const x of out) if (!uniq.some(u => { const a = C.rgb(u.hex), b = C.rgb(x.hex); return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 30; })) uniq.push(x);
  return uniq.map(x => x.hex);
}
function themeFromPalette(t, pal, dark) {
  if (!pal.length) return;
  const byLum = [...pal].sort((a, b) => C.lum(a) - C.lum(b));
  const darkest = byLum[0], lightest = byLum.at(-1);
  const colorful = [...pal].sort((a, b) => C.sat(b) * (0.4 + C.lum(b)) - C.sat(a) * (0.4 + C.lum(a)));
  const a1 = colorful[0], a2 = colorful[1] || C.mix(a1, '#ffffff', 0.3);
  const v = t.vars;
  if (!dark) {
    v.pg = C.mix(lightest, '#f4e8cf', 0.65); v.bg = C.mix(v.pg, '#ffffff', 0.4);
    v.ink = C.mix('#1a1714', darkest, 0.25); v.pgink = v.ink;
    v.acc = C.ensure(C.mix(a1, '#000000', 0.25), v.bg, 5); v.rule = C.ensure(a1, v.bg, 3);
    v.bar = C.mix(a2, '#ffffff', 0.1); v.edge = C.mix(a2, '#000000', 0.65);
    v.lh = C.ensure(v.acc, v.pg, 5); v.lr = v.bar; v.tbl = C.mix(v.bg, a1, 0.12); v.shadow = C.mix(darkest, '#000000', 0.5);
    Object.assign(t.tex, { grainColor: C.mix(a1, '#000000', 0.6), stainColor: C.mix(a1, '#5a3a14', 0.5), grain: 45, stains: 45 });
    t.shadowA = 40;
  } else {
    v.pg = C.mix(darkest, '#000000', 0.35); v.bg = C.mix(C.mix(darkest, a1, 0.08), '#ffffff', 0.05);
    v.ink = C.mix('#ece4d4', lightest, 0.2); v.pgink = v.ink;
    v.acc = C.ensure(C.mix(a1, '#ffffff', 0.15), v.bg, 5); v.rule = C.ensure(a1, v.bg, 2.5);
    v.bar = C.mix(a2, '#000000', 0.35); v.edge = C.mix(darkest, '#000000', 0.7);
    v.lh = C.ensure(v.acc, v.pg, 5); v.lr = v.bar; v.tbl = C.mix(v.bg, a1, 0.12); v.shadow = '#000000';
    Object.assign(t.tex, { grainColor: C.mix(lightest, '#ffffff', 0.5), stainColor: '#000000', grain: 25, stains: 70 });
    t.shadowA = 72;
  }
  t.pattern.color = a1;
}

/* ---------- редактор ---------- */
const COLOR_SLOTS = [
  ['Статблок', [['bg', 'Фон статблока'], ['ink', 'Основной текст'], ['acc', 'Акцент: имя, метки, заголовки'], ['rule', 'Линии-разделители'], ['bar', 'Полосы рамки'], ['edge', 'Обводка полос'], ['tbl', 'Ячейки характеристик (2024)'], ['shadow', 'Тень']]],
  ['Страница', [['pg', 'Фон страницы'], ['pgink', 'Текст описания'], ['lh', 'Заголовки описания'], ['lr', 'Линия под заголовком']]],
];
const FONTS = ['', 'Palatino Linotype', 'Book Antiqua', 'Georgia', 'Cambria', 'Constantia', 'Times New Roman', 'Sylfaen', 'Gabriola', 'Segoe Print', 'Segoe Script',
  'Segoe UI', 'Calibri', 'Candara', 'Corbel', 'Trebuchet MS', 'Verdana', 'Tahoma', 'Arial', 'Franklin Gothic Medium', 'Comic Sans MS', 'Consolas'];

function openThemeEditor() {
  const md = $('#modal');
  let curK = themeExists(S.cur.layout.theme) ? S.cur.layout.theme : 'parchment';
  let active = 'acc';     // какое поле получит цвет из палитры
  let palette = [];
  const T = () => getTheme(curK);

  /* правка встроенной темы → автоматически делаем копию */
  const editable = () => {
    const t = T(); if (!t.builtin) return t;
    const copy = normTheme(JSON.parse(JSON.stringify(t)));
    copy.k = 'u' + uid(); copy.ru = t.ru + ' (моя)';
    USER_THEMES.push(copy); curK = copy.k;
    fillThemeSelect(); toast(`Встроенные темы не меняются, поэтому создана копия «${copy.ru}»`, 4500);
    return copy;
  };
  const commit = (rerenderAll) => {
    saveUserThemes(); refreshThemeCss();
    if (rerenderAll) draw(); else { drawPreview(); drawList(); }
    if (S.cur.layout.theme === curK) renderPreview();
  };

  const swatchesOf = t => [t.vars.pg, t.vars.bg, t.vars.acc, t.vars.bar].map(c => `<i style="background:${c}"></i>`).join('');
  const listHtml = () => {
    const item = t => `<button class="te-item ${t.k === curK ? 'on' : ''}" data-pick="${t.k}"><span class="te-sw">${swatchesOf(t)}</span><span>${esc(t.ru)}</span>${S.cur.layout.theme === t.k ? '<em>●</em>' : ''}</button>`;
    return `<div class="set-cap">Встроенные</div>${BUILTIN_THEMES.map(item).join('')}
      <div class="set-cap" style="margin-top:12px">Мои темы</div>${USER_THEMES.map(item).join('') || '<p class="note" style="margin:2px 6px 6px">Пока нет. Начните менять любую тему, и появится копия.</p>'}
      <div class="te-list-btns"><button data-te="new">+ Новая тема</button><button data-te="exp">⭳ Экспорт тем</button><button data-te="imp">⭱ Импорт тем</button></div>`;
  };
  const colorRow = (key, label, t) => `<div class="te-color ${active === key ? 'active' : ''}" data-slot="${key}">
      <input type="color" data-c="${key}" value="${t.vars[key]}">
      <span class="lbl">${label}</span>
      <input class="hex" data-h="${key}" value="${t.vars[key]}" maxlength="7" spellcheck="false">
    </div>`;
  const patBtn = (p, t) => {
    const tile = patternTile(p.k, '#d8c8a8', p.k === 'none' ? 0 : 0.9, p.k === 'linen' || p.k === 'stone' || p.k === 'marble' ? 0.6 : 0.5);
    return `<button class="te-pat ${t.pattern.type === p.k ? 'on' : ''}" data-pat="${p.k}" title="${p.ru}" style="background-image:${esc(tile || 'none')}"><span>${p.ru}</span></button>`;
  };
  const rng = (lbl, key, val, min, max, step = 1, extra = '') => `<label class="te-rng"><span>${lbl}</span><input type="range" data-r="${key}" min="${min}" max="${max}" step="${step}" value="${val}"><b>${val}</b>${extra}</label>`;
  const fontSel = (lbl, key, t) => `<label class="te-font"><span>${lbl}</span><select data-f="${key}">${FONTS.map(f => `<option value="${f}" ${t.fonts[key] === f ? 'selected' : ''} style="font-family:'${f || 'Segoe UI'}'">${f || 'По умолчанию'}</option>`).join('')}</select></label>`;
  const imgSlot = (lbl, key, t) => `<div class="te-img"><span>${lbl}</span><div class="pv" style="${t[key] ? `background-image:url('${t[key]}')` : ''}">${t[key] ? '' : 'нет'}</div>
      <button data-te="img" data-key="${key}">Загрузить…</button>${t[key] ? `<button data-te="imgdel" data-key="${key}">Убрать</button>` : ''}</div>`;

  const controlsHtml = () => {
    const t = T();
    return `
    <div class="te-head">
      ${t.builtin ? `<div class="te-name ro">${esc(t.ru)} <small>встроенная · при изменении создастся копия</small></div>`
        : `<input class="te-name" data-te-name value="${esc(t.ru)}" placeholder="Название темы"><button data-te="dup" title="Копия этой темы">⧉ Копия</button><button data-te="del" class="danger" title="Удалить тему">✕</button>`}
    </div>

    <section class="te-sec"><h4>🎨 Палитра из арта</h4>
      ${S.cur.art.src ? `<div class="te-pal">${palette.length ? palette.map(c => `<button class="te-sw-big" data-sw="${c}" style="background:${c}" title="${c}: клик ставит цвет в выделенное поле"></button>`).join('') : '<span class="note">Считаю цвета…</span>'}</div>
        <div class="te-row"><button data-te="auto-light">☀ Светлая тема из арта</button><button data-te="auto-dark">☾ Тёмная тема из арта</button></div>
        <p class="note">Клик по цвету ставит его в выделенное поле ниже (сейчас выделено: «${COLOR_SLOTS.flatMap(g => g[1]).find(s => s[0] === active)?.[1] || ''}»).</p>`
        : '<p class="note">Загрузите арт существу, и здесь появятся его цвета, а с ними автоподбор темы.</p>'}
    </section>

    ${COLOR_SLOTS.map(([g, slots]) => `<section class="te-sec"><h4>${g === 'Статблок' ? '📜' : '🗺'} Цвета: ${g.toLowerCase()}</h4>${slots.map(([k, l]) => colorRow(k, l, t)).join('')}
      ${g === 'Статблок' ? rng('Сила тени', 'shadowA', t.shadowA, 0, 100) : ''}</section>`).join('')}

    <section class="te-sec"><h4>✦ Узор</h4>
      <div class="te-pats">${PATTERNS.map(p => patBtn(p, t)).join('')}</div>
      <div class="te-color" style="margin-top:8px"><input type="color" data-pc value="${t.pattern.color}"><span class="lbl">Цвет узора</span><input class="hex" data-ph value="${t.pattern.color}" maxlength="7"></div>
      ${rng('Заметность', 'pattern.opacity', Math.round(t.pattern.opacity * 100), 0, 60)}
      ${rng('Размер', 'pattern.scale', Math.round(t.pattern.scale * 100), 30, 300, 5)}
      <label class="chk"><input type="checkbox" data-te-onsb ${t.pattern.onSb ? 'checked' : ''}> Узор и на статблоке</label>
    </section>

    <section class="te-sec"><h4>▦ Бумага и фон</h4>
      <div class="te-color"><input type="color" data-tc="grainColor" value="${t.tex.grainColor}"><span class="lbl">Зернистость</span>${rng('', 'tex.grain', t.tex.grain, 0, 100)}</div>
      <div class="te-color"><input type="color" data-tc="stainColor" value="${t.tex.stainColor}"><span class="lbl">Пятна, разводы</span>${rng('', 'tex.stains', t.tex.stains, 0, 100)}</div>
      ${rng('Затемнение краёв страницы', 'vignette', t.vignette, 0, 100)}
      ${imgSlot('Своя картинка фона страницы', 'pageImg', t)}
      ${imgSlot('Своя картинка фона статблока', 'sbImg', t)}
    </section>

    <section class="te-sec"><h4>Aa Шрифты</h4>
      ${fontSel('Заголовки', 'head', t)}${fontSel('Текст статблока', 'body', t)}${fontSel('Текст описания', 'lore', t)}
    </section>`;
  };

  const drawPreview = () => {
    const box = $('#te-prev', md); if (!box) return;
    const m = { ...S.cur, layout: { ...S.cur.layout, theme: curK } };
    box.innerHTML = m.layout.mode !== 'block' ? pageRootHtml(m, false) : blockRootHtml(m, false);
    fitPages(box, m);
    const t = T(), v = t.vars;
    const chk = (lbl, a, b, min) => { const r = C.contrast(a, b); return `<span class="${r < min ? 'bad' : 'ok'}" title="Контраст ${r.toFixed(1)} : 1">${r < min ? '⚠' : '✓'} ${lbl} ${r.toFixed(1)}</span>`; };
    $('#te-contrast', md).innerHTML = chk('Текст статблока', v.ink, v.bg, 4.5) + chk('Акцент', v.acc, v.bg, 3) + chk('Текст описания', v.pgink, v.pg, 4.5) + chk('Заголовки', v.lh, v.pg, 3);
  };
  const drawList = () => { const l = $('.te-list', md); if (l) l.innerHTML = listHtml(); };

  const draw = () => {
    const scrollTop = $('.te-ctrl', md)?.scrollTop || 0;
    md.innerHTML = `<div class="mbox settings te">
      <h3><span>🎨 Редактор тем</span><button class="x" data-te="close" title="Закрыть">✕</button></h3>
      <div class="set-body">
        <nav class="set-nav te-list">${listHtml()}</nav>
        <div class="te-ctrl">${controlsHtml()}</div>
        <div class="te-side"><div class="te-prev-wrap"><div id="te-prev"></div></div><div id="te-contrast" class="te-contrast"></div></div>
      </div>
      <div class="mfoot"><span class="note" style="margin-right:auto">Изменения сохраняются сразу. Тема уезжает вместе с существом в PNG и JSON.</span>
        <button data-te="close">Закрыть</button><button class="primary" data-te="apply">Применить к «${esc(S.cur.name)}»</button></div></div>`;
    $('.te-ctrl', md).scrollTop = scrollTop;
    drawPreview();
  };

  const close = () => { md.hidden = true; md.innerHTML = ''; md.oninput = md.onclick = md.onchange = null; document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  md.hidden = false; draw();
  if (S.cur.art.src) extractPalette(S.cur.art.src).then(p => { palette = p; if (!md.hidden) draw(); }).catch(() => { });

  const setColor = (k, val) => { const t = editable(); t.vars[k] = val; commit(false); syncColorInputs(k, val); };
  const syncColorInputs = (k, val) => { const r = $(`[data-slot="${k}"]`, md); if (r) { $('[data-c]', r).value = val; const h = $('[data-h]', r); if (document.activeElement !== h) h.value = val; } };

  md.oninput = e => {
    const el = e.target;
    if (el.dataset.c) setColor(el.dataset.c, el.value);
    else if (el.dataset.h !== undefined && el.dataset.h) { const v = el.value.trim().toLowerCase(); if (C.valid(v)) setColor(el.dataset.h, v); }
    else if (el.dataset.r) {
      const t = editable(); let v = +el.value; el.nextElementSibling.textContent = v;
      if (el.dataset.r === 'pattern.opacity') v /= 100; if (el.dataset.r === 'pattern.scale') v /= 100;
      setPath(t, el.dataset.r, v); commit(false);
    }
    else if (el.dataset.tc) { const t = editable(); t.tex[el.dataset.tc] = el.value; commit(false); }
    else if (el.dataset.pc !== undefined) { const t = editable(); t.pattern.color = el.value; $('[data-ph]', md).value = el.value; commit(false); }
    else if (el.dataset.ph !== undefined) { const v = el.value.trim(); if (C.valid(v)) { const t = editable(); t.pattern.color = v; $('[data-pc]', md).value = v; commit(false); } }
    else if (el.dataset.teName !== undefined) { const t = editable(); t.ru = el.value || 'Без названия'; saveUserThemes(); fillThemeSelect(); drawList(); }
  };
  md.onchange = e => {
    const el = e.target;
    if (el.dataset.f) { const t = editable(); t.fonts[el.dataset.f] = el.value; commit(false); }
    else if (el.dataset.teOnsb !== undefined) { const t = editable(); t.pattern.onSb = el.checked; commit(false); }
  };
  md.onclick = async e => {
    if (e.target === md) return close();
    const slot = e.target.closest('[data-slot]');
    if (slot && !e.target.matches('input')) { active = slot.dataset.slot; $$('.te-color.active', md).forEach(x => x.classList.remove('active')); slot.classList.add('active'); }
    else if (slot) { active = slot.dataset.slot; $$('.te-color.active', md).forEach(x => x.classList.remove('active')); slot.classList.add('active'); }
    const pick = e.target.closest('[data-pick]'); if (pick) { curK = pick.dataset.pick; draw(); return; }
    const sw = e.target.closest('[data-sw]'); if (sw) { setColor(active, sw.dataset.sw); return; }
    const pat = e.target.closest('[data-pat]'); if (pat) { const t = editable(); t.pattern.type = pat.dataset.pat; if (t.pattern.type !== 'none' && t.pattern.opacity < 0.04) t.pattern.opacity = 0.12; commit(true); return; }
    const b = e.target.closest('[data-te]'); if (!b) return;
    const t = T();
    switch (b.dataset.te) {
      case 'close': close(); break;
      case 'apply': S.cur.layout.theme = curK; fillThemeSelect(); change(); toast(`Тема «${t.ru}» применена`); draw(); break;
      case 'new': { const n = normTheme(JSON.parse(JSON.stringify(t))); n.k = 'u' + uid(); n.ru = 'Новая тема'; USER_THEMES.push(n); curK = n.k; commit(true); fillThemeSelect(); $('[data-te-name]', md)?.select(); break; }
      case 'dup': { const n = normTheme(JSON.parse(JSON.stringify(t))); n.k = 'u' + uid(); n.ru = t.ru + ' (копия)'; USER_THEMES.push(n); curK = n.k; commit(true); fillThemeSelect(); break; }
      case 'del': {
        if (!confirm(`Удалить тему «${t.ru}»? Существа с этой темой станут «Пергаментом».`)) break;
        USER_THEMES = USER_THEMES.filter(x => x.k !== t.k);
        S.lib.forEach(m => { if (m.layout.theme === t.k) { m.layout.theme = 'parchment'; DB.put(m); } });
        curK = 'parchment'; commit(true); fillThemeSelect(); renderPreview(); break;
      }
      case 'auto-light': case 'auto-dark': {
        if (!palette.length) { toast('Цвета арта ещё не готовы'); break; }
        const n = normTheme(JSON.parse(JSON.stringify(t.builtin ? t : t)));
        if (t.builtin) { n.k = 'u' + uid(); n.ru = `${S.cur.name}: ${b.dataset.te === 'auto-dark' ? 'тёмная' : 'светлая'}`; USER_THEMES.push(n); curK = n.k; }
        themeFromPalette(T(), palette, b.dataset.te === 'auto-dark'); commit(true); fillThemeSelect();
        toast('Тема собрана из цветов арта. Нажмите «Применить», чтобы поставить её существу.', 4500); break;
      }
      case 'img': {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
        inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const d = await processImageFile(f); const tt = editable(); tt[b.dataset.key] = d.src; commit(true); };
        inp.click(); break;
      }
      case 'imgdel': { const tt = editable(); tt[b.dataset.key] = ''; commit(true); break; }
      case 'exp': download(new Blob([JSON.stringify({ app: 'monster-forge', themes: USER_THEMES }, null, 1)], { type: 'application/json' }), 'grimoire-themes.json'); break;
      case 'imp': {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
        inp.onchange = async () => {
          try { const d = JSON.parse(await inp.files[0].text()); const n0 = USER_THEMES.length; (d.themes || []).forEach(adoptTheme); toast(`Добавлено тем: ${USER_THEMES.length - n0}`); draw(); }
          catch { toast('Не удалось прочитать файл'); }
        };
        inp.click(); break;
      }
    }
  };
}
