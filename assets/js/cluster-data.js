// Point sets for the clustering chapters. Every set is made from a seed, on the 10 x 8 plane.
ML.makeCluster = function (name, seed) {
  const r = ML.random(seed || 1), out = [];
  const fit = (x, y) => out.push({ x: Math.min(9.8, Math.max(.2, x)), y: Math.min(7.8, Math.max(.2, y)) });
  const blob = (n, x, y, s, t) => { for (let i = 0; i < n; i++) fit(x + r.normal() * s, y + r.normal() * (t || s)); };
  const noise = n => { for (let i = 0; i < n; i++) fit(.3 + r() * 9.4, .3 + r() * 7.4); };
  if (name === 'blobs') { blob(30, 2.4, 2.2, .7); blob(30, 7.5, 2.6, .7); blob(30, 5, 6, .7); }
  if (name === 'pairs') [[1.7, 1.8], [3.5, 1.8], [6.5, 1.8], [8.3, 1.8], [1.7, 6.2], [3.5, 6.2], [6.5, 6.2], [8.3, 6.2]].forEach(c => blob(14, c[0], c[1], .3));
  if (name === 'sizes') { blob(110, 3.4, 4, 1.25, 1.35); blob(14, 7.6, 5.6, .3); blob(14, 7.6, 2.4, .3); }
  if (name === 'moons') for (let i = 0; i < 130; i++) {
    const t = r() * Math.PI, up = i % 2;
    fit((up ? 3.8 : 6.2) + (up ? 1 : -1) * 2.5 * Math.cos(t) + r.normal() * .16, (up ? 3.3 : 4.9) + (up ? 1 : -1) * 2.6 * Math.sin(t) + r.normal() * .16);
  }
  if (name === 'rings') for (let i = 0; i < 150; i++) {
    const t = r() * 2 * Math.PI, R = i % 3 ? 3.1 : 1;
    fit(5 + R * Math.cos(t) + r.normal() * .14, 4 + R * Math.sin(t) + r.normal() * .14);
  }
  if (name === 'noisy') { blob(40, 2.7, 2.6, .5); blob(40, 7.2, 5.4, .5); for (let i = 0; i < 34; i++) fit(2 + i * .13, 6.6 - i * .03 + r.normal() * .1); noise(22); }
  if (name === 'density') { blob(60, 2.2, 5.6, .25); blob(60, 3.8, 5.6, .25); blob(45, 7, 3, 1.15); }
  return out;
};

// Cluster colours. Labels below zero mean noise or not assigned yet.
ML.clusterColor = i => i < 0 ? 'var(--ink-2)' : `var(--cl${i % 8})`;
