/* Версия приложения и уведомление об обновлениях.
   На сайте (GitHub Pages) обновление идёт через service worker: новая версия скачивается в фоне,
   по кнопке «Обновить» страница перезапускается уже на ней.
   В папке, открытой с диска, приложение сверяет свою версию с сайтом и предлагает открыть сайт или скачать архив. */
'use strict';

const APP_VERSION = '1.4.4';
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
  bar.onclick = e => {
    if (e.target.closest('.upd-x')) { bar.hidden = true; return; }
    if (e.target.closest('.upd-more')) { const u = bar.querySelector('.upd-notes'); u.hidden = !u.hidden; return; }
    const b = e.target.closest('[data-ub]'); if (b) buttons[+b.dataset.ub].fn();
  };
}

async function initUpdates() {
  // программа для ПК: обновление скачивается в фоне, кнопка перезапускает на новой версии
  if (window.forgeDesktop) {
    const D = window.forgeDesktop;
    D.on('upd:available', d => toast(`Скачиваю новую версию ${d.version}…`, 4000));
    D.on('upd:progress', d => { if (d.percent < 100) toast(`Скачиваю обновление… ${d.percent}%`, 2500); });
    D.on('upd:ready', async d => {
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
    });
    return;
  }
  const online = location.protocol === 'https:' || localStorage.getItem('mf.swtest') === '1';
  if (online && 'serviceWorker' in navigator) {
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) return; reloading = true; location.reload(); });
    const reg = await navigator.serviceWorker.register('sw.js').catch(e => { console.warn('SW', e); return null; });
    if (!reg) return;
    const offer = async () => {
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
  const check = async () => {
    const info = await fetchVersionInfo(UPDATE.pages);
    if (!info || !verNewer(info.version, APP_VERSION)) return;
    if (localStorage.getItem('mf.skipVer') === info.version) return;
    showUpdateBar({
      version: info.version, notes: info.notes,
      buttons: [
        { label: 'Открыть сайт', fn: () => window.open(UPDATE.pages, '_blank') },
        { label: 'Скачать архив', fn: () => { location.href = UPDATE.repo + '/archive/refs/heads/main.zip'; toast('Распакуйте архив поверх старой папки: существа сохранятся', 7000); } },
      ],
    });
    document.querySelector('#upd-bar .upd-x').onclick = () => { localStorage.setItem('mf.skipVer', info.version); };
  };
  check(); setInterval(check, 60 * 60 * 1000);
}
