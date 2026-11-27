/* Блок заклинаний: форма и подсказки названий */
'use strict';

/* ================= ЗАКЛИНАНИЯ: ФОРМА ================= */
const SPELL_NAMES = [
  // заговоры
  'брызги кислоты', 'волшебная рука', 'вспышка мечей', 'леденящее прикосновение', 'малая иллюзия', 'огненный снаряд', 'ядовитые брызги', 'луч холода',
  'мистический заряд', 'фокусы', 'указание', 'сопротивление', 'священное пламя', 'свет', 'пляшущие огоньки', 'починка', 'сообщение', 'электрошок',
  'злая насмешка', 'дубинка', 'сотворение пламени', 'искусство друидов', 'чудотворство', 'уход за умирающим', 'дружба', 'погребальный звон', 'кнут из шипов',
  // 1
  'волшебная стрела', 'щит', 'доспехи мага', 'огненные ладони', 'волна грома', 'усыпление', 'очарование личности', 'лечение ран', 'лечащее слово', 'благословение',
  'порча', 'нанесение ран', 'сглаз', 'туманное облако', 'опутывание', 'обнаружение магии', 'маскировка', 'безмолвный образ', 'падение пёрышком', 'прыжок', 'приказ',
  'щит веры', 'ведьмин снаряд', 'цветной шарик', 'луч болезни', 'адское возмездие', 'поиск фамильяра', 'понимание языков', 'дружба с животными', 'огонь фей',
  'жуткий смех Таши', 'поспешное отступление', 'направленный снаряд', 'обнаружение зла и добра', 'защита от зла и добра', 'героизм', 'ухищрение', 'божественное благоволение',
  // 2
  'невидимость', 'туманный шаг', 'паутина', 'удержание личности', 'палящий луч', 'отражения', 'размытый образ', 'тишина', 'тьма', 'пылающий клинок',
  'раскалённый металл', 'духовное оружие', 'малое восстановление', 'подмога', 'дребезги', 'кислотная стрела Мельфа', 'корона безумия', 'внушение', 'обнаружение мыслей',
  'увеличение/уменьшение', 'порыв ветра', 'паучье лазание', 'луч слабости', 'лунный луч', 'тёмное зрение', 'стук', 'бесследное передвижение', 'терновая поросль',
  // 3
  'огненный шар', 'молния', 'контрзаклинание', 'рассеивание магии', 'полёт', 'ускорение', 'замедление', 'ужас', 'гипнотический узор', 'восставший труп',
  'возрождение', 'духовные стражи', 'прикосновение вампира', 'зловонное облако', 'снятие проклятия', 'проклятие', 'мерцание', 'призыв молнии', 'метель',
  'языки', 'подводное дыхание', 'хождение по воде', 'газообразная форма', 'призыв животных', 'стена ветра',
  // 4
  'изгнание', 'град', 'огненная стена', 'высшая невидимость', 'смятение', 'превращение', 'усыхание', 'переносящая дверь', 'каменная кожа', 'огненный щит',
  'чёрные щупальца Эварда', 'магический глаз', 'страж веры', 'свобода перемещения', 'призыв малых элементалей', 'смертельная защита', 'каменная стена',
  // 5
  'конус холода', 'удержание чудовища', 'ядовитое облако', 'стена силы', 'телекинез', 'подчинение личности', 'изменение памяти', 'нашествие насекомых',
  'небесный огонь', 'массовое лечение ран', 'воскрешение', 'высшее восстановление', 'сновидение', 'наблюдение', 'круг телепортации', 'призыв элементаля', 'обет',
  // 6
  'цепная молния', 'дезинтеграция', 'круг смерти', 'разящее око', 'массовое внушение', 'вред', 'полное исцеление', 'истинное зрение', 'солнечный луч',
  'шар неуязвимости', 'ледяная стена', 'создание нежити', 'запрет', 'пир героев',
  // 7
  'перст смерти', 'огненная буря', 'телепортация', 'обратная гравитация', 'уход в иной мир', 'призматические брызги', 'регенерация', 'божественное слово', 'эфирность', 'клинок смерти? (свой вариант)',
  // 8
  'землетрясение', 'слово силы: оглушение', 'подчинение чудовища', 'слабоумие', 'солнечный ожог', 'испепеляющее облако', 'лабиринт', 'антимагическое поле',
  // 9
  'слово силы: смерть', 'метеоритный дождь', 'остановка времени', 'исполнение желаний', 'врата', 'истинное воскрешение', 'предвидение', 'истинное превращение', 'жуть',
].filter(n => !n.includes('?'));

