// The algorithms themselves, with no drawing code. Points are {x, y, c} where c is the class index.
window.ML = window.ML || {};

ML.metrics = {
  euclidean: (dx, dy) => Math.sqrt(dx * dx + dy * dy),
  manhattan: (dx, dy) => Math.abs(dx) + Math.abs(dy),
  chebyshev: (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy))
};

// The k nearest points, closest first. Equal distances keep the original order.
ML.neighbors = function (points, q, k, metric) {
  const dist = ML.metrics[metric || 'euclidean'];
  const best = [];
  for (let i = 0; i < points.length; i++) {
    const d = dist(points[i].x - q.x, points[i].y - q.y);
    if (best.length === k && d >= best[k - 1].d) continue;
    let j = best.length === k ? k - 1 : best.length;
    while (j > 0 && best[j - 1].d > d) { best[j] = best[j - 1]; j--; }
    best[j] = { i, d, c: points[i].c };
  }
  return best;
};

// Returns the votes per class and the winner, or -1 when the vote is tied.
ML.vote = function (near, classes, weighted) {
  const votes = new Array(classes).fill(0);
  const exact = weighted ? near.filter(n => n.d === 0) : [];
  if (exact.length) exact.forEach(n => votes[n.c]++);
  else near.forEach(n => { votes[n.c] += weighted ? 1 / (n.d * n.d) : 1; });
  const top = Math.max(...votes);
  const leaders = votes.filter(v => Math.abs(v - top) < 1e-9).length;
  return { votes, winner: leaders > 1 ? -1 : votes.indexOf(top) };
};

// Errors of every odd k on training data (each point may pick itself) and on validation data.
ML.errorCurve = function (train, val, classes) {
  const ks = [];
  for (let k = 1; k < train.length; k += 2) ks.push(k);
  const errors = set => {
    const wrong = ks.map(() => 0);
    set.forEach(p => {
      const order = ML.neighbors(train, p, train.length);
      const votes = new Array(classes).fill(0);
      order.forEach((n, i) => {
        votes[n.c]++;
        if (i % 2 === 0 && i / 2 < ks.length && votes.indexOf(Math.max(...votes)) !== p.c) wrong[i / 2]++;
      });
    });
    return wrong.map(w => w / set.length);
  };
  return { ks, train: errors(train), val: errors(val) };
};

// Both trees keep points in the leaves. region = {x0, y0, x1, y1}.
ML.buildKd = function (points, region, axis) {
  axis = axis || 'x';
  const node = { region, points, kids: [] };
  if (points.length <= 1) return node;
  const sorted = [...points].sort((a, b) => a[axis] - b[axis]);
  const mid = sorted.length >> 1;
  node.axis = axis;
  node.cut = (sorted[mid - 1][axis] + sorted[mid][axis]) / 2;
  const lo = { ...region, [axis + 1]: node.cut }, hi = { ...region, [axis + 0]: node.cut };
  const next = axis === 'x' ? 'y' : 'x';
  node.kids = [ML.buildKd(sorted.slice(0, mid), lo, next), ML.buildKd(sorted.slice(mid), hi, next)];
  return node;
};

ML.buildQuad = function (points, region, depth) {
  depth = depth || 0;
  const node = { region, points, kids: [] };
  if (points.length <= 1 || depth > 7) return node;
  const { x0, y0, x1, y1 } = region, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const part = (a, b, left, low) => ML.buildQuad(
    points.filter(p => (p.x < mx) === left && (p.y < my) === low), { ...a, ...b }, depth + 1);
  node.kids = [
    part({ x0, x1: mx }, { y0: my, y1 }, true, false), part({ x0: mx, x1 }, { y0: my, y1 }, false, false),
    part({ x0, x1: mx }, { y0, y1: my }, true, true), part({ x0: mx, x1 }, { y0, y1: my }, false, true)
  ];
  return node;
};

// Smallest possible distance from q to any point inside the rectangle.
ML.lowerBound = function (q, r) {
  const dx = Math.max(r.x0 - q.x, 0, q.x - r.x1), dy = Math.max(r.y0 - q.y, 0, q.y - r.y1);
  return Math.sqrt(dx * dx + dy * dy);
};

// Exact 1NN search. Returns every step so that the page can replay it.
ML.searchTree = function (root, q) {
  const steps = [];
  let best = null, radius = Infinity, checked = 0;
  const log = (type, node, extra) => steps.push({ type, node, best, radius, checked, ...extra });
  (function visit(node) {
    const bound = ML.lowerBound(q, node.region);
    if (bound >= radius) return log('prune', node, { bound });
    if (!node.kids.length) {
      const before = radius;
      const found = node.points.map(p => {
        checked++;
        const d = ML.metrics.euclidean(p.x - q.x, p.y - q.y);
        if (d < radius) { radius = d; best = p; }
        return d;
      });
      return log('leaf', node, { bound, found, before });
    }
    log('enter', node, { bound });
    node.kids.map(kid => [ML.lowerBound(q, kid.region), kid])
      .sort((a, b) => a[0] - b[0]).forEach(pair => visit(pair[1]));
  })(root);
  log('end', root);
  return steps;
};
