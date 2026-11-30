/* Предметы: данные, карточка, форма редактора.
   Предмет хранится как обычный документ библиотеки с kind:'item' и полем item,
   поэтому у него работают арт, описание, темы, раскладка страницы, история и экспорт. */
'use strict';

// категория → род (для согласования редкости): m — мужской, n — средний, f — женский, p — множественное
const ITEM_CATS = [
  ['Оружие', 'n'], ['Доспех', 'm'], ['Броня', 'f'], ['Щит', 'm'], ['Зелье', 'n'], ['Расходник', 'm'], ['Кольцо', 'n'], ['Жезл', 'm'], ['Посох', 'm'],
  ['Волшебная палочка', 'f'], ['Свиток', 'm'], ['Боеприпасы', 'p'], ['Чудесный предмет', 'm'], ['Снаряжение', 'n'],
];
const ITEM_CAT_NAMES = ITEM_CATS.map(c => c[0]);
const RARITIES = [
  { k: 'common', ru: 'Обычный', f: ['обычный', 'обычное', 'обычная', 'обычные'], c: '#8a8a8a' },
  { k: 'uncommon', ru: 'Необычный', f: ['необычный', 'необычное', 'необычная', 'необычные'], c: '#2f9e44' },
  { k: 'rare', ru: 'Редкий', f: ['редкий', 'редкое', 'редкая', 'редкие'], c: '#2f6fd6' },
  { k: 'veryrare', ru: 'Очень редкий', f: ['очень редкий', 'очень редкое', 'очень редкая', 'очень редкие'], c: '#8b46c9' },
  { k: 'legendary', ru: 'Легендарный', f: ['легендарный', 'легендарное', 'легендарная', 'легендарные'], c: '#d9730d' },
  { k: 'artifact', ru: 'Артефакт', f: ['артефакт', 'артефакт', 'артефакт', 'артефакт'], c: '#c0392b' },
  { k: 'varies', ru: 'Редкость варьируется', f: ['редкость варьируется', 'редкость варьируется', 'редкость варьируется', 'редкость варьируется'], c: '#8a7a5a' },
];
const PROP_MODES = [
  { k: 'passive', ru: 'Пассивное', head: 'Пассивные свойства' },
  { k: 'active', ru: 'Активное', head: 'Активные свойства' },
  { k: 'curse', ru: 'Проклятие', head: 'Проклятие' },
];
const CURRENCIES = ['мм', 'см', 'эм', 'зм', 'пм'];

function blankItemData() {
  return { cat: 'Чудесный предмет', sub: '', rarity: 'uncommon', rarityColor: true, attune: false, attuneBy: '',
    cost: '', cur: 'зм', weight: '', charges: '', recharge: '', desc: '', props: [] };
}
function normItem(it) {
  const n = deepMerge(blankItemData(), it || {});
  if (!Array.isArray(n.props)) n.props = [];
  n.props = n.props.map(p => ({ id: p.id || uid(), name: p.name || '', text: p.text || '', mode: PROP_MODES.some(x => x.k === p.mode) ? p.mode : 'passive' }));
  if (!RARITIES.some(r => r.k === n.rarity)) n.rarity = 'uncommon';
  return n;
}
function blankItem() {
  const m = blankMonster();
  Object.assign(m, { kind: 'item', name: 'Новый предмет', item: blankItemData() });
  m.layout.columns = 1; m.layout.sbWidth = 420;
  Object.assign(m.art, { sides: 'b', soft: 55 });
  Object.assign(m.page, { width: 700, minH: 880, art: { x: 0, y: 0, w: 700, h: 430 }, lore: { x: 40, y: 450, w: 270 }, block: { x: 330, y: 400, w: 340 } });
  return m;
}
/* Раскладка страницы предмета под пропорции арта (ar = высота / ширина).
   Широкий арт: шапка во всю ширину, описание и карточка под ней.
   Высокий арт (меч, посох, зелье): узкая колонка слева целиком, карточка справа, описание под артом. */
