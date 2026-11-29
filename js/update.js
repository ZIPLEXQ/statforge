/* Версия приложения и уведомление об обновлениях.
   На сайте (GitHub Pages) обновление идёт через service worker: новая версия скачивается в фоне,
   по кнопке «Обновить» страница перезапускается уже на ней.
   В папке, открытой с диска, приложение сверяет свою версию с сайтом и предлагает открыть сайт или скачать архив. */
'use strict';

const APP_VERSION = '1.4.6';
const UPDATE = {
  pages: 'https://ziplexq.github.io/statforge/',
  repo: 'https://github.com/ZIPLEXQ/statforge',
};

const verNum = v => String(v || '0').split('.').map(x => parseInt(x) || 0);
function verNewer(a, b) { const A = verNum(a), B = verNum(b); for (let i = 0; i < 3; i++) { if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0); } return false; }

async function fetchVersionInfo(base) {
  try {
    const r = await fetch(base + 'version.json?t=' + Date.now(), { cache: 'no-store' });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

function showUpdateBar({ version, notes, buttons }) {
  let bar = document.getElementById('upd-bar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'upd-bar'; bar.className = 'upd-bar'; document.body.appendChild(bar); }
  const list = (notes || []).slice(0, 6).map(n => `<li>${esc(n)}</li>`).join('');
  bar.innerHTML = `<div class="upd-main"><b>✦ Доступна новая версия ${esc(version || '')}</b>` +
    (list ? `<button class="upd-more" type="button">Что нового</button>` : '') +
    buttons.map((b, i) => `<button class="${i === 0 ? 'primary' : ''}" data-ub="${i}" type="button">${esc(b.label)}</button>`).join('') +
    `<button class="upd-x" type="button" title="Напомнить позже">✕</button></div>` +
    (list ? `<ul class="upd-notes" hidden>${list}</ul>` : '');
  bar.hidden = false;
  // те же кнопки показывает и окно «Обновления» в настройках
  UPD.buttons = buttons; UPD.barVersion = version; UPD.barNotes = notes;
  document.dispatchEvent(new CustomEvent('mf:upd-bar'));
  bar.onclick = e => {
    if (e.target.closest('.upd-x')) { bar.hidden = true; return; }
    if (e.target.closest('.upd-more')) { const u = bar.querySelector('.upd-notes'); u.hidden = !u.hidden; return; }
    const b = e.target.closest('[data-ub]'); if (b) buttons[+b.dataset.ub].fn();
  };
}

/* Состояние проверки обновлений: нужно кнопке «Проверить обновления» в настройках.
   mode: 'desktop' — программа для Windows, 'sw' — сайт, 'file' — копия с диска. */
const UPD = { mode: 'file', reg: null, offer: null, ready: null, show: null };

async function initUpdates() {
  // программа для ПК: обновление скачивается в фоне, кнопка перезапускает на новой версии
  if (window.forgeDesktop) {
    const D = window.forgeDesktop;
    UPD.mode = 'desktop';
    D.on('upd:available', d => toast(`Скачиваю новую версию ${d.version}…`, 4000));
    D.on('upd:progress', d => { if (d.percent < 100) toast(`Скачиваю обновление… ${d.percent}%`, 2500); });
    const onReady = UPD.reshow = async d => {
      UPD.ready = d;
      const info = await fetchVersionInfo(UPDATE.pages);
      showUpdateBar({
        version: d.version, notes: info && info.version === d.version ? info.notes : null,
        buttons: [{
          label: 'Обновить и перезапустить', fn: async () => {
            try { await saveNow(); } catch { }
            const bar = document.getElementById('upd-bar');
            if (bar) bar.querySelector('.upd-main').innerHTML = '<b>✦ Устанавливаю обновление…</b><span class="upd-spin"></span>';
            setTimeout(() => D.install(), 400);
          },
        }],
      });
    };
    D.on('upd:ready', onReady);
    return;
  }
  const online = location.protocol === 'https:' || localStorage.getItem('mf.swtest') === '1';
  if (online && 'serviceWorker' in navigator) {
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) return; reloading = true; location.reload(); });
    const reg = await navigator.serviceWorker.register('sw.js').catch(e => { console.warn('SW', e); return null; });
    if (!reg) return;
    UPD.mode = 'sw'; UPD.reg = reg;
    const offer = UPD.offer = async () => {
      if (!reg.waiting || !navigator.serviceWorker.controller) return;
      const info = await fetchVersionInfo('./');
      showUpdateBar({
        version: info?.version, notes: info?.notes,
        buttons: [{ label: 'Обновить', fn: async () => { try { await saveNow(); } catch { } reg.waiting?.postMessage('skip'); } }],
      });
    };
    offer();
    reg.addEventListener('updatefound', () => {
      const w = reg.installing; if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed') offer(); });
    });
    const check = () => reg.update().catch(() => { });
    setInterval(check, 20 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    return;
  }
  // копия с диска: сверяемся с сайтом
  if (!UPDATE.pages) return;
  UPD.show = info => {
    showUpdateBar({
      version: info.version, notes: info.notes,
      buttons: [
        { label: 'Открыть сайт', fn: () => window.open(UPDATE.pages, '_blank') },
        { label: 'Скачать архив', fn: () => { location.href = UPDATE.repo + '/archive/refs/heads/main.zip'; toast('Распакуйте архив поверх старой папки: существа сохранятся', 7000); } },
      ],
    });
    document.querySelector('#upd-bar .upd-x').onclick = () => { localStorage.setItem('mf.skipVer', info.version); };
  };
  const check = async () => {
    const info = await fetchVersionInfo(UPDATE.pages);
    if (!info || !verNewer(info.version, APP_VERSION)) return;
    if (localStorage.getItem('mf.skipVer') === info.version) return;
    UPD.show(info);
  };
  check(); setInterval(check, 60 * 60 * 1000);
}

/* Проверка по кнопке. Возвращает { state, version, notes }:
   available — новая версия готова (появляется полоса с кнопкой обновления),
   downloading — новая версия найдена и скачивается, latest — установлена последняя,
   offline — нет связи, error — проверить не удалось. */
async function checkUpdatesNow() {
  if (UPD.mode === 'desktop') {
    const D = window.forgeDesktop;
    if (UPD.ready) { UPD.reshow(UPD.ready); return { state: 'available', version: UPD.ready.version }; }
    let r = null;
    try { r = await D.check(); } catch { }
    if (r && r.ok) {
      const cur = r.current || APP_VERSION;
      if (r.latest && verNewer(r.latest, cur)) {
        const info = await fetchVersionInfo(UPDATE.pages);
        return { state: UPD.ready ? 'available' : 'downloading', version: r.latest, notes: info && info.version === r.latest ? info.notes : null };
      }
      return { state: 'latest', version: cur };
    }
    // проверить через программу не вышло (нет сети или запуск не из установщика): сверяемся с сайтом
    const info = await fetchVersionInfo(UPDATE.pages);
    if (!info) return { state: 'offline' };
    if (verNewer(info.version, APP_VERSION)) return { state: 'manual', version: info.version, notes: info.notes };
    return { state: 'latest', version: APP_VERSION };
  }
  if (UPD.mode === 'sw') {
    const reg = UPD.reg;
    if (!reg) return { state: 'error' };
    if (!reg.waiting) {
      try { await reg.update(); } catch { return { state: navigator.onLine ? 'error' : 'offline' }; }
      const w = reg.installing;
      if (w) await new Promise(res => {
        const t = setTimeout(res, 60000);
        const f = () => { if (w.state === 'installed' || w.state === 'redundant' || w.state === 'activated') { clearTimeout(t); res(); } };
        w.addEventListener('statechange', f); f();
      });
    }
    const info = await fetchVersionInfo('./');
    if (reg.waiting) { UPD.offer?.(); return { state: 'available', version: info?.version, notes: info?.notes }; }
    if (info && verNewer(info.version, APP_VERSION)) return { state: 'downloading', version: info.version, notes: info.notes };
    if (!info && !navigator.onLine) return { state: 'offline' };
    return { state: 'latest', version: APP_VERSION };
  }
  const info = await fetchVersionInfo(UPDATE.pages);
  if (!info) return { state: 'offline' };
  if (verNewer(info.version, APP_VERSION)) { UPD.show?.(info); return { state: 'available', version: info.version, notes: info.notes }; }
  return { state: 'latest', version: APP_VERSION };
}
