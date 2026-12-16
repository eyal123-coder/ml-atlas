// Naive Bayes on tables of categories and on small black and white digits.
ML.nb = {
  // Every factor of the score, kept as a fraction so the page can show it.
  scores(rows, attrs, target, classes, query, smooth) {
    return classes.map(c => {
      const own = rows.filter(r => r[target] === c), k = smooth ? 1 : 0;
      const factors = attrs.map(a => {
        const values = new Set(rows.map(r => r[a])).size;
        return { name: query[a], top: own.filter(r => r[a] === query[a]).length + k, bottom: own.length + k * values };
      });
      factors.push({ name: c, top: own.length, bottom: rows.length, prior: true });
      return { c, factors, score: factors.reduce((s, f) => s * f.top / f.bottom, 1) };
    });
  },
  // Digits: mean[c][pixel] = smoothed share of class c with that pixel on.
  trainDigits: sets => sets.map(list => list[0].map((_, i) => (list.reduce((s, d) => s + d[i], 0) + 1) / (list.length + 2))),
  digitLogs: (means, x) => means.map(m => m.reduce((s, p, i) => s + Math.log(x[i] ? p : 1 - p), Math.log(1 / means.length)))
};
ML.digits = [
  ['########', '##......', '##......', '######..', '.....##.', '......##', '......##', '##...##.', '.#####..'],
  ['..####..', '.##.....', '##......', '##.###..', '###..##.', '##....##', '##....##', '.##..##.', '..####..']
].map(d => d.join('').split('').map(c => +(c === '#')));
ML.drawDigit = function (template, r) {
  const dx = Math.floor(r() * 3) - 1, dy = Math.floor(r() * 3) - 1, out = [];
  for (let y = 0; y < 11; y++) for (let x = 0; x < 10; x++) {
    const tx = x - 1 - dx, ty = y - 1 - dy, on = tx >= 0 && tx < 8 && ty >= 0 && ty < 9 ? template[ty * 8 + tx] : 0;
    out.push(r() < .05 ? 1 - on : on);
  }
  return out;
};