const spellRows = sp => sp.kind === 'slots' ? sp.slotRows : sp.freqRows;
function spellsCardHtml() { return `${cardHead('spells', { f: 'spells' })}<div class="body grid" id="spells-body"></div></details>`; }
function renderSpellsBody() {
  const box = $('#spells-body'); if (!box) return;
  const m = S.cur, sp = m.spells;
  const rows = spellRows(sp).map((r, i) => sp.kind === 'slots'
    ? `<div class="sp-row" data-i="${i}">
        <select data-sp="lvl">${Array.from({ length: 10 }, (_, l) => opt(l, l ? `${l} уровень` : 'Заговоры', r.lvl)).join('')}</select>
        ${+r.lvl ? `<input data-sp="slots" value="${esc(r.slots)}" placeholder="${autoSlots(sp.level, +r.lvl)}" title="Ячейки (пусто — по уровню заклинателя)">` : '<span class="sp-inf">∞</span>'}
        <input data-sp="spells" data-spellac value="${esc(r.spells)}" placeholder="названия через запятую">
        <button data-act="sp-del" title="Убрать строку">✕</button></div>`
    : `<div class="sp-row fr" data-i="${i}">
        <select data-sp="freq">${[...new Set([...SPELL_FREQS, r.freq])].map(f => opt(f, f, r.freq)).join('')}</select>
        <input data-sp="spells" data-spellac value="${esc(r.spells)}" placeholder="названия через запятую">
        <button data-act="sp-del" title="Убрать строку">✕</button></div>`).join('');
  box.innerHTML = `
    <label class="chk"><input type="checkbox" data-bind="spells.on" data-f="spells"> Существо использует заклинания</label>
    <label class="fld s3"><span>Формат</span><select data-bind="spells.kind"><option value="slots">Заклинатель с ячейками</option><option value="innate">Врождённое колдовство (N/день)</option><option value="2024">Формат 5e 2024 (N/день)</option></select></label>
    <label class="fld s3"><span>Базовая характеристика</span><select data-bind="spells.ab">${ABIL.map(a => opt(a, ABIL_NOM[a])).join('')}</select></label>
    <div class="fld wide calc" data-calc="spells"></div>
    ${sp.kind === 'slots' ? `<label class="fld s2"><span>Уровень заклинателя</span><input type="number" min="1" max="20" data-bind="spells.level" data-type="num"></label>
      <label class="fld s4"><span>Чьи заклинания (необязательно)</span><input data-bind="spells.cls" placeholder="волшебника, жреца, колдуна…"></label>` : ''}
    <label class="fld s2"><span>Название блока</span><input data-bind="spells.name" placeholder="авто"></label>
    <label class="fld s2"><span>Раздел</span><select data-bind="spells.section"><option value="">Авто</option><option value="traits">Особенности</option><option value="actions">Действия</option><option value="bonus">Бонусные действия</option></select></label>
    <label class="fld s2"><span>Место</span><select data-bind="spells.pos"><option value="end">В конце раздела</option><option value="start">В начале</option></select></label>
    <div class="fld wide"><span>${sp.kind === 'slots' ? 'Заклинания по уровням' : 'Заклинания по частоте'} · начните печатать, появятся подсказки</span></div>
    <div class="fld wide sp-rows">${rows}</div>
    <div class="fld wide" style="flex-direction:row"><button data-act="sp-add">+ ${sp.kind === 'slots' ? 'Уровень заклинаний' : 'Строка'}</button></div>
    <label class="fld wide"><span>Примечание под списком (необязательно)</span><textarea class="auto" rows="1" data-bind="spells.note" placeholder="*Накладывает на себя заранее, перед боем."></textarea></label>`;
  fillForm(); updateCalc();
}
function updateSpellsCalc() {
  const m = S.cur, sp = m.spells, el = $('[data-calc="spells"]'); if (!el) return;
  const c = calc(m), mod = c.mods[sp.ab];
  el.textContent = `Сл спасброска ${8 + c.pb + mod} · ${sign(c.pb + mod)} к попаданию атаками заклинаниями`;
  $$('#spells-body .sp-row').forEach(row => { const r = spellRows(sp)[+row.dataset.i]; const inp = $('[data-sp="slots"]', row); if (inp && r) inp.placeholder = autoSlots(sp.level, +r.lvl); });
  const b = $('[data-badge="spells"]'); if (b) b.textContent = sp.on ? '✓' : '';
}
function spellsInput(t) {
  const sp = S.cur.spells, row = t.closest('.sp-row'), r = spellRows(sp)[+row.dataset.i]; if (!r) return;
  const f = t.dataset.sp; r[f] = f === 'lvl' ? +t.value : t.value;
  if (f === 'lvl') { renderSpellsBody(); }
  change();
}
function spellsClick(act, b) {
  const sp = S.cur.spells, rows = spellRows(sp);
  if (act === 'sp-add') {
    if (sp.kind === 'slots') { const used = rows.map(r => +r.lvl); let l = 0; while (used.includes(l) && l < 9) l++; rows.push({ lvl: l, slots: '', spells: '' }); }
    else rows.push({ freq: '1/день каждое', spells: '' });
    renderSpellsBody(); change(); $$('#spells-body [data-sp="spells"]').at(-1)?.focus();
  } else if (act === 'sp-del') { rows.splice(+b.closest('.sp-row').dataset.i, 1); renderSpellsBody(); change(); }
}