function itemLayout(ar) {
  ar = +ar || 0;
  if (ar > 0.85) {
    const w = Math.round(Math.min(330, Math.max(220, 720 / ar))), h = Math.round(Math.min(760, w * ar));
    return { sides: 'rb', art: { x: 0, y: 0, w, h }, lore: { x: 24, y: h + 16, w: 290 }, block: { x: 340, y: 40, w: 330 } };
  }
  const h = ar ? Math.round(Math.min(480, Math.max(260, 700 * ar))) : 430;
  return { sides: 'b', art: { x: 0, y: 0, w: 700, h }, lore: { x: 40, y: h + 20, w: 270 }, block: { x: 330, y: h - 30, w: 340 } };
}
const ITEM_OLD_POS = JSON.stringify([{ x: 0, y: 0, w: 700, h: 430 }, { x: 40, y: 450, w: 270 }, { x: 330, y: 400, w: 340 }]);
const itemPosKey = p => JSON.stringify([p.art, p.lore, p.block].map(o => ({ x: +o.x, y: +o.y, w: +o.w, ...('h' in o ? { h: +o.h } : {}) })));
/* Раскладку никто не двигал: стоит старая стандартная или подобранная под текущий арт */
function itemLayoutUntouched(m) {
  const k = itemPosKey(m.page);
  return k === ITEM_OLD_POS || k === itemPosKey(itemLayout(m.art.src ? m.art.ar : 0));
}
/* Поставить раскладку под арт и вписать картинку в рамку */
function applyItemLayout(m) {
  const L = itemLayout(m.art.src ? m.art.ar : 0);
  Object.assign(m.page, { art: L.art, lore: L.lore, block: L.block });
  m.art.sides = L.sides;
  if (m.art.src) Object.assign(m.art, { zoom: Math.round(100 * Math.max(1, (L.art.h / L.art.w) / (m.art.ar || 1))), x: 50, y: 50 });
}
/* Старые предметы с артом в прежней стандартной раскладке: переложить под арт один раз при открытии */
function fixItemLayout(m) {
  if (m.kind !== 'item' || !m.art.src || m.art.locked) return;
  if (itemPosKey(m.page) === ITEM_OLD_POS && m.art.sides === 'b' && itemPosKey(itemLayout(m.art.ar)) !== ITEM_OLD_POS) applyItemLayout(m);
}
const pid = (name, text, mode) => ({ id: uid(), name, text, mode });
function sampleItem() {
  const m = blankItem();
  m.name = 'Кольцо пепельной клятвы'; m.tags = ['пример', 'кольцо'];
  Object.assign(m.item, {
    cat: 'Кольцо', rarity: 'rare', attune: true, attuneBy: '', cost: '4000', weight: '', charges: '3', recharge: 'восстанавливает {1d3} заряда ежедневно на рассвете',
    desc: 'Чёрное железное кольцо, на внутренней стороне которого выбиты имена павших. Оно всегда чуть тёплое.',
    props: [
      pid('Тлеющая защита', 'Пока вы носите кольцо, вы получаете +1 к КД и сопротивление огненному урону.', 'passive'),
      pid('Пепельная вспышка', 'Действием вы тратите 1 заряд и окутываете себя пеплом. Каждое существо в пределах 10 фт. от вас должно преуспеть в спасброске Телосложения Сл 15, иначе получит {2d6} огненного урона и будет ослеплено до конца вашего следующего хода.', 'active'),
      pid('Клятва не забыта', 'Если вы умираете, нося кольцо, ваше имя проступает на нём среди прочих. Снять кольцо можно только после заклинания *снятие проклятия*.', 'curse'),
    ],
  });
  m.lore = [{ id: uid(), style: 'h1', title: 'Клятва над пеплом', text: 'Такие кольца ковали для стражей погребальных костров. Каждый носивший давал клятву не покидать пост, и кольцо помнит эту клятву дольше, чем люди.' }];
  return m;
}

