/* Данные, правила, расчёты и рендер статблока/страницы */
'use strict';

const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const ABIL_RU = { str: 'СИЛ', dex: 'ЛОВ', con: 'ТЕЛ', int: 'ИНТ', wis: 'МДР', cha: 'ХАР' };
const ABIL_SHORT = { str: 'Сил', dex: 'Лов', con: 'Тел', int: 'Инт', wis: 'Мдр', cha: 'Хар' };
const ABIL_ALIAS = { 'сил': 'str', str: 'str', 'лов': 'dex', dex: 'dex', 'тел': 'con', con: 'con', 'инт': 'int', int: 'int', 'мдр': 'wis', 'муд': 'wis', wis: 'wis', 'хар': 'cha', cha: 'cha' };

const SIZES = [
  { k: 'tiny', ru: 'Крошечный', die: 4 },
  { k: 'small', ru: 'Маленький', die: 6 },
  { k: 'medium', ru: 'Средний', die: 8 },
  { k: 'large', ru: 'Большой', die: 10 },
  { k: 'huge', ru: 'Огромный', die: 12 },
  { k: 'gargantuan', ru: 'Громадный', die: 20 },
];

const SKILLS = [
  { k: 'acrobatics', ru: 'Акробатика', ab: 'dex' },
  { k: 'investigation', ru: 'Анализ', ab: 'int' },
  { k: 'athletics', ru: 'Атлетика', ab: 'str' },
  { k: 'perception', ru: 'Внимательность', ab: 'wis' },
  { k: 'survival', ru: 'Выживание', ab: 'wis' },
  { k: 'performance', ru: 'Выступление', ab: 'cha' },
  { k: 'intimidation', ru: 'Запугивание', ab: 'cha' },
  { k: 'history', ru: 'История', ab: 'int' },
  { k: 'sleight', ru: 'Ловкость рук', ab: 'dex' },
  { k: 'arcana', ru: 'Магия', ab: 'int' },
  { k: 'medicine', ru: 'Медицина', ab: 'wis' },
  { k: 'deception', ru: 'Обман', ab: 'cha' },
  { k: 'nature', ru: 'Природа', ab: 'int' },
  { k: 'insight', ru: 'Проницательность', ab: 'wis' },
  { k: 'religion', ru: 'Религия', ab: 'int' },
  { k: 'stealth', ru: 'Скрытность', ab: 'dex' },
  { k: 'persuasion', ru: 'Убеждение', ab: 'cha' },
  { k: 'animal', ru: 'Уход за животными', ab: 'wis' },
];

const CR_LIST = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))];
const CR_XP = { '0': 10, '1/8': 25, '1/4': 50, '1/2': 100, '1': 200, '2': 450, '3': 700, '4': 1100, '5': 1800, '6': 2300, '7': 2900, '8': 3900, '9': 5000, '10': 5900, '11': 7200, '12': 8400, '13': 10000, '14': 11500, '15': 13000, '16': 15000, '17': 18000, '18': 20000, '19': 22000, '20': 25000, '21': 33000, '22': 41000, '23': 50000, '24': 62000, '25': 75000, '26': 90000, '27': 105000, '28': 120000, '29': 135000, '30': 155000 };
const crNum = cr => { const [a, b] = cr.split('/'); return b ? a / b : +a; };
function pbFor(cr) { const n = crNum(String(cr)); return n < 5 ? 2 : n < 9 ? 3 : n < 13 ? 4 : n < 17 ? 5 : n < 21 ? 6 : n < 25 ? 7 : n < 29 ? 8 : 9; }

const SECTIONS = [
  { k: 'traits', ru: 'Особенности' },
  { k: 'actions', ru: 'Действия' },
  { k: 'bonus', ru: 'Бонусные действия' },
  { k: 'reactions', ru: 'Реакции' },
  { k: 'legendary', ru: 'Легендарные действия' },
  { k: 'lair', ru: 'Действия логова' },
];

const TYPES = ['аберрация', 'зверь', 'небожитель', 'конструкт', 'дракон', 'элементаль', 'фея', 'исчадие', 'великан', 'гуманоид', 'чудовище', 'слизь', 'растение', 'нежить'];
const ALIGNS = ['законно-добрый', 'нейтрально-добрый', 'хаотично-добрый', 'законно-нейтральный', 'нейтральный', 'хаотично-нейтральный', 'законно-злой', 'нейтрально-злой', 'хаотично-злой', 'без мировоззрения', 'любое мировоззрение'];
const DAMAGE_LIST = ['дробящий', 'колющий', 'рубящий', 'дробящий, колющий и рубящий урон от немагических атак',
  'звук', 'излучение', 'кислота', 'некротическая энергия', 'огонь', 'психическая энергия', 'силовое поле', 'холод', 'электричество', 'яд'];
// короткие подписи для окна выбора (в статблок пишется полный текст)
const PRESET_SHORT = { 'дробящий, колющий и рубящий урон от немагических атак': 'Д/К/Р от немагических атак' };
const CONDITIONS = ['бессознательный', 'испуганный', 'истощение', 'невидимый', 'недееспособный', 'оглохший', 'окаменевший',
  'опутанный', 'ослеплённый', 'отравленный', 'очарованный', 'ошеломлённый', 'парализованный', 'сбитый с ног', 'схваченный'];
const LANGUAGES = ['Общий', 'Великаний', 'Гномий', 'Гоблинский', 'Дварфийский', 'Орочий', 'Полуросликов', 'Эльфийский',
  'Бездны', 'Глубинная речь', 'Драконий', 'Инфернальный', 'Небесный', 'Первичный', 'Сильван', 'Подземный',
  'Акван', 'Ауран', 'Игнан', 'Терран', 'Друидический', 'Воровской жаргон',
  'понимает языки, которые знал при жизни, но не говорит', 'понимает Общий, но не говорит', 'все языки', 'телепатия 60 фт.', 'телепатия 120 фт.'];
