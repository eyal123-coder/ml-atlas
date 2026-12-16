// Shared by every chapter: UI helpers, charts, questions, cards, videos, progress.
(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
  const id = document.body.dataset.chapter;
  ML.$ = $; ML.$$ = $$;

  // Calls fn(value) when a radio group changes.
  ML.onRadio = (name, fn) => $$(`[name="${name}"]`).forEach(el => el.addEventListener('change', () => fn(el.value)));
  // Binds a range input to its <output> and calls fn(number).
  ML.onRange = (inputId, fn, format) => {
    const input = $('#' + inputId), out = $('#' + inputId + '-out');
    const run = () => { if (out) out.textContent = format ? format(+input.value) : input.value; fn(+input.value); };
    input.addEventListener('input', run);
    return { input, run, get value() { return +input.value; } };
  };
  ML.pct = (v, digits) => (100 * v).toFixed(digits === undefined ? 1 : digits) + '%';
  ML.num = (v, digits) => String(+v.toFixed(digits === undefined ? 3 : digits));
  ML.oncePerFrame = fn => { let t; return () => { cancelAnimationFrame(t); t = requestAnimationFrame(fn); }; };

  // Line chart. o = { x: [...], lines: [{ y, cls }], min, max, at: index, xLabel, yFormat, ticks, height }
  ML.chart = (svg, o) => {
    const W = 640, H = o.height || 300, L = 58, R = 16, T = 14, B = 44, n = o.x.length;
    const min = o.min || 0, span = (o.max - min) || 1;
    const cx = i => L + (n < 2 ? 0 : i / (n - 1)) * (W - L - R);
    const cy = v => T + (1 - (Math.min(o.max, Math.max(min, v)) - min) / span) * (H - T - B);
    const S = ML.svg;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.textContent = '';
    for (let g = 0; g <= 4; g++) {
      const v = min + span * g / 4;
      S('line', { class: 'ax', x1: L, x2: W - R, y1: cy(v), y2: cy(v) }, svg);
      S('text', { x: L - 8, y: cy(v) + 5, 'text-anchor': 'end', text: (o.yFormat || ML.num)(v) }, svg);
    }
    const step = Math.max(1, Math.ceil(n / (o.ticks || 8)));
    o.x.forEach((v, i) => { if (i % step === 0) S('text', { x: cx(i), y: H - 20, 'text-anchor': 'middle', text: v }, svg); });
    S('text', { x: W / 2, y: H - 2, 'text-anchor': 'middle', text: o.xLabel || '' }, svg);
    o.lines.forEach(line => {
      S('path', { class: line.cls, d: line.y.map((v, i) => `${i ? 'L' : 'M'}${cx(i)} ${cy(v)}`).join('') }, svg);
      if (n === 1) S('circle', { cx: cx(0), cy: cy(line.y[0]), r: 5, class: 'dot ' + line.cls }, svg);
    });
    if (o.at !== undefined) {
      S('line', { class: 'cursor', x1: cx(o.at), x2: cx(o.at), y1: T, y2: H - B }, svg);
      o.lines.forEach(line => S('circle', { cx: cx(o.at), cy: cy(line.y[o.at]), r: 6, class: 'dot ' + line.cls }, svg));
    }
  };

  /* ---------- Questions ---------- */
  ML.startPractice = () => {
    const all = ML.store.read().quiz || {}, answers = all[id] || {}, host = $('#quiz-list');
    host.innerHTML = ML.questions.map((q, i) => `<div class="q" data-q="${i}"><h3>${i + 1}. ${q.q}</h3>
      ${q.options.map((o, j) => `<button type="button" class="opt" data-o="${j}">${o}</button>`).join('')}
      <p class="why" aria-live="polite"></p></div>`).join('');
    function show() {
      $$('.q', host).forEach((el, i) => {
        const q = ML.questions[i], a = answers[i];
        $$('.opt', el).forEach((b, j) => {
          b.classList.toggle('right', a === j && j === q.right);
          b.classList.toggle('wrong', a === j && j !== q.right);
          b.setAttribute('aria-pressed', a === j);
        });
        $('.why', el).innerHTML = a === undefined ? '' : a === q.right ? 'נכון. ' + q.why : 'לא נכון. נסו תשובה אחרת.';
      });
      const right = ML.questions.filter((q, i) => answers[i] === q.right).length;
      $('#quiz-score').textContent = `${right} מתוך ${ML.questions.length} נכונות`;
      ML.store.write({ quiz: Object.assign(ML.store.read().quiz || {}, { [id]: answers }) });
    }
    host.addEventListener('click', e => {
      const b = e.target.closest('.opt');
      if (!b) return;
      answers[b.closest('.q').dataset.q] = +b.dataset.o;
      show();
    });
    $('#quiz-reset').addEventListener('click', () => { Object.keys(answers).forEach(k => delete answers[k]); show(); });
    show();

    /* Cards */
    let deck = ML.cards.map((_, i) => i), open = false;
    const card = $('#card');
    function showCard() {
      const c = ML.cards[deck[0]];
      card.classList.toggle('flip', open && !!c);
      card.innerHTML = !c ? '<span class="front">סיימתם את כל הכרטיסיות</span><span class="back">לחצו כדי להתחיל מחדש.</span>'
        : open ? `<span class="back">${c[1]}</span>` : `<span class="front">${c[0]}</span><span class="back">לחצו כדי לראות את ההגדרה</span>`;
      $('#card-left').textContent = c ? `נשארו ${deck.length} מתוך ${ML.cards.length}` : '';
      $('#card-yes').disabled = $('#card-no').disabled = !c || !open;
    }
    card.addEventListener('click', () => { if (!deck.length) { deck = ML.cards.map((_, i) => i); open = false; } else open = !open; showCard(); });
    $('#card-yes').addEventListener('click', () => { deck.shift(); open = false; showCard(); card.focus(); });
    $('#card-no').addEventListener('click', () => { deck.push(deck.shift()); open = false; showCard(); card.focus(); });
    showCard();
  };

  /* ---------- Progress and navigation ---------- */
  (function progress() {
    const sections = $$('.sec'), links = $$('.toc a');
    const refresh = () => {
      const done = ML.store.doneSections(id);
      links.forEach(a => {
        const on = done.includes(a.hash.slice(1));
        a.classList.toggle('done', on);
        a.setAttribute('aria-label', a.textContent + (on ? ', הושלם' : ''));
      });
      $$('.done-btn').forEach(b => {
        const on = done.includes(b.closest('.sec').id);
        b.setAttribute('aria-pressed', on);
        b.textContent = on ? 'החלק הושלם' : 'סימון החלק כהושלם';
      });
      $('#toc-count').textContent = `${done.length} מתוך ${sections.length} הושלמו`;
    };
    sections.forEach(sec => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ghost done-btn';
      b.addEventListener('click', () => { ML.store.toggleSection(id, sec.id); refresh(); });
      sec.appendChild(b);
    });
    refresh();
    const seen = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) links.forEach(a => a.classList.toggle('now', a.hash.slice(1) === e.target.id));
    }), { rootMargin: '-25% 0px -65% 0px' });
    sections.forEach(s => seen.observe(s));
  })();

  /* ---------- Videos ---------- */
  // Videos load only after a click, so the page stays fast and YouTube gets nothing before that.
  document.querySelectorAll('.video').forEach(figure => {
    const id = figure.dataset.video, button = figure.querySelector('.video-play');
    const title = figure.querySelector('strong').textContent;
    button.setAttribute('aria-label', 'הפעלת הסרטון ' + title);
    button.addEventListener('click', () => {
      // YouTube does not play inside a page that was opened from disk.
      if (location.protocol === 'file:') return window.open('https://www.youtube.com/watch?v=' + id, '_blank', 'noopener');
      const frame = document.createElement('iframe');
      frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1';
      frame.title = title;
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      button.replaceWith(frame);
      frame.focus();
    });
  });
})();
