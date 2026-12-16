// Intro chapter: polynomial fitting, counting hypotheses, and the LMS update.

// Least squares fit with Chebyshev polynomials, which stay stable at high degrees. Returns a function.
ML.polyFit = function (xs, ys, degree) {
  const basis = x => {
    const t = 2 * x - 1, out = [1, t];
    for (let i = 2; i <= degree; i++) out.push(2 * t * out[i - 1] - out[i - 2]);
    return out.slice(0, degree + 1);
  };
  const cols = Array.from({ length: degree + 1 }, (_, j) => xs.map(x => basis(x)[j]));
  const q = [], r = [];
  cols.forEach((col, j) => {
    let v = [...col];
    r[j] = [];
    for (let pass = 0; pass < 2; pass++) {
      q.forEach((u, i) => {
        const d = u.reduce((s, a, n) => s + a * v[n], 0);
        r[j][i] = (r[j][i] || 0) + d;
        v = v.map((a, n) => a - d * u[n]);
      });
    }
    r[j][j] = Math.hypot(...v);
    q.push(v.map(a => a / r[j][j]));
  });
  const w = [];
  for (let j = degree; j >= 0; j--) {
    let s = q[j].reduce((sum, a, n) => sum + a * ys[n], 0);
    for (let i = j + 1; i <= degree; i++) s -= r[i][j] * w[i];
    w[j] = s / r[j][j];
  }
  return x => basis(x).reduce((s, b, i) => s + b * w[i], 0);
};
ML.rmse = (fn, xs, ys) => Math.sqrt(xs.reduce((s, x, i) => s + (fn(x) - ys[i]) ** 2, 0) / xs.length);

// One LMS step: w_i = w_i + c * f_i * error.
ML.lmsStep = function (w, f, target, c) {
  const value = w.reduce((s, wi, i) => s + wi * f[i], 0), error = target - value;
  return { value, error, next: w.map((wi, i) => wi + c * f[i] * error) };
};