const SENSE_TYPES = ['тёмное зрение', 'слепое зрение', 'чувство вибрации', 'истинное зрение'];
const SENSE_DISTS = [5, 10, 15, 20, 30, 40, 60, 90, 120, 150, 300, 500];

const DMG_TYPES = ['рубящего урона', 'колющего урона', 'дробящего урона', 'урона огнём', 'урона холодом', 'урона электричеством', 'урона звуком', 'урона кислотой', 'урона ядом', 'некротического урона', 'урона излучением', 'психического урона', 'урона силовым полем'];

const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sign = n => (n >= 0 ? '+' : '−') + Math.abs(n);
const fmtNum = n => n.toLocaleString('ru-RU');

function blankMonster() {
  return {
    id: uid(), created: Date.now(), updated: Date.now(), v: 1,
    edition: '2014', name: 'Новое существо', shortName: '', size: 'medium', type: 'гуманоид', alignment: 'нейтральный', metaOverride: '', tags: [],
    ac: 12, acNote: '', hp: { count: 4, die: 'auto', bonus: '', manual: '' }, speed: '30 фт.', init: '',
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saves: {}, skills: {},
    vuln: '', res: '', imm: '', condImm: '', senses: '', languages: '', cr: '1', showPb: false, passInsight: true, passInvest: true,
    sections: { traits: [], actions: [], bonus: [], reactions: [], legendary: [], lair: [] },
    legendaryCount: 3, legendaryIntro: '', lairIntro: '',
    art: { src: '', thumb: '', ar: 1, zoom: 100, x: 50, y: 50, edge: 'brush', soft: 50, sides: 'rb', seed: 3, edgeV: 2, credit: '', locked: false },
    lore: [],
    spells: { on: false, kind: 'slots', ab: 'int', level: 5, cls: '', name: '', section: '', pos: 'end', note: '',
      slotRows: [{ lvl: 0, slots: '', spells: '' }, { lvl: 1, slots: '', spells: '' }],
      freqRows: [{ freq: 'Неограниченно', spells: '' }, { freq: '3/день каждое', spells: '' }, { freq: '1/день каждое', spells: '' }] },
    layout: { mode: 'page', columns: 2, theme: 'parchment', sbWidth: 760, dmgColor: false, dmgIcons: false, order: SECTIONS.map(s => s.k), breaks: { actions: true } },
    page: {
      width: 816, minH: 1056, showArt: true, showLore: true, showBlock: true, footer: '',
      art: { x: 0, y: 0, w: 470, h: 620 }, lore: { x: 482, y: 56, w: 304 }, block: { x: 28, y: 560, w: 760 },
    },
    spread: {
      art: { x: 0, y: 0, w: 816, h: 600 }, lore: { x: 52, y: 640, w: 712 }, block: { x: 28, y: 44, w: 760 },
      loreCols: 2, footerLeft: '',
    },
  };
}

function deepMerge(base, src) {
  if (Array.isArray(base)) return Array.isArray(src) ? src : base;
  if (base && typeof base === 'object') {
    const o = { ...base };
    if (src && typeof src === 'object' && !Array.isArray(src)) for (const k in src) o[k] = k in base ? deepMerge(base[k], src[k]) : src[k];
    return o;
  }
  return src === undefined || src === null ? base : src;
}

function normalize(m) {
  const n = deepMerge(blankMonster(), m || {});
  for (const s of SECTIONS) {
    if (!Array.isArray(n.sections[s.k])) n.sections[s.k] = [];
    n.sections[s.k] = n.sections[s.k].map(e => ({ id: e.id || uid(), name: e.name || '', text: e.text || '' }));
    if (!n.layout.order.includes(s.k)) n.layout.order.push(s.k);
  }
  n.layout.order = n.layout.order.filter(k => SECTIONS.some(s => s.k === k));
  n.lore = (n.lore || []).map(l => ({ id: l.id || uid(), style: l.style || 'h1', title: l.title || '', text: l.text || '' }));
  if (!Array.isArray(n.tags)) n.tags = String(n.tags || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!CR_LIST.includes(String(n.cr))) n.cr = '1';
  n.cr = String(n.cr);
  if (n.kind === 'item' && typeof normItem === 'function') { n.item = normItem(n.item); fixItemLayout(n); }
  if (!(m && m.art && m.art.edgeV >= 2)) { if (n.art.edge === 'torn') n.art.edge = 'brush'; n.art.edgeV = 2; }
  return n;
}

/* ---------- расчёты ---------- */
function calc(m) {
  const mods = {};
  ABIL.forEach(a => mods[a] = Math.floor(((+m.abilities[a] || 0) - 10) / 2));
  const pb = pbFor(m.cr);
  const saves = {};
  ABIL.forEach(a => saves[a] = mods[a] + (m.saves[a] ? pb : 0));
  const skill = k => { const s = SKILLS.find(x => x.k === k); return mods[s.ab] + pb * (m.skills[k] || 0); };
  const passive = 10 + skill('perception');
  const passInsight = 10 + skill('insight');
  const passInvest = 10 + skill('investigation');
  const size = SIZES.find(s => s.k === m.size) || SIZES[2];
  const die = (!m.hp.die || m.hp.die === 'auto') ? size.die : +m.hp.die;
  const n = Math.max(0, +m.hp.count || 0);
  const bonus = (m.hp.bonus === '' || m.hp.bonus == null) ? n * mods.con : (+m.hp.bonus || 0);
  const avg = Math.max(1, Math.floor(n * (die + 1) / 2) + bonus);
  const hpAuto = `${avg} (${n}к${die}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''})`;
  const hpText = (m.hp.manual || '').trim() || hpAuto;
  const xp = CR_XP[m.cr] ?? 0;
  const init = (m.init !== '' && m.init != null && !isNaN(+m.init)) ? +m.init : mods.dex;
  return { mods, pb, saves, skill, passive, passInsight, passInvest, die, avg, bonus, hpAuto, hpText, xp, init };
}

