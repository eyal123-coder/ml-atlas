// Decision trees: impurity measures, growing a tree by hand, thresholds and pruning depth.
ML.dt = {
  counts(rows, target) { const m = {}; rows.forEach(r => { m[r[target]] = (m[r[target]] || 0) + 1; }); return m; },
  entropy: c => { const v = Object.values(c), n = v.reduce((a, b) => a + b, 0); return v.reduce((s, x) => x ? s - x / n * Math.log2(x / n) : s, 0); },
  gini: c => { const v = Object.values(c), n = v.reduce((a, b) => a + b, 0); return 1 - v.reduce((s, x) => s + (x / n) ** 2, 0); },
  split(rows, a) { const m = {}; rows.forEach(r => { (m[r[a]] = m[r[a]] || []).push(r); }); return m; },
  scores(rows, a, target) {
    const parts = Object.values(this.split(rows, a)), all = this.counts(rows, target);
    const after = f => parts.reduce((s, p) => s + p.length / rows.length * f(this.counts(p, target)), 0);
    const gain = this.entropy(all) - after(this.entropy), info = this.entropy(parts.map(p => p.length));
    return { gain, info, ratio: info ? gain / info : 0, gini: this.gini(all) - after(this.gini) };
  },
  // Numeric tree on points {x, y, c}, splitting on the best Gini decrease.
  grow(points, depth) {
    const n = points.length, ones = points.filter(p => p.c).length;
    const node = { label: ones * 2 > n ? 1 : 0, n };
    if (!depth || !ones || ones === n) return node;
    const g = (k, m) => m ? 2 * k * (m - k) / m : 0;
    let best = g(ones, n) - 1e-9, cut = null;
    ['x', 'y'].forEach(axis => {
      const s = [...points].sort((a, b) => a[axis] - b[axis]);
      let left = 0;
      for (let i = 1; i < n; i++) {
        left += s[i - 1].c;
        if (s[i][axis] === s[i - 1][axis]) continue;
        const cost = g(left, i) + g(ones - left, n - i);
        if (cost < best) { best = cost; cut = [axis, (s[i][axis] + s[i - 1][axis]) / 2]; }
      }
    });
    if (!cut) return node;
    [node.axis, node.at] = cut;
    node.lo = this.grow(points.filter(p => p[node.axis] <= node.at), depth - 1);
    node.hi = this.grow(points.filter(p => p[node.axis] > node.at), depth - 1);
    return node;
  },
  predict(node, p) { while (node.axis) node = p[node.axis] <= node.at ? node.lo : node.hi; return node.label; },
  leaves(node) { return node.axis ? this.leaves(node.lo) + this.leaves(node.hi) : 1; }
};
ML.animals = [['No', 'Brown', 'Mammal'], ['No', 'White', 'Mammal'], ['Yes', 'Brown', 'Bird'], ['Yes', 'White', 'Bird'], ['No', 'White', 'Mammal'], ['No', 'Brown', 'Bird'], ['Yes', 'White', 'Bird']]
  .map(([Fly, Color, Class]) => ({ Fly, Color, Class }));
ML.humidity = [[59, 0], [68, 1], [72, 1], [74, 1], [77, 1], [79, 1], [80, 1], [87, 0], [89, 1], [90, 0], [91, 0], [93, 1], [96, 1], [97, 0]];

