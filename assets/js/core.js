// Shared by every page: theme, saved progress, small DOM helpers.
window.ML = window.ML || {};

ML.store = {
  key: 'ml-atlas',
  read() {
    try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch (e) { return {}; }
  },
  write(patch) {
    try { localStorage.setItem(this.key, JSON.stringify(Object.assign(this.read(), patch))); } catch (e) { /* private mode */ }
  },
  doneSections(chapter) { return (this.read().done || {})[chapter] || []; },
  toggleSection(chapter, id) {
    const done = this.read().done || {};
    const list = new Set(done[chapter] || []);
    list.has(id) ? list.delete(id) : list.add(id);
    done[chapter] = [...list];
    this.write({ done });
    return list.has(id);
  }
};

ML.svg = function (tag, attrs, parent) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const name in attrs) {
    if (name === 'text') el.textContent = attrs[name];
    else el.setAttribute(name, attrs[name]);
  }
  if (parent) parent.appendChild(el);
  return el;
};

// Seeded random numbers, so every visitor starts from the same data.
ML.random = function (seed) {
  const next = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return next;
};

ML.theme = function () {
  const root = document.documentElement;
  const button = document.querySelector('[data-theme-toggle]');
  const label = () => { button.textContent = root.dataset.theme === 'dark' ? 'מצב בהיר' : 'מצב כהה'; };
  label();
  button.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    ML.store.write({ theme: root.dataset.theme });
    label();
    document.dispatchEvent(new Event('themechange'));
  });
};
(function () {
  const saved = ML.store.read().theme;
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = saved || (dark ? 'dark' : 'light');
})();
document.addEventListener('DOMContentLoaded', ML.theme);