function autoMeta(m) {
  const size = (SIZES.find(s => s.k === m.size) || SIZES[2]).ru;
  const left = [size, m.type].filter(Boolean).join(' ');
  return [left, m.alignment].filter(Boolean).join(', ');
}

function defaultLegIntro(m) {
  return m.edition === '2024'
    ? 'Использования легендарных действий: {N} ({N+1} в логове). Сразу после хода другого существа {имя} может потратить одно использование, чтобы совершить одно из следующих действий. {имя} восстанавливает все использования в начале своего хода.'
    : '{имя} может совершить {N} легендарных действия, выбирая из представленных ниже вариантов. За один раз можно использовать только одно легендарное действие, и только в конце хода другого существа. {имя} восстанавливает использованные легендарные действия в начале своего хода.';
}
const DEFAULT_LAIR = 'Находясь в своём логове, {имя} может совершать действия логова. При значении инициативы 20 (проигрыш при ничьей) {имя} совершает одно из следующих действий; одно и то же действие нельзя использовать два раунда подряд.';

/* ---------- разметка текста ---------- */
const abKey = s => ABIL_ALIAS[String(s).toLowerCase()];

/* «+сил+1−2» → сумма; null, если встретилось непонятное слово */
function sumTerms(s, c) {
  let total = 0;
  for (const t of String(s || '').matchAll(/([+\-−])\s*(\d+|[A-Za-zА-Яа-яЁё]+)/g)) {
    const a = abKey(t[2]); let v = a ? c.mods[a] : +t[2];
    if (isNaN(v)) return null;
    total += t[1] === '+' ? v : -v;
  }
  return total;
}

function token(t, ctx) {
  const { m, c } = ctx; const x = t.trim(); let r;
  if (/^(имя|name)$/i.test(x)) return esc(String(m.shortName || '').trim() || m.name);
  if (/^n$/i.test(x)) return String(m.legendaryCount ?? 3);
  if ((r = x.match(/^n\s*\+\s*(\d+)$/i))) return String((+m.legendaryCount || 0) + +r[1]);
  if (/^(бм|pb|prof)$/i.test(x)) return sign(c.pb);
  if ((r = x.match(/^(атака|atk|att?ack|hit)\s*:\s*([A-Za-zА-Яа-яЁё]+)\s*((?:[+\-−]\s*\d+\s*)*)$/i))) {
    const a = abKey(r[2]); if (a) return sign(c.mods[a] + c.pb + sumTerms(r[3], c));
  }
  if ((r = x.match(/^(сл|dc|save)\s*:\s*(\S+)$/i))) { const a = abKey(r[2]); if (a) return String(8 + c.pb + c.mods[a]); }
  if ((r = x.match(/^(мод|mod)\s*:\s*(\S+)$/i))) { const a = abKey(r[2]); if (a) return sign(c.mods[a]); }
  if ((r = x.match(/^(\d+)\s*[dдкk]\s*(\d+)\s*((?:[+\-−]\s*(?:\d+|[A-Za-zА-Яа-яЁё]+)\s*)*)$/i))) {
    const n = +r[1], d = +r[2]; const b = sumTerms(r[3], c); if (b === null) return null;
    const avg = Math.max(1, Math.floor(n * (d + 1) / 2) + b);
    return `${avg} (${n}к${d}${b ? ` ${b > 0 ? '+' : '−'} ${Math.abs(b)}` : ''})`;
  }
  return null;
}

function fmtLine(text, ctx) {
  let s = esc(text || '');
  s = s.replace(/\{([^{}]+)\}/g, (all, t) => token(t, ctx) ?? all);
  s = s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
  return s;
}