document.body && (function () {
  const { $, $$, svg: S, num } = ML;

  /* ---------- Overfitting ---------- */
  (function fitLab() {
    const svg = $('#fit'), chart = $('#fit-chart'), truth = x => Math.sin(2 * Math.PI * x);
    const X = x => 20 + x * 960, Y = y => 330 - y * 185;
    let seed = 1, n = 10, noise = .25, degree = 3, data, curve;
    function generate() {
      const r = ML.random(seed), make = (count, spread) => {
        const xs = Array.from({ length: count }, (_, i) => spread ? i / (count - 1) : r());
        return { xs, ys: xs.map(x => truth(x) + r.normal() * noise) };
      };
      data = { train: make(n, true), val: make(60, false) };
      curve = { train: [], val: [], fits: [] };
      for (let d = 0; d <= 9; d++) {
        const fit = ML.polyFit(data.train.xs, data.train.ys, d);
        curve.fits.push(fit);
        curve.train.push(ML.rmse(fit, data.train.xs, data.train.ys));
        curve.val.push(ML.rmse(fit, data.val.xs, data.val.ys));
      }
      show();
    }
    function show() {
      if (!curve) return;
      svg.textContent = '';
      const path = fn => Array.from({ length: 241 }, (_, i) => `${i ? 'L' : 'M'}${X(i / 240)} ${Math.max(-400, Math.min(1100, Y(fn(i / 240))))}`).join('');
      S('line', { class: 'tick', x1: 0, x2: 1000, y1: Y(0), y2: Y(0) }, svg);
      data.val.xs.forEach((x, i) => S('circle', { class: 'val-dot', cx: X(x), cy: Y(data.val.ys[i]), r: 6 }, svg));
      S('path', { class: 'truth', d: path(truth) }, svg);
      S('path', { class: 'fit', d: path(curve.fits[degree]) }, svg);
      data.train.xs.forEach((x, i) => S('circle', { class: 'pt k0', cx: X(x), cy: Y(data.train.ys[i]), r: 12 }, svg));
      ML.chart(chart, { x: curve.train.map((_, d) => d), max: 1, at: degree, xLabel: 'דרגת הפולינום', ticks: 10, height: 260,
        lines: [{ y: curve.train, cls: 'l-train' }, { y: curve.val, cls: 'l-val' }] });
      $('#fit-train').textContent = num(curve.train[degree], 3);
      $('#fit-val').textContent = num(curve.val[degree], 3);
      const best = curve.val.indexOf(Math.min(...curve.val));
      const close = curve.val[degree] <= 1.15 * curve.val[best];
      $('#fit-say').textContent = degree === best ? `דרגה ${best} היא הבחירה הטובה ביותר לפי Validation.`
        : close ? `שגיאת ה-Validation קרובה לטובה ביותר, שמתקבלת בדרגה ${best}.${degree > best ? ' מודל פשוט יותר היה מספיק.' : ''}`
          : degree < best ? 'המודל פשוט מדי לנתונים האלה. זה Underfitting.'
            : 'המודל מתאים את עצמו לרעש: שגיאת ה-Training נמוכה, ושגיאת ה-Validation גבוהה. זה Overfitting.';
    }
    const d = ML.onRange('fit-d', v => { degree = v; show(); });
    const count = ML.onRange('fit-n', v => { n = v; generate(); });
    const nz = ML.onRange('fit-noise', v => { noise = v; generate(); });
    $('#fit-new').addEventListener('click', () => { seed++; generate(); });
    d.run(); count.run(); nz.run();
  })();

  /* ---------- Counting functions ---------- */
  (function countLab() {
    const start = { '0010': 0, '0100': 0, '0011': 1, '1001': 1, '0110': 0, '1100': 0, '0101': 0 };
    const rows = Array.from({ length: 16 }, (_, i) => i.toString(2).padStart(4, '0'));
    let known = { ...start };
    function show() {
      $('#count-body').innerHTML = rows.map(r => `<button type="button" class="bit${r in known ? ' set' : ''}" data-r="${r}" aria-label="קלט ${r}, פלט ${r in known ? known[r] : 'לא ידוע'}"><span class="ltr">${r}</span><b>${r in known ? known[r] : '?'}</b></button>`).join('');
      const free = 16 - Object.keys(known).length;
      $('#count-n').textContent = (2 ** free).toLocaleString('en');
      $('#count-say').innerHTML = free ? `נשארו ${free} קלטים בלי תשובה, ולכן 2<sup>${free}</sup> פונקציות שונות מתאימות לכל מה שראינו.` : 'ראינו את כל הקלטים. נשארה פונקציה אחת, אבל כבר אין מה לחזות.';
    }
    $('#count-body').addEventListener('click', e => {
      const b = e.target.closest('.bit');
      if (!b) return;
      const r = b.dataset.r;
      if (!(r in known)) known[r] = 0; else if (known[r] === 0) known[r] = 1; else delete known[r];
      show();
      $(`[data-r="${r}"]`).focus();
    });
    $('#count-none').addEventListener('click', () => { known = {}; show(); });
    $('#count-reset').addEventListener('click', () => { known = { ...start }; show(); });
    show();
  })();

  /* ---------- LMS ---------- */
  (function lmsLab() {
    const names = ['קבוע', 'bp', 'rp', 'bk', 'rk', 'bt', 'rt'], f = [1, 3, 0, 1, 0, 0, 0], target = 100;
    let w, values, c = .02;
    const rate = ML.onRange('lms-c', v => { c = v; reset(); }, v => v.toFixed(2));
    function reset() { w = f.map(() => 0); values = [0]; show(); }
    function show() {
      const { value, error, next } = ML.lmsStep(w, f, target, c);
      $('#lms-body').innerHTML = names.map((n, i) => `<tr><td>${n}</td><td>${f[i]}</td><td>${num(w[i], 2)}</td><td>${num(c * f[i] * error, 2)}</td><td>${num(next[i], 2)}</td></tr>`).join('');
      $('#lms-v').textContent = num(value, 1);
      $('#lms-e').textContent = num(error, 1);
      const shown = values.slice(-13), from = values.length - shown.length;
      ML.chart($('#lms-chart'), { x: shown.map((_, i) => i + from), min: 0, max: 200, height: 240, ticks: 13, xLabel: 'מספר העדכון', yFormat: v => Math.round(v),
        lines: [{ y: shown, cls: 'l-val' }, { y: shown.map(() => target), cls: 'l-train' }] });
      const factor = Math.abs(1 - c * f.reduce((s, v) => s + v * v, 0));
      $('#lms-say').textContent = Math.abs(error) < .05 ? 'הערך הגיע ליעד. השגיאה כמעט אפס, ולכן המשקלים כמעט לא משתנים.'
        : factor >= 1 ? 'קצב הלמידה גדול מדי: כל עדכון מחטיא את היעד ביותר מהקודם.'
          : value > target ? 'הפלט גבוה מדי, ולכן המשקלים של Features שאינם אפס יורדים.' : 'הפלט נמוך מדי, ולכן המשקלים של Features שאינם אפס עולים.';
    }
    const step = () => { const s = ML.lmsStep(w, f, target, c); w = s.next; values.push(w.reduce((a, wi, i) => a + wi * f[i], 0)); };
    $('#lms-step').addEventListener('click', () => { step(); show(); });
    $('#lms-ten').addEventListener('click', () => { for (let i = 0; i < 10; i++) step(); show(); });
    $('#lms-reset').addEventListener('click', reset);
    rate.run();
  })();
})();