document.body && (function () {
  const { $, $$, svg: S, nb, num } = ML;

  /* ---------- PlayTennis ---------- */
  (function tennis() {
    const attrs = ['Outlook', 'Temperature', 'Humidity', 'Wind'], classes = ['Yes', 'No'];
    const query = { Outlook: 'Sunny', Temperature: 'Cool', Humidity: 'High', Wind: 'Strong' };
    let smooth = false;
    function show() {
      const res = nb.scores(ML.tennis, attrs, 'Play', classes, query, smooth), total = res[0].score + res[1].score;
      const win = res[0].score === res[1].score ? -1 : res[0].score > res[1].score ? 0 : 1;
      $('#nb-rows').innerHTML = res.map((r, i) => `<div class="chain${i === win ? ' win' : ''}"><h4 class="key ${'ab'[i]}">${r.c}</h4><div class="factors">${r.factors.map(f =>
        `<div class="factor${f.top ? '' : ' zero'}"><span>${f.prior ? 'Prior' : f.name}</span><b>${f.top}/${f.bottom}</b></div>`).join('<i>×</i>')}<i>=</i><div class="factor total"><span>Score</span><b>${r.score.toFixed(4)}</b></div></div></div>`).join('');
      $('#nb-verdict').textContent = win < 0 ? 'תיקו' : classes[win];
      $('#nb-verdict').style.color = win < 0 ? '' : `var(--${'ab'[win]})`;
      $('#nb-votes').innerHTML = total ? res.map((r, i) => r.score ? `<i class="k${i}" style="flex:${r.score / total}">${ML.pct(r.score / total, 0)}</i>` : '').join('') : '';
      const zero = res.some(r => r.score === 0);
      $('#nb-say').textContent = zero ? 'גורם אחד הוא 0, ולכן כל המכפלה היא 0, בלי קשר לשאר הנתונים. הפעילו Smoothing.'
        : smooth ? 'כל ספירה קיבלה תוספת של 1, ולכן אף גורם אינו 0.' : `אחרי נרמול: ${ML.pct(res[0].score / total)} ל-Yes ו-${ML.pct(res[1].score / total)} ל-No.`;
    }
    $('#nb-query').innerHTML = attrs.map(a => `<fieldset class="seg"><legend>${a}</legend><div class="opts">${[...new Set(ML.tennis.map(r => r[a]))].map(v =>
      `<label><input type="radio" name="nb-${a}" value="${v}"${query[a] === v ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>`).join('');
    attrs.forEach(a => ML.onRadio('nb-' + a, v => { query[a] = v; show(); }));
    $('#nb-smooth').addEventListener('change', e => { smooth = e.target.checked; show(); });
    show();
  })();

  /* ---------- Parameters ---------- */
  ML.onRange('par-n', n => {
    const full = 2n * (2n ** BigInt(n) - 1n), text = full.toLocaleString('en');
    $('#par-full').textContent = n <= 40 ? text : `כ-10 בחזקת ${text.replace(/,/g, '').length - 1}`;
    $('#par-nb').textContent = 2 * n;
  }).run();

  /* ---------- Digits ---------- */
  (function digits() {
    const r = ML.random(3), sets = ML.digits.map(t => Array.from({ length: 200 }, () => ML.drawDigit(t, r)));
    const means = nb.trainDigits(sets), grid = $('#digit');
    let x = ML.drawDigit(ML.digits[0], ML.random(1)), draw = null;
    const cells = x.map((_, i) => S('rect', { x: (i % 10) * 40, y: Math.floor(i / 10) * 40, width: 40, height: 40, class: 'px' }, grid));
    means.forEach((m, c) => m.forEach((p, i) => S('rect', { x: (i % 10) * 20, y: Math.floor(i / 10) * 20, width: 20.5, height: 20.5, fill: 'var(--ink)', opacity: p }, $('#mean-' + c))));
    function show() {
      cells.forEach((el, i) => el.classList.toggle('on', !!x[i]));
      const [a, b] = nb.digitLogs(means, x), p5 = 1 / (1 + Math.exp(b - a));
      $('#digit-verdict').textContent = p5 > .5 ? '5' : '6';
      $('#digit-p').textContent = `P(5) ${p5 > .9999 ? '> 99.99%' : p5 < .0001 ? '< 0.01%' : '= ' + ML.pct(p5, 2)}`;
      $('#digit-logs').innerHTML = `log של הציון: <span class="ltr">${a.toFixed(1)}</span> עבור 5, <span class="ltr">${b.toFixed(1)}</span> עבור 6`;
    }
    const at = e => { const q = grid.getBoundingClientRect(), c = Math.floor((e.clientX - q.left) / q.width * 10), w = Math.floor((e.clientY - q.top) / q.height * 11); return c >= 0 && c < 10 && w >= 0 && w < 11 ? w * 10 + c : -1; };
    grid.addEventListener('pointerdown', e => { const i = at(e); if (i < 0) return; draw = 1 - x[i]; x[i] = draw; grid.setPointerCapture(e.pointerId); show(); });
    grid.addEventListener('pointermove', e => { if (draw === null) return; const i = at(e); if (i >= 0 && x[i] !== draw) { x[i] = draw; show(); } });
    ['pointerup', 'pointercancel'].forEach(t => grid.addEventListener(t, () => { draw = null; }));
    const any = ML.random(77);
    $('#digit-5').addEventListener('click', () => { x = ML.drawDigit(ML.digits[0], any); show(); });
    $('#digit-6').addEventListener('click', () => { x = ML.drawDigit(ML.digits[1], any); show(); });
    $('#digit-clear').addEventListener('click', () => { x = x.map(() => 0); show(); });
    show();
  })();
})();
