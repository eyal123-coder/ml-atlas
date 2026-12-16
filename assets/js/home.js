// Home page: the course drawn as a Voronoi diagram, which is a 1NN decision map.
(function () {
  const svg = document.getElementById('atlas');
  const readout = document.getElementById('readout');
  const S = ML.svg;
  let W, H, sites, regions, query, tether, current;

  // Keep the part of polygon `poly` that is closer to a than to b.
  function clip(poly, a, b) {
    const mx = (a.px + b.px) / 2, my = (a.py + b.py) / 2;
    const side = p => (p[0] - mx) * (b.px - a.px) + (p[1] - my) * (b.py - a.py);
    const out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp <= 0) out.push(p);
      if (sp * sq < 0) {
        const t = sp / (sp - sq);
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    });
    return out;
  }

  function draw() {
    W = svg.clientWidth; H = svg.clientHeight;
    const small = W < 620;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.textContent = '';
    sites = ML.chapters.map(c => ({ ...c, px: c.x * W, py: c.y * H }));
    regions = sites.map(a => {
      let poly = [[0, 0], [W, 0], [W, H], [0, H]];
      sites.forEach(b => { if (b !== a) poly = clip(poly, a, b); });
      const g = S('g', { class: 'region', tabindex: 0, role: a.url ? 'link' : 'button', 'aria-label': a.name + (a.url ? '' : ', בבנייה') }, svg);
      S('polygon', { points: poly.map(p => p.join()).join(' '), class: 'cell' + (a.url ? '' : ' off'), style: `fill:${ML.families[a.family].color}` }, g);
      S('circle', { cx: a.px, cy: a.py, r: small ? 5 : 7, class: 'site' }, g);
      const name = S('text', { x: a.px, y: a.py + (small ? 30 : 44), 'font-size': small ? 24 : 38, text: a.short }, g);
      const half = name.getBBox().width / 2 + 8;
      name.setAttribute('x', Math.min(W - half, Math.max(half, a.px)));
      g.addEventListener('focus', () => select(a, a.px, a.py));
      g.addEventListener('keydown', e => { if (e.key === 'Enter' && a.url) location.href = a.url; });
      g.addEventListener('click', e => { if (a.url && e.pointerType === 'mouse') location.href = a.url; });
      return g;
    });
    axis(W / 2, 18, 'הסתברות'); axis(W / 2, H - 18, 'מרחק');
    axis(W - 58, H * (small ? .64 : .4), 'עם Labels'); axis(58, H * .36, 'בלי Labels');
    tether = S('line', { class: 'tether' }, svg);
    query = S('circle', { class: 'query', r: small ? 7 : 9 }, svg);
    const start = sites.find(s => s.id === (current || 'intro'));
    select(start, start.px + W * .035, start.py - H * .06);
  }

  function axis(x, y, text) {
    const w = text.length * 9 + 20;
    S('rect', { x: x - w / 2, y: y - 14, width: w, height: 28, class: 'axis-bg' }, svg);
    S('text', { x, y: y + 5, class: 'axis', text }, svg);
  }

  function select(site, x, y) {
    query.setAttribute('cx', x); query.setAttribute('cy', y);
    for (const [k, v] of Object.entries({ x1: x, y1: y, x2: site.px, y2: site.py })) tether.setAttribute(k, v);
    if (current === site.id && readout.dataset.ready) return;
    current = site.id;
    readout.dataset.ready = 1;
    regions.forEach((g, i) => g.classList.toggle('on', sites[i].id === site.id));
    readout.innerHTML = `<strong>${site.name}</strong><p>${site.desc}</p>` +
      (site.url ? `<a class="btn" href="${site.url}">פתיחת הפרק</a>` : '<span class="muted">הפרק בבנייה</span>');
  }

  function move(e) {
    const box = svg.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    const nearest = sites.reduce((a, b) => Math.hypot(a.px - x, a.py - y) <= Math.hypot(b.px - x, b.py - y) ? a : b);
    select(nearest, x, y);
  }
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerdown', move);

  document.getElementById('legend').innerHTML = Object.values(ML.families)
    .map(f => `<li><i style="background:${f.color}"></i>${f.name}</li>`).join('');

  document.getElementById('route').innerHTML = ML.chapters.map((c, i) => {
    const done = ML.store.doneSections(c.id).length;
    const state = c.url
      ? `${done} מתוך ${c.sections} חלקים<div class="bar"><i style="width:${100 * done / c.sections}%"></i></div>`
      : '<span class="muted">בבנייה</span>';
    return `<li><span class="no" style="background:${ML.families[c.family].color}">${i + 1}</span>
      <span class="name">${c.url ? `<a href="${c.url}">${c.name}</a>` : c.name}</span>
      <span class="desc">${c.desc}</span><span class="state">${state}</span></li>`;
  }).join('');

  let width = 0;
  // Labels are placed by their measured width, so draw again once the display font is in.
  document.fonts.load('700 38px Karantina', 'kNN מבוא').then(() => { if (width) draw(); });
  new ResizeObserver(() => { if (svg.clientWidth !== width) { width = svg.clientWidth; draw(); } }).observe(svg);
})();
