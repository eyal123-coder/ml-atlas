// Conjunctive hypotheses: each feature is a value, '?' (anything) or 'Ø' (nothing).
ML.vs = {
  hypotheses(domains) {
    let all = [[]];
    domains.forEach(d => { all = all.flatMap(h => ['?', ...d].map(v => [...h, v])); });
    return [...all, domains.map(() => 'Ø')];
  },
  instances: domains => domains.reduce((all, d) => all.flatMap(x => d.map(v => [...x, v])), [[]]),
  match: (h, x) => h.every((c, i) => c === '?' || c === x[i]),
  // a is more general than or equal to b
  covers: (a, b) => b[0] === 'Ø' || (a[0] !== 'Ø' && a.every((c, i) => c === '?' || c === b[i])),
  // The version space and its boundaries, after all the examples [x, isPositive].
  solve(domains, examples, all) {
    const space = (all || this.hypotheses(domains)).filter(h => examples.every(([x, pos]) => this.match(h, x) === pos));
    const strict = (a, b) => a !== b && this.covers(a, b);
    return { space, S: space.filter(h => !space.some(o => strict(h, o))), G: space.filter(h => !space.some(o => strict(o, h))) };
  }
};
ML.findS = function (examples, size) {
  let h = Array(size).fill('Ø');
  const steps = [];
  examples.forEach(([x, pos]) => {
    if (pos) h = h.map((c, i) => c === 'Ø' ? x[i] : c === x[i] ? c : '?');
    steps.push([...h]);
  });
  return { h, steps, consistent: examples.every(([x, pos]) => pos || !ML.vs.match(h, x)) };
};

