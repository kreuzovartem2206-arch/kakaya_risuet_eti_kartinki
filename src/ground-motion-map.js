/*
 * GroundMotionMap: OpenStreetMap base, a Sentinel-2 image on top, ground-motion points on top of that.
 * Needs Leaflet 1.9 (global L). No build step.
 *
 *   GroundMotionMap.mount(document.getElementById('map'), { index: 'data/index.json' });
 *
 * Options:
 *   index     URL of data/index.json (objects to show), or
 *   objects   [{key, name, path}] or already loaded [{meta, points, imageUrl}]
 *   basemap   'auto' (default) | 'osm' | 'esri'. OpenStreetMap's tile servers refuse pages opened
 *             from a file (no site address), so 'auto' falls back to Esri street tiles there (no key needed).
 *   range     colour range, mm/year (default 8)
 */
(function (global) {
  'use strict';

  const TILES = {
    osm: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin',
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }],
    esri: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 19, attribution: 'Подложка © <a href="https://www.esri.com">Esri</a>' }],
  };
  const PALETTE = [[-1, [178, 24, 43]], [-0.66, [239, 138, 98]], [-0.33, [253, 219, 199]], [0, [247, 247, 247]],
    [0.33, [209, 229, 240]], [0.66, [103, 169, 207]], [1, [33, 102, 172]]];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (x, n = 1) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(n).replace('.', ',');
  const day = (s) => `${s.slice(6, 8)}.${s.slice(4, 6)}.${s.slice(0, 4)}`;

  function colour(v, range) {
    const t = Math.max(-1, Math.min(1, v / range));
    for (let i = 1; i < PALETTE.length; i++) {
      if (t <= PALETTE[i][0]) {
        const [a, ca] = PALETTE[i - 1], [b, cb] = PALETTE[i], f = (t - a) / (b - a);
        return `rgb(${ca.map((c, k) => Math.round(c + (cb[k] - c) * f)).join(',')})`;
      }
    }
    return 'rgb(33,102,172)';
  }

  function spark(dates, ser) {
    const W = 260, H = 90;
    const xs = dates.map((d) => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)));
    const pts = ser.map((v, i) => (v == null ? null : [xs[i], v])).filter(Boolean);
    if (pts.length < 2) return '';
    const x0 = xs[0], x1 = xs[xs.length - 1];
    let lo = Math.min(0, ...pts.map((p) => p[1])), hi = Math.max(0, ...pts.map((p) => p[1]));
    if (hi - lo < 4) { lo -= 2; hi += 2; }
    const X = (t) => 30 + ((t - x0) / (x1 - x0)) * (W - 36), Y = (v) => 8 + ((hi - v) / (hi - lo)) * (H - 24);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
    return `<svg class="gm-spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <line x1="30" x2="${W - 6}" y1="${Y(0)}" y2="${Y(0)}" class="gm-zero"/><path d="${d}" class="gm-line"/>
      <text x="26" y="${Y(hi) + 4}" text-anchor="end">${Math.round(hi)}</text><text x="26" y="${Y(lo) + 4}" text-anchor="end">${Math.round(lo)}</text>
      <text x="30" y="${H - 2}">${new Date(x0).getUTCFullYear()}</text><text x="${W - 6}" y="${H - 2}" text-anchor="end">${new Date(x1).getUTCFullYear()}</text></svg>`;
  }

  async function loadObjects(opts) {
    if (opts.objects && opts.objects.length && opts.objects[0].meta) return opts.objects;
    let list = opts.objects;
    if (!list) {
      const base = new URL(opts.index, location.href);
      list = (await (await fetch(base)).json()).map((o) => ({ ...o, path: new URL(o.path, base).href }));
    }
    return Promise.all(list.map(async (o) => {
      const meta = await (await fetch(o.path + 'meta.json')).json();
      const points = await (await fetch(o.path + 'points.json')).json();
      return { meta, points, imageUrl: o.path + meta.sentinel2.file };
    }));
  }

  function shell(el, range) {
    el.classList.add('gm-root');
    el.innerHTML = `
      <div class="gm-map"></div>
      <div class="gm-top">
        <div class="gm-card gm-objects" role="tablist"></div>
        <div class="gm-card gm-legend">
          <div class="gm-legend-title">Скорость смещения грунта, мм/год</div>
          <div class="gm-bar"></div>
          <div class="gm-ticks"><span>−${range}</span><span>0</span><span>+${range}</span></div>
          <div class="gm-note">Красный — от спутника (оседание), синий — к спутнику. Нажмите на точку, чтобы увидеть график.</div>
        </div>
      </div>
      <div class="gm-toggles">
        <button type="button" class="gm-card gm-toggle is-on" data-layer="image" aria-pressed="true"><span class="gm-box"></span>Снимок Sentinel-2</button>
        <button type="button" class="gm-card gm-toggle is-on" data-layer="points" aria-pressed="true"><span class="gm-box"></span>Расчёт</button>
      </div>
      <div class="gm-card gm-info"></div>`;
    return {
      map: el.querySelector('.gm-map'), objects: el.querySelector('.gm-objects'),
      info: el.querySelector('.gm-info'), toggles: el.querySelectorAll('.gm-toggle'),
    };
  }

  async function mount(el, opts = {}) {
    const range = opts.range || 8;
    const ui = shell(el, range);
    const map = L.map(ui.map, { preferCanvas: true, maxZoom: 19 });
    const which = opts.basemap && opts.basemap !== 'auto' ? opts.basemap : (location.protocol === 'file:' ? 'esri' : 'osm');
    L.tileLayer(TILES[which][0], TILES[which][1]).addTo(map);
    map.attributionControl.addAttribution('Снимок: Copernicus Sentinel-2');
    map.setView([66.2, 111.8], 9);

    const objects = await loadObjects(opts);
    const renderer = L.canvas({ padding: 0.5 });
    const show = { image: true, points: true };
    let image = null, points = null, current = null;
    const radius = () => { const z = map.getZoom(); return z >= 16 ? 4 : z >= 15 ? 3 : z >= 14 ? 2.2 : 1.6; };

    function select(o, fit) {
      current = o;
      const m = o.meta, s2 = m.sentinel2;
      if (image) map.removeLayer(image);
      if (points) map.removeLayer(points);
      image = L.imageOverlay(o.imageUrl, s2.bounds, { interactive: false });
      points = L.layerGroup(o.points.map((p) => {
        const mk = L.circleMarker([p[0], p[1]], { renderer, radius: radius(), stroke: false, fillOpacity: 0.95, fillColor: colour(p[2], range) });
        mk.on('click', () => mk.bindPopup(
          `<div class="gm-pop"><b>${num(p[2])} мм/год</b> <span class="gm-m">± ${Math.abs(p[3]).toFixed(1).replace('.', ',')}</span><br>
           ${esc(m.classes[p[4]] || '')} <span class="gm-m">· когерентность ${p[5].toFixed(2).replace('.', ',')}</span><br>
           <span class="gm-m">Смещение с ${day(m.dates[0])}, мм</span>${spark(m.dates, p[6])}</div>`, { maxWidth: 300 }).openPopup());
        return mk;
      }));
      if (show.image) image.addTo(map);
      if (show.points) points.addTo(map);
      ui.info.textContent = `${m.name} · Sentinel-2, ${s2.date.split('-').reverse().join('.')} · ${m.count.toLocaleString('ru-RU')} точек`;
      ui.objects.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset.key === m.key));
      if (fit) map.invalidateSize(), map.fitBounds(L.latLngBounds(o.points.map((p) => [p[0], p[1]])), { padding: [30, 30] });
    }

    objects.forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = o.meta.name; b.dataset.key = o.meta.key;
      b.onclick = () => select(o, true);
      ui.objects.appendChild(b);
    });
    if (objects.length < 2) ui.objects.hidden = true;

    ui.toggles.forEach((btn) => btn.addEventListener('click', () => {
      const k = btn.dataset.layer, layer = k === 'image' ? image : points;
      show[k] = !show[k];
      btn.classList.toggle('is-on', show[k]);
      btn.setAttribute('aria-pressed', String(show[k]));
      show[k] ? layer.addTo(map) : map.removeLayer(layer);
    }));
    map.on('zoomend', () => { const r = radius(); if (points) points.eachLayer((mk) => mk.setRadius(r)); });

    select(objects[0], true);
    if (global.ResizeObserver) new ResizeObserver(() => map.invalidateSize()).observe(ui.map);
    return { map, select: (key) => select(objects.find((o) => o.meta.key === key), true), get current() { return current; } };
  }

  global.GroundMotionMap = { mount };
})(window);
