// EM for two normal distributions in one dimension, and EM with Naive Bayes on short texts.
ML.em = {
  pdf: (x, m, s) => Math.exp(-.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI)),
  // E-step: the share of every component in every point.
  expect(xs, model) {
    return xs.map(x => { const v = model.map(c => c.w * this.pdf(x, c.m, c.s)), t = v.reduce((a, b) => a + b, 0); return v.map(a => a / t); });
  },
  // M-step: weighted mean, deviation and size.
  maximize: (xs, resp) => resp[0].map((_, k) => {
    const n = resp.reduce((s, r) => s + r[k], 0), m = resp.reduce((s, r, i) => s + r[k] * xs[i], 0) / n;
    return { w: n / xs.length, m, s: Math.max(.15, Math.sqrt(resp.reduce((s, r, i) => s + r[k] * (xs[i] - m) ** 2, 0) / n)) };
  }),
  logLik(xs, model) { return xs.reduce((s, x) => s + Math.log(model.reduce((a, c) => a + c.w * this.pdf(x, c.m, c.s), 0)), 0); }
};
ML.textEm = {
  // docs: lists of words; weights[i][c]: how much document i counts for class c.
  train(docs, weights, vocab) {
    const n = weights.reduce((s, w) => s + w[0] + w[1], 0);
    return [0, 1].map(c => {
      const words = {}; let total = 0;
      docs.forEach((d, i) => d.forEach(w => { words[w] = (words[w] || 0) + weights[i][c]; total += weights[i][c]; }));
      return { prior: weights.reduce((s, w) => s + w[c], 0) / n, p: Object.fromEntries(vocab.map(w => [w, ((words[w] || 0) + 1) / (total + vocab.length)])) };
    });
  },
  classify(model, doc) { const v = model.map(c => doc.reduce((s, w) => s * c.p[w], c.prior)); return v.map(a => a / (v[0] + v[1])); }
};