/* ---------- карточка предмета ---------- */
function itemMetaText(m) {
  const it = m.item;
  const g = (ITEM_CATS.find(c => c[0] === it.cat) || [0, 'm'])[1];
  const r = RARITIES.find(x => x.k === it.rarity) || RARITIES[1];
  const rw = r.f['mnfp'.indexOf(g)];
  const cat = esc(it.cat || 'Предмет') + (it.sub.trim() ? ` (${esc(it.sub.trim())})` : '');
  const rar = it.rarityColor ? `<span class="it-rar" style="color:${r.c}">${esc(rw)}</span>` : esc(rw);
  const att = it.attune ? ` (требуется настройка${it.attuneBy.trim() ? ' ' + esc(it.attuneBy.trim()) : ''})` : '';
  return `${cat}, ${rar}${att}`;
}
function renderItemCard(m) {
  const it = m.item, ctx = { m, c: calc(m) };
  const TT = s => dmgDecor(fmtLine(s, ctx), 'text', m);
  let h = `<div class="sb-top" data-focus="name"><h2 class="sb-name">${esc(m.name || 'Без названия')}</h2>` +
    `<div class="sb-meta" data-focus="imeta">${itemMetaText(m)}</div></div><div class="sb-rule"></div>`;
  if (it.desc.trim()) h += `<div class="it-desc" data-focus="idesc">${it.desc.split('\n').filter(x => x.trim()).map(p => `<p>${TT(p)}</p>`).join('')}</div>`;
  if (String(it.charges).trim()) {
    h += `<div class="sb-props" data-focus="icharges"><p class="sb-prop"><b>Заряды</b> ${esc(it.charges)}${it.recharge.trim() ? `; ${TT(it.recharge.trim())}` : ''}</p></div>`;
  }
  for (const md of PROP_MODES) {
    const list = it.props.filter(p => p.mode === md.k);
    if (!list.length) continue;
    h += `<div class="sb-sec it-sec it-${md.k}" data-focus="iprops"><h3>${md.head}</h3>` +
      list.map(p => entryHtml(p, ctx, 'prop').replace('data-focus="entry:prop:', 'data-focus="prop:')).join('') + '</div>';
  }
  const cost = String(it.cost).trim(), w = String(it.weight).trim();
  if (cost || w) {
    h += `<div class="sb-rule"></div><div class="it-foot" data-focus="icost">${cost ? `<span><b>Стоимость</b> ${esc(cost)}${/^\d[\d\s]*$/.test(cost) ? ' ' + esc(it.cur) : ''}</span>` : ''}` +
      `${w ? `<span><b>Вес</b> ${esc(w)}${/^[\d.,\s]+$/.test(w) ? ' фнт.' : ''}</span>` : ''}</div>`;
  }
  return `<div class="sb sb-14 cols-1 it-card"><div class="sb-body">${h}</div></div>`;
}

window.PREVIEW_CSS += `
.it-card .it-rar{font-weight:700}
.it-card .it-desc{font-style:italic;margin:2px 0 6px}
.it-card .it-desc p{margin:0 0 4px}
.it-card .it-sec h3{font-size:17px;margin:8px 0 4px}
.it-card .it-curse h3{color:#9b1c1c;border-color:#9b1c1c}
.it-card .it-foot{display:flex;flex-wrap:wrap;gap:4px 18px;color:var(--acc);font-size:13px}
.it-card .it-foot b{font-weight:700}
`;

