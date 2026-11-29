/* Стили превью/экспорта. Хранятся строкой, чтобы их же встроить в PNG-экспорт. */
(function () {
  const svgUrl = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

  const noise = (rgb, a, f, oct = 3, size = 256) => svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>` +
    `<filter id='n' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='${f}' numOctaves='${oct}' stitchTiles='stitch'/>` +
    `<feColorMatrix values='0 0 0 0 ${rgb[0]} 0 0 0 0 ${rgb[1]} 0 0 0 0 ${rgb[2]} 0 0 0 ${a} 0'/></filter>` +
    `<rect width='100%' height='100%' filter='url(#n)'/></svg>`);

  const rgb01 = h => [1, 3, 5].map(i => (parseInt(String(h).slice(i, i + 2), 16) || 0) / 255);
  const hexA = (h, a) => { const [r, g, b] = rgb01(h).map(x => Math.round(x * 255)); return `rgba(${r},${g},${b},${a})`; };
  const mixHex = (a, b, t) => '#' + rgb01(a).map((x, i) => Math.round((x * (1 - t) + rgb01(b)[i] * t) * 255).toString(16).padStart(2, '0')).join('');
  const lum = h => { const [r, g, b] = rgb01(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

  /* ---------- узоры (SVG-плитки) ---------- */
  window.PATTERNS = [
    { k: 'none', ru: 'Без узора' }, { k: 'dots', ru: 'Точки' }, { k: 'grid', ru: 'Сетка' }, { k: 'hatch', ru: 'Штриховка' },
    { k: 'diamonds', ru: 'Ромбы' }, { k: 'scales', ru: 'Чешуя' }, { k: 'hex', ru: 'Соты' }, { k: 'waves', ru: 'Волны' },
    { k: 'stars', ru: 'Звёзды' }, { k: 'quatre', ru: 'Орнамент' }, { k: 'linen', ru: 'Лён' }, { k: 'stone', ru: 'Камень' },
    { k: 'marble', ru: 'Мрамор' },
  ];
  window.patternTile = function (type, color, opacity, scale) {
    if (!type || type === 'none' || opacity <= 0) return '';
    const s = Math.max(6, Math.round(40 * (scale || 1))), c = color || '#000', o = Math.max(0, Math.min(1, opacity));
    const sw = Math.max(0.6, s / 40).toFixed(2);
    const wrap = (w, h, body) => svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'><g fill='none' stroke='${c}' stroke-width='${sw}' opacity='${o}'>${body}</g></svg>`);
    const noiseTile = (sz, freq, oct, kind, extra = '') => svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='${sz}' height='${sz}'><filter id='n' x='0' y='0'>` +
      `<feTurbulence type='${kind}' baseFrequency='${freq}' numOctaves='${oct}' stitchTiles='stitch'/>${extra}` +
      `<feColorMatrix values='0 0 0 0 ${rgb01(c)[0]} 0 0 0 0 ${rgb01(c)[1]} 0 0 0 0 ${rgb01(c)[2]} 0 0 0 ${o * 1.6} 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`);
    switch (type) {
      case 'dots': return wrap(s, s, `<circle cx='${s / 2}' cy='${s / 2}' r='${(s / 13).toFixed(2)}' fill='${c}' stroke='none'/>`);
      case 'grid': return wrap(s, s, `<path d='M0 0.5H${s}M0.5 0V${s}'/>`);
      case 'hatch': return wrap(s, s, `<path d='M0 ${s}L${s} 0M${-s / 2} ${s / 2}L${s / 2} ${-s / 2}M${s / 2} ${s * 1.5}L${s * 1.5} ${s / 2}'/>`);
      case 'diamonds': return wrap(s, s, `<path d='M${s / 2} 0L${s} ${s / 2}L${s / 2} ${s}L0 ${s / 2}Z'/>`);
      case 'scales': { const h = s / 2; return wrap(s, h, `<path d='M0 ${h}A${s / 2} ${s / 2} 0 0 1 ${s} ${h}M${-s / 2} 0A${s / 2} ${s / 2} 0 0 1 ${s / 2} 0M${s / 2} 0A${s / 2} ${s / 2} 0 0 1 ${s * 1.5} 0'/>`); }
      case 'hex': { const w = s, h = Math.round(s * 1.732), q = w / 4; return wrap(w * 1.5, h, `<path d='M${q} 0H${q * 3}L${w} ${h / 2}L${q * 3} ${h}H${q}L0 ${h / 2}Z M${w} ${h / 2}H${w * 1.5}'/>`); }
      case 'waves': return wrap(s, s / 2, `<path d='M0 ${s / 4}Q${s / 4} 0 ${s / 2} ${s / 4}T${s} ${s / 4}'/>`);
      case 'stars': {
        const star = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * 0.42 : r; d += `${i ? 'L' : 'M'}${(x + rr * Math.cos(a)).toFixed(1)} ${(y + rr * Math.sin(a)).toFixed(1)}`; } return d + 'Z'; };
        return wrap(s * 2, s * 2, `<path fill='${c}' stroke='none' d='${star(s * 0.5, s * 0.6, s / 7)}${star(s * 1.45, s * 1.5, s / 10)}'/><circle cx='${s * 1.4}' cy='${s * 0.35}' r='${s / 30}' fill='${c}' stroke='none'/><circle cx='${s * 0.35}' cy='${s * 1.55}' r='${s / 26}' fill='${c}' stroke='none'/>`);
      }
      case 'quatre': { const r = s / 4; return wrap(s, s, `<circle cx='${s / 2}' cy='${r}' r='${r}'/><circle cx='${s / 2}' cy='${s - r}' r='${r}'/><circle cx='${r}' cy='${s / 2}' r='${r}'/><circle cx='${s - r}' cy='${s / 2}' r='${r}'/><circle cx='0' cy='0' r='${r / 2}'/><circle cx='${s}' cy='0' r='${r / 2}'/><circle cx='0' cy='${s}' r='${r / 2}'/><circle cx='${s}' cy='${s}' r='${r / 2}'/>`); }
      case 'linen': return noiseTile(Math.round(160 * (scale || 1)), `${(0.9 / (scale || 1)).toFixed(3)} ${(0.04 / (scale || 1)).toFixed(3)}`, 2, 'fractalNoise');
      case 'stone': return noiseTile(Math.round(400 * (scale || 1)), (0.035 / (scale || 1)).toFixed(4), 4, 'turbulence');
      case 'marble': return noiseTile(Math.round(600 * (scale || 1)), `${(0.004 / (scale || 1)).toFixed(4)} ${(0.018 / (scale || 1)).toFixed(4)}`, 5, 'turbulence');
    }
    return '';
  };

  /* ---------- темы ---------- */
  const T = (k, ru, v, o = {}) => ({
    k, ru, builtin: true,
    vars: { bg: v[0], ink: v[1], acc: v[2], rule: v[3], bar: v[4], edge: v[5], pg: v[6], pgink: v[7], lh: v[8], lr: v[9], tbl: v[10], shadow: v[11] },
    shadowA: o.shadowA ?? 45,
    tex: { grain: o.grain ?? 55, grainColor: o.grainColor ?? '#5a3814', stains: o.stains ?? 53, stainColor: o.stainColor ?? '#73501a' },
    vignette: o.vignette ?? 50,
    pattern: { type: 'none', color: v[2], opacity: 0.12, scale: 1, onSb: false, ...(o.pattern || {}) },
    pageImg: '', sbImg: '', fonts: { head: '', body: '', lore: '' },
  });
  const DARK = { grain: 25, grainColor: '#e6d9bf', stains: 75, stainColor: '#000000', shadowA: 72 };
  window.BUILTIN_THEMES = [
    T('parchment', 'Пергамент', ['#fbf0da', '#1d1a16', '#7a200d', '#9c2b1b', '#dc9b35', '#4a2e12', '#f3e5c7', '#2a2117', '#6a1d0e', '#c9a55a', '#f3dcb3', '#3c230a']),
    T('necro', 'Некромантия', ['#23261f', '#dcd8c4', '#a9cf74', '#6f8f3d', '#56653a', '#0b0d09', '#16181a', '#d4d0bd', '#a9cf74', '#56653a', '#2f3429', '#000000'], DARK),
    T('infernal', 'Инфернальная', ['#2a1513', '#f0dcc8', '#ff9145', '#c2410c', '#8b1a0e', '#120605', '#190b0a', '#ead2bd', '#ff9a52', '#8b1a0e', '#3a1c18', '#000000'], { ...DARK, shadowA: 75 }),
    T('frost', 'Морозная', ['#eef4f8', '#17202b', '#1f4e79', '#2d6fa8', '#8db6d6', '#1b3a55', '#e2ebf2', '#1b2430', '#1f4e79', '#8db6d6', '#d8e6f1', '#142846'], { grain: 35, grainColor: '#334d73', stains: 42, stainColor: '#4d7399', shadowA: 40, pattern: { type: 'hex', color: '#5b8fbf', opacity: 0.1, scale: 0.8 } }),
    T('forest', 'Лесная', ['#eef0dc', '#1c2416', '#2f5a24', '#4d7a32', '#8a6b3a', '#2b2414', '#e3e6cc', '#22291b', '#2f5a24', '#8aa36a', '#dfe5c6', '#1a2410'], { grainColor: '#3b4a22', stainColor: '#5a6b2e', pattern: { type: 'quatre', color: '#4d7a32', opacity: 0.07, scale: 1.1 } }),
    T('sea', 'Морская глубь', ['#14262c', '#d6e6e4', '#5fd0c3', '#2f8f88', '#1f5c63', '#061214', '#0c1a1f', '#cfe1de', '#6fd8cb', '#1f5c63', '#1c353c', '#000000'], { ...DARK, pattern: { type: 'waves', color: '#5fd0c3', opacity: 0.08, scale: 1.2 } }),
    T('royal', 'Королевская', ['#f6f0f7', '#1f1726', '#4b1f6b', '#6b3a8f', '#c9a13a', '#3a2a0a', '#ece3ef', '#21182a', '#4b1f6b', '#c9a13a', '#e8dcef', '#241430'], { grainColor: '#4b2a5a', stainColor: '#6b4a7a', grain: 35, stains: 35, pattern: { type: 'diamonds', color: '#c9a13a', opacity: 0.1, scale: 0.9 } }),
    T('desert', 'Пустынная', ['#f7e9cc', '#2a1d10', '#9a4a12', '#b8641e', '#d9a441', '#5a3a12', '#efdcb4', '#2d2012', '#8f3f0e', '#d9a441', '#f0d8a8', '#4a2e0a'], { grainColor: '#7a4a1a', stainColor: '#a06a2a', grain: 65, pattern: { type: 'linen', color: '#8a5a22', opacity: 0.06, scale: 1 } }),
    T('ash', 'Пепельная', ['#e9e7e3', '#1b1b1b', '#3d3d3d', '#5c5c5c', '#8c8c8c', '#222222', '#dcdad6', '#1f1f1f', '#2e2e2e', '#9a9a9a', '#d9d6d1', '#000000'], { grainColor: '#333333', stainColor: '#555555', grain: 60, stains: 45, shadowA: 40, pattern: { type: 'stone', color: '#555555', opacity: 0.08, scale: 1 } }),
    T('blood', 'Кровь и кость', ['#f4eee4', '#1a1210', '#8a0f12', '#a3171b', '#5c0a0c', '#1a0405', '#ebe2d4', '#1d1412', '#7a0c0f', '#a3171b', '#efe0d2', '#2a0405'], { grainColor: '#5a2a1a', stainColor: '#7a1a1a', stains: 60, pattern: { type: 'hatch', color: '#8a0f12', opacity: 0.05, scale: 0.6 } }),
    T('fey', 'Фейская', ['#f7f1fb', '#2a1f33', '#8a3fb0', '#b56fd1', '#e6a6c8', '#5a2a4a', '#f1e8f6', '#2c2236', '#9a48c2', '#e6a6c8', '#efe2f6', '#3a1a4a'], { grainColor: '#7a5a8a', stainColor: '#c9a6d9', grain: 25, stains: 30, shadowA: 30, pattern: { type: 'stars', color: '#b56fd1', opacity: 0.14, scale: 0.9 } }),
    T('bronze', 'Бронза и шестерни', ['#2b241c', '#eadfc9', '#e0a050', '#b07a35', '#8a5a26', '#140e08', '#1d1812', '#e4d8c0', '#e6a85a', '#8a5a26', '#3a3024', '#000000'], { ...DARK, pattern: { type: 'grid', color: '#e0a050', opacity: 0.07, scale: 0.7 } }),
    T('night', 'Звёздная ночь', ['#161a2e', '#dfe3f5', '#e8c46a', '#8a7a3a', '#3a4a8a', '#05060c', '#0c0f1f', '#d9ddf0', '#f0cf7a', '#3a4a8a', '#222844', '#000000'], { ...DARK, pattern: { type: 'stars', color: '#f0e2a0', opacity: 0.35, scale: 1 } }),
    T('dragon', 'Драконья чешуя', ['#20140f', '#f2e2cf', '#e86a2a', '#b8401a', '#6a1a0e', '#0e0604', '#140c09', '#ecdccb', '#f07a36', '#6a1a0e', '#33201a', '#000000'], { ...DARK, pattern: { type: 'scales', color: '#e86a2a', opacity: 0.09, scale: 0.8 } }),
  ];
  window.THEMES = window.BUILTIN_THEMES; // совместимость

  /* CSS одной темы */
  window.themeCss = function (t) {
    const v = t.vars, c = '.th-' + t.k, tx = t.tex || {};
    const grain = tx.grain > 0 ? noise(rgb01(tx.grainColor), (tx.grain / 250).toFixed(3), 0.9) : '';
    const stains = tx.stains > 0 ? noise(rgb01(tx.stainColor), (tx.stains / 166).toFixed(3), 0.007, 2, 700) : '';
    const p = t.pattern || {};
    const pat = patternTile(p.type, p.color, p.opacity, p.scale);
    const paper = [grain, stains].filter(Boolean);
    const sbLayers = [...(p.onSb && pat ? [pat] : []), ...paper];
    /* ячейки характеристик 2024 всегда из цветов темы: фон статблока, слегка подкрашенный акцентом */
    const dk = lum(v.bg) < 0.4, tbl = mixHex(v.bg, v.acc, dk ? 0.13 : 0.1);
    const tbl24 = `--tbl:${tbl};--tbl-i:${mixHex(tbl, v.ink, dk ? 0.07 : 0.06)};--tbl-e:${mixHex(v.bg, v.rule, dk ? 0.35 : 0.3)};`;
    let css = `${c}{${tbl24}--bg:${v.bg};--ink:${v.ink};--acc:${v.acc};--rule:${v.rule};--bar:${v.bar};--edge:${v.edge};--pg:${v.pg};--pgink:${v.pgink};--lh:${v.lh};--lr:${v.lr};--shadow:${hexA(v.shadow, (t.shadowA ?? 45) / 100)};--tex:${sbLayers.join(', ') || 'none'}}\n`;
    const vig = t.vignette > 0 ? `radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,${(t.vignette / 250).toFixed(3)}) 100%)` : '';
    const pgL = [vig, pat].filter(Boolean), pgS = pgL.map(() => 'auto');
    if (t.pageImg) { pgL.push(`url('${t.pageImg}')`); pgS.push('cover'); } else { pgL.push(...paper); pgS.push(...paper.map(() => 'auto')); }
    css += `${c} .pg{background-image:${pgL.join(', ') || 'none'};background-size:${pgS.join(', ') || 'auto'};background-position:center}\n`;
    if (t.sbImg) css += `${c} .sb{background-image:${p.onSb && pat ? pat + ', ' : ''}url('${t.sbImg}');background-size:${p.onSb && pat ? 'auto, ' : ''}cover;background-position:center}\n`;
    const f = t.fonts || {}, q = n => `"${n}"`;
    if (f.head) css += `${c} .sb-name,${c} .sb-sec h3,${c} .pg-lore .lh1,${c} .pg-lore .lh2,${c} .pg-credit{font-family:${q(f.head)},serif}\n`;
    if (f.body) css += `${c} .sb{font-family:${q(f.body)},sans-serif}\n`;
    if (f.lore) css += `${c} .pg,${c} .pg-footer{font-family:${q(f.lore)},serif}\n`;
    return css;
  };

  // Рваный край (справа и снизу)
  function rnd(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  const r = rnd(11);
  const pts = ['0,0'];
  for (let y = 0; y <= 930; y += 14) pts.push(`${Math.round(925 + (r() - 0.5) * 90 + (r() < 0.12 ? -45 * r() : 0))},${y}`);
  for (let x = 930; x >= 0; x -= 14) pts.push(`${x},${Math.round(925 + (r() - 0.5) * 90 + (r() < 0.12 ? -45 * r() : 0))}`);
  const torn = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 1000' preserveAspectRatio='none'>` +
    `<filter id='b'><feGaussianBlur stdDeviation='2.5'/></filter><polygon filter='url(#b)' fill='black' points='${pts.join(' ')}'/></svg>`);
  const fade = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'>` +
    `<defs><linearGradient id='h' x1='0' x2='1' y1='0' y2='0'><stop offset='0.62' stop-color='white'/><stop offset='1' stop-color='black'/></linearGradient>` +
    `<linearGradient id='v' x1='0' x2='0' y1='0' y2='1'><stop offset='0.62' stop-opacity='1'/><stop offset='1' stop-opacity='0'/></linearGradient>` +
    `<mask id='m'><rect width='100' height='100' fill='url(#h)'/></mask></defs>` +
    `<rect width='100' height='100' fill='url(#v)' mask='url(#m)'/></svg>`);

  const SERIF = `"Palatino Linotype","Book Antiqua",Palatino,Georgia,serif`;
  const SANS = `"Segoe UI",Tahoma,Arial,sans-serif`;

  window.PREVIEW_CSS = `

.sb{position:relative;box-sizing:border-box;width:100%;background-color:var(--bg);background-image:var(--tex);color:var(--ink);font:13.5px/1.38 ${SANS};padding:12px 16px 12px;box-shadow:0 0 9px var(--shadow);text-align:left}
.sb::before,.sb::after{content:"";position:absolute;left:-5px;right:-5px;height:7px;background:var(--bar);border:1px solid var(--edge);box-sizing:border-box;z-index:1}
.sb::before{top:-4px}.sb::after{bottom:-4px}
.sb *{box-sizing:border-box}
.sb p{margin:0}
.sb.cols-2 .sb-body{column-count:2;column-gap:28px;column-fill:balance}
.sb-top{break-inside:avoid;break-after:avoid}
.sb-name{font:700 26px/1.05 ${SERIF};font-variant:small-caps;color:var(--acc);margin:0;letter-spacing:.4px}
.sb-meta{font-style:italic;margin:3px 0 2px;font-size:13px}
.sb-rule{height:5px;margin:7px 0;background:var(--rule);clip-path:polygon(0 0,100% 50%,0 100%);break-after:avoid;break-before:avoid}
.sb-props{color:var(--acc)}
.sb-prop{margin:0 0 2px;break-inside:avoid}
.sb-prop b{font-weight:700}
.sb-ab{width:100%;border-collapse:collapse;color:var(--acc);text-align:center;break-inside:avoid;margin:2px 0}
.sb-ab th{font-weight:700;font-size:13px;padding:0}
.sb-ab td{padding:0;font-size:13px;white-space:nowrap}
.sb-sec{margin-top:2px}
.sb-sec.brk{break-before:column}
.sb-sec h3{font:400 20px/1.15 ${SERIF};font-variant:small-caps;color:var(--acc);border-bottom:1px solid var(--acc);margin:10px 0 6px;padding-bottom:1px;break-after:avoid;letter-spacing:.4px}
.sb-sec.brk h3,.sb-sec.first h3{margin-top:0}
.sb-entry{margin:0 0 .55em;break-inside:avoid}
.sb-entry .en{font-weight:700;font-style:italic}
.sb-cont{text-indent:1.1em;margin-top:.25em !important}
.sb-bul{padding-left:1.1em;text-indent:-.8em;margin-top:.2em !important}
.sb-intro{margin:0 0 .6em !important}
.sb-spl{padding-left:1.1em;text-indent:-.6em;margin-top:.15em !important}
.dmg[style]{font-weight:600}
.dmg-i{display:inline-block;width:1.1em;height:1.1em;vertical-align:-.2em;margin-right:.15em;overflow:visible}

.sb-24 .sb-name{font-size:28px}
.sb-24 .sb-props{color:var(--ink)}
.sb-24 .sb-prop b{color:var(--acc)}
.sb-24 .sb-prop .gap{display:inline-block;width:14px}
.ab24{display:grid;grid-template-columns:repeat(3,1fr);gap:3px 6px;margin:5px 0 4px;break-inside:avoid}
.ab24 .hd,.ab24 .c{display:grid;grid-template-columns:2.5em 2em 1fr 1fr;align-items:center;text-align:center}
.ab24 .hd{font-size:9px;letter-spacing:.6px;color:var(--acc);font-weight:700}
.ab24 .c{background:var(--tbl);box-shadow:inset 0 0 0 1px var(--tbl-e);border-radius:3px;padding:2px 0;font-size:12.5px}
.ab24 .c b{color:var(--acc);font-size:11.5px}
.ab24 .c i{font-style:normal;background:var(--tbl-i);border-radius:3px;margin:0 2px}
.sb-24 .sb-sec h3{font-size:19px;border-bottom-width:2px}

.blk-root{display:inline-block;padding:14px}
.pg{position:relative;box-sizing:border-box;min-height:200px;background-color:var(--pg);background-image:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.2) 100%),var(--tex);color:var(--pgink);overflow:hidden;font:14.5px/1.45 ${SERIF}}
.pg-el{position:absolute;box-sizing:border-box}
.spread{display:flex;width:max-content}
.spread .sp-1::after,.spread .sp-2::before{content:"";position:absolute;top:0;bottom:0;width:38px;pointer-events:none;z-index:5}
.spread .sp-1::after{right:0;background:linear-gradient(to left,rgba(0,0,0,.16),rgba(0,0,0,0))}
.spread .sp-2::before{left:0;background:linear-gradient(to right,rgba(0,0,0,.2),rgba(0,0,0,0))}
.pdf-page .pg::after,.pdf-page .pg::before{display:none}
.pg-lore.lore-cols{column-count:2;column-gap:30px}
.pg-lore.lore-cols .lh1,.pg-lore.lore-cols .lh2{break-after:avoid}
.pg-footer.left{left:40px;right:auto}
.pg-art{overflow:hidden;z-index:1}
.pg-lore{z-index:2}
.pg-block{z-index:3}
.art-img{position:absolute;max-width:none;transform:translate(-50%,-50%);display:block;user-select:none}
.edge-torn{-webkit-mask-image:${torn};mask-image:${torn};-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
.edge-fade{-webkit-mask-image:${fade};mask-image:${fade};-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
.pg-credit{position:absolute;left:12px;top:8px;color:#f4efe6;font:13px ${SERIF};text-shadow:0 1px 3px #000,0 0 6px rgba(0,0,0,.7);z-index:2}
.pg-lore .lh1{font:400 23px/1.15 ${SERIF};font-variant:small-caps;color:var(--lh);border-bottom:2px solid var(--lr);margin:0 0 7px;padding-bottom:2px;letter-spacing:.4px}
.pg-lore .lh2{font:400 19px/1.15 ${SERIF};font-variant:small-caps;color:var(--lh);margin:12px 0 4px;letter-spacing:.3px}
.pg-lore .lh1:not(:first-child){margin-top:14px}
.pg-lore p{margin:0;text-align:justify}
.pg-lore p+p{text-indent:1.1em}
.pg-footer{position:absolute;right:40px;bottom:18px;font:14px ${SERIF};color:var(--pgink);z-index:4}
`;
  window.PREVIEW_CSS += BUILTIN_THEMES.map(themeCss).join('');
})();
