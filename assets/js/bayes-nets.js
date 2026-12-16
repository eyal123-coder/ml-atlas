// Exact inference by enumeration. A node is { id, parents, cpt }, where cpt maps parent values ('TF') to P(true).
ML.bn = {
  // Probability of one full assignment, e.g. { B: true, E: false, ... }.
  joint: (net, a) => net.reduce((s, n) => {
    const p = n.cpt[n.parents.map(x => a[x] ? 'T' : 'F').join('')];
    return s * (a[n.id] ? p : 1 - p);
  }, 1),
  // P(evidence), summing over every variable that is not given.
  total(net, evidence) {
    const free = net.filter(n => !(n.id in evidence)).map(n => n.id);
    let sum = 0;
    for (let i = 0; i < 2 ** free.length; i++) {
      const a = { ...evidence };
      free.forEach((id, b) => { a[id] = !!(i >> b & 1); });
      sum += this.joint(net, a);
    }
    return sum;
  },
  posterior(net, id, evidence) {
    if (id in evidence) return evidence[id] ? 1 : 0;
    return this.total(net, { ...evidence, [id]: true }) / this.total(net, evidence);
  }
};
ML.alarm = [
  { id: 'B', name: 'Burglary', he: 'פריצה', parents: [], cpt: { '': .001 }, x: 250, y: 90 },
  { id: 'E', name: 'Earthquake', he: 'רעידת אדמה', parents: [], cpt: { '': .002 }, x: 750, y: 90 },
  { id: 'A', name: 'Alarm', he: 'אזעקה', parents: ['B', 'E'], cpt: { TT: .95, TF: .94, FT: .29, FF: .001 }, x: 500, y: 320 },
  { id: 'J', name: 'JohnCalls', he: 'John מתקשר', parents: ['A'], cpt: { T: .9, F: .05 }, x: 250, y: 550 },
  { id: 'M', name: 'MaryCalls', he: 'Mary מתקשרת', parents: ['A'], cpt: { T: .7, F: .01 }, x: 750, y: 550 }
];

document.body && (function () {
  const { $, $$, svg: S, bn } = ML, net = ML.alarm;
  const pct = v => v === 0 || v === 1 ? v * 100 + '%' : 100 * v < .1 ? (100 * v).toFixed(3) + '%' : 100 * v < 10 ? (100 * v).toFixed(2) + '%' : (100 * v).toFixed(1) + '%';

  /* ---------- Alarm network ---------- */
  (function alarm() {
    const svg = $('#net');
    let ev = { J: true, M: false };
    function show(focus) {
      svg.textContent = '';
      const defs = S('defs', {}, svg), m = S('marker', { id: 'head', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto' }, defs);
      S('path', { d: 'M0 0L10 5L0 10z', class: 'head' }, m);
      net.forEach(n => n.parents.forEach(pid => {
        const a = net.find(v => v.id === pid), dx = n.x - a.x, dy = n.y - a.y, t = 62 / Math.abs(dy);
        S('line', { x1: a.x + dx * t, y1: a.y + dy * t, x2: n.x - dx * (t + .02), y2: n.y - dy * (t + .02), class: 'arc', 'marker-end': 'url(#head)' }, svg);
      }));
      net.forEach(n => {
        const p = bn.posterior(net, n.id, ev), given = n.id in ev, w = 250;
        const g = S('g', { class: 'bnode' + (given ? ' given' : ''), tabindex: 0, role: 'button', 'data-id': n.id, 'aria-label': `${n.name}, ${given ? (ev[n.id] ? 'ידוע: כן' : 'ידוע: לא') : 'לא ידוע, הסתברות ' + pct(p)}` }, svg);
        S('rect', { x: n.x - w / 2, y: n.y - 58, width: w, height: 116, rx: 6 }, g);
        S('text', { x: n.x, y: n.y - 24, 'text-anchor': 'middle', class: 'name', text: n.name }, g);
        S('text', { x: n.x, y: n.y + 14, 'text-anchor': 'middle', class: 'big', text: given ? (ev[n.id] ? 'כן' : 'לא') : pct(p) }, g);
        S('rect', { x: n.x - 100, y: n.y + 30, width: 200, height: 14, class: 'trough' }, g);
        S('rect', { x: n.x - 100, y: n.y + 30, width: 200 * p, height: 14, class: 'level' }, g);
        const next = () => { if (!given) ev[n.id] = true; else if (ev[n.id]) ev[n.id] = false; else delete ev[n.id]; show(n.id); };
        g.addEventListener('click', next);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
      });
      if (focus) svg.querySelector(`[data-id="${focus}"]`).focus({ preventScroll: true });
      const known = net.filter(n => n.id in ev), b = bn.posterior(net, 'B', ev);
      $('#net-b').textContent = pct(b);
      $('#net-e').textContent = known.length ? known.map(n => `${n.he}: ${ev[n.id] ? 'כן' : 'לא'}`).join(', ') : 'אין ראיות. אלה ההסתברויות ההתחלתיות.';
      $('#net-p').textContent = known.length ? `ההסתברות של הראיות עצמן: ${pct(bn.total(net, ev))}` : '';
    }
    $$('[data-ev]').forEach(b => b.addEventListener('click', () => {
      ev = {};
      b.dataset.ev.split(' ').filter(Boolean).forEach(t => { ev[t[0]] = t[1] === '+'; });
      show();
      if (b.closest('.sec')) $('#lab').scrollIntoView();
    }));
    show();
  })();

  /* ---------- Base rate ---------- */
  (function base() {
    const svg = $('#base'), v = { prior: .01, hit: .9, fa: .1 };
    const show = () => {
      const a = v.prior * v.hit, b = (1 - v.prior) * v.fa, W = 1000, H = 520, x = W * v.prior;
      svg.textContent = '';
      S('rect', { x: 0, y: 0, width: W, height: H, class: 'well' }, svg);
      S('rect', { x: 0, y: 0, width: x, height: H, class: 'sick' }, svg);
      S('rect', { x: 0, y: H * (1 - v.hit), width: x, height: H * v.hit, class: 'sick pos' }, svg);
      S('rect', { x, y: H * (1 - v.fa), width: W - x, height: H * v.fa, class: 'well pos' }, svg);
      $('#base-out').textContent = ML.pct(a / (a + b) || 0);
      const n = 10000, r = t => Math.round(t * n).toLocaleString('en');
      $('#base-say').textContent = `מתוך 10,000 איש: ${r(v.prior)} חולים, ומהם ${r(a)} עם סימפטום. מבין הבריאים, ${r(b)} עם סימפטום. לכן מתוך ${(Math.round(a * n) + Math.round(b * n)).toLocaleString('en')} האנשים עם הסימפטום, ${r(a)} חולים.`;
    };
    const f = x => Math.round(x * 100) + '%';
    const ranges = [['base-prior', 'prior'], ['base-hit', 'hit'], ['base-fa', 'fa']].map(([id, key]) => ML.onRange(id, x => { v[key] = x; show(); }, f));
    ranges.forEach(r => r.run());
  })();
})();
