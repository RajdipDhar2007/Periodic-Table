/* Boot: load, unpack the samples, switch the lights on. */
(async PT => {
  'use strict';
  const $ = PT.$, UI = PT.ui, E = PT.engine, wait = ms => new Promise(r => setTimeout(r, ms));
  UI.meChip(); PT.game.today(); PT.game.active();
  try { await Promise.race([Promise.all([document.fonts.load('700 40px Archivo'), document.fonts.load('400 18px Newsreader')]), wait(2500)]); } catch (e) { /* system fonts will do */ }
  const flat = why => { document.body.classList.remove('loading'); document.body.classList.add('flat'); $('#loader').remove(); E.ok = false; $('#alist').classList.remove('sr'); const st = [...$('#alist').children]; st.forEach(a => { const e = PT.byZ(+a.dataset.z); a.innerHTML = `<small>${e.z}</small><b>${e.s}</b><span>${e.n}</span>`; a.style.cssText = `--c:${PT.catColor(e)};grid-column:${PT.table.col(e)};grid-row:${e.cat === 'lanthanide' ? 9 : e.cat === 'actinide' ? 10 : e.p}`; }); PT.stage.state.level = 0; UI.toast(why, '', 9000); UI.route(); };
  if (!E.init($('#gl'))) { flat('Your browser could not start 3D graphics, so this is the flat table. Everything you can read still works.'); return; }
  try {
    UI.dock(); UI.inset(true); $('#ldT').textContent = 'Unpacking the samples';
    await PT.table.init((k, e) => { $('#loader i').style.width = k * 100 + '%'; $('#ldT').textContent = `Unpacking ${e.n.toLowerCase()}`; }); PT.stage.init(); UI.readout(0);
    const w = PT.table, q = new URLSearchParams(location.search), v = { mass: 'm', melt: 'mp', boil: 'bp', density: 'd', year: 'yr', discovered: 'yr', category: 'cat' }[q.get('view')] || q.get('view');
    E.use(w); await wait(60); E.renderer.compile(w.scene, w.camera); await wait(120); document.body.classList.remove('loading'); $('#loader').classList.add('out'); setTimeout(() => $('#loader').remove(), 900); w.start(); if (!PT.settings.motion) w.boot = null;
    if (v && (PT.PROPS[v] || ['cat', 'state', 'block', 'ori', 'rad'].includes(v))) { UI.setColor(v); if (v === 'state' && isFinite(q.get('temp')) && q.get('temp')) { w.temp(PT.util.clamp(+q.get('temp'), 0, 6000)); UI.dock(); } }
    UI.route(); window.ready = true;
  } catch (e) { console.error(e); flat('3D could not start on this device, so this is the flat table.'); }
  PT.on('gl-lost', () => UI.toast('The graphics driver reset. Reload the page if the picture does not come back.', '', 9000));
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})(window.PT);
