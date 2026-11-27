/* Хранилище, картинки, экспорт PNG с данными внутри */
'use strict';

const DB = {
  db: null, ok: false,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('monster-forge', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('monsters', { keyPath: 'id' });
      r.onsuccess = () => { this.db = r.result; this.ok = true; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  _req(mode, fn) {
    return new Promise((res, rej) => {
      if (!this.ok) return res(null);
      const q = fn(this.db.transaction('monsters', mode).objectStore('monsters'));
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    });
  },
  all() { return this._req('readonly', s => s.getAll()); },
  put(m) { return this._req('readwrite', s => s.put(m)); },
  del(id) { return this._req('readwrite', s => s.delete(id)); },
};

/* ---------- картинки ---------- */
async function processImageFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    const draw = (max, type, q) => {
      const k = Math.min(1, max / Math.max(w0, h0));
      const cv = document.createElement('canvas');
      cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      return cv.toDataURL(type, q);
    };
    return { src: draw(2000, 'image/webp', 0.9), thumb: draw(128, 'image/jpeg', 0.8), ar: h0 / w0 };
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- PNG chunks ---------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

const PNG_KEY = 'monster-forge';

function blobToBase64(blob) {
  return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.readAsDataURL(blob); });
}

async function embedPngData(pngBlob, obj) {
  const png = new Uint8Array(await pngBlob.arrayBuffer());
  const b64 = await blobToBase64(new Blob([JSON.stringify(obj)], { type: 'application/json' }));
  const data = new TextEncoder().encode(PNG_KEY + '\0' + b64);
  const chunk = new Uint8Array(12 + data.length);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, data.length);
  chunk.set([0x74, 0x45, 0x58, 0x74], 4); // tEXt
  chunk.set(data, 8);
  dv.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  const iend = png.length - 12;
  const out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, iend), 0); out.set(chunk, iend); out.set(png.subarray(iend), iend + chunk.length);
  return new Blob([out], { type: 'image/png' });
}

async function readPngData(file) {
  const b = new Uint8Array(await file.arrayBuffer());
  if (b[0] !== 0x89 || b[1] !== 0x50) return null;
  const dv = new DataView(b.buffer);
  let p = 8;
  while (p + 8 <= b.length) {
    const len = dv.getUint32(p); const type = String.fromCharCode(...b.subarray(p + 4, p + 8));
    if (type === 'tEXt') {
      const d = b.subarray(p + 8, p + 8 + len); const z = d.indexOf(0);
      if (new TextDecoder('latin1').decode(d.subarray(0, z)) === PNG_KEY) {
        const bin = atob(new TextDecoder('latin1').decode(d.subarray(z + 1)));
        const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        return JSON.parse(new TextDecoder().decode(u));
      }
    }
    if (type === 'IEND') break;
    p += 12 + len;
  }
  return null;
}

/* ---------- рендер DOM → PNG через SVG foreignObject ---------- */
async function nodeToPng(node, w, h, scale) {
  const wrap = document.createElement('div');
  wrap.style.cssText = `width:${w}px;height:${h}px;transform:scale(${scale});transform-origin:0 0;`;
  const st = document.createElement('style');
  const tk = (node.className.match(/(?:^|\s)th-(\S+)/) || [])[1];
  st.textContent = PREVIEW_CSS + (typeof userThemesCss === 'function' && tk ? userThemesCss(tk) : '');
  wrap.appendChild(st); wrap.appendChild(node.cloneNode(true));
  const xml = new XMLSerializer().serializeToString(wrap);
  const W = Math.ceil(w * scale), H = Math.ceil(h * scale);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="100%" height="100%">${xml}</foreignObject></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  await new Promise(r => setTimeout(r, 60));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, 0, 0);
  return new Promise(r => cv.toBlob(r, 'image/png'));
}

/* Собрать экспортный DOM вне экрана, вернуть {root, w, h, cleanup} */
async function buildExportDom(m, kind) {
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-30000px;top:0;';
  holder.innerHTML = kind === 'page' ? pageRootHtml(m, false) : blockRootHtml(m, false);
  document.body.appendChild(holder);
  const root = holder.firstElementChild;
  if (kind === 'page') fitPages(root, m);
  await Promise.all([...root.querySelectorAll('img')].map(i => i.decode().catch(() => { })));
  const r = root.getBoundingClientRect();
  return { root, w: Math.ceil(r.width), h: Math.ceil(r.height), cleanup: () => holder.remove() };
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const safeName = s => (String(s || 'существо').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'существо');