document.body && (function () {
  const { $, $$, svg: S } = ML, VS = ML.vs;
  const text = h => '<' + h.join(', ') + '>', safe = h => '&lt;' + h.join(', ') + '&gt;';

  /* ---------- Lattice ---------- */
  (function lattice() {
    const svg = $('#lattice'), domains = [['sm', 'big'], ['red', 'blue'], ['circ', 'squr']];
    const all = VS.hypotheses(domains), things = VS.instances(domains);
    const level = h => h[0] === 'Ø' ? 4 : 3 - h.filter(c => c === '?').length;
    const order = ['<?, ?, circ>', '<big, ?, ?>', '<?, red, ?>', '<?, blue, ?>', '<sm, ?, ?>', '<?, ?, squr>'];
    const rows = [0, 1, 2, 3, 4].map(l => all.filter(h => level(h) === l));
    rows[1].sort((a, b) => order.indexOf(text(a)) - order.indexOf(text(b)));
    // Put every node near the average of its parents, so that fewer lines cross.
    const pos = new Map();
    rows.forEach((row, l) => {
      if (l > 1) {
        const bary = h => { const up = rows[l - 1].filter(u => VS.covers(u, h)); return up.reduce((s, u) => s + pos.get(u)[0], 0) / up.length; };
        row.sort((a, b) => bary(a) - bary(b));
      }
      row.forEach((h, i) => pos.set(h, [1000 * (i + .5) / row.length, 45 + l * 148]));
    });
    const half = l => l === 2 || l === 3 ? 42 : 20;
    let examples = [];
    const show = () => {
      const { space, S: sSet, G: gSet } = VS.solve(domains, examples, all);
      const inS = new Set(sSet), inG = new Set(gSet), alive = new Set(space);
      svg.textContent = '';
      rows.slice(0, 4).forEach((row, l) => row.forEach(a => rows[l + 1].filter(b => VS.covers(a, b)).forEach(b => {
        const [x1, y1] = pos.get(a), [x2, y2] = pos.get(b);
        S('line', { x1, y1: y1 + half(l), x2, y2: y2 - half(l + 1), class: 'link' + (alive.has(a) && alive.has(b) ? ' on' : '') }, svg);
      })));
      all.forEach(h => {
        const [x, y] = pos.get(h), l = level(h), w = l === 2 ? 78 : l === 3 ? 92 : 150;
        const cls = !alive.has(h) ? 'dead' : inS.has(h) && inG.has(h) ? 'both' : inS.has(h) ? 's' : inG.has(h) ? 'g' : 'mid';
        const g = S('g', { class: 'hyp ' + cls }, svg);
        S('title', { text: text(h) }, g);
        S('rect', { x: x - w / 2, y: y - half(l), width: w, height: 2 * half(l), rx: 3 }, g);
        const lines = half(l) > 20 ? h : [h.join(' ')];
        lines.forEach((t, i) => S('text', { x, y: y + 7 + (i - (lines.length - 1) / 2) * 23, 'text-anchor': 'middle', text: t }, g));
      });
      const share = x => space.filter(h => VS.match(h, x)).length;
      const best = Math.min(...things.map(x => Math.abs(share(x) - space.length / 2)));
      $('#vs-things').innerHTML = things.map((x, i) => {
        const ex = examples.find(e => text(e[0]) === text(x)), yes = share(x), n = space.length;
        const verdict = !n ? '' : yes === n ? 'חיובי בוודאות' : yes === 0 ? 'שלילי בוודאות' : `${yes} מתוך ${n} אומרות חיובי`;
        const ideal = n > 1 && !ex && Math.abs(yes - n / 2) === best && yes && yes < n;
        return `<div class="thing${ideal ? ' ideal' : ''}"><span class="ltr">${x.join(' ')}</span>
          <span class="pm"><button type="button" data-i="${i}" data-p="1" aria-pressed="${!!ex && ex[1]}" aria-label="${x.join(' ')} חיובי">+</button><button type="button" data-i="${i}" data-p="0" aria-pressed="${!!ex && !ex[1]}" aria-label="${x.join(' ')} שלילי">−</button></span>
          <small>${verdict}</small></div>`;
      }).join('');
      $('#vs-count').textContent = space.length;
      $('#vs-say').textContent = !space.length ? 'לא נשארה אף היפותזה. אין כלל AND שמתאים לכל הדוגמאות: או שהמושג מורכב יותר, או שיש רעש.'
        : space.length === 1 && examples.length ? `התכנסות: S ו-G שווים, והמושג הוא ${text(sSet[0])}.`
          : examples.length ? 'כל היפותזה שנמצאת בין S ל-G מתאימה לכל הדוגמאות.' : 'עוד אין דוגמאות, ולכן כל 28 ההיפותזות אפשריות.';
    };
    $('#vs-things').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const x = things[b.dataset.i], p = b.dataset.p === '1', old = examples.find(v => text(v[0]) === text(x));
      examples = examples.filter(v => v !== old);
      if (!old || old[1] !== p) examples.push([x, p]);
      show();
      $(`#vs-things [data-i="${b.dataset.i}"][data-p="${b.dataset.p}"]`).focus();
    });
    $('#vs-slide').addEventListener('click', () => { examples = [[['big', 'red', 'squr'], true], [['sm', 'blue', 'circ'], false]]; show(); });
    $('#vs-reset').addEventListener('click', () => { examples = []; show(); });
    $('#vs-slide').click();
  })();

  /* ---------- Candidate Elimination, step by step ---------- */
  (function trace() {
    const domains = [['small', 'medium', 'big'], ['red', 'blue', 'green'], ['circle', 'square', 'triangle']];
    const sets = {
      slides: ['big red circle +', 'small red triangle -', 'small red circle +', 'big blue circle -'],
      open: ['big red circle +', 'small blue triangle -', 'small red circle +', 'medium green square -'],
      fail: ['big red circle +', 'small red triangle -', 'small red circle +', 'big blue circle -', 'small green circle +'],
      negfirst: ['small red square -', 'big blue circle -', 'big red circle +', 'small red circle +']
    };
    let list, at;
    const parse = t => { const w = t.split(' '); return [w.slice(0, 3), w[3] === '+']; };
    const set = hs => hs.length ? hs.map(h => `<li class="ltr">${safe(h)}</li>`).join('') : '<li>ריקה</li>';
    function why() {
      if (!at) return 'מתחילים: S מכילה את ההיפותזה הספציפית ביותר, ו-G את הכללית ביותר.';
      const [x, pos] = list[at - 1], before = VS.solve(domains, list.slice(0, at - 1)), after = VS.solve(domains, list.slice(0, at));
      if (!after.space.length) return 'הדוגמה סותרת את כל מה שנשאר. השפה של כללי AND לא מספיקה כדי לתאר את המושג.';
      const gone = before.G.filter(g => VS.match(g, x) !== pos).length;
      const tail = after.space.length === 1 ? ' S ו-G נפגשו, ונשארה היפותזה אחת.' : '';
      if (pos) return (VS.match(before.S[0], x) ? 'S כבר מתאימה לדוגמה ולא משתנה.' : 'דוגמה חיובית: מכלילים את S רק במידה הדרושה.') + (gone ? ' היפותזות ב-G שלא מתאימות לדוגמה נמחקות.' : '') + tail;
      return (gone ? 'דוגמה שלילית: מצמצמים את ההיפותזות ב-G שמתאימות לה, ומשאירים רק כאלה שעדיין כלליות יותר מ-S.' : 'G כבר דוחה את הדוגמה, ולכן שום דבר לא משתנה.') + tail;
    }
    function show() {
      const { space, S: s, G: g } = VS.solve(domains, list.slice(0, at));
      $('#ce-list').innerHTML = list.map(([x, p], i) => `<li class="${i < at ? '' : 'wait'}${i === at - 1 ? ' cur' : ''}"><span class="ltr">${safe(x)}</span> ${p ? 'חיובי' : 'שלילי'}</li>`).join('');
      $('#ce-s').innerHTML = set(s); $('#ce-g').innerHTML = set(g);
      $('#ce-n').textContent = space.length;
      $('#ce-say').textContent = why();
      $('#ce-prev').disabled = !at; $('#ce-next').disabled = at === list.length;
    }
    $('#ce-set').addEventListener('change', e => { list = sets[e.target.value].map(parse); at = 0; show(); });
    $('#ce-next').addEventListener('click', () => { at++; show(); });
    $('#ce-prev').addEventListener('click', () => { at--; show(); });
    list = sets.slides.map(parse); at = 0; show();
  })();
})();
