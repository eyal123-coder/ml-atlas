// DBSCAN. A point counts itself as one of the points within eps, as scikit-learn does.
ML.dbscan = function (points, eps, minPts) {
  const near = points.map(p => points.reduce((l, q, j) => { if (Math.hypot(p.x - q.x, p.y - q.y) <= eps) l.push(j); return l; }, []));
  const core = near.map(l => l.length >= minPts), labels = points.map(() => -1);
  let clusters = 0;
  points.forEach((_, i) => {
    if (!core[i] || labels[i] >= 0) return;
    const queue = [i];
    labels[i] = clusters;
    while (queue.length) near[queue.pop()].forEach(j => {
      if (labels[j] >= 0) return;
      labels[j] = clusters;
      if (core[j]) queue.push(j); // border points join, but do not spread further
    });
    clusters++;
  });
  return { near, labels, clusters, type: labels.map((l, i) => core[i] ? 'core' : l >= 0 ? 'border' : 'noise') };
};
// Distance from each point to its k-th nearest neighbour (not counting itself), sorted.
ML.kDistances = (points, k) => points.map(p => points.map(q => Math.hypot(p.x - q.x, p.y - q.y)).sort((a, b) => a - b)[k]).sort((a, b) => a - b);

document.body && (function () {
  const { $, svg: S, km } = ML;
  const plane = new ML.Plane($('#db-plane'), { label: 'נקודות לפי סוג וקבוצה', ticks: false }), layer = S('g', {}, plane.front);
  const start = { moons: [.7, 4, 2], rings: [.9, 4, 2], noisy: [.65, 5, 2], density: [.25, 4, 3], sizes: [.75, 5, 3] };
  let set = 'moons', points = [], eps = .7, minPts = 4, view = 'db', picked = 0, ready = false;
  const rEps = ML.onRange('db-eps', v => { eps = v; show(); }, v => v.toFixed(2)), rMin = ML.onRange('db-min', v => { minPts = v; show(); });

  function load(name) {
    set = name; ready = false;
    points = ML.makeCluster(name, 2);
    picked = 0;
    [rEps.input.value, rMin.input.value] = start[name];
    rEps.run(); rMin.run();
    ready = true; show();
  }
  function bestKMeans(k) {
    const r = ML.random(8), runs = Array.from({ length: 30 }, () => { const ids = new Set(); while (ids.size < k) ids.add(Math.floor(r() * points.length)); return km.run(points, [...ids].map(i => points[i])); });
    return runs.reduce((a, b) => b.sse < a.sse ? b : a);
  }
  function show() {
    if (!ready) return;
    layer.textContent = '';
    const db = ML.dbscan(points, eps, minPts);
    if (view === 'km') {
      const k = start[set][2], res = bestKMeans(k);
      points.forEach((p, i) => S('circle', { class: 'cpt', cx: plane.X(p.x), cy: plane.Y(p.y), r: 11, style: `fill:${ML.clusterColor(res.labels[i])}` }, layer));
      res.centers.forEach((c, i) => { const x = plane.X(c.x), y = plane.Y(c.y); S('path', { class: 'center', d: `M${x} ${y - 24}L${x + 24} ${y}L${x} ${y + 24}L${x - 24} ${y}Z`, style: `fill:${ML.clusterColor(i)}` }, layer); });
      $('#db-say').textContent = `K-Means עם K=${k}. כל נקודה חייבת להשתייך לאחד המרכזים, גם אם היא רעש.`;
    } else {
      const p = points[picked];
      S('circle', { class: 'eps', cx: plane.X(p.x), cy: plane.Y(p.y), r: eps * 100, style: `stroke:${ML.clusterColor(db.labels[picked])}` }, layer);
      points.forEach((q, i) => {
        const x = plane.X(q.x), y = plane.Y(q.y), t = db.type[i], col = ML.clusterColor(db.labels[i]);
        if (t === 'noise') S('path', { class: 'x', d: `M${x - 9} ${y - 9}l18 18m0 -18l-18 18` }, layer);
        else S('circle', { class: 'cpt ' + t, cx: x, cy: y, r: t === 'core' ? 12 : 9, style: t === 'core' ? `fill:${col}` : `stroke:${col}` }, layer);
      });
      S('circle', { class: 'picked', cx: plane.X(p.x), cy: plane.Y(p.y), r: 19 }, layer);
      const n = db.near[picked].length;
      $('#db-say').textContent = `לנקודה המסומנת יש ${n} נקודות ברדיוס, כולל עצמה. ` + (db.type[picked] === 'core' ? `זה לפחות ${minPts}, ולכן היא Core.`
        : db.type[picked] === 'border' ? `זה פחות מ-${minPts}, אבל היא קרובה לנקודת Core. לכן היא Border.` : `זה פחות מ-${minPts}, ואין לידה נקודת Core. לכן היא Noise.`);
    }
    $('#db-clusters').textContent = db.clusters;
    ['core', 'border', 'noise'].forEach(t => { $('#db-' + t).textContent = db.type.filter(v => v === t).length; });
    const ks = ML.kDistances(points, Math.max(1, minPts - 1)), max = Math.max(...ks) * 1.05;
    let at = ks.filter(v => v <= eps).length - 1;
    ML.chart($('#kd-chart'), { x: ks.map((_, i) => i + 1), max, at: Math.max(0, at), ticks: 6, xLabel: 'הנקודות, ממוינות', yFormat: v => v.toFixed(1), lines: [{ y: ks, cls: 'l-val' }] });
    $('#kd-say').textContent = `ב-Eps=${eps.toFixed(2)}, ל-${at + 1} מתוך ${points.length} הנקודות יש מספיק שכנים כדי להיות Core.`;
  }
  plane.svg.addEventListener('click', e => { const q = plane.at(e); picked = points.reduce((b, p, i) => km.d2(p, q) < km.d2(points[b], q) ? i : b, 0); show(); });
  $('#db-set').addEventListener('change', e => load(e.target.value));
  ML.onRadio('db-view', v => { view = v; show(); });
  load('moons');
})();