/* Подсказки названий заклинаний */
function initSpellAutocomplete() {
  const p = $('#pop'); let target = null, items = [], sel = 0;
  const hide = () => { if (target) { p.hidden = true; target = null; } };
  const show = inp => {
    const frag = inp.value.slice(0, inp.selectionStart).split(',').pop().trim().toLowerCase();
    if (frag.length < 2) return hide();
    items = SPELL_NAMES.filter(n => n.toLowerCase().includes(frag)).sort((a, b) => a.toLowerCase().indexOf(frag) - b.toLowerCase().indexOf(frag)).slice(0, 8);
    if (!items.length) return hide();
    target = inp; sel = 0; p.onclick = null;
    p.innerHTML = items.map((n, i) => `<button data-ac="${i}" class="${i === sel ? 'sel' : ''}">${esc(n)}</button>`).join('');
    p.hidden = false;
    const r = inp.getBoundingClientRect();
    p.style.left = r.left + 'px'; p.style.top = Math.min(r.bottom + 2, innerHeight - p.offsetHeight - 8) + 'px'; p.style.minWidth = r.width + 'px';
  };
  const pick = i => {
    const inp = target; if (!inp) return;
    const pos = inp.selectionStart, before = inp.value.slice(0, pos), after = inp.value.slice(pos);
    const cut = before.lastIndexOf(',');
    const head = cut >= 0 ? before.slice(0, cut + 1) + ' ' : '';
    const rest = after.replace(/^[^,]*/, '');
    inp.value = (head + items[i] + (rest ? '' : ', ') + rest).replace(/\s+,/g, ',');
    const caret = (head + items[i] + (rest ? '' : ', ')).length;
    inp.setSelectionRange(caret, caret);
    hide(); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus();
  };
  document.addEventListener('input', e => { if (e.target.matches?.('[data-spellac]')) show(e.target); });
  document.addEventListener('keydown', e => {
    if (!target || p.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length; $$('button', p).forEach((b, i) => b.classList.toggle('sel', i === sel)); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(sel); }
    else if (e.key === 'Escape') hide();
  }, true);
  p.addEventListener('mousedown', e => { const b = e.target.closest('[data-ac]'); if (b && target) { e.preventDefault(); pick(+b.dataset.ac); } });
  document.addEventListener('focusout', e => { if (e.target === target) setTimeout(hide, 120); });
}
