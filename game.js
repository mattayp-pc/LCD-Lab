// game.js — rendering, dragging and rules for LCD Lab. Level data is in levels.js; algebra in algebra.js.
{
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---------- colors and shapes ----------
  // Group colors follow your original order: shape A and (x+1) share a color, B and (x-1), and so on.
  const PALETTE = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#8e5cf6', '#fb8500', '#0b4f6c', '#9aa0aa', '#c08497', '#90be6d', '#f4a261', '#4361ee'];
  const FACTOR_ORDER = ['x+1', 'x-1', 'x+2', 'x-2', 'x+3', 'x-3', 'x', '2', '3', '5', 'x+4', 'x-4'];
  function colorOf(key) {
    let i = SHAPES.indexOf(key);
    if (i < 0) i = FACTOR_ORDER.indexOf(key);
    if (i < 0) i = [...key].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) >>> 0;
    return PALETTE[i % PALETTE.length];
  }
  function inkOn(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b > .3 ? '#14161c' : '#ffffff';
  }
  const SHAPE_SVG = {
    A: '<circle class="s" cx="24" cy="24" r="21"/>',
    B: '<rect class="s" x="4" y="4" width="40" height="40" rx="8"/>',
    C: '<path class="s" d="M24 3 45 42H3z" stroke-linejoin="round"/>',
    D: '<path class="s" d="M24 2 46 24 24 46 2 24z" stroke-linejoin="round"/>',
    E: '<path class="s" d="M24 2l19 11v22L24 46 5 35V13z" stroke-linejoin="round"/>',
  };
  const shapeSvg = key => `<svg viewBox="0 0 48 48" fill="${colorOf(key)}" aria-hidden="true">${SHAPE_SVG[key]}</svg>`;
  const SHAPE_NAME = { A: 'circle', B: 'square', C: 'triangle', D: 'diamond', E: 'hexagon' };
  const isShape = key => SHAPES.includes(key);

  // ---------- math rendering ----------
  function tex(latex, display) {
    if (window.katex) {
      try {
        return katex.renderToString(latex, {
          throwOnError: false, displayMode: !!display, strict: 'ignore',
          // Allow only the two commands our own tile markup uses (see tile() below).
          trust: ctx => ctx.command === '\\htmlClass' || ctx.command === '\\htmlStyle',
        });
      } catch (e) { /* fall through */ }
    }
    return esc(latex.replace(/\^\{?(\d+)\}?/g, '^$1').replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)'));
  }
  // Messages may hold $...$ math.
  const richText = s => s.split('$').map((part, i) => i % 2 ? tex(part) : esc(part)).join('');

  // ---------- state ----------
  let S = { level: 0, boxes: [], cleared: false };
  let done = new Set();
  let uid = 1;
  let selectedKey = null;
  let fresh = new Set(); // ids that just appeared, for the pop animation
  let factorTarget = null;
  let attempts = 0;

  const L = () => LEVELS[S.level];
  const stage = () => STAGES[L().stage];

  function save() {
    try { localStorage.setItem('lcdlab', JSON.stringify({ level: S.level, done: [...done] })); } catch (e) { /* storage unavailable */ }
  }
  function load() {
    try { return JSON.parse(localStorage.getItem('lcdlab')) || {}; } catch (e) { return {}; }
  }

  function loadLevel(n) {
    S.level = Math.max(0, Math.min(LEVELS.length - 1, n | 0));
    S.cleared = false;
    selectedKey = null;
    S.boxes = L().boxes.map(b => b.map(it => typeof it === 'string'
      ? { id: uid++, key: it, locked: true }
      : { id: uid++, poly: it.p, locked: true }));
    fresh = new Set();
    try { history.replaceState(null, '', '#level-' + (S.level + 1)); } catch (e) { /* sandboxed */ }
    save();
    render();
  }

  // ---------- counting ----------
  const keysIn = (box, onlyLocked) => box.filter(it => it.key && (!onlyLocked || it.locked)).map(it => it.key);
  function countOf(keys) { const c = {}; keys.forEach(k => { c[k] = (c[k] || 0) + 1; }); return c; }
  // The LCD: for each piece type, the most that any single box starts with.
  function lcdCounts() {
    const need = {};
    S.boxes.forEach(b => Object.entries(countOf(keysIn(b, true))).forEach(([k, n]) => { need[k] = Math.max(need[k] || 0, n); }));
    return need;
  }
  const expandCounts = c => Object.entries(c).flatMap(([k, n]) => Array(n).fill(k));
  const sortKeys = keys => keys.slice().sort((a, b) => isShape(a) || isShape(b) ? a.localeCompare(b) : Alg.keyOrder(a, b));
  function missingFor(box, need) {
    const have = countOf(keysIn(box, true));
    return sortKeys(Object.entries(need).flatMap(([k, n]) => Array(Math.max(0, n - (have[k] || 0))).fill(k)));
  }
  const hasPolys = () => S.boxes.some(b => b.some(it => it.poly));

  function trayKeys() {
    const set = new Set(L().tray);
    S.boxes.forEach(b => keysIn(b, true).forEach(k => set.add(k)));
    return sortKeys([...set]);
  }

  // ---------- rendering ----------
  function chipHtml(key, attrs = '', cls = '') {
    if (isShape(key)) return `<div class="chip shape ${cls}" data-key="${esc(key)}" ${attrs} aria-label="${SHAPE_NAME[key]}">${shapeSvg(key)}</div>`;
    const c = colorOf(key);
    return `<div class="chip ${cls}" data-key="${esc(key)}" style="--c:${c};--t:${inkOn(c)}" ${attrs} aria-label="${esc(Alg.keyTex(key))}">${tex(Alg.keyTex(key))}</div>`;
  }

  function productHtml(keys) {
    if (!keys.length) return '';
    if (isShape(keys[0])) {
      const c = countOf(keys);
      return `<span class="minis">${sortKeys(Object.keys(c)).map(k => `<span>${shapeSvg(k)}${c[k] > 1 ? `<sup>${c[k]}</sup>` : ''}</span>`).join('')}</span>`;
    }
    return tex(Alg.productTex(keys));
  }

  function boxFoot(box, i, need) {
    const polys = box.filter(it => it.poly);
    const keys = keysIn(box);
    if (S.cleared) {
      const miss = missingFor(box, need);
      if (L().stage === 0) return `<span class="mult">${miss.length ? 'Added ' + productHtml(miss) : 'Nothing needed'}</span>`;
      return miss.length
        ? `<span class="mult">× ${isShape(miss[0]) ? productHtml(miss) : tex(tileProduct(miss))}</span>`
        : `<span class="mult">Already the LCD</span>`;
    }
    if (!keys.length && !polys.length) return '<span>Empty</span>';
    const parts = polys.map(it => '(' + Alg.polyTex(Alg.expand(it.poly)) + ')');
    if (keys.length && !isShape(keys[0])) return tex(parts.join('') + (keys.length ? Alg.productTex(keys).replace(/^1$/, '') : ''));
    return productHtml(keys) || tex(parts.join(''));
  }

  function denomTex(boxDef) {
    const keys = boxDef.flatMap(it => typeof it === 'string' ? [it] : it.p);
    return Alg.polyTex(Alg.expand(keys));
  }

  function sumTex() {
    return L().fracs.map((f, i) => (i ? (f.op === '-' ? ' - ' : ' + ') : '') + `\\dfrac{${f.num}}{${denomTex(L().boxes[i])}}`).join('');
  }

  function render() {
    const lv = L(), need = lcdCounts();
    $('#lvlName').textContent = `Level ${S.level + 1} of ${LEVELS.length}`;
    $('#stageName').textContent = stage().name;
    $('#progress').innerHTML = LEVELS.map((l, i) => `<button data-level="${i}" class="${i && l.stage !== LEVELS[i - 1].stage ? 'gap ' : ''}${done.has(i) ? 'done ' : ''}${i === S.level ? 'now' : ''}" data-tip="Level ${i + 1} · ${esc(STAGES[l.stage].name)}" aria-label="Go to level ${i + 1}${done.has(i) ? ', complete' : ''}"${i === S.level ? ' aria-current="step"' : ''}></button>`).join('');
    $('#goalText').textContent = stage().goal;

    const sum = $('#sum');
    sum.hidden = !lv.fracs;
    if (lv.fracs) sum.innerHTML = tex(sumTex(), true);

    $('#boxes').innerHTML = S.boxes.map((box, i) => {
      const head = lv.fracs
        ? `<span>Denominator ${i + 1}</span>`
        : `<span>Box ${i + 1}</span>`;
      const items = box.map(it => {
        const pop = fresh.has(it.id) ? ' pop' : '';
        if (it.poly) return `<button class="poly${pop}" data-id="${it.id}" data-box="${i}" aria-label="Factor ${esc(Alg.polyTex(Alg.expand(it.poly)))}">${tex(Alg.polyTex(Alg.expand(it.poly)))}<small>Tap to factor</small></button>`;
        if (it.locked) return chipHtml(it.key, `data-id="${it.id}"`, pop.trim());
        return chipHtml(it.key, `data-id="${it.id}" data-box="${i}" data-drag tabindex="0" role="button" title="Tap to remove"`, 'mine' + pop);
      }).join('');
      return `<div class="box${S.cleared ? ' won' : ''}${selectedKey ? ' armed' : ''}" data-box="${i}" tabindex="${selectedKey ? 0 : -1}">
        <div class="boxhead">${head}</div>
        <div class="drop">${items}</div>
        <div class="boxfoot">${boxFoot(box, i, need)}</div>
      </div>`;
    }).join('');

    $('.tray').hidden = S.cleared;
    const tk = trayKeys();
    $('#tray').innerHTML = tk.length
      ? tk.map(k => chipHtml(k, `data-drag data-tray tabindex="0" role="button" aria-pressed="${selectedKey === k}"`, selectedKey === k ? 'selected' : '')).join('')
      : '<span class="empty">Factor a polynomial to unlock its pieces.</span>';

    renderStatus(need);
    renderClear(need);
    fresh = new Set();
  }

  function setStatus(html, warn) {
    const el = $('#status');
    el.innerHTML = html;
    el.className = 'status' + (warn ? ' warn' : '');
  }

  function renderStatus(need) {
    if (S.cleared) return setStatus('');
    if (hasPolys()) return setStatus('Tap a polynomial to factor it.');
    const counts = S.boxes.map(b => countOf(keysIn(b)));
    for (let i = 0; i < counts.length; i++) {
      for (const [k, n] of Object.entries(counts[i])) {
        if (n > (need[k] || 0)) return setStatus(`Box ${i + 1} has more ${chipHtml(k)} than it needs.`, true);
      }
    }
    const added = S.boxes.some(b => b.some(it => !it.locked));
    setStatus(added ? 'Keep going. Every box needs the same pieces.' : 'Drag pieces from the tray into the boxes, or tap a piece and then a box.');
  }

  function renderClear(need) {
    const el = $('#clear');
    el.hidden = !S.cleared;
    if (!S.cleared) return;
    const lcd = sortKeys(expandCounts(need));
    const last = S.level === LEVELS.length - 1;
    let body;
    if (L().stage === 0) {
      body = `<p>Every box now holds the smallest matching set: ${productHtml(lcd)}</p>`;
    } else {
      body = `<p>The least common denominator is</p><div class="work">${tex(tileProduct(lcd), true)}</div>`;
    }
    if (L().fracs) body += `<div class="work">${rewriteTex(need, lcd)}</div>`;
    else if (L().stage > 0) body += `<p>Under each box is what it was missing. That's what you'd multiply its fraction by.</p>`;
    el.innerHTML = `<h2>${last ? 'All levels complete!' : 'Level cleared!'}</h2>${body}
      <div class="row">${last ? '<button id="btnAgain">Play again</button>' : '<button id="btnNext" class="primary">Next level →</button>'}</div>`;
  }

  // A factor drawn as a small tile in its own color, so it can be followed through the working.
  // tileWith draws any content in a factor's color (used for an expanded square like (x²+2x+1)).
  const tileWith = (key, content) => {
    const c = colorOf(key);
    // An HTML span inside the math, styled by .ktile in style.css to match the draggable pieces.
    // The transparent \colorbox only adds padding that KaTeX counts, so tiles don't overlap fraction bars.
    return `\\htmlStyle{--c:${c};--t:${inkOn(c)}}{\\htmlClass{ktile}{\\colorbox{transparent}{$${content}$}}}`;
  };
  const tile = (key, exp = '') => tileWith(key, Alg.keyTex(key) + exp);
  const tileProduct = keys => Alg.productTex(keys, tile);

  // The full worked addition, as numbered steps:
  // given → factored → multiply by what's missing → one fraction → distribute → combine like terms.
  function rewriteTex(need, lcd) {
    const den = tileProduct(lcd);
    const fr = L().fracs;
    const pieces = fr.map((f, i) => {
      const miss = missingFor(S.boxes[i], need);
      const ownDen = tileProduct(sortKeys(keysIn(S.boxes[i], true))); // this fraction's own factored denominator
      const sign = i && f.op === '-' ? -1 : 1;
      const poly = Alg.scale(Alg.mul(Alg.evalPoly(Alg.parse(f.num)), Alg.expand(miss)), sign);
      // Numerator as "original numerator × colored missing factors", e.g. 2(x-1) or 5·3.
      let numTex, expandedTex = null, expandLabel = '';
      if (!miss.length) numTex = f.num;
      else {
        const n = f.num === '1' ? '' : /[+-]/.test(f.num) ? `(${f.num})` : f.num;
        const join = (rest, startsWithNumber) => n + (n && /^\d/.test(n) && startsWithNumber ? '\\cdot ' : '') + rest;
        numTex = join(tileProduct(miss), Alg.isConst(sortKeys(miss)[0]));
        // Two or more binomials (like (x+1)²) get multiplied out in their own step before distributing.
        const consts = miss.filter(Alg.isConst), bins = sortKeys(miss.filter(k => !Alg.isConst(k)));
        if (bins.length >= 2) {
          const inner = '(' + Alg.polyTex(Alg.expand(bins)) + ')';
          const same = bins.every(k => k === bins[0]);
          expandedTex = join((consts.length ? tileProduct(consts) : '') + (same ? tileWith(bins[0], inner) : inner), consts.length > 0);
          expandLabel = same ? `$${Alg.keyTex(bins[0])}^{${bins.length}}$` : '';
        }
      }
      const factored = `\\dfrac{${f.num}}{${ownDen}}`;
      // e.g. 2/(x+1) · (x-1)/(x-1); a fraction already over the LCD is left as it is.
      const times = miss.length ? `${factored} \\cdot \\dfrac{${tileProduct(miss)}}{${tileProduct(miss)}}` : factored;
      return { numTex, expandedTex, expandLabel, poly, factored, times };
    });
    const op = i => i ? (fr[i].op === '-' ? ' - ' : ' + ') : '';
    const frac = n => `\\dfrac{${n}}{${den}}`;

    const lines = [];
    // These steps are lists of terms, so a long line can wrap between fractions.
    lines.push(['Given', sumTex()]);
    lines.push(['Factor the denominators', pieces.map((p, i) => (i ? '{}' + op(i) : '= ') + p.factored)]);
    lines.push(['Multiply each fraction by what its denominator was missing from the LCD',
      pieces.map((p, i) => (i ? '{}' + op(i) : '= ') + p.times)]);
    lines.push(['Combine as one fraction', '= ' + frac(pieces.map((p, i) => op(i) + p.numTex).join(''))]);

    // Multiply out squared factors (or two binomials) before distributing, e.g. 2(x+1)² → 2(x²+2x+1).
    const toExpand = pieces.filter(p => p.expandedTex);
    if (toExpand.length) {
      const labels = [...new Set(toExpand.map(p => p.expandLabel))];
      const label = labels.every(Boolean) ? `Expand ${labels.join(' and ')}` : 'Multiply out the binomials';
      lines.push([label, '= ' + frac(pieces.map((p, i) => op(i) + (p.expandedTex || p.numTex)).join(''))]);
    }

    // Distribute: expand each numerator on its own, keeping the terms apart.
    const distributed = pieces.map((p, i) => {
      const t = Alg.polyTex(p.poly);
      return i === 0 ? t : t.startsWith('-') ? ' ' + t : ' + ' + t;
    }).join('');
    // Combine like terms.
    const total = pieces.reduce((s, p) => Alg.add(s, p.poly), [0]);
    const combined = Alg.polyTex(total);

    const steps = [['Distribute', distributed], ['Combine like terms', combined]];
    let prev = '';
    steps.forEach(([label, t]) => {
      if (t === prev) return; // nothing changed in this step
      lines.push([label, '= ' + frac(t)]);
      prev = t;
    });
    const math = t => Array.isArray(t) ? `<div class="terms">${t.map(c => tex(c, true)).join('')}</div>` : tex(t, true);
    return lines.map(([label, t], i) => `<div class="step"><em><b>${i + 1}</b><span>${richText(label)}</span></em>${math(t)}</div>`).join('');
  }

  // ---------- rules ----------
  function evaluate() {
    if (hasPolys()) return render();
    const need = lcdCounts();
    const target = JSON.stringify(sortKeys(expandCounts(need)));
    const ok = S.boxes.every(b => JSON.stringify(sortKeys(keysIn(b))) === target);
    if (ok && !S.cleared) {
      S.cleared = true;
      selectedKey = null;
      done.add(S.level);
      save();
      confetti();
    }
    render();
    if (S.cleared) $('#clear').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function addPiece(boxIndex, key) {
    if (S.cleared) return;
    const it = { id: uid++, key, locked: false };
    S.boxes[boxIndex].push(it);
    fresh.add(it.id);
    evaluate();
  }
  function removePiece(id) {
    S.boxes.forEach(b => { const i = b.findIndex(it => it.id === id && !it.locked); if (i >= 0) b.splice(i, 1); });
    evaluate();
  }
  function movePiece(id, toBox) {
    let moved;
    S.boxes.forEach(b => { const i = b.findIndex(it => it.id === id && !it.locked); if (i >= 0) moved = b.splice(i, 1)[0]; });
    if (moved) { S.boxes[toBox].push(moved); fresh.add(moved.id); }
    evaluate();
  }

  // ---------- dragging (Pointer Events: mouse, touch and pen) ----------
  // While dragging, the piece floats this many pixels above the pointer, and drops where it is drawn.
  // That shortens the drag up to the boxes, and on touch screens keeps the piece visible above the finger.
  const DRAG_LIFT = { mouse: 50, touch: 60 };
  let drag = null;
  let lastTap = { x: -99, y: -99, t: 0 }; // a tap on a piece also fires a click on its box; ignore that click
  document.addEventListener('pointerdown', e => {
    if (S.cleared || e.button > 0) return;
    const chip = e.target.closest('.chip[data-drag]');
    if (!chip) return;
    e.preventDefault();
    const r = chip.getBoundingClientRect();
    drag = { chip, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false, over: null,
      lift: e.pointerType === "mouse" ? DRAG_LIFT.mouse : DRAG_LIFT.touch };
  });

  window.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      drag.moved = true;
      drag.ghost = drag.chip.cloneNode(true);
      drag.ghost.classList.add('ghost');
      drag.ghost.classList.remove('selected', 'pop');
      document.body.appendChild(drag.ghost);
      if (!drag.chip.hasAttribute('data-tray')) drag.chip.classList.add('lifting');
    }
    // Scale inside the same transform, after translating, so the 10% enlargement never shifts the position.
    drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy - drag.lift}px) scale(1.1)`;
    const under = document.elementFromPoint(e.clientX, e.clientY - drag.lift); // where the piece is drawn
    const box = under && under.closest('.box');
    if (box !== drag.over) {
      if (drag.over) drag.over.classList.remove('over');
      if (box) box.classList.add('over');
      drag.over = box;
    }
  });

  window.addEventListener('pointerup', e => {
    if (!drag) return;
    const d = drag; drag = null;
    lastTap = { x: e.clientX, y: e.clientY, t: Date.now() };
    const fromTray = d.chip.hasAttribute('data-tray');
    const key = d.chip.dataset.key, id = +d.chip.dataset.id;
    if (d.ghost) d.ghost.remove();
    if (d.over) d.over.classList.remove('over');
    if (!d.moved) {
      // A tap: select a tray piece, or take back a placed piece.
      if (fromTray) { selectedKey = selectedKey === key ? null : key; render(); }
      else removePiece(id);
      return;
    }
    const to = d.over ? +d.over.dataset.box : -1;
    if (fromTray) { if (to >= 0) addPiece(to, key); else render(); }
    else if (to < 0) removePiece(id);
    else if (to !== +d.chip.dataset.box) movePiece(id, to);
    else render();
  });
  window.addEventListener('pointercancel', () => {
    if (!drag) return;
    if (drag.ghost) drag.ghost.remove();
    if (drag.over) drag.over.classList.remove('over');
    drag = null;
    render();
  });

  // Clicks: boxes (tap-to-place), polynomials, buttons.
  document.addEventListener('click', e => {
    const tab = e.target.closest('#progress [data-level]');
    if (tab) return loadLevel(+tab.dataset.level);
    const poly = e.target.closest('.poly');
    if (poly && !S.cleared) return openFactor(+poly.dataset.id);
    const box = e.target.closest('.box');
    const echo = Date.now() - lastTap.t < 800 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 12;
    if (box && selectedKey && !e.target.closest('.chip') && !echo) return addPiece(+box.dataset.box, selectedKey);
    if (e.target.closest('#btnNext')) return loadLevel(S.level + 1);
    if (e.target.closest('#btnAgain')) { done = new Set(); return loadLevel(0); }
  });

  // Keyboard: Enter/Space on a tray piece selects it, on a box places it, on a placed piece removes it.
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeModals(); if (selectedKey) { selectedKey = null; render(); } return; }
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Delete' && e.key !== 'Backspace') return;
    const el = document.activeElement;
    if (!el || el.closest('.modal')) return;
    if (el.matches('.chip[data-tray]') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      const k = el.dataset.key;
      selectedKey = selectedKey === k ? null : k;
      render();
      const first = $('.box'); if (selectedKey && first) first.focus();
    } else if (el.matches('.box') && selectedKey && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      const i = +el.dataset.box;
      addPiece(i, selectedKey);
      const again = document.querySelector(`.box[data-box="${i}"]`); if (again) again.focus();
    } else if (el.matches('.chip.mine')) {
      e.preventDefault();
      removePiece(+el.dataset.id);
    }
  });

  // ---------- factoring ----------
  function mathInput() { return $('#mf'); }
  // A brand-new answer box for each polynomial. Reusing one MathLive field after its popup was
  // closed (e.g. by pressing Enter) can leave it believing it still has focus, so it ignores focus().
  function freshInput() {
    const old = mathInput();
    let el;
    if (customElements.get('math-field')) {
      el = document.createElement('math-field');
    } else {
      // MathLive didn't load (offline, blocked): fall back to a plain text box.
      el = document.createElement('input');
      el.className = 'mf-fallback'; el.autocomplete = 'off'; el.spellcheck = false;
      el.placeholder = 'e.g. (x+3)(x-1)';
      el.addEventListener('keydown', e => { if (e.key === 'Enter') checkFactor(); });
    }
    el.id = 'mf';
    el.setAttribute('aria-label', 'Your factored answer');
    old.replaceWith(el);
    return el;
  }

  function openFactor(id) {
    const box = S.boxes.findIndex(b => b.some(it => it.id === id));
    if (box < 0) return;
    const it = S.boxes[box].find(x => x.id === id);
    factorTarget = { id, box, poly: Alg.expand(it.poly) };
    attempts = 0;
    $('#fTarget').innerHTML = tex(Alg.polyTex(factorTarget.poly));
    const msg = $('#fMsg'); msg.textContent = ''; msg.className = 'msg';
    // Let go of the polynomial button so keystrokes can't land on it behind the popup.
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    showModal('#factorModal');
    freshInput();
    focusField();
  }

  // Put the cursor in the answer box. Some browsers (and pages inside frames, like the p5 editor)
  // ignore the first focus() right after a click, so keep trying briefly until it takes.
  function focusField() {
    let tries = 0;
    const attempt = () => {
      if ($('#factorModal').hidden) return;
      const mf = mathInput();
      if (document.activeElement === mf) return;
      mf.focus();
      if (++tries < 10) setTimeout(attempt, 60);
    };
    requestAnimationFrame(attempt);
  }

  function hintFor(poly) {
    const [c, b, a] = poly;
    const g = poly.reduce((x, y) => { x = Math.abs(x); y = Math.abs(y); while (y) [x, y] = [y, x % y]; return x; }, 0);
    if (g > 1) return `Hint: start by pulling out the common factor $${g}$.`;
    if (c === 0) return 'Hint: every term has an $x$. Pull it out first.';
    if (poly.length === 3 && a === 1 && b === 0) return `Hint: this is a difference of squares, $a^2-b^2=(a+b)(a-b)$.`;
    if (poly.length === 3 && a === 1) return `Hint: find two numbers that multiply to $${c}$ and add to $${b}$.`;
    return '';
  }

  function checkFactor() {
    if (!factorTarget) return;
    const mf = mathInput();
    const value = mf.value || '';
    const msg = $('#fMsg');
    if (!value.trim()) { msg.className = 'msg hint'; msg.textContent = 'Type the factors, like (x+3)(x-1).'; return; }
    const res = Alg.checkFactorization(value, factorTarget.poly);
    if (!res.ok) {
      attempts++;
      const hint = attempts >= 2 ? hintFor(factorTarget.poly) : '';
      msg.className = 'msg bad';
      msg.innerHTML = richText(res.msg) + (hint ? '<br><span class="hint">' + richText(hint) + '</span>' : '');
      mf.focus();
      return;
    }
    // Correct: the polynomial splits into its factor pieces.
    const b = S.boxes[factorTarget.box];
    const at = b.findIndex(it => it.id === factorTarget.id);
    const pieces = res.keys.map(key => ({ id: uid++, key, locked: true }));
    pieces.forEach(p => fresh.add(p.id));
    b.splice(at, 1, ...pieces);
    factorTarget = null;
    closeModals();
    evaluate();
  }
  $('#fCheck').addEventListener('click', checkFactor);
  // A click anywhere on the popup that isn't a button puts the cursor back in the answer box.
  $('#factorModal .sheet').addEventListener('click', e => {
    if (!e.target.closest('button, math-field, input')) mathInput().focus();
  });
  // MathLive fires keydown events that bubble from the field.
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target && e.target.id === 'mf') { e.preventDefault(); checkFactor(); }
  }, true);

  // ---------- modals ----------
  function showModal(sel) { closeModals(); $(sel).hidden = false; }
  function closeModals() {
    // Release the answer box before hiding it, so MathLive doesn't think it still has focus.
    const mf = mathInput();
    if (mf && document.activeElement === mf) mf.blur();
    document.querySelectorAll('.modal').forEach(m => { m.hidden = true; });
    if (window.mathVirtualKeyboard) try { window.mathVirtualKeyboard.hide(); } catch (e) { /* ignore */ }
  }
  document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => {
    if (e.target === m || e.target.closest('[data-close]')) closeModals();
  }));
  $('#btnHelp').addEventListener('click', () => showModal('#helpModal'));

  // ---------- light / dark ----------
  // With no choice saved, the page follows the device setting. The button saves an explicit choice.
  const SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.2 5.6l1.4-1.4 2.8 2.8-1.4 1.4zM15.6 17l1.4-1.4 2.8 2.8-1.4 1.4zM4.2 18.4l2.8-2.8 1.4 1.4-2.8 2.8zM15.6 7l2.8-2.8 1.4 1.4L17 8.4z"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24"><path d="M14.5 2.5a9.5 9.5 0 1 0 7 15.9A8 8 0 0 1 14.5 2.5z"/></svg>';
  const isDark = () => {
    const t = document.documentElement.dataset.theme;
    return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  };
  function showThemeButton() {
    const b = $('#btnTheme'), dark = isDark();
    b.innerHTML = dark ? SUN : MOON;
    const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
    b.title = label; b.setAttribute('aria-label', label);
  }
  $('#btnTheme').addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('lcdlab-theme', next); } catch (e) { /* storage unavailable */ }
    showThemeButton();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', showThemeButton);
  showThemeButton();
  $('#btnReset').addEventListener('click', () => loadLevel(S.level));
  $('#btnLevels').addEventListener('click', () => {
    $('#levelGrid').innerHTML = STAGES.map((st, si) => `<h3>${esc(st.name)}</h3><div class="lv">${
      LEVELS.map((l, i) => l.stage === si ? `<button data-level="${i}" class="${done.has(i) ? 'done' : ''} ${i === S.level ? 'now' : ''}" aria-label="Level ${i + 1}${done.has(i) ? ', complete' : ''}">${i + 1}</button>` : '').join('')
    }</div>`).join('');
    showModal('#levelsModal');
  });
  $('#levelGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-level]');
    if (b) { closeModals(); loadLevel(+b.dataset.level); }
  });

  // ---------- celebration ----------
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < 70; i++) {
      const p = document.createElement('i');
      p.className = 'confetti';
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = PALETTE[i % 6];
      p.style.setProperty('--x', (Math.random() * 200 - 100) + 'px');
      p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      p.style.setProperty('--d', (1.2 + Math.random() * 1.2) + 's');
      p.style.animationDelay = Math.random() * .25 + 's';
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 3000);
    }
  }

  // ---------- start ----------
  const levelFromHash = () => { const m = /^#level-(\d+)$/.exec(location.hash); return m ? +m[1] - 1 : null; };
  window.addEventListener('hashchange', () => { const n = levelFromHash(); if (n !== null && n !== S.level) loadLevel(n); });

  if (window.MathfieldElement) {
    try { MathfieldElement.soundsDirectory = null; } catch (e) { /* older versions */ }
  }

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ S, done: [...done] }));

  function start(data) {
    // If a script file is missing or misnamed, say so on the page instead of failing silently.
    const missing = [['levels.js', typeof LEVELS], ['algebra.js', typeof Alg]].filter(([, t]) => t === 'undefined').map(([f]) => f);
    if (missing.length) {
      $('#goalText').textContent = `Couldn't load ${missing.join(' and ')}. Check that the file is named exactly that and sits next to index.html.`;
      return;
    }
    const saved = load();
    const firstVisit = saved.level === undefined && levelFromHash() === null;
    done = new Set((data && data.done) || saved.done || []);
    if (data && data.S && data.S.boxes) {
      S = data.S;
      uid = 1 + Math.max(0, ...S.boxes.flat().map(it => it.id));
      render();
    } else {
      const h = levelFromHash();
      loadLevel(h !== null ? h : (saved.level || 0));
    }
    if (firstVisit && !(data && data.S)) showModal('#helpModal');
  }
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