/* ---------- редактор ---------- */
const ITEM_NAV = [
  ['Предмет', ['item', 'iprops', 'icost']],
  ['Оформление', ['art', 'ilayout', 'ihelp']],
];
const ITEM_META = {
  item: { t: 'Предмет', c: '#d8a548', open: true },
  iprops: { t: 'Свойства', c: '#a986d9', open: true },
  icost: { t: 'Стоимость, вес, заряды', c: '#e6a23c', open: true },
  ilayout: { t: 'Раскладка', c: '#9aa3b2', open: false },
  ihelp: { t: 'Подсказки', c: '#c8c07a', open: false },
};
const ITEM_ICONS = {
  item: '<path d="M14.5 3.5l6 6-9.5 9.5-6-6z"/><path d="M5 13l-2 2 6 6 2-2M3.5 20.5l2-2"/><path d="M13 8l3 3"/>',
  iprops: '<path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z"/>',
  icost: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.5-1-1.6-1.6-2.8-1.6-1.6 0-2.8.9-2.8 2.1 0 2.9 5.8 1.4 5.8 4.4 0 1.2-1.3 2.2-3 2.2-1.3 0-2.4-.6-2.9-1.6M12 5.5v2M12 16.5v2"/>',
  ilayout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9.5h18M11 9.5V21"/>',
  ihelp: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.6.6.8 1.3.8 2.4h6c0-1.1.2-1.8.8-2.4A6 6 0 0 0 12 3z"/>',
};

function propCard(p) {
  return `<div class="ent prop-item dnd-item" data-pid="${p.id}">
    <div class="ent-top"><span class="drag" title="Перетащить">⋮⋮</span>
      <input data-pf="name" value="${esc(p.name)}" placeholder="Название свойства">
      <select data-pf="mode">${PROP_MODES.map(x => opt(x.k, x.ru, p.mode)).join('')}</select>
      <button data-act="prop-dup" title="Дублировать">⧉</button>
      <button data-act="prop-del" title="Удалить">✕</button></div>
    <textarea data-pf="text" rows="2" placeholder="Что делает свойство. Можно писать {2d6} огненного урона">${esc(p.text)}</textarea></div>`;
}
function renderProps() {
  const box = $('#prop-list'); if (!box) return;
  box.innerHTML = S.cur.item.props.map(propCard).join('');
  $$('textarea', box).forEach(autosize);
  const c = $('[data-cnt="iprops"]'); if (c) c.textContent = S.cur.item.props.length || '';
  const b = $('[data-badge="iprops"]'); if (b) b.textContent = S.cur.item.props.length || '';
}

