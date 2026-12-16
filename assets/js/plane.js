// A 10 x 8 plane with a decision map behind it and draggable points on top.
ML.Plane = class {
  constructor(host, opts) {
    this.o = Object.assign({ w: 10, h: 8, ticks: true }, opts);
    this.host = host;
    host.classList.add('plane');
    this.canvas = document.createElement('canvas');
    this.canvas.width = 250; this.canvas.height = 200;
    host.appendChild(this.canvas);
    this.svg = ML.svg('svg', { viewBox: '0 0 1000 800', role: 'group', 'aria-label': this.o.label || '' }, host);
    this.back = ML.svg('g', {}, this.svg);
    this.front = ML.svg('g', {}, this.svg);
    if (this.o.ticks) this.drawTicks();
  }
  X(x) { return x * 100; }
  Y(y) { return 800 - y * 100; }
  drawTicks() {
    for (let i = 1; i < 10; i++) {
      ML.svg('line', { class: 'tick', x1: i * 100, x2: i * 100, y1: 0, y2: 800 }, this.back);
      ML.svg('text', { class: 'tl', x: i * 100 + 6, y: 792, text: i }, this.back);
      if (i < 8) {
        ML.svg('line', { class: 'tick', y1: i * 100, y2: i * 100, x1: 0, x2: 1000 }, this.back);
        ML.svg('text', { class: 'tl', x: 6, y: 800 - i * 100 - 6, text: i }, this.back);
      }
    }
  }
  at(e) {
    const box = this.svg.getBoundingClientRect();
    const clamp = (v, max) => Math.min(max, Math.max(0, v));
    return { x: clamp((e.clientX - box.left) / box.width * 10, 10), y: clamp(8 - (e.clientY - box.top) / box.height * 8, 8) };
  }
  paint(classify) {
    const css = getComputedStyle(document.documentElement);
    const colors = ['--a-soft', '--b-soft', '--c-soft', '--tie'].map(n => {
      const hex = css.getPropertyValue(n).trim().slice(1);
      return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
    });
    const { width, height } = this.canvas, ctx = this.canvas.getContext('2d');
    const img = ctx.createImageData(width, height);
    for (let r = 0, o = 0; r < height; r++) {
      for (let c = 0; c < width; c++, o += 4) {
        const win = classify({ x: (c + .5) / width * 10, y: 8 - (r + .5) / height * 8 });
        const rgb = colors[win < 0 ? 3 : win];
        img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  clearMap() { this.canvas.getContext('2d').clearRect(0, 0, this.canvas.width, this.canvas.height); }

  // Classes differ by shape as well as by colour.
  point(p, extra, parent) {
    const x = this.X(p.x), y = this.Y(p.y), r = p.r || 13, cls = `pt k${p.c} ${extra || ''}`, to = parent || this.front;
    if (p.c === 1) return ML.svg('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, class: cls }, to);
    if (p.c === 2) return ML.svg('path', { d: `M${x} ${y - r * 1.35}l${r * 1.3} ${r * 2.3}h${-r * 2.6}z`, class: cls }, to);
    return ML.svg('circle', { cx: x, cy: y, r: r * 1.1, class: cls }, to);
  }

  // The query point: drag it, click to place it, or move it with the arrow keys.
  addQuery(start, onMove) {
    const g = ML.svg('g', { class: 'q-mark', tabindex: 0, role: 'application', 'aria-label': 'Query. אפשר להזיז בחיצי המקלדת' }, this.svg);
    ML.svg('circle', { r: 40, class: 'halo' }, g);
    ML.svg('circle', { r: 17, class: 'dot' }, g);
    this.q = { ...start };
    const place = p => { this.q = p; g.setAttribute('transform', `translate(${this.X(p.x)} ${this.Y(p.y)})`); };
    this.setQuery = p => { place({ ...p }); onMove(this.q); };
    place(this.q);
    let drag = false;
    this.svg.addEventListener('pointerdown', e => {
      if (this.onPlace && this.onPlace(this.at(e))) return;
      drag = true;
      this.svg.setPointerCapture(e.pointerId);
      this.setQuery(this.at(e));
    });
    this.svg.addEventListener('pointermove', e => { if (drag) this.setQuery(this.at(e)); });
    ['pointerup', 'pointercancel'].forEach(t => this.svg.addEventListener(t, () => { drag = false; }));
    g.addEventListener('keydown', e => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!step) return;
      e.preventDefault();
      const size = e.shiftKey ? 1 : .1, round = v => Math.round(v * 100) / 100;
      this.setQuery({ x: Math.min(10, Math.max(0, round(this.q.x + step[0] * size))), y: Math.min(8, Math.max(0, round(this.q.y + step[1] * size))) });
    });
  }
};