document.body && (function () {
  const { $, $$, svg: S, dt, num } = ML;

  /* ---------- Build a tree ---------- */
  (function builder() {
    const svg = $('#tree');
    const sets = {
      tennis: { rows: ML.tennis, attrs: ['Outlook', 'Temperature', 'Humidity', 'Wind'], target: 'Play', classes: ['Yes', 'No'] },
      id: { rows: ML.tennis, attrs: ['Day', 'Outlook', 'Temperature', 'Humidity', 'Wind'], target: 'Play', classes: ['Yes', 'No'] },
      animals: { rows: ML.animals, attrs: ['Fly', 'Color'], target: 'Class', classes: ['Mammal', 'Bird'] }
    };
    const names = { gain: 'Information Gain', ratio: 'Gain Ratio', gini: 'ירידת Gini' };
    let set, root, chosen, crit = 'gain';
    const make = (rows, attrs, value) => ({ rows, attrs, value, kids: [] });
    const pure = n => Object.keys(dt.counts(n.rows, set.target)).length === 1;
    const best = n => n.attrs.map(a => [a, dt.scores(n.rows, a, set.target)[crit]]).reduce((x, y) => y[1] > x[1] + 1e-12 ? y : x);
    function divide(n, a) {
      n.attr = a;
      n.kids = Object.entries(dt.split(n.rows, a)).map(([v, rows]) => make(rows, n.attrs.filter(x => x !== a), v));
    }
    const all = n => [n, ...n.kids.flatMap(all)];
    const open = n => !n.kids.length && !pure(n) && n.attrs.length;
    function show() {
      let leaf = 0;
      (function place(n, d) { n.d = d; n.kids.forEach(k => place(k, d + 1)); n.x = n.kids.length ? (n.kids[0].x + n.kids[n.kids.length - 1].x) / 2 : leaf++; })(root, 0);
      const nodes = all(root), depth = Math.max(...nodes.map(n => n.d)), W = Math.max(900, leaf * 160), H = Math.max(250, 120 + depth * 150);
      const X = n => (n.x + .5) * W / leaf, Y = n => 56 + n.d * 150;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.style.minWidth = leaf > 7 ? leaf * 92 + 'px' : '';
      svg.textContent = '';
      nodes.forEach(n => n.kids.forEach(k => {
        S('line', { x1: X(n), y1: Y(n) + 34, x2: X(k), y2: Y(k) - 34, class: 'branch' }, svg);
        const mx = (X(n) + X(k)) / 2, my = (Y(n) + Y(k)) / 2;
        S('text', { x: mx, y: my + 7, 'text-anchor': 'middle', class: 'edge', text: k.value }, svg);
      }));
      nodes.forEach(n => {
        const c = dt.counts(n.rows, set.target), a = c[set.classes[0]] || 0, b = c[set.classes[1]] || 0, canPick = !n.kids.length && !pure(n);
        const g = S('g', { class: 'tnode' + (n === chosen ? ' on' : '') + (pure(n) ? (a ? ' k0' : ' k1') : ''), tabindex: 0, role: 'button', 'aria-label': `${n.attr || (pure(n) ? (a ? set.classes[0] : set.classes[1]) : 'צומת פתוח')}, ${a} ${set.classes[0]}, ${b} ${set.classes[1]}` }, svg);
        S('rect', { x: X(n) - 72, y: Y(n) - 34, width: 144, height: 68, rx: 4 }, g);
        S('text', { x: X(n), y: Y(n) - 5, 'text-anchor': 'middle', class: 'name', text: n.attr || (pure(n) ? (a ? set.classes[0] : set.classes[1]) : canPick && n.attrs.length ? '?' : a === b ? 'תיקו' : a > b ? set.classes[0] : set.classes[1]) }, g);
        S('rect', { x: X(n) - 50, y: Y(n) + 10, width: 100 * a / (a + b), height: 12, class: 'mix0' }, g);
        S('rect', { x: X(n) - 50 + 100 * a / (a + b), y: Y(n) + 10, width: 100 * b / (a + b), height: 12, class: 'mix1' }, g);
        const pick = () => { chosen = n; show(); };
        g.addEventListener('click', pick);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); $('#tree .on').focus(); } });
      });
      panel();
    }
    function panel() {
      const n = chosen, c = dt.counts(n.rows, set.target), [p, q] = set.classes;
      $('#node-title').textContent = `${c[p] || 0} ${p}, ${c[q] || 0} ${q}`;
      $('#node-h').textContent = `Entropy ${num(dt.entropy(c))}, Gini ${num(dt.gini(c))}`;
      const list = n.attrs.map(a => ({ a, s: dt.scores(n.rows, a, set.target) })), max = Math.max(...list.map(v => v.s[crit]), 1e-9);
      $('#node-attrs').innerHTML = pure(n) ? '<p>הצומת טהור. אין צורך לפצל.</p>' : !n.attrs.length ? '<p>נגמרו ה-Features. מחזירים את הרוב.</p>'
        : `<p class="ctl-label">${names[crit]}. לחצו כדי לפצל</p>` + list.map(v => `<button type="button" class="attr${n.attr === v.a ? ' cur' : ''}" data-a="${v.a}"><span>${v.a}</span><b>${v.s[crit].toFixed(3)}</b><i style="width:${Math.max(1, 100 * v.s[crit] / max)}%"></i></button>`).join('');
      const list2 = all(root), leavesOpen = list2.filter(open).length;
      $('#tree-say').textContent = leavesOpen ? `נשארו ${leavesOpen === 1 ? 'צומת פתוח אחד' : leavesOpen + ' צמתים פתוחים'}.` : `העץ גמור: ${list2.filter(k => !k.kids.length).length} עלים, עומק ${Math.max(...list2.map(k => k.d))}.`;
    }
    $('#node-attrs').addEventListener('click', e => {
      const b = e.target.closest('.attr');
      if (!b) return;
      divide(chosen, b.dataset.a);
      chosen = chosen.kids.find(open) || all(root).find(open) || chosen;
      show();
    });
    const reset = () => { root = chosen = make(set.rows, set.attrs); show(); };
    function id3() {
      (function go(n) { if (open(n)) { const [a, v] = best(n); if (v > 1e-12) { divide(n, a); n.kids.forEach(go); } } })(reset() || root);
      show();
    }
    function load(name) {
      set = sets[name];
      const keys = Object.keys(set.rows[0]).filter(k => set.attrs.includes(k) || k === set.target);
      $('#tree-data').innerHTML = `<thead><tr>${keys.map(k => `<th scope="col">${k}</th>`).join('')}</tr></thead><tbody>${set.rows.map(r => `<tr>${keys.map(k => `<td>${r[k]}</td>`).join('')}</tr>`).join('')}</tbody>`;
      reset();
    }
    $('#tree-set').addEventListener('change', e => load(e.target.value));
    $('#tree-auto').addEventListener('click', id3);
    $('#tree-reset').addEventListener('click', reset);
    ML.onRadio('crit', v => { crit = v; panel(); });
    load('tennis');
  })();

  /* ---------- Threshold ---------- */
  (function threshold() {
    const data = ML.humidity, svg = $('#thr'), chart = $('#thr-chart'), X = v => 40 + (v - 56) / 44 * 920;
    const cuts = data.slice(1).map((d, i) => (d[0] + data[i][0]) / 2);
    const H = rows => dt.entropy({ a: rows.filter(r => r[1]).length, b: rows.filter(r => !r[1]).length });
    const res = cuts.map(t => { const lo = data.filter(d => d[0] <= t), hi = data.filter(d => d[0] > t); return { lo, hi, gain: H(data) - lo.length / 14 * H(lo) - hi.length / 14 * H(hi) }; });
    ML.onRange('thr-i', i => {
      const { lo, hi, gain } = res[i], t = cuts[i], count = r => `${r.filter(v => v[1]).length} Yes, ${r.filter(v => !v[1]).length} No`;
      svg.textContent = '';
      S('rect', { x: 0, y: 0, width: X(t), height: 190, class: 'side' }, svg);
      S('line', { x1: X(t), x2: X(t), y1: 0, y2: 190, class: 'cut' }, svg);
      data.forEach(([v, c], j) => {
        if (c) S('circle', { cx: X(v), cy: 90, r: 13, class: 'pt k0' }, svg); else S('rect', { x: X(v) - 12, y: 78, width: 24, height: 24, class: 'pt k1' }, svg);
        S('text', { x: X(v), y: j % 2 ? 148 : 50, 'text-anchor': 'middle', text: v }, svg);
      });
      ML.chart(chart, { x: cuts, max: .16, at: i, ticks: 7, height: 230, xLabel: 'סף', yFormat: v => v.toFixed(2), lines: [{ y: res.map(r => r.gain), cls: 'l-val' }] });
      $('#thr-lo').textContent = `${count(lo)}. Entropy ${num(H(lo))}`;
      $('#thr-hi').textContent = `${count(hi)}. Entropy ${num(H(hi))}`;
      $('#thr-gain').textContent = gain.toFixed(gain < .001 ? 4 : 3);
    }, i => cuts[i]).run();
  })();

  /* ---------- Depth ---------- */
  (function depthLab() {
    const plane = new ML.Plane($('#dep-plane'), { label: 'אזורי ההחלטה של העץ', ticks: false }), dots = S('g', {}, plane.front);
    let seed = 2, trees, curve;
    const range = ML.onRange('dep-d', show);
    function generate() {
      const r = ML.random(seed), make = n => Array.from({ length: n }, (_, i) => {
        const c = i % 2, t = r() * Math.PI, s = c ? -1 : 1, fit = (v, m) => Math.min(m - .2, Math.max(.2, v));
        return { x: fit(5 - s * 1.25 + 2.5 * s * Math.cos(t) + r.normal() * .8, 10), y: fit(4 - s * .6 + 2.5 * s * Math.sin(t) + r.normal() * .8, 8), c, r: 9 };
      });
      const train = make(120), val = make(200), err = (t, set) => set.filter(p => dt.predict(t, p) !== p.c).length / set.length;
      trees = []; curve = { train: [], val: [] };
      for (let d = 0; d <= 12; d++) { const t = dt.grow(train, d); trees.push(t); curve.train.push(err(t, train)); curve.val.push(err(t, val)); }
      dots.textContent = '';
      train.forEach(p => plane.point(p, '', dots));
      range.run();
    }
    function show(d) {
      if (!trees) return;
      plane.paint(p => dt.predict(trees[d], p));
      ML.chart($('#dep-chart'), { x: trees.map((_, i) => i), max: .6, at: d, ticks: 13, xLabel: 'עומק מרבי', yFormat: v => Math.round(v * 100) + '%', lines: [{ y: curve.train, cls: 'l-train' }, { y: curve.val, cls: 'l-val' }] });
      $('#dep-train').textContent = ML.pct(curve.train[d]);
      $('#dep-val').textContent = ML.pct(curve.val[d]);
      $('#dep-leaves').textContent = dt.leaves(trees[d]);
      const best = curve.val.indexOf(Math.min(...curve.val));
      $('#dep-best').textContent = `בנתונים האלה שגיאת ה-Validation הנמוכה ביותר מתקבלת בעומק ${best}.`;
    }
    document.addEventListener('themechange', () => range.run());
    $('#dep-new').addEventListener('click', () => { seed++; generate(); });
    generate();
  })();
})();