function buildItemForm() {
  $('#editor').innerHTML = `
  ${groupHead('Предмет')}${cardHead('item')}<div class="body grid">
    ${F('Название', 'name', 'wide')}
    <label class="fld s3"><span>Категория</span><div class="combo">
      <input type="text" data-bind="item.cat" data-f="imeta" placeholder="выберите или впишите">
      <button type="button" data-act="combo" data-bind-to="item.cat" data-list="icats" title="Показать все варианты">▾</button></div></label>
    ${F('Уточнение (в скобках)', 'item.sub', 's3', 'placeholder="длинный меч, любой лёгкий…"')}
    <label class="fld s3"><span>Редкость</span><select data-bind="item.rarity">${RARITIES.map(r => opt(r.k, r.ru)).join('')}</select></label>
    <label class="chk" style="grid-column:span 3;align-self:end"><input type="checkbox" data-bind="item.rarityColor"> Цвет редкости в подписи</label>
    <label class="chk" style="grid-column:span 3"><input type="checkbox" data-bind="item.attune" data-f="iattune"> Требуется настройка</label>
    ${F('Кем (необязательно)', 'item.attuneBy', 's3', 'placeholder="волшебником, жрецом…"')}
    <label class="fld wide"><span>Теги для библиотеки (через запятую)</span><div class="combo"><input type="text" data-bind="tags" data-type="tags" placeholder="кольцо, награда, кампания Пепел"><button type="button" data-act="tagpick" title="Выбрать из списка тегов">▾</button></div></label>
  </div></details>

  ${cardHead('iprops', { cnt: 'iprops' })}<div class="body grid">
    <label class="fld wide"><span>Короткое описание на карточке (курсивом)</span><textarea class="auto" rows="2" data-bind="item.desc" data-f="idesc" placeholder="Как выглядит предмет. Длинная история пишется в «Обложка и лор»."></textarea></label>
    <div class="fld wide"><span>Свойства (группируются на карточке по типу, порядок меняется за ⋮⋮)</span></div>
    <div class="ents fld wide" data-dnd="prop" id="prop-list"></div>
    <div class="ent-actions fld wide" style="flex-direction:row;flex-wrap:wrap">
      <button data-act="prop-add" data-mode="passive">+ Пассивное</button>
      <button data-act="prop-add" data-mode="active">+ Активное</button>
      <button data-act="prop-add" data-mode="curse">+ Проклятие</button>
    </div>
  </div></details>

  ${cardHead('icost')}<div class="body grid">
    <label class="fld s2"><span>Стоимость</span><input type="text" data-bind="item.cost" data-f="icost" placeholder="500"></label>
    <label class="fld s1"><span>Монета</span><select data-bind="item.cur">${CURRENCIES.map(c => opt(c, c)).join('')}</select></label>
    <label class="fld s3"><span>Вес, фнт.</span><input type="text" data-bind="item.weight" placeholder="1"></label>
    <p class="note wide">Пустые поля на карточку не попадают. Можно писать текстом: «бесценно», «½».</p>
    <label class="fld s2"><span>Заряды</span><input type="text" data-bind="item.charges" data-f="icharges" placeholder="7"></label>
    ${F('Восстановление зарядов', 'item.recharge', 's4', 'placeholder="восстанавливает {1d6+1} заряд ежедневно на рассвете"')}
  </div></details>

  ${groupHead('Оформление')}${ART_CARD_HTML()}

  ${cardHead('ilayout')}<div class="body grid">
    <label class="chk" style="grid-column:span 3"><input type="checkbox" data-bind="layout.dmgColor" data-f="dmg"> Цвет урона по типу</label>
    <label class="chk" style="grid-column:span 3"><input type="checkbox" data-bind="layout.dmgIcons"> Значки у урона</label>
    <label class="fld wide"><span>Ширина карточки (режим «Только карточка»)</span><input type="range" min="260" max="900" step="10" data-bind="layout.sbWidth" data-type="num"></label>
    <div class="fld wide"><span>Элементы страницы</span></div>
    <label class="chk" style="grid-column:span 2"><input type="checkbox" data-bind="page.showArt"> Арт</label>
    <label class="chk" style="grid-column:span 2"><input type="checkbox" data-bind="page.showLore"> Описание</label>
    <label class="chk" style="grid-column:span 2"><input type="checkbox" data-bind="page.showBlock"> Карточка</label>
    <label class="fld s3"><span>Ширина страницы, px</span><input type="number" min="300" step="10" data-bind="page.width" data-type="num"></label>
    <label class="fld s3"><span>Мин. высота страницы, px</span><input type="number" min="300" step="10" data-bind="page.minH" data-type="num"></label>
    <div class="fld s3"><span>&nbsp;</span><button data-act="item-layout-reset">Сбросить раскладку</button></div>
  </div></details>

  ${cardHead('ihelp', { cls: 'help' })}<div class="body">
    <ul>
      <li><code>{2d6}</code> → «7 (2к6)» средний урон с костями</li>
      <li><code>*курсив*</code>, <code>**жирный**</code>; строка с «- » становится пунктом списка</li>
      <li>Урон в тексте раскрашивается, если включено в «Раскладке»</li>
      <li>На странице арт, описание и карточку можно двигать мышью, как у существ</li>
    </ul>
  </div></details>`;
  fillForm(); renderLore(); renderProps(); syncTop();
  requestAnimationFrame(spyRail);
}
