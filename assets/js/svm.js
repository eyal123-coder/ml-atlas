// Soft margin SVM, trained with SMO. Points are {x, y, c}; class 1 counts as +1 and class 0 as -1.
ML.svm = {
  kernels: {
    linear: () => (a, b) => a.x * b.x + a.y * b.y,
    // Centered and scaled, so that high powers stay in a reasonable range.
    poly: d => (a, b) => ((a.x - 5) * (b.x - 5) / 6 + (a.y - 4) * (b.y - 4) / 6 + 1) ** d,
    rbf: sigma => (a, b) => Math.exp(-((a.x - b.x) ** 2 + (a.y - b.y) ** 2) / (2 * sigma * sigma))
  },
  train(points, C, K) {
    const n = points.length, y = points.map(p => p.c ? 1 : -1), a = Array(n).fill(0), g = Array(n).fill(-1);
    const k = points.map(p => points.map(q => K(p, q)));
    let b = 0;
    for (let it = 0; it < 60000; it++) {
      // The pair that breaks the optimality conditions the most.
      let i = -1, j = -1, up = -Infinity, low = Infinity;
      for (let t = 0; t < n; t++) {
        const v = -y[t] * g[t];
        if ((y[t] > 0 ? a[t] < C : a[t] > 0) && v > up) { up = v; i = t; }
        if ((y[t] > 0 ? a[t] > 0 : a[t] < C) && v < low) { low = v; j = t; }
      }
      b = (up + low) / 2;
      if (i < 0 || j < 0 || up - low < 1e-4) break;
      const eta = Math.max(1e-12, k[i][i] + k[j][j] - 2 * k[i][j]);
      let step = (up - low) / eta;
      step = Math.min(step, y[i] > 0 ? C - a[i] : a[i], y[j] > 0 ? a[j] : C - a[j]);
      a[i] += y[i] * step; a[j] -= y[j] * step;
      for (let t = 0; t < n; t++) g[t] += y[t] * step * (k[t][i] - k[t][j]);
    }
    const sv = []; a.forEach((v, t) => { if (v > 1e-6 * C) sv.push({ t, p: points[t], v: v * y[t] }); });
    const f = q => sv.reduce((s, s1) => s + s1.v * K(s1.p, q), 0) + b;
    return { a, b, sv, f };
  },
  // w for the linear kernel
  weights: m => m.sv.reduce((w, s) => ({ x: w.x + s.v * s.p.x, y: w.y + s.v * s.p.y }), { x: 0, y: 0 })
};