/* ---------- заклинания ---------- */
const ABIL_NOM = { str: 'Сила', dex: 'Ловкость', con: 'Телосложение', int: 'Интеллект', wis: 'Мудрость', cha: 'Харизма' };
const ABIL_ACC = { str: 'Силу', dex: 'Ловкость', con: 'Телосложение', int: 'Интеллект', wis: 'Мудрость', cha: 'Харизму' };
// ячейки полного заклинателя по уровню (1–20): [1 ур, 2 ур, …]
const FULL_SLOTS = [[], [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];
const SPELL_FREQS = ['Неограниченно', '3/день каждое', '2/день каждое', '1/день каждое', '3/день', '2/день', '1/день', '1/короткий отдых'];
const plSlots = n => (n % 10 === 1 && n % 100 !== 11) ? 'ячейка' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'ячейки' : 'ячеек';
const autoSlots = (level, lvl) => (FULL_SLOTS[Math.max(1, Math.min(20, +level || 1))][lvl - 1]) || 0;
const spellSection = m => m.spells && m.spells.on ? (m.spells.section || (m.edition === '2024' ? 'actions' : 'traits')) : null;
function spellEntry(m) {
  const sp = m.spells; if (!sp || !sp.on) return null;
  const AB = ABIL_RU[sp.ab] || 'ИНТ';
  const it = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean).map(x => `*${x}*`).join(', ');
  const lines = []; let name, text;
  const tail = `(Сл спасброска от заклинаний {сл:${AB}}, {атака:${AB}} к попаданию атаками заклинаниями)`;
  if (sp.kind === 'slots') {
    name = sp.name || 'Использование заклинаний';
    text = `{имя} является заклинателем ${+sp.level || 1} уровня. Его базовая характеристика — ${ABIL_NOM[sp.ab]} ${tail}. Подготовлены следующие заклинания${sp.cls ? ' ' + sp.cls.trim() : ''}:`;
    [...(sp.slotRows || [])].sort((a, b) => a.lvl - b.lvl).forEach(r => {
      if (!String(r.spells || '').trim()) return;
      const lvl = +r.lvl;
      if (lvl === 0) lines.push(`> Заговоры (неограниченно): ${it(r.spells)}`);
      else { const n = (r.slots !== '' && r.slots != null) ? +r.slots : autoSlots(sp.level, lvl); lines.push(`> ${lvl} уровень (${n} ${plSlots(n)}): ${it(r.spells)}`); }
    });
  } else {
    if (sp.kind === 'innate') {
      name = sp.name || 'Врождённое колдовство';
      text = `Базовой характеристикой {имя} является ${ABIL_NOM[sp.ab]} ${tail}. Существо может накладывать следующие заклинания, не нуждаясь в материальных компонентах:`;
    } else {
      name = sp.name || 'Использование заклинаний';
      text = `{имя} накладывает одно из следующих заклинаний, не нуждаясь в материальных компонентах и используя ${ABIL_ACC[sp.ab]} в качестве базовой характеристики ${tail}:`;
    }
    (sp.freqRows || []).forEach(r => { if (String(r.spells || '').trim()) lines.push(`> ${r.freq}: ${it(r.spells)}`); });
  }
  String(sp.note || '').split(/\n/).filter(x => x.trim()).forEach(x => lines.push(x));
  return { id: 'spells', name, text: [text, ...lines].join('\n') };
}

