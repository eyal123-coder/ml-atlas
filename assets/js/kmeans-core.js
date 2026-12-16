// K-Means and hierarchical agglomerative clustering (HAC).
ML.km = {
  d2: (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2,
  assign(points, centers) { return points.map(p => centers.reduce((best, c, i) => this.d2(p, c) < this.d2(p, centers[best]) ? i : best, 0)); },
  // An empty cluster keeps its old center.
  update: (points, labels, centers) => centers.map((c, i) => {
    const own = points.filter((_, j) => labels[j] === i);
    return own.length ? { x: own.reduce((s, p) => s + p.x, 0) / own.length, y: own.reduce((s, p) => s + p.y, 0) / own.length } : { ...c };
  }),
  sse(points, labels, centers) { return points.reduce((s, p, i) => s + this.d2(p, centers[labels[i]]), 0); },
  run(points, centers) {
    let labels = this.assign(points, centers), steps = 0;
    for (; steps < 100; steps++) {
      centers = this.update(points, labels, centers);
      const next = this.assign(points, centers);
      if (next.every((l, i) => l === labels[i])) break;
      labels = next;
    }
    return { centers, labels, sse: this.sse(points, labels, centers) };
  }
};
// All the merges, from n clusters down to one. Distances, so the smallest is merged first.
ML.hac = function (points, link) {
  const d = (a, b) => Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y);
  const between = (A, B) => {
    if (link === 'average') { // over all pairs inside the merged cluster, as in the slides
      const all = [...A, ...B];
      let sum = 0, n = 0;
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { sum += d(all[i], all[j]); n++; }
      return sum / n;
    }
    const pairs = A.flatMap(a => B.map(b => d(a, b)));
    return link === 'single' ? Math.min(...pairs) : Math.max(...pairs);
  };
  let clusters = points.map((_, i) => ({ ids: [i], h: 0 }));
  const steps = [];
  while (clusters.length > 1) {
    let best = [Infinity];
    for (let i = 0; i < clusters.length; i++) for (let j = i + 1; j < clusters.length; j++) {
      const h = between(clusters[i].ids, clusters[j].ids);
      if (h < best[0] - 1e-12) best = [h, i, j];
    }
    const [h, i, j] = best, merged = { ids: [...clusters[i].ids, ...clusters[j].ids], h, kids: [clusters[i], clusters[j]] };
    clusters = clusters.filter((_, k) => k !== i && k !== j).concat(merged);
    steps.push({ merged, h, clusters });
  }
  return steps;
};