document.body && (function () {
  const { $, $$, svg: S, svm } = ML;

  /* ---------- Main lab ---------- */
  (function lab() {
    const plane = new ML.Plane($('#sv-plane'), { label: 'נקודות, גבול החלטה ו-margin', ticks: false });
    const lines = S('g', {}, plane.front), dots = S('g', {}, plane.front);
    const Cs = [.01, .1, 1, 10, 100, 1000];
    const sets = {
      clean: { k: 'linear', c: 5, pts: [[1.6, 2.2, 0], [2.4, 3.6, 0], [1.4, 4.8, 0], [3.4, 1.6, 0], [3.3, 3, 0], [2.7, 5.2, 0], [6.4, 5, 1], [7.4, 3.6, 1], [8.4, 5.4, 1], [6.8, 6.6, 1], [8.6, 2.8, 1], [5.9, 6.9, 1]] },
      outlier: { k: 'linear', c: 5, pts: [[1.6, 2.2, 0], [2.4, 3.6, 0], [1.4, 4.8, 0], [3.4, 1.6, 0], [3.3, 3, 0], [2.7, 5.2, 0], [5.6, 4.6, 0], [6.4, 5, 1], [7.4, 3.6, 1], [8.4, 5.4, 1], [6.8, 6.6, 1], [8.6, 2.8, 1], [5.9, 6.9, 1]] },
      mixed: { k: 'linear', c: 2, make() { const r = ML.random(9); return Array.from({ length: 36 }, (_, i) => [(i % 2 ? 6.2 : 3.8) + r.normal() * 1.3, (i % 2 ? 4.7 : 3.3) + r.normal() * 1.2, i % 2]); } },
      ring: { k: 'rbf', c: 3, make() { const r = ML.random(4); return Array.from({ length: 40 }, (_, i) => { const t = r() * 2 * Math.PI, R = i % 2 ? .3 + r() * 1.1 : 2.6 + r() * .9; return [5 + R * Math.cos(t), 4 + R * Math.sin(t), i % 2]; }); } }
    };
    let set = 'clean', points, kernel = 'linear', C = 100, sigma = 1.5, degree = 3, tool = '0', ready = false, drag = -1;
    const rC = ML.onRange('sv-c', v => { C = Cs[v]; later(); }, v => Cs[v]);
    const rS = ML.onRange('sv-s', v => { sigma = v; later(); }, v => v.toFixed(1));
    const rD = ML.onRange('sv-d', v => { degree = v; later(); });
    const later = ML.oncePerFrame(() => show());

    function contour(f, level, cls) {
      const nx = 80, ny = 64, v = [];
      for (let j = 0; j <= ny; j++) { v.push([]); for (let i = 0; i <= nx; i++) v[j].push(f({ x: i * 10 / nx, y: j * 8 / ny }) - level); }
      let d = '';
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cut = [];
        c.forEach((p, n) => { const q = c[(n + 1) % 4], a = v[p[1]][p[0]], b = v[q[1]][q[0]]; if ((a < 0) !== (b < 0)) { const t = a / (a - b); cut.push([(p[0] + t * (q[0] - p[0])) * 1000 / nx, 800 - (p[1] + t * (q[1] - p[1])) * 800 / ny]); } });
        for (let n = 0; n + 1 < cut.length; n += 2) d += `M${cut[n][0].toFixed(1)} ${cut[n][1].toFixed(1)}L${cut[n + 1][0].toFixed(1)} ${cut[n + 1][1].toFixed(1)}`;
      }
      S('path', { class: cls, d }, lines);
    }
    function show() {
      if (!ready) return;
      lines.textContent = ''; dots.textContent = '';
      const both = points.some(p => p.c) && points.some(p => !p.c);
      $('#sv-sigma').hidden = kernel !== 'rbf'; $('#sv-degree').hidden = kernel !== 'poly';
      if (!both) {
        plane.clearMap(); points.forEach(p => plane.point(p, '', dots));
        $('#sv-say').textContent = 'צריך לפחות נקודה אחת מכל Class.'; return;
      }
      const K = svm.kernels[kernel](kernel === 'rbf' ? sigma : degree), m = svm.train(points, C, K);
      plane.paint(p => m.f(p) >= 0 ? 1 : 0);
      contour(m.f, 1, 'mline'); contour(m.f, -1, 'mline'); contour(m.f, 0, 'sep');
      const isSv = new Set(m.sv.map(s => s.t));
      points.forEach((p, i) => { if (isSv.has(i)) S('circle', { class: 'ring', cx: plane.X(p.x), cy: plane.Y(p.y), r: 25 }, dots); plane.point(p, '', dots); });
      const wrong = points.filter(p => (m.f(p) >= 0 ? 1 : 0) !== p.c).length;
      const inside = points.filter(p => (p.c ? 1 : -1) * m.f(p) < .995).length;
      $('#sv-n').textContent = m.sv.length; $('#sv-wrong').textContent = wrong;
      const w = svm.weights(m), len = Math.hypot(w.x, w.y);
      $('#sv-m').textContent = kernel === 'linear' ? (2 / len).toFixed(2) : '?';
      $('#sv-m').parentElement.hidden = kernel !== 'linear';
      $('#sv-eq').textContent = kernel === 'linear' ? `w = (${w.x.toFixed(2)}, ${w.y.toFixed(2)}), b = ${m.b.toFixed(2)}` : '';
      $('#sv-say').textContent = inside === 0 ? 'אין נקודות בתוך ה-margin. רק ה-Support Vectors, המוקפות, קובעות את הגבול.'
        : `${inside === 1 ? 'נקודה אחת נמצאת' : inside + ' נקודות נמצאות'} בתוך ה-margin או בצד הלא נכון. כל אחת מהן משלמת קנס, ו-C קובע כמה הוא יקר.`;
    }
    function load(name) {
      set = name; ready = false;
      const s = sets[name];
      points = (s.pts || s.make()).map(p => ({ x: p[0], y: p[1], c: p[2] }));
      kernel = s.k; $(`[name=kernel][value=${kernel}]`).checked = true;
      rC.input.value = s.c; rC.run(); rS.run(); rD.run();
      ready = true; show();
    }
    const hit = q => points.findIndex(p => Math.hypot(p.x - q.x, p.y - q.y) < .32);
    plane.svg.addEventListener('pointerdown', e => {
      const q = plane.at(e), i = hit(q);
      if (tool === 'del') { if (i >= 0) points.splice(i, 1); } else if (i >= 0) { drag = i; plane.svg.setPointerCapture(e.pointerId); } else if (points.length < 70) points.push({ ...q, c: +tool });
      later();
    });
    plane.svg.addEventListener('pointermove', e => { if (drag >= 0) { Object.assign(points[drag], plane.at(e)); later(); } });
    ['pointerup', 'pointercancel'].forEach(t => plane.svg.addEventListener(t, () => { drag = -1; }));
    ML.onRadio('kernel', v => { kernel = v; later(); });
    ML.onRadio('svtool', v => { tool = v; });
    $('#sv-set').addEventListener('change', e => load(e.target.value));
    $('#sv-reset').addEventListener('click', () => load(set));
    document.addEventListener('themechange', later);
    $$('[data-sv]').forEach(b => b.addEventListener('click', () => {
      const [name, c, k] = b.dataset.sv.split(',');
      $('#sv-set').value = name; load(name);
      if (c) { rC.input.value = c; rC.run(); }
      if (k) { kernel = k; $(`[name=kernel][value=${k}]`).checked = true; }
      later(); $('#lab').scrollIntoView();
    }));
    load('clean');
  })();

  /* ---------- Lifting a line into a plane ---------- */
  (function lift() {
    const svg = $('#lift'), data = [-4, -3.3, -2.7, -1.1, -.5, .3, 1, 2.5, 3.1, 3.8].map(x => ({ x, c: Math.abs(x) < 2 ? 1 : 0 }));
    const X = x => 500 + x * 105, Y = y => 400 - y * 21;
    const m = svm.train(data.map(d => ({ x: d.x, y: d.x * d.x, c: d.c })), 1e4, svm.kernels.linear()), w = svm.weights(m);
    const cut = x => -(m.b + w.x * x) / w.y;
    const roots = (() => { const A = w.y, B = w.x, C = m.b, r = Math.sqrt(B * B - 4 * A * C); return [(-B - r) / (2 * A), (-B + r) / (2 * A)].sort((a, b) => a - b); })();
    ML.onRange('lift-t', v => {
      const t = v / 100;
      svg.textContent = '';
      if (t === 1) S('rect', { x: X(roots[0]), y: 0, width: X(roots[1]) - X(roots[0]), height: 450, class: 'band' }, svg);
      S('line', { class: 'floor', x1: 0, x2: 1000, y1: Y(0), y2: Y(0) }, svg);
      S('text', { x: 985, y: Y(0) + 34, 'text-anchor': 'end', text: 'x' }, svg);
      if (t > .05) { S('line', { class: 'floor', x1: 500, x2: 500, y1: Y(0), y2: Y(18 * t), opacity: t }, svg); S('text', { x: 514, y: Y(17.6 * t), opacity: t, text: 'x²' }, svg); }
      if (t === 1) {
        S('line', { class: 'sep', x1: X(-4.6), y1: Y(cut(-4.6)), x2: X(4.6), y2: Y(cut(4.6)) }, svg);
        roots.forEach(r => S('line', { class: 'mline', x1: X(r), x2: X(r), y1: Y(r * r), y2: Y(0) }, svg));
      }
      data.forEach(d => {
        const x = X(d.x), y = Y(d.x * d.x * t);
        if (d.c) S('rect', { x: x - 13, y: y - 13, width: 26, height: 26, class: 'pt k1' }, svg); else S('circle', { cx: x, cy: y, r: 14, class: 'pt k0' }, svg);
      });
      $('#lift-say').textContent = t === 0 ? 'על הישר אין סף אחד שמפריד בין הכתומים לכחולים.' : t < 1 ? 'כל נקודה עולה לגובה x².'
        : 'עכשיו קו ישר אחד מפריד ביניהם. על הציר המקורי הוא הופך לשני ספים, והתחום ביניהם מסווג ככתום.';
    }, v => v + '%').run();
  })();
})();