/* ---------- типы урона: цвет и значки ---------- */
const U = 'урон[а-яё]*';
const DMG_DEFS = [
  { k: 'fire', ru: 'Огонь', color: '#e8590c', text: [`${U} огн[её]м`, `огненн[а-яё]* ${U}`], list: ['огонь', 'огн[её]м'],
    ico: '<path fill="currentColor" d="M12 2c1 3.6 4.8 5.6 4.8 10.4a4.8 4.8 0 0 1-9.6 0c0-2.3 1.1-3.8 2.3-4.8.2 1.7 1 2.7 1.9 3.2C11 8 10.4 5 12 2z"/>' },
  { k: 'cold', ru: 'Холод', color: '#2f8fd0', text: [`${U} холодом`], list: ['холод'],
    ico: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' },
  { k: 'lightning', ru: 'Электричество', color: '#3b63d6', text: [`${U} электричеством`], list: ['электричество'],
    ico: '<path fill="currentColor" d="M13.5 1.5L4 14h6.5L9 22.5 19.5 9H13z"/>' },
  { k: 'thunder', ru: 'Звук', color: '#8a48c4', text: [`${U} звуком`], list: ['звук'],
    ico: '<path fill="currentColor" d="M3 9h4l5.5-4.5v15L7 15H3z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/>' },
  { k: 'acid', ru: 'Кислота', color: '#7aa80f', text: [`${U} кислотой`, `кислотн[а-яё]* ${U}`], list: ['кислота', 'кислотой'],
    ico: '<path fill="currentColor" d="M12 2.5c3.2 4.6 6.3 7.7 6.3 11.4a6.3 6.3 0 0 1-12.6 0c0-3.7 3.1-6.8 6.3-11.4z"/><circle cx="10" cy="14.5" r="1.7" style="fill:var(--bg)"/><circle cx="13.6" cy="17.2" r="1" style="fill:var(--bg)"/>' },
  { k: 'poison', ru: 'Яд', color: '#3e9e2a', text: [`${U} ядом`, `ядовит[а-яё]* ${U}`], list: ['яд', 'ядом'],
    ico: '<path fill="currentColor" d="M9 1.8h6v2.4h-1v4l4.6 8.7A3 3 0 0 1 16 21.5H8a3 3 0 0 1-2.6-4.6L10 8.2v-4H9z"/><path d="M7.8 15h8.4" style="stroke:var(--bg)" stroke-width="1.6"/>' },
  { k: 'necrotic', ru: 'Некротический', color: '#3a9a4a', text: [`некротическ[а-яё]* (?:${U}|энерги[а-яё]*)`], list: [`некротическ[а-яё]*(?: (?:${U}|энерги[а-яё]*))?`],
    ico: '<path fill="currentColor" d="M12 2.2a7.6 7.6 0 0 0-7.6 7.6c0 2.6 1.3 4.5 3.1 5.5v3.4h9v-3.4c1.8-1 3.1-2.9 3.1-5.5A7.6 7.6 0 0 0 12 2.2z"/><circle cx="9.1" cy="10.4" r="2" style="fill:var(--bg)"/><circle cx="14.9" cy="10.4" r="2" style="fill:var(--bg)"/><path fill="currentColor" d="M8 19.5h8V22H8z"/><path d="M10.6 19.4v2.7M13.4 19.4v2.7" style="stroke:var(--bg)" stroke-width="1.2"/>' },
  { k: 'radiant', ru: 'Излучение', color: '#c99a06', text: [`${U} излучением`, `${U} светом`, `излучающ[а-яё]* ${U}`], list: ['излучение', 'излучением'],
    ico: '<circle cx="12" cy="12" r="4.6" fill="currentColor"/><path d="M12 1.5v3.4M12 19.1v3.4M1.5 12h3.4M19.1 12h3.4M4.6 4.6L7 7M17 17l2.4 2.4M4.6 19.4L7 17M17 7l2.4-2.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' },
  { k: 'psychic', ru: 'Психический', color: '#c24f9a', text: [`психическ[а-яё]* (?:${U}|энерги[а-яё]*)`], list: [`психическ[а-яё]*(?: (?:${U}|энерги[а-яё]*))?`],
    ico: '<path fill="currentColor" d="M12 4c5.2 0 8.7 4.2 9.8 8-1.1 3.8-4.6 8-9.8 8S3.3 15.8 2.2 12C3.3 8.2 6.8 4 12 4z"/><circle cx="12" cy="12" r="3.9" style="fill:var(--bg)"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>' },
  { k: 'force', ru: 'Силовое поле', color: '#c0392b', text: [`${U} силовым полем`, `силов[а-яё]* ${U}`], list: ['силовое поле', 'силовым полем'],
    ico: '<path fill="currentColor" d="M12 1.8l2.3 6.6 7 .3-5.5 4.3 2 6.8L12 15.9l-5.8 3.9 2-6.8L2.7 8.7l7-.3z"/>' },
  { k: 'bludgeoning', ru: 'Дробящий', color: '#7d7368', text: [`дробящ[а-яё]* ${U}`], list: ['дробящ[а-яё]*'],
    ico: '<path fill="currentColor" d="M3.5 7l6-4 5.4 3.3-3.8 6z"/><path d="M11.8 9.6l8.2 11" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>' },
  { k: 'piercing', ru: 'Колющий', color: '#7d7368', text: [`колющ[а-яё]* ${U}`], list: ['колющ[а-яё]*'],
    ico: '<path d="M4 20L17.5 6.5" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path fill="currentColor" d="M21.5 2.5l-1.4 7.6-6.2-6.2z"/><path d="M4 20l-1.2-3.8M4 20l3.8 1.2M6.6 17.4l-1.2-3.4M6.6 17.4l3.4 1.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' },
  { k: 'slashing', ru: 'Рубящий', color: '#7d7368', text: [`рубящ[а-яё]* ${U}`], list: ['рубящ[а-яё]*'],
    ico: '<path d="M4.5 18.5L14 3M9 20.5L18.5 5M13.5 21.5L20.5 10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' },
];
let DMG_CUSTOM = {}; // цвета, изменённые пользователем в настройках
const dmgColor = k => DMG_CUSTOM[k] || DMG_DEFS.find(d => d.k === k).color;
const NUM_PREFIX = '(?:\\d+ \\(\\d+к\\d+(?: [+−] \\d+)?\\) )?';
const _dmgRe = {};
function dmgRegex(mode) {
  if (_dmgRe[mode]) return _dmgRe[mode];
  const alts = DMG_DEFS.map(d => `(${(mode === 'list' ? d.list : d.text).join('|')})`).join('|');
  const pre = mode === 'list' ? '' : `(${NUM_PREFIX})`;
  return (_dmgRe[mode] = new RegExp(`(?<![а-яёa-z])${pre}(?:${alts})(?![а-яёa-z])`, 'giu'));
}
function dmgIcon(k, color) {
  return `<svg class="dmg-i" viewBox="0 0 24 24" style="color:${color}" aria-hidden="true">${DMG_DEFS.find(d => d.k === k).ico}</svg>`;
}
/* Раскрасить урон в уже размеченной строке */
function dmgDecor(html, mode, m) {
  const L = m && m.layout; if (!L || !(L.dmgColor || L.dmgIcons)) return html;
  const re = dmgRegex(mode); re.lastIndex = 0;
  return html.replace(re, (all, ...g) => {
    const off = mode === 'list' ? 0 : 1;
    const idx = g.slice(off, off + DMG_DEFS.length).findIndex(x => x !== undefined);
    if (idx < 0) return all;
    const d = DMG_DEFS[idx], color = dmgColor(d.k);
    const ico = L.dmgIcons ? dmgIcon(d.k, color) + '⁠' : '';
    return `<span class="dmg"${L.dmgColor ? ` style="color:${color}"` : ''}>${ico}${all}</span>`;
  });
}

/* ---------- статблок ---------- */
function entryHtml(e, ctx, k) {
  const lines = (e.text || '').split('\n');
  const nm = (e.name || '').trim();
  const nmH = nm ? `<span class="en">${fmtLine(nm, ctx)}${/[.:!?]$/.test(nm) ? '' : '.'}</span> ` : '';
  let out = `<div class="sb-entry" data-focus="entry:${k}:${e.id}"><p>${nmH}${dmgDecor(fmtLine(lines[0], ctx), 'text', ctx.m)}</p>`;
  for (const ln of lines.slice(1)) {
    if (!ln.trim()) continue;
    if (/^\s*[-•]\s+/.test(ln)) out += `<p class="sb-bul">• ${dmgDecor(fmtLine(ln.replace(/^\s*[-•]\s+/, ''), ctx), 'text', ctx.m)}</p>`;
    else if (/^\s*>\s?/.test(ln)) out += `<p class="sb-spl">${dmgDecor(fmtLine(ln.replace(/^\s*>\s?/, ''), ctx), 'text', ctx.m)}</p>`;
    else out += `<p class="sb-cont">${dmgDecor(fmtLine(ln, ctx), 'text', ctx.m)}</p>`;
  }
  return out + '</div>';
}

function renderStatblock(m) {
  if (m.kind === 'item' && typeof renderItemCard === 'function') return renderItemCard(m);
  const c = calc(m), E24 = m.edition === '2024', ctx = { m, c };
  const P = (f, label, val) => val ? `<p class="sb-prop" data-focus="${f}"><b>${label}</b> ${val}</p>` : '';
  const T = s => fmtLine(s, ctx);
  const TL = s => dmgDecor(fmtLine(s, ctx), 'list', m);
  const TT = s => dmgDecor(fmtLine(s, ctx), 'text', m);
  const acText = `${esc(m.ac)}${m.acNote ? ` (${esc(m.acNote)})` : ''}`;
  const savesTxt = ABIL.filter(a => m.saves[a]).map(a => `${ABIL_SHORT[a]} ${sign(c.saves[a])}`).join(', ');
  const skillsTxt = SKILLS.filter(s => m.skills[s.k]).map(s => `${s.ru} ${sign(c.skill(s.k))}`).join(', ');
  const sensesTxt = [T(m.senses), `пассивная Внимательность ${c.passive}`,
    m.passInsight ? `пассивная Проницательность ${c.passInsight}` : '', m.passInvest ? `пассивный Анализ ${c.passInvest}` : ''].filter(Boolean).join(', ');

  let h = `<div class="sb-top" data-focus="name"><h2 class="sb-name">${esc(m.name || 'Без имени')}</h2>` +
    `<div class="sb-meta" data-focus="meta">${esc((m.metaOverride || '').trim() || autoMeta(m))}</div></div><div class="sb-rule"></div>`;

  if (!E24) {
    h += `<div class="sb-props">${P('ac', 'Класс доспеха', acText)}${P('hp', 'Хиты', esc(c.hpText))}${P('speed', 'Скорость', T(m.speed))}</div><div class="sb-rule"></div>`;
    h += `<table class="sb-ab" data-focus="abilities"><tr>${ABIL.map(a => `<th>${ABIL_RU[a]}</th>`).join('')}</tr>` +
      `<tr>${ABIL.map(a => `<td>${+m.abilities[a] || 0} (${sign(c.mods[a])})</td>`).join('')}</tr></table><div class="sb-rule"></div>`;
    h += `<div class="sb-props">${P('saves', 'Спасброски', savesTxt)}${P('skills', 'Навыки', skillsTxt)}` +
      `${P('vuln', 'Уязвимость к урону', TL(m.vuln))}${P('res', 'Сопротивление урону', TL(m.res))}` +
      `${P('imm', 'Иммунитет к урону', TL(m.imm))}${P('condImm', 'Иммунитет к состояниям', T(m.condImm))}` +
      `${P('senses', 'Чувства', sensesTxt)}${P('languages', 'Языки', T(m.languages) || '—')}` +
      `${P('cr', 'Опасность', `${esc(m.cr)} (${fmtNum(c.xp)} опыта)`)}${m.showPb ? P('cr', 'Бонус мастерства', sign(c.pb)) : ''}</div><div class="sb-rule"></div>`;
  } else {
    h += `<div class="sb-props"><p class="sb-prop" data-focus="ac"><b>КД</b> ${acText}<span class="gap"></span><b>Инициатива</b> ${sign(c.init)} (${10 + c.init})</p>` +
      `${P('hp', 'Хиты', esc(c.hpText))}${P('speed', 'Скорость', T(m.speed))}</div>`;
    const cell = a => `<div class="c"><b>${ABIL_RU[a]}</b><span>${+m.abilities[a] || 0}</span><i>${sign(c.mods[a])}</i><i>${sign(c.saves[a])}</i></div>`;
    const hd = '<div class="hd"><span></span><span></span><span>МОД</span><span>СПАС</span></div>';
    h += `<div class="ab24" data-focus="abilities">${hd}${hd}${hd}${['str', 'dex', 'con', 'int', 'wis', 'cha'].map(cell).join('')}</div>`;
    const imm = [TL(m.imm), T(m.condImm)].filter(Boolean).join('; ');
    h += `<div class="sb-props">${P('skills', 'Навыки', skillsTxt)}${P('vuln', 'Уязвимости', TL(m.vuln))}${P('res', 'Сопротивления', TL(m.res))}` +
      `${P('imm', 'Иммунитеты', imm)}${P('senses', 'Чувства', sensesTxt)}${P('languages', 'Языки', T(m.languages) || '—')}` +
      `${P('cr', 'Опасность', `${esc(m.cr)} (${fmtNum(c.xp)} опыта; БМ ${sign(c.pb)})`)}</div>`;
  }

  let first = true;
  const spE = spellEntry(m), spK = spellSection(m);
  for (const k of m.layout.order) {
    let list = m.sections[k] || [];
    if (spE && spK === k) list = m.spells.pos === 'start' ? [spE, ...list] : [...list, spE];
    if (!list.length) continue;
    const sec = SECTIONS.find(s => s.k === k);
    const showHead = k !== 'traits' || E24 || !first;
    let s = `<div class="sb-sec${m.layout.breaks[k] ? ' brk' : ''}${first && !E24 ? ' first' : ''}" data-focus="sec:${k}">`;
    if (showHead) s += `<h3>${sec.ru}</h3>`;
    if (k === 'legendary') s += `<p class="sb-intro">${TT((m.legendaryIntro || '').trim() || defaultLegIntro(m))}</p>`;
    if (k === 'lair') s += `<p class="sb-intro">${TT((m.lairIntro || '').trim() || DEFAULT_LAIR)}</p>`;
    s += list.map(e => entryHtml(e, ctx, k)).join('') + '</div>';
    h += s; first = false;
  }
  return `<div class="sb ${E24 ? 'sb-24' : 'sb-14'} cols-${m.layout.columns}"><div class="sb-body">${h}</div></div>`;
}

/* ---------- маска края арта ---------- */
const _maskCache = new Map();
function artMask(art) {
  const edge = art.edge || 'brush';
  if (edge === 'none') return '';
  const soft = Math.max(0, Math.min(100, art.soft ?? 50));
  const sides = art.sides || 'rb';
  const seed = art.seed || 3;
  const key = [edge, soft, sides, seed].join('|');
  if (_maskCache.has(key)) return _maskCache.get(key);

  const band = 50 + soft * 3.5; // ширина перехода в долях 1/1000 рамки
  const has = s => sides === 'all' || sides.includes(s);
  // прямоугольник: стороны без перехода уходят далеко за рамку
  const inset = edge === 'fade' ? band * 0.5 : edge === 'torn' ? band * 0.35 + 8 : band * 0.55;
  const x0 = has('l') ? inset : -400, y0 = has('t') ? inset : -400;
  const x1 = has('r') ? 1000 - inset : 1400, y1 = has('b') ? 1000 - inset : 1400;
  const R = (a, b) => `x='${a[0].toFixed(1)}' y='${a[1].toFixed(1)}' width='${(b[0] - a[0]).toFixed(1)}' height='${(b[1] - a[1]).toFixed(1)}'`;
  const horiz = (has('r') || has('l')) && !(has('b') || has('t'));
  const vert = (has('b') || has('t')) && !(has('r') || has('l'));
  const fine = horiz ? '0.018 0.09' : vert ? '0.09 0.018' : '0.05 0.05';
  // два прохода: крупные плавные волны + мелкие «щетинки» кисти
  const brushF = (id, s, scale1, opacityBlur) => `<filter id='${id}' ${FR}>` +
    `<feTurbulence type='fractalNoise' baseFrequency='0.006 0.011' numOctaves='3' seed='${s}' result='n1'/>` +
    `<feDisplacementMap in='SourceGraphic' in2='n1' scale='${scale1.toFixed(0)}' xChannelSelector='R' yChannelSelector='G' result='d1'/>` +
    `<feTurbulence type='fractalNoise' baseFrequency='${fine}' numOctaves='2' seed='${s + 5}' result='n2'/>` +
    `<feDisplacementMap in='d1' in2='n2' scale='${(16 + band * 0.1).toFixed(0)}' xChannelSelector='R' yChannelSelector='G'/>` +
    `<feGaussianBlur stdDeviation='${opacityBlur.toFixed(1)}'/></filter>`;
  const FR = `filterUnits='userSpaceOnUse' x='-500' y='-500' width='2000' height='2000'`;
  let body;
  if (edge === 'fade') {
    body = `<filter id='f' ${FR}><feGaussianBlur stdDeviation='${(band / 3).toFixed(1)}'/></filter>` +
      `<rect ${R([x0, y0], [x1, y1])} fill='black' filter='url(#f)'/>`;
  } else if (edge === 'torn') {
    body = `<filter id='f' ${FR}><feTurbulence type='fractalNoise' baseFrequency='0.035' numOctaves='4' seed='${seed}'/>` +
      `<feDisplacementMap in='SourceGraphic' scale='${(band * 0.55 + 20).toFixed(0)}' xChannelSelector='R' yChannelSelector='G'/>` +
      `<feGaussianBlur stdDeviation='1.6'/></filter>` +
      `<rect ${R([x0, y0], [x1, y1])} fill='black' filter='url(#f)'/>`;
  } else { // brush: основной мазок + полупрозрачные «хвосты» кисти + мягкая растушёвка
    const disp = (band * 0.9).toFixed(0);
    const ext = band * 0.35;
    const X0 = has('l') ? x0 - ext : x0, Y0 = has('t') ? y0 - ext : y0, X1 = has('r') ? x1 + ext : x1, Y1 = has('b') ? y1 + ext : y1;
    body = brushF('a', seed, +disp, 1.2 + band / 70) + brushF('b', seed + 17, band * 1.25, 2 + band / 50) +
      `<filter id='c' ${FR}><feGaussianBlur stdDeviation='${(band / 4).toFixed(1)}'/></filter>` +
      `<rect ${R([X0, Y0], [X1, Y1])} fill='black' fill-opacity='0.45' filter='url(#b)'/>` +
      `<rect ${R([x0, y0], [x1, y1])} fill='black' fill-opacity='0.7' filter='url(#c)'/>` +
      `<rect ${R([x0, y0], [x1, y1])} fill='black' filter='url(#a)'/>`;
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='1000' height='1000' viewBox='0 0 1000 1000' preserveAspectRatio='none'>${body}</svg>`;
  const url = `url('data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}')`;
  _maskCache.set(key, url);
  return url;
}
function artMaskStyle(art) {
  const u = artMask(art);
  return u ? `-webkit-mask-image:${u};mask-image:${u};-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;` : '';
}

/* ---------- страница ---------- */
const ART_LOCK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path class="shackle" d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
function loreHtml(m) {
  const ctx = { m, c: calc(m) };
  return m.lore.map(l => {
    const head = l.style !== 'none' && l.title ? `<div class="${l.style === 'h2' ? 'lh2' : 'lh1'}">${esc(l.title)}</div>` : '';
    const paras = (l.text || '').split('\n').filter(x => x.trim()).map(p => `<p>${fmtLine(p, ctx)}</p>`).join('');
    return `<div data-focus="lore:${l.id}">${head}${paras}</div>`;
  }).join('');
}

/* Замок арта (только в редакторе). Висит НАД левым верхним углом рамки арта, снаружи рамки:
   не зависит от сдвига/масштаба картинки внутри рамки и никогда не перекрывает арт.
   Живёт в обёртке .pg-anchor вокруг страницы (без overflow:hidden), поэтому может выйти
   за верхний край листа в поле сцены, если рамка прижата к верху страницы. */
const ART_LOCK = 30, ART_LOCK_GAP = 6;
function artLockPos(m, a) {
  return { x: Math.min(Math.max(a.x, 0), m.page.width - ART_LOCK), y: Math.max(a.y, 0) - ART_LOCK - ART_LOCK_GAP };
}
function artLockHtml(m, a) {
  const p = artLockPos(m, a);
  return `<button type="button" class="art-lock${m.art.locked ? ' on' : ''}" data-artlock style="left:${p.x}px;top:${p.y}px" title="${m.art.locked ? 'Арт закреплён. Нажмите, чтобы открепить' : 'Закрепить арт: нельзя случайно сдвинуть, заменить или удалить'}">${ART_LOCK_SVG}</button>`;
}
/* Страница с артом в редакторе: замок кладём рядом со страницей, а не внутрь (у .pg overflow:hidden) */
const withArtLock = (m, ed, pageHtml) => ed && m.page.showArt
  ? `<div class="pg-anchor">${pageHtml}${artLockHtml(m, posOf(m, 'art'))}</div>` : pageHtml;

/* Позиции элементов: у разворота свои, у одной страницы свои */
const posOf = (m, key) => (m.layout.mode === 'spread' ? m.spread : m.page)[key];

function pageEls(m, ed, which) {
  const L = m.page; let h = '';
  const P = k => posOf(m, k);
  if (which.includes('art') && L.showArt && (m.art.src || ed)) {
    const a = P('art');
    h += `<div class="pg-el pg-art" data-el="art" data-focus="art" style="left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px;${m.art.src ? artMaskStyle(m.art) : ''}">` +
      (m.art.src ? `<img class="art-img" src="${m.art.src}" style="width:${m.art.zoom}%;left:${m.art.x}%;top:${m.art.y}%" draggable="false" alt="">`
        : `<div class="art-ph">Перетащите сюда картинку<br>или вставьте Ctrl+V</div>`) +
      (m.art.credit ? `<div class="pg-credit">${esc(m.art.credit)}</div>` : '') + (ed && !m.art.locked ? '<i class="h h-rb"></i>' : '') + '</div>';
  }
  if (which.includes('lore') && L.showLore && (m.lore.length || ed)) {
    const a = P('lore');
    const cols = m.layout.mode === 'spread' && (+m.spread.loreCols || 1) > 1 ? ' lore-cols' : '';
    h += `<div class="pg-el pg-lore${cols}" data-el="lore" style="left:${a.x}px;top:${a.y}px;width:${a.w}px">` +
      (m.lore.length ? loreHtml(m) : `<div class="lore-ph" data-focus="lore">Здесь будет описание. Добавьте блок в разделе «Обложка и лор».</div>`) +
      (ed ? '<i class="h h-r"></i>' : '') + '</div>';
  }
  if (which.includes('block') && L.showBlock) {
    const a = P('block');
    h += `<div class="pg-el pg-block" data-el="block" style="left:${a.x}px;top:${a.y}px;width:${a.w}px">${renderStatblock(m)}${ed ? '<i class="h h-r"></i>' : ''}</div>`;
  }
  return h;
}

function renderPage(m, ed) {
  const L = m.page;
  const footer = L.footer ? `<div class="pg-footer">${esc(L.footer)}</div>` : '';
  return withArtLock(m, ed, `<div class="pg" style="width:${L.width}px;min-height:${L.minH}px">${pageEls(m, ed, ['art', 'lore', 'block'])}${footer}</div>`);
}

/* Разворот: слева арт и описание, справа статблок */
function renderSpread(m, ed) {
  const L = m.page;
  const f1 = m.spread.footerLeft ? `<div class="pg-footer left">${esc(m.spread.footerLeft)}</div>` : '';
  const f2 = L.footer ? `<div class="pg-footer">${esc(L.footer)}</div>` : '';
  const pg = (inner, i) => `<div class="pg sp-${i}" data-page="${i}" style="width:${L.width}px;min-height:${L.minH}px">${inner}</div>`;
  return `<div class="spread">${withArtLock(m, ed, pg(pageEls(m, ed, ['art', 'lore']) + f1, 1))}${pg(pageEls(m, ed, ['block']) + f2, 2)}</div>`;
}

const themeKey = m => (typeof themeExists === 'function' && !themeExists(m.layout.theme)) ? 'parchment' : m.layout.theme;
function pageRootHtml(m, ed) {
  if (m.layout.mode === 'spread') return `<div class="th-${themeKey(m)} spread-root">${renderSpread(m, ed)}</div>`;
  return `<div class="th-${themeKey(m)} pg-root">${renderPage(m, ed)}</div>`;
}
function blockRootHtml(m, ed) {
  return `<div class="th-${themeKey(m)} blk-root"><div class="blk-wrap" data-el="sbw" style="width:${m.layout.sbWidth}px;position:relative">${renderStatblock(m)}${ed ? '<i class="h h-r"></i>' : ''}</div></div>`;
}

/* Подогнать высоту всех страниц в корне (у разворота обе страницы одной высоты) */
function fitPages(root, m) {
  const pgs = [...root.querySelectorAll('.pg')]; if (!pgs.length) return;
  let h = m.page.minH;
  pgs.forEach(pg => pg.querySelectorAll('.pg-el').forEach(el => { h = Math.max(h, el.offsetTop + el.offsetHeight + 48); }));
  pgs.forEach(pg => { pg.style.height = h + 'px'; });
}

/* Старое имя: подогнать страницу(ы) вокруг pg */
function fitPage(pg, m) { fitPages(pg.closest('.spread-root, .pg-root') || pg.parentElement, m); }