document.body && (function () {
  const { $, svg: S, em, num } = ML;

  /* ---------- Two normal distributions ---------- */
  (function mixture() {
    const svg = $('#mix'), X = x => 40 + (x + 2) / 14 * 920, base = 430, Y = v => base - v * 1120;
    const r = ML.random(12), xs = [];
    for (let i = 0; i < 100; i++) xs.push(2 + r.normal());
    for (let i = 0; i < 50; i++) xs.push(7 + 1.5 * r.normal());
    const jitter = xs.map(() => r());
    let model, resp, phase, round, lik, timer, seed = 1, picked = 20;
    function reset() {
      stop();
      const q = ML.random(seed * 13);
      model = [{ w: .5, m: -.5 + q() * 5, s: 1 + q() }, { w: .5, m: 4 + q() * 6, s: 1 + q() }];
      if (seed % 3 === 0) model.reverse();
      resp = null; phase = 'E'; round = 0; lik = [em.logLik(xs, model)];
      show();
    }
    function stop() { clearInterval(timer); timer = null; $('#mix-play').textContent = 'הפעלה'; }
    function step() {
      if (phase === 'E') { resp = em.expect(xs, model); phase = 'M'; }
      else {
        model = em.maximize(xs, resp); round++; phase = 'E'; lik.push(em.logLik(xs, model));
        if (lik[round] - lik[round - 1] < 1e-3) stop();
      }
      show();
    }
    function show() {
      svg.textContent = '';
      const bins = Array(28).fill(0);
      xs.forEach(x => { const b = Math.floor((x + 2) * 2); if (b >= 0 && b < 28) bins[b]++; });
      bins.forEach((n, i) => S('rect', { class: 'bin', x: X(i / 2 - 2) + 1, y: Y(n / xs.length * 2), width: 920 / 28 - 2, height: base - Y(n / xs.length * 2) }, svg));
      S('line', { class: 'floor', x1: 0, x2: 1000, y1: base, y2: base }, svg);
      for (let t = -2; t <= 12; t += 2) S('text', { x: X(t), y: base + 28, 'text-anchor': 'middle', text: t }, svg);
      const curve = (f, cls, style) => S('path', { class: cls, style: style || '', d: Array.from({ length: 281 }, (_, i) => { const x = -2 + i / 20; return `${i ? 'L' : 'M'}${X(x)} ${Y(f(x))}`; }).join('') }, svg);
      curve(x => model.reduce((s, c) => s + c.w * em.pdf(x, c.m, c.s), 0), 'sum');
      model.forEach((c, k) => curve(x => c.w * em.pdf(x, c.m, c.s), 'bell', `stroke:var(--cl${k ? 2 : 0})`));
      xs.forEach((x, i) => S('circle', { class: 'soft' + (i === picked ? ' on' : ''), cx: X(x), cy: 485 + jitter[i] * 60, r: i === picked ? 13 : 8, 'data-i': i,
        style: `fill:${resp ? `color-mix(in srgb, var(--cl0) ${Math.round(100 * resp[i][0])}%, var(--cl2))` : 'var(--ink-2)'}` }, svg));
      $('#mix-body').innerHTML = model.map((c, k) => `<tr><td><i class="dot2" style="background:var(--cl${k ? 2 : 0})"></i></td><td>${c.m.toFixed(2)}</td><td>${c.s.toFixed(2)}</td><td>${c.w.toFixed(2)}</td></tr>`).join('');
      $('#mix-say').textContent = phase === 'M' ? 'E-step: כל נקודה קיבלה הסתברות לכל קבוצה. הצבע הוא התערובת.' : round ? 'M-step: הממוצע, סטיית התקן והמשקל חושבו מחדש, וכל נקודה נספרה לפי ההסתברות שלה.' : 'ניחוש התחלתי של שתי התפלגויות. הנקודות עוד לא שויכו.';
      $('#mix-pick').textContent = resp ? `הנקודה המסומנת, ${xs[picked].toFixed(2)}: ${ML.pct(resp[picked][0])} לכחולה ו-${ML.pct(resp[picked][1])} לוורודה.` : '';
      $('#mix-step').textContent = phase === 'E' ? 'E-step' : 'M-step';
      $('#mix-round').textContent = round;
      const pad = lik.length > 1 ? 0 : 20, lo = Math.floor(Math.min(...lik)) - pad, hi = Math.ceil(Math.max(...lik)) + pad;
      ML.chart($('#mix-chart'), { x: lik.map((_, i) => i), min: lo, max: Math.max(hi, lo + 1), height: 210, xLabel: 'איטרציה', yFormat: v => Math.round(v), lines: [{ y: lik, cls: 'l-val' }] });
    }
    svg.addEventListener('click', e => {
      const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 1000, y = (e.clientY - b.top) / b.height * 570;
      let best = Infinity;
      xs.forEach((v, i) => { const d = Math.hypot(X(v) - x, 485 + jitter[i] * 60 - y); if (d < best) { best = d; picked = i; } });
      show();
    });
    $('#mix-step').addEventListener('click', () => { stop(); step(); });
    $('#mix-play').addEventListener('click', () => { if (timer) return stop(); $('#mix-play').textContent = 'השהיה'; timer = setInterval(step, 600); step(); });
    $('#mix-new').addEventListener('click', () => { seed++; reset(); });
    reset();
  })();

  /* ---------- Semi-supervised text ---------- */
  (function text() {
    const vocab = ['Catholic', 'Baptist', 'Game', 'Score'], T = ML.textEm;
    const labelled = [[['Catholic'], [1, 0]], [['Catholic', 'Catholic'], [1, 0]], [['Game'], [0, 1]], [['Game', 'Score'], [0, 1]]];
    const free = [...Array(6).fill(['Catholic', 'Baptist']), ...Array(5).fill(['Game', 'Score']), ['Baptist'], ['Baptist', 'Baptist']];
    let model, round, history;
    function reset() { round = 0; model = T.train(labelled.map(l => l[0]), labelled.map(l => l[1]), vocab); history = [T.classify(model, ['Baptist'])[0]]; show(); }
    function step() {
      const soft = free.map(d => T.classify(model, d));
      model = T.train([...labelled.map(l => l[0]), ...free], [...labelled.map(l => l[1]), ...soft], vocab);
      round++; history.push(T.classify(model, ['Baptist'])[0]); show();
    }
    function show() {
      $('#txt-body').innerHTML = vocab.map(w => `<tr><td>${w}</td><td>${model[0].p[w].toFixed(2)}</td><td>${model[1].p[w].toFixed(2)}</td></tr>`).join('');
      $('#txt-p').textContent = ML.pct(history[round]);
      $('#txt-say').textContent = round ? `איטרציה ${round}. המסמכים הלא מתויגים קיבלו Labels רכים, והמודל אומן מחדש על כולם.` : 'המודל אומן רק על ארבעת המסמכים המתויגים. המילה Baptist לא הופיעה בהם, ולכן היא לא אומרת לו כלום.';
      ML.chart($('#txt-chart'), { x: history.map((_, i) => i), max: 1, height: 210, xLabel: 'איטרציה', yFormat: v => Math.round(v * 100) + '%', lines: [{ y: history, cls: 'l-val' }] });
      $('#txt-step').disabled = round >= 12;
    }
    $('#txt-step').addEventListener('click', step);
    $('#txt-reset').addEventListener('click', reset);
    reset();
  })();
})();
