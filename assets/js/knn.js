// The labs and the worked example of the kNN chapter.
(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
  const S = ML.svg, fmt = v => Number(v.toFixed(3)).toString();
  const clampPt = p => ({ ...p, x: Math.min(9.8, Math.max(.2, p.x)), y: Math.min(7.8, Math.max(.2, p.y)) });
  const repaint = [];
  document.addEventListener('themechange', () => repaint.forEach(f => f()));

  /* ---------- Main lab ---------- */
  const presets = {
    slides: { names: ['GOOD', 'BAD'], k: 3, q: { x: 3, y: 7 }, labels: true,
      points: [[7, 7, 1], [7, 4, 1], [3, 4, 0], [1, 4, 0]],
      note: 'ארבע דוגמאות האימון מהמצגת. הציר האופקי הוא Acid Durability והאנכי Strength. ה-Query היא P5.' },
    flip: { names: ['כחול', 'כתום'], k: 3, q: { x: 5, y: 4 },
      points: [[4.4, 4.5, 1], [5.7, 4.5, 1], [5, 3.1, 0], [3.6, 3.3, 0], [6.6, 3.4, 0], [7.8, 6.2, 1], [8.5, 4.6, 1], [2, 2, 0], [2.6, 6.3, 1], [1.4, 4.2, 0], [8, 1.7, 0], [5.6, 6.9, 1]],
      note: 'השוו בין k=3 ל-k=5. ה-Query לא זזה, והחיזוי מתהפך.' },
    noise: { names: ['כחול', 'כתום'], k: 1, q: { x: 2.8, y: 4.7 },
      points: [[1.4, 3], [2.2, 4], [1.8, 5.2], [3.1, 3.3], [3.6, 5.6], [2.4, 6], [3.9, 4.2], [1.2, 4.4], [2.9, 2.2]].map(p => [...p, 0])
        .concat([[2.9, 4.6], [6.4, 3], [7.2, 4.4], [8.1, 3.4], [6.9, 5.6], [8.6, 5], [7.6, 2.2], [6.2, 4.7], [8.2, 6.3]].map(p => [...p, 1])),
      note: 'נקודה כתומה אחת נמצאת בתוך האזור הכחול. ב-k=1 היא יוצרת אי של טעות. הגדילו את k ל-5.' },
    three: { names: ['כחול', 'כתום', 'ורוד'], k: 5, q: { x: 5, y: 4 }, make() {
      const r = ML.random(11), out = [];
      [[2.6, 2.6], [7.4, 2.8], [5, 6.1]].forEach((m, c) => { for (let i = 0; i < 12; i++) out.push([m[0] + r.normal() * 1.1, m[1] + r.normal() * .95, c]); });
      return out;
    }, note: 'עם שלוש Classes גם k אי-זוגי יכול להסתיים בתיקו. חפשו את האזורים האפורים.' }
  };

  (function mainLab() {
    const root = $('#lab'), plane = new ML.Plane($('#lab-plane'), { label: 'מפת החלטה של kNN' });
    const under = S('g', {}, plane.front), dots = S('g', {}, plane.front);
    const kInput = $('#lab-k'), kOut = $('#lab-k-out');
    let set, points, metric = 'euclidean', weighted = false, tool = 'move', pending;

    function load(name) {
      set = presets[name];
      points = (set.make ? set.make() : set.points).map(p => clampPt({ x: p[0], y: p[1], c: p[2] }));
      kInput.max = Math.min(15, points.length);
      kInput.value = set.k;
      $('#lab-note').textContent = set.note;
      $('#tool-c').hidden = set.names.length < 3;
      $$('[data-class-name]').forEach(el => { el.textContent = set.names[el.dataset.className] || ''; });
      tool = 'move';
      $('[name=tool][value=move]').checked = true;
      plane.setQuery(set.q);
      paint();
    }
    function paint() {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        if (!$('#lab-map').checked) return plane.clearMap();
        const k = +kInput.value;
        plane.paint(p => ML.vote(ML.neighbors(points, p, k, metric), set.names.length, weighted).winner);
      });
    }
    function reach(q, r) {
      const x = plane.X(q.x), y = plane.Y(q.y), R = r * 100;
      if (metric === 'manhattan') return S('path', { class: 'reach', d: `M${x} ${y - R}L${x + R} ${y}L${x} ${y + R}L${x - R} ${y}Z` }, under);
      if (metric === 'chebyshev') return S('rect', { class: 'reach', x: x - R, y: y - R, width: 2 * R, height: 2 * R }, under);
      return S('circle', { class: 'reach', cx: x, cy: y, r: R }, under);
    }
    function update() {
      if (!set) return;
      const q = plane.q, k = +kInput.value;
      const near = ML.neighbors(points, q, k, metric);
      const { votes, winner } = ML.vote(near, set.names.length, weighted);
      kOut.textContent = k;
      under.textContent = ''; dots.textContent = '';
      reach(q, near[near.length - 1].d);
      near.forEach(n => S('line', { class: 'spoke', x1: plane.X(q.x), y1: plane.Y(q.y), x2: plane.X(points[n.i].x), y2: plane.Y(points[n.i].y) }, under));
      const chosen = new Set(near.map(n => n.i));
      points.forEach((p, i) => {
        plane.point(p, chosen.has(i) ? 'near' : '', dots);
        if (set.labels && i < set.points.length) S('text', { x: plane.X(p.x) + 22, y: plane.Y(p.y) - 16, text: 'P' + (i + 1) }, dots);
      });
      $('#lab-verdict').textContent = winner < 0 ? 'תיקו' : set.names[winner];
      $('#lab-verdict').style.color = winner < 0 ? '' : `var(--${'abc'[winner]})`;
      const total = votes.reduce((a, b) => a + b, 0);
      $('#lab-votes').innerHTML = votes.map((v, c) => v ? `<i class="k${c}" style="flex:${v / total}">${weighted ? Math.round(100 * v / total) + '%' : v}</i>` : '').join('');
      $('#lab-votes').setAttribute('aria-label', votes.map((v, c) => `${set.names[c]}: ${fmt(v)}`).join(', '));
      $('#lab-near').innerHTML = near.map((n, i) => `<tr><td>${i + 1}</td><td><bdi>${set.names[n.c]}${set.labels && n.i < set.points.length ? ' (P' + (n.i + 1) + ')' : ''}</bdi></td><td>${n.d.toFixed(3)}</td></tr>`).join('');
      $('#lab-q').textContent = `(${fmt(+q.x.toFixed(2))}, ${fmt(+q.y.toFixed(2))})`;
    }
    plane.addQuery(presets.slides.q, update);
    plane.onPlace = p => {
      if (tool === 'move') return false;
      points.push({ ...p, c: +tool });
      kInput.max = Math.min(15, points.length);
      update(); paint();
      return true;
    };
    kInput.addEventListener('input', () => { update(); paint(); });
    $$('[name=metric]', root).forEach(el => el.addEventListener('change', () => { metric = el.value; update(); paint(); }));
    $$('[name=tool]', root).forEach(el => el.addEventListener('change', () => { tool = el.value; }));
    $('#lab-set').addEventListener('change', e => load(e.target.value));
    $('#lab-w').addEventListener('change', e => { weighted = e.target.checked; update(); paint(); });
    $('#lab-map').addEventListener('change', paint);
    $('#lab-reset').addEventListener('click', () => load($('#lab-set').value));
    repaint.push(paint);
    load('slides');

    // Links in the text that set up the lab.
    $$('[data-try]').forEach(b => b.addEventListener('click', () => {
      const [name, k] = b.dataset.try.split(',');
      $('#lab-set').value = name;
      load(name);
      if (k) { kInput.value = k; update(); paint(); }
      root.scrollIntoView();
      plane.svg.querySelector('.q-mark').focus({ preventScroll: true });
    }));
  })();

  /* ---------- Units demo ---------- */
  (function units() {
    const modes = {
      nis: { a: 1000, b: 30, text: 'בשקלים, ההפרש בהכנסה משתלט. B נחשב קרוב יותר, אף שהציון שלו נמוך ב-30 נקודות.' },
      k: { a: 1, b: 30, text: 'אותם אנשים ואותם נתונים, רק באלפי שקלים. עכשיו A קרוב יותר.' },
      scaled: { a: .01, b: .3, text: 'אחרי Scaling לטווח 0 עד 1 היחידות כבר לא קובעות. A קרוב יותר.' }
    };
    const show = m => {
      const { a, b, text } = modes[m], max = Math.max(a, b);
      [['a', a, b], ['b', b, a]].forEach(([id, v, other]) => {
        const row = $('#unit-' + id);
        row.classList.toggle('win', v < other);
        $('b', row).textContent = v.toLocaleString('en') + (v < other ? ' (הקרוב)' : '');
        $('i', row).style.width = 100 * v / max + '%';
      });
      $('#unit-text').textContent = text;
    };
    $$('[name=unit]').forEach(el => el.addEventListener('change', () => show(el.value)));
    show('nis');
  })();

  /* ---------- Worked example ---------- */
  (function example() {
    const plane = new ML.Plane($('#ex-plane'), { label: 'נקודות הדוגמה P1 עד P5' });
    const q = { x: 3, y: 7 }, pts = presets.slides.points.map(p => ({ x: p[0], y: p[1], c: p[2] }));
    const calc = ['√((3−7)² + (7−7)²) = √16', '√((3−7)² + (7−4)²) = √25', '√((3−3)² + (7−4)²) = √9', '√((3−1)² + (7−4)²) = √13'];
    const texts = [
      'P5 נמצאת ב-(3,7) ואין לה Label. צריך לחזות אם היא GOOD או BAD.',
      'מחשבים מרחק מ-P5 לכל אחת מארבע דוגמאות האימון. ה-Label לא משתתף בחישוב.',
      'ממיינים מהקרוב לרחוק ובוחרים את שלושת הראשונים. P2 נשארת בחוץ כי היא הרחוקה ביותר, לא בגלל ה-Label שלה.',
      'שני קולות GOOD מול קול BAD אחד. החיזוי של P5 הוא GOOD.'
    ];
    const near = ML.neighbors(pts, q, 4);
    const marks = S('g', {}, plane.front);
    function show(step) {
      $$('#ex-steps button').forEach((b, i) => b.setAttribute('aria-current', i === step ? 'step' : 'false'));
      $('#ex-text').textContent = texts[step];
      marks.textContent = '';
      const order = step < 2 ? pts.map((p, i) => near.find(n => n.i === i)) : near;
      order.forEach((n, rank) => {
        const used = step === 1 || (step > 1 && rank < 3);
        if (used) S('line', { class: 'spoke', x1: 300, y1: 100, x2: plane.X(pts[n.i].x), y2: plane.Y(pts[n.i].y) }, marks);
      });
      if (step > 1) S('circle', { class: 'reach', cx: 300, cy: 100, r: 400 }, marks);
      pts.forEach((p, i) => {
        plane.point(p, '', marks);
        S('text', { x: plane.X(p.x) + 22, y: plane.Y(p.y) - 16, text: 'P' + (i + 1) }, marks);
      });
      S('circle', { cx: 300, cy: 100, r: 17, class: 'q-dot', style: step === 3 ? 'fill:var(--a);stroke:var(--ink);stroke-width:7' : 'fill:var(--paper);stroke:var(--ink);stroke-width:7' }, marks);
      S('text', { x: 328, y: 84, text: step === 3 ? 'P5: GOOD' : 'P5: ?' }, marks);
      $('#ex-body').innerHTML = order.map((n, rank) => `<tr class="${step > 1 && rank > 2 ? 'out' : ''}">
        <td>P${n.i + 1}</td><td><span class="calc">(${pts[n.i].x}, ${pts[n.i].y})</span></td><td>${step ? `<span class="calc">${calc[n.i]}</span>` : ''}</td>
        <td>${step ? fmt(n.d) : ''}</td><td>${n.c ? 'BAD' : 'GOOD'}</td></tr>`).join('');
    }
    $$('#ex-steps button').forEach((b, i) => b.addEventListener('click', () => show(i)));
    show(0);
  })();

  /* ---------- Choosing k ---------- */
  (function chooseK() {
    const plane = new ML.Plane($('#val-plane'), { label: 'מפת ההחלטה עבור k שנבחר', ticks: false });
    const dots = S('g', {}, plane.front), chart = $('#val-chart'), input = $('#val-k');
    let seed = 5, train, val, curve, pending;
    const W = 640, H = 330, L = 52, R = 14, T = 16, B = 44;
    const cx = i => L + i / (curve.ks.length - 1) * (W - L - R), cy = e => T + (1 - e / .6) * (H - T - B);

    function generate() {
      const r = ML.random(seed), make = n => Array.from({ length: n }, (_, i) => {
        const c = i % 2, t = r() * Math.PI, s = c ? -1 : 1;
        return clampPt({ x: 5 - s * 1.25 + 2.5 * s * Math.cos(t) + r.normal() * .85, y: 4 - s * .6 + 2.5 * s * Math.sin(t) + r.normal() * .85, c, r: 9 });
      });
      train = make(80); val = make(120);
      curve = ML.errorCurve(train, val, 2);
      input.max = curve.ks.length - 1;
      dots.textContent = '';
      train.forEach(p => plane.point(p, '', dots));
      show();
    }
    function show() {
      const i = +input.value, k = curve.ks[i], pct = v => Math.round(v * 1000) / 10 + '%';
      $('#val-k-out').textContent = k;
      const best = Math.min(...curve.val), bestKs = curve.ks.filter((_, j) => curve.val[j] === best);
      chart.textContent = '';
      [0, .2, .4, .6].forEach(e => {
        S('line', { class: 'ax', x1: L, x2: W - R, y1: cy(e), y2: cy(e) }, chart);
        S('text', { x: L - 8, y: cy(e) + 5, 'text-anchor': 'end', text: e * 100 + '%' }, chart);
      });
      curve.ks.forEach((v, j) => { if (j % 10 === 0 || j === curve.ks.length - 1) S('text', { x: cx(j), y: H - 20, 'text-anchor': 'middle', text: v }, chart); });
      S('text', { x: W / 2, y: H - 2, 'text-anchor': 'middle', text: 'k' }, chart);
      const line = arr => arr.map((e, j) => `${j ? 'L' : 'M'}${cx(j)} ${cy(e)}`).join('');
      S('path', { class: 'l-train', d: line(curve.train) }, chart);
      S('path', { class: 'l-val', d: line(curve.val) }, chart);
      S('line', { class: 'cursor', x1: cx(i), x2: cx(i), y1: T, y2: H - B }, chart);
      S('circle', { cx: cx(i), cy: cy(curve.train[i]), r: 6, fill: 'var(--a)' }, chart);
      S('circle', { cx: cx(i), cy: cy(curve.val[i]), r: 7, fill: 'var(--c)' }, chart);
      $('#val-train').textContent = pct(curve.train[i]);
      $('#val-val').textContent = pct(curve.val[i]);
      $('#val-best').textContent = `בנתונים האלה שגיאת ה-Validation הנמוכה ביותר היא ${pct(best)}, עבור k=${bestKs.length > 3 ? bestKs.slice(0, 3).join(', ') + ' ועוד' : bestKs.join(', ')}.`;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => plane.paint(p => ML.vote(ML.neighbors(train, p, k), 2).winner));
    }
    input.addEventListener('input', show);
    $('#val-new').addEventListener('click', () => { seed++; generate(); });
    repaint.push(show);
    generate();
  })();

  /* ---------- Tree search ---------- */
  (function treeLab() {
    const plane = new ML.Plane($('#tree-plane'), { label: 'חיפוש השכן הקרוב בעץ', ticks: false });
    const area = { x0: 0, y0: 0, x1: 10, y1: 8 };
    const defs = S('defs', {}, plane.svg), hatch = S('pattern', { id: 'hatch', width: 14, height: 14, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    S('rect', { width: 14, height: 14, fill: 'var(--tie)' }, hatch);
    S('line', { x1: 0, y1: 0, x2: 0, y2: 14, stroke: 'var(--ink-2)', 'stroke-width': 3 }, hatch);
    const layer = S('g', {}, plane.front), treeSvg = $('#tree-svg');
    let kind = 'kd', seed = 7, points, root, steps, at = 0, timer;

    function generate() {
      const r = ML.random(seed);
      points = [];
      while (points.length < 16) {
        const c = points.length < 9 ? [6.6, 5.2, 1.5] : [4, 3.6, 2.4];
        const p = clampPt({ x: c[0] + r.normal() * c[2], y: c[1] + r.normal() * c[2] * .8 });
        if (points.every(o => Math.hypot(o.x - p.x, o.y - p.y) > .55)) points.push(p);
      }
      build();
    }
    function build() {
      root = (kind === 'kd' ? ML.buildKd : ML.buildQuad)(points, area);
      let leaf = 0, depth = 0;
      (function place(n, d) {
        n.d = d; depth = Math.max(depth, d);
        n.kids.forEach(c => place(c, d + 1));
        n.px = n.kids.length ? n.kids.reduce((s, c) => s + c.px, 0) / n.kids.length : leaf++;
      })(root, 0);
      root.leaves = leaf; root.depth = depth;
      search();
    }
    function search() { stop(); steps = ML.searchTree(root, plane.q); at = 0; show(); }
    function stop() { clearInterval(timer); timer = null; $('#tree-play').textContent = 'הפעלה'; }
    const all = n => [n, ...n.kids.flatMap(all)];

    function say(s) {
      const n = s.node.points.length;
      // Show more digits when the two numbers would otherwise look equal.
      const digits = s.bound !== undefined && s.bound.toFixed(2) === s.radius.toFixed(2) ? 4 : 2;
      const b = s.bound !== undefined ? s.bound.toFixed(digits) : '', r = s.radius.toFixed(digits);
      if (s.type === 'enter') {
        if (s.node === root) return 'מתחילים בשורש. עדיין אין מועמד, ולכן הרדיוס לא מוגבל.';
        if (s.bound === 0) return 'ה-Query נמצאת בתוך האזור הזה, ולכן יורדים אליו קודם.';
        return s.best ? `Backtracking: האזור במרחק ${b} לפחות, פחות מהרדיוס ${r}. ייתכן שיש בו שכן קרוב יותר, ולכן נכנסים.` : 'עדיין אין מועמד, ולכן נכנסים גם לאזור הזה.';
      }
      if (s.type === 'prune') return n ? `Pruning: האזור במרחק ${b} לפחות, והרדיוס הוא ${r}. מדלגים על ${n === 1 ? 'נקודה אחת' : n + ' נקודות'} בלי לחשב מרחק.` : 'האזור רחוק מהרדיוס הנוכחי, וגם ריק. מדלגים.';
      if (s.type === 'leaf') {
        if (!n) return 'העלה הזה ריק. ממשיכים לאזור הבא.';
        const d = Math.min(...s.found).toFixed(2);
        return s.before === Infinity ? `הגענו לעלה ומצאנו מועמד ראשון במרחק ${d}. זה הרדיוס ההתחלתי.`
          : s.radius < s.before ? `נמצאה נקודה קרובה יותר, במרחק ${d}. המעגל מתכווץ.` : `המרחק לנקודה בעלה הוא ${d}. היא לא משפרת את ${r}.`;
      }
      return `החיפוש הסתיים. השכן הקרוב נמצא במרחק ${r}, אחרי ${s.checked} חישובי מרחק במקום ${points.length}.`;
    }
    function show() {
      const s = steps[at], state = new Map(), seen = new Set();
      const mark = (n, v) => { state.set(n, v); if (v === 'pruned') n.kids.forEach(c => mark(c, v)); };
      steps.slice(0, at + 1).forEach(p => {
        if (p.type === 'end') return;
        mark(p.node, p.type === 'prune' ? 'pruned' : 'visited');
        if (p.type === 'leaf') p.node.points.forEach(q => seen.add(q));
      });
      const now = s.type === 'end' ? null : s.node;
      layer.textContent = '';
      const rect = (n, cls) => S('rect', { class: 'reg ' + cls, x: plane.X(n.region.x0), y: plane.Y(n.region.y1), width: (n.region.x1 - n.region.x0) * 100, height: (n.region.y1 - n.region.y0) * 100 }, layer);
      all(root).filter(n => !n.kids.length).forEach(n => rect(n, state.get(n) || ''));
      if (now) rect(now, 'now');
      if (s.best) S('circle', { class: 'circle', cx: plane.X(plane.q.x), cy: plane.Y(plane.q.y), r: s.radius * 100 }, layer);
      points.forEach(p => S('circle', { class: 'dp' + (p === s.best ? ' best' : seen.has(p) ? ' seen' : ''), cx: plane.X(p.x), cy: plane.Y(p.y), r: p === s.best ? 14 : 10 }, layer));

      const W = 640, H = 60 + root.depth * 52, X = n => 22 + n.px / Math.max(1, root.leaves - 1) * (W - 44), Y = n => 28 + n.d * 52;
      treeSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      treeSvg.textContent = '';
      all(root).forEach(n => n.kids.forEach(c => S('line', { x1: X(n), y1: Y(n), x2: X(c), y2: Y(c) }, treeSvg)));
      const size = Math.min(10, (W - 44) / root.leaves / 2.4);
      all(root).forEach(n => {
        const cls = n === now ? 'now' : state.get(n) || '';
        if (n.kids.length) S('circle', { cx: X(n), cy: Y(n), r: 10, class: cls }, treeSvg);
        else S('rect', { x: X(n) - size, y: Y(n) - size, width: 2 * size, height: 2 * size, class: cls, 'stroke-dasharray': n.points.length ? '' : '3 3' }, treeSvg);
      });
      $('#tree-say').textContent = say(s);
      $('#tree-count').textContent = s.checked;
      $('#tree-radius').textContent = s.radius === Infinity ? '∞' : s.radius.toFixed(2);
      $('#tree-pos').textContent = `צעד ${at + 1} מתוך ${steps.length}`;
      $('#tree-prev').disabled = at === 0;
      $('#tree-next').disabled = at === steps.length - 1;
    }
    const go = d => { at = Math.min(steps.length - 1, Math.max(0, at + d)); show(); };
    plane.addQuery({ x: 5.1, y: 4.3 }, () => search());
    $('#tree-next').addEventListener('click', () => { stop(); go(1); });
    $('#tree-prev').addEventListener('click', () => { stop(); go(-1); });
    $('#tree-end').addEventListener('click', () => { stop(); at = steps.length - 1; show(); });
    $('#tree-play').addEventListener('click', () => {
      if (timer) return stop();
      if (at === steps.length - 1) at = -1;
      go(1);
      $('#tree-play').textContent = 'השהיה';
      timer = setInterval(() => { go(1); if (at === steps.length - 1) stop(); }, 1500);
    });
    $('#tree-new').addEventListener('click', () => { seed++; generate(); });
    $$('[name=tree]').forEach(el => el.addEventListener('change', () => { kind = el.value; build(); }));
    generate();
  })();
})();
