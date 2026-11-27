/* Сборка PDF прямо в браузере, без библиотек.
   Страница = картинка (JPEG) + невидимый текстовый слой поверх неё,
   поэтому текст можно выделять, искать и копировать. */
'use strict';

/* Слова из DOM с их положением, сгруппированные в строки */
function collectTextRuns(root) {
  const base = root.getBoundingClientRect();
  const runs = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => {
      const p = n.parentElement;
      if (!p || /^(STYLE|SCRIPT)$/.test(p.tagName) || !n.data.trim()) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const range = document.createRange();
  let n;
  while ((n = tw.nextNode())) {
    const fs = parseFloat(getComputedStyle(n.parentElement).fontSize) || 12;
    const text = n.data; const re = /[^\s⁠]+/g; let mm; let line = null; let first = true;
    const flush = () => { if (line) { runs.push(line); line = null; } };
    while ((mm = re.exec(text))) {
      range.setStart(n, mm.index); range.setEnd(n, mm.index + mm[0].length);
      const r = [...range.getClientRects()].find(x => x.width > 0); if (!r) continue;
      const x = r.left - base.left, y = r.top - base.top;
      if (line && Math.abs(line.y - y) < r.height * 0.5 && x >= line.x2 - 2) { line.text += ' ' + mm[0]; line.x2 = x + r.width; }
      else {
        flush();
        line = { text: mm[0], x, y, x2: x + r.width, h: r.height, fs };
        // пробел перед словом, если в исходном тексте он был (чтобы при копировании слова не слипались)
        if (first && mm.index > 0) { line.text = ' ' + line.text; line.x -= fs * 0.28; }
      }
      first = false;
    }
    if (line && /\s$/.test(text)) line.text += ' ';
    flush();
  }
  return runs;
}

async function blobToJpeg(blob, quality = 0.9) {
  const bmp = await createImageBitmap(blob);
  const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0);
  const jb = await new Promise(r => cv.toBlob(r, 'image/jpeg', quality));
  return { bytes: new Uint8Array(await jb.arrayBuffer()), w: cv.width, h: cv.height };
}

/* pages: [{ w, h, jpg, runs }] — по одной картинке и текстовому слою на страницу */
function buildPdf({ pages, title }) {
  const enc = new TextEncoder();
  const pt = v => (Math.round(v * 0.75 * 100) / 100).toString();
  const num = v => (Math.round(v * 100) / 100).toString();
  const hex = s => { let o = ''; for (const ch of s) { let c = ch.codePointAt(0); if (c > 0xffff) c = 0x3f; o += c.toString(16).padStart(4, '0'); } return '<' + o + '>'; };
  const usedHi = new Set();

  // нумерация объектов: 1 каталог, 2 страницы, 3–6 шрифт, 7 сведения, дальше по 3 на страницу
  const FONT = 3, INFO = 7, base = i => 8 + i * 3;
  const objs = {};
  const kids = [];
  pages.forEach((pg, i) => {
    const W = pg.w * 0.75, H = pg.h * 0.75, n = base(i);
    let cs = `q ${num(W)} 0 0 ${num(H)} 0 0 cm /Im1 Do Q\nBT 3 Tr\n`;
    for (const r of pg.runs) {
      const fs = r.fs * 0.75, chars = [...r.text];
      chars.forEach(ch => usedHi.add(Math.min(0xffff, ch.codePointAt(0)) >> 8));
      const tz = Math.max(1, ((r.x2 - r.x) * 0.75) / (chars.length * 0.5 * fs) * 100);
      const baseline = r.y + r.h * 0.78;
      cs += `/F1 ${num(fs)} Tf ${num(tz)} Tz 1 0 0 1 ${pt(r.x)} ${num(H - baseline * 0.75)} Tm ${hex(r.text)} Tj\n`;
    }
    cs += 'ET';
    objs[n] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(W)} ${num(H)}] /Resources << /XObject << /Im1 ${n + 2} 0 R >> /Font << /F1 ${FONT} 0 R >> >> /Contents ${n + 1} 0 R >>`;
    objs[n + 1] = { dict: '', data: enc.encode(cs) };
    objs[n + 2] = { dict: `/Type /XObject /Subtype /Image /Width ${pg.jpg.w} /Height ${pg.jpg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, data: pg.jpg.bytes };
    kids.push(`${n} 0 R`);
  });

  // ToUnicode: код глифа = код символа Unicode
  const his = [...usedHi].sort((a, b) => a - b);
  let ranges = '';
  for (let i = 0; i < his.length; i += 100) {
    const chunk = his.slice(i, i + 100);
    ranges += `${chunk.length} beginbfrange\n` + chunk.map(hb => { const p = hb.toString(16).padStart(2, '0'); return `<${p}00> <${p}ff> <${p}00>`; }).join('\n') + '\nendbfrange\n';
  }
  const cmap = `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n${ranges}endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;

  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  objs[3] = '<< /Type /Font /Subtype /Type0 /BaseFont /ArialMT /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 6 0 R >>';
  objs[4] = '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /ArialMT /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 5 0 R /DW 500 /CIDToGIDMap /Identity >>';
  objs[5] = '<< /Type /FontDescriptor /FontName /ArialMT /Flags 32 /FontBBox [-665 -325 2000 1040] /ItalicAngle 0 /Ascent 905 /Descent -212 /CapHeight 716 /StemV 80 >>';
  objs[6] = { dict: '', data: enc.encode(cmap) };
  objs[INFO] = `<< /Title ${'<feff' + hex(title || '').slice(1)} /Producer (Monster Forge) /Creator (Monster Forge) >>`;

  const total = base(pages.length) - 1;
  const parts = []; let len = 0; const offs = [];
  const push = b => { if (typeof b === 'string') b = enc.encode(b); parts.push(b); len += b.length; };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  for (let id = 1; id <= total; id++) {
    const o = objs[id];
    offs.push(len);
    push(`${id} 0 obj\n`);
    if (typeof o === 'string') push(o + '\n');
    else { push(`<< ${o.dict} /Length ${o.data.length} >>\nstream\n`); push(o.data); push('\nendstream\n'); }
    push('endobj\n');
  }
  const xref = len;
  push(`xref\n0 ${total + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  push(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info ${INFO} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

/* Собрать PDF существа: kind = 'page' | 'block'. Разворот даёт две страницы. */
async function makePdf(m, kind, scale = 2) {
  const { root, w, h, cleanup } = await buildExportDom(m, kind);
  try {
    const pages = [];
    const sheets = kind === 'page' && m.layout.mode === 'spread' ? [...root.querySelectorAll('.pg')] : null;
    if (sheets) {
      for (const pg of sheets) {
        const wrap = document.createElement('div');
        wrap.className = root.className.replace('spread-root', 'pg-root') + ' pdf-page';
        wrap.style.cssText = 'display:inline-block;position:absolute;left:0;top:0';
        wrap.appendChild(pg.cloneNode(true));
        root.parentNode.appendChild(wrap);
        const r = wrap.getBoundingClientRect(), pw = Math.ceil(r.width), ph = Math.ceil(r.height);
        const png = await nodeToPng(wrap, pw, ph, scale);
        const runs = collectTextRuns(wrap);
        wrap.remove();
        pages.push({ w: pw, h: ph, jpg: await blobToJpeg(png, 0.9), runs });
      }
    } else {
      const png = await nodeToPng(root, w, h, scale);
      pages.push({ w, h, jpg: await blobToJpeg(png, 0.9), runs: collectTextRuns(root) });
    }
    return buildPdf({ pages, title: m.name });
  } finally { cleanup(); }
}
