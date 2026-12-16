// The labs of the K-Means and HAC chapter. The algorithms are in kmeans-core.js.
(function () {
  const { $, svg: S, km } = ML;

  /* ---------- K-Means ---------- */
  (function lab() {
    const plane = new ML.Plane($('#km-plane'), { label: 'נקודות ומרכזים', ticks: false });
    const layer = S('g', {}, plane.front);
    let set = 'blobs', seed = 3, k = 3, points, centers, labels, phase, round, history, timer, pick = 0;
    function reset(newSeeds) {
      stop();
      points = ML.makeCluster(set, 4);
      if (newSeeds) { const r = ML.random(seed * 97 + k); const ids = new Set(); while (ids.size < k) ids.add(Math.floor(r() * points.length)); centers = [...ids].map(i => ({ x: points[i].x, y: points[i].y })); }
      begin();
    }
    function begin() { labels = points.map(() => -1); phase = 'assign'; round = 0; history = []; show(); }
    function stop() { clearInterval(timer); timer = null; $('#km-play').textContent = 'הפעלה'; }
    function step() {
      if (phase === 'done') return;
      if (phase === 'assign') {
        const next = km.assign(points, centers), same = next.every((l, i) => l === labels[i]);
        labels = next;
        if (same) { phase = 'done'; stop(); } else { round++; phase = 'update'; history.push(km.sse(points, labels, centers)); }
      } else { centers = km.update(points, labels, centers); phase = 'assign'; history.push(km.sse(points, labels, centers)); }
      show();
    }
    function show() {
      layer.textContent = '';
      centers.forEach((c, i) => {
        let poly = [[0, 0], [10, 0], [10, 8], [0, 8]];
        centers.forEach((o, j) => {
          if (i === j) return;
          const side = p => (p[0] - (c.x + o.x) / 2) * (o.x - c.x) + (p[1] - (c.y + o.y) / 2) * (o.y - c.y), out = [];
          poly.forEach((p, n) => {
            const q = poly[(n + 1) % poly.length], a = side(p), b = side(q);
            if (a <= 0) out.push(p);
            if (a * b < 0) { const t = a / (a - b); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
          });
          poly = out;
        });
        if (poly.length) S('polygon', { class: 'zone', points: poly.map(p => plane.X(p[0]) + ',' + plane.Y(p[1])).join(' '), style: `fill:${ML.clusterColor(i)}` }, layer);
      });
      if (labels[0] >= 0) points.forEach((p, i) => S('line', { class: 'thread', x1: plane.X(p.x), y1: plane.Y(p.y), x2: plane.X(centers[labels[i]].x), y2: plane.Y(centers[labels[i]].y), style: `stroke:${ML.clusterColor(labels[i])}` }, layer));
      points.forEach((p, i) => S('circle', { class: 'cpt', cx: plane.X(p.x), cy: plane.Y(p.y), r: 10, style: `fill:${ML.clusterColor(labels[i])}` }, layer));
      centers.forEach((c, i) => { const x = plane.X(c.x), y = plane.Y(c.y); S('path', { class: 'center', d: `M${x} ${y - 24}L${x + 24} ${y}L${x} ${y + 24}L${x - 24} ${y}Z`, style: `fill:${ML.clusterColor(i)}` }, layer); });
      const sse = history[history.length - 1];
      $('#km-sse').textContent = sse === undefined ? '?' : sse.toFixed(1);
      $('#km-round').textContent = round;
      $('#km-say').textContent = phase === 'done' ? 'אף נקודה לא החליפה קבוצה. האלגוריתם התכנס. זה לא אומר שזה הפתרון הטוב ביותר.'
        : phase === 'update' ? 'כל נקודה שויכה למרכז הקרוב אליה. עכשיו כל מרכז יזוז לממוצע הנקודות שלו.'
          : round ? 'המרכזים זזו לממוצע. עכשיו בודקים מחדש לאיזה מרכז כל נקודה קרובה.' : 'אלה המרכזים ההתחלתיים. אפשר ללחוץ על המפה כדי להזיז אותם, אחד אחרי השני.';
      $('#km-step').textContent = phase === 'update' ? 'עדכון המרכזים' : 'שיוך הנקודות';
      $('#km-step').disabled = phase === 'done';
      if (history.length) ML.chart($('#km-chart'), { x: history.map((_, i) => i + 1), max: Math.max(...history) * 1.05, height: 210, xLabel: 'צעד', ticks: 10, yFormat: v => v.toFixed(0), lines: [{ y: history, cls: 'l-val' }] });
      else $('#km-chart').textContent = '';
    }
    plane.svg.addEventListener('click', e => { centers[pick % k] = plane.at(e); pick++; stop(); begin(); });
    $('#km-step').addEventListener('click', () => { stop(); step(); });
    $('#km-play').addEventListener('click', () => {
      if (timer) return stop();
      if (phase === 'done') begin();
      $('#km-play').textContent = 'השהיה';
      step(); timer = setInterval(step, 900);
    });
    $('#km-seeds').addEventListener('click', () => { seed++; reset(true); });
    $('#km-best').addEventListener('click', () => {
      const r = ML.random(seed * 31), results = Array.from({ length: 50 }, () => {
        const ids = new Set(); while (ids.size < k) ids.add(Math.floor(r() * points.length));
        return km.run(points, [...ids].map(i => points[i]));
      }).sort((a, b) => a.sse - b.sse);
      const worst = results[49].sse;
      centers = results[0].centers.map(c => ({ ...c })); stop(); begin(); step(); step(); step();
      $('#km-say').textContent = `מתוך 50 התחלות אקראיות, ה-SSE הטוב ביותר הוא ${results[0].sse.toFixed(1)} והגרוע ביותר ${worst.toFixed(1)}. מוצג הטוב ביותר.`;
    });
    $('#km-set').addEventListener('change', e => { set = e.target.value; if (set === 'pairs') { range.input.value = 8; k = 8; $('#km-k-out').textContent = 8; } else if (k === 8) { range.input.value = 3; k = 3; $('#km-k-out').textContent = 3; } reset(true); });
    const range = ML.onRange('km-k', v => { k = v; reset(true); });
    range.run();
  })();

  /* ---------- HAC ---------- */
  (function hacLab() {
    const plane = new ML.Plane($('#hac-plane'), { label: 'נקודות וקבוצות', ticks: false }), layer = S('g', {}, plane.front), tree = $('#hac-tree');
    const sets = {
      chain: [[1.2, 5.6], [2.1, 5.9], [3, 5.7], [3.9, 6], [4.85, 5.8], [5.85, 6.05], [6.9, 5.8], [2, 2.2], [2.6, 1.6], [2.9, 2.5], [7.4, 2], [8.1, 2.6]],
      blobs: [[1.6, 5.8], [2.4, 6.4], [2.5, 5.4], [1.8, 6.7], [7, 6], [7.8, 5.5], [7.9, 6.5], [4.2, 1.6], [5, 2.2], [5.3, 1.3], [4.4, 2.5], [6, 1.9]]
    };
    const name = i => String.fromCharCode(65 + i);
    let points, link = 'single', steps, at;
    function build() { steps = ML.hac(points, link); range.input.max = steps.length; range.run(); }
    const range = ML.onRange('hac-at', v => { at = v; if (steps) show(); });
    function show() {
      const clusters = at ? steps[at - 1].clusters : points.map((_, i) => ({ ids: [i], h: 0 }));
      const order = [];
      (function walk(c) { c.kids ? c.kids.forEach(walk) : order.push(c.ids[0]); })(steps[steps.length - 1].merged);
      const sorted = [...clusters].sort((a, b) => order.indexOf(a.ids[0]) - order.indexOf(b.ids[0])), color = {};
      let n = 0;
      sorted.forEach(c => { const col = c.ids.length > 1 ? n++ : -1; c.ids.forEach(i => { color[i] = col; }); });
      layer.textContent = '';
      sorted.filter(c => c.ids.length > 1).forEach(c => (function lines(k) {
        if (!k.kids) return;
        k.kids.forEach(lines);
        let best = [Infinity];
        k.kids[0].ids.forEach(a => k.kids[1].ids.forEach(b => { const d = ML.km.d2(points[a], points[b]); if (d < best[0]) best = [d, a, b]; }));
        S('line', { class: 'bond', x1: plane.X(points[best[1]].x), y1: plane.Y(points[best[1]].y), x2: plane.X(points[best[2]].x), y2: plane.Y(points[best[2]].y), style: `stroke:${ML.clusterColor(color[best[1]])}` }, layer);
      })(c));
      points.forEach((p, i) => {
        S('circle', { class: 'cpt', cx: plane.X(p.x), cy: plane.Y(p.y), r: 15, style: `fill:${ML.clusterColor(color[i])}` }, layer);
        S('text', { x: plane.X(p.x) + 20, y: plane.Y(p.y) - 14, text: name(i) }, layer);
      });
      const W = 640, H = 340, top = steps[steps.length - 1].h * 1.05, X = i => 30 + order.indexOf(i) * (W - 60) / (points.length - 1), Y = h => H - 40 - h / top * (H - 60);
      tree.setAttribute('viewBox', `0 0 ${W} ${H}`); tree.textContent = '';
      const done = new Set(steps.slice(0, at).map(s => s.merged));
      (function draw(c) {
        if (!c.kids) { S('text', { x: X(c.ids[0]), y: H - 14, 'text-anchor': 'middle', text: name(c.ids[0]) }, tree); return X(c.ids[0]); }
        const [a, b] = c.kids.map(draw), on = done.has(c);
        S('path', { class: 'dendro' + (on ? ' on' : ''), d: `M${a} ${Y(c.kids[0].h)}V${Y(c.h)}H${b}V${Y(c.kids[1].h)}`, style: on ? `stroke:${ML.clusterColor(color[c.ids[0]])}` : '' }, tree);
        return (a + b) / 2;
      })(steps[steps.length - 1].merged);
      $('#hac-n').textContent = clusters.length;
      const s = at && steps[at - 1], names = c => c.ids.map(name).sort().join('');
      $('#hac-say').innerHTML = s ? `חיבור של <span class="ltr">${names(s.merged.kids[0])}</span> עם <span class="ltr">${names(s.merged.kids[1])}</span>, במרחק ${s.h.toFixed(2)}.` : 'כל נקודה היא קבוצה בפני עצמה.';
    }
    const load = key => { points = sets[key].map(p => ({ x: p[0], y: p[1] })); range.input.value = 9; build(); };
    ML.onRadio('link', v => { link = v; build(); });
    $('#hac-set').addEventListener('change', e => load(e.target.value));
    load('chain');
  })();
})();
