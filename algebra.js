// algebra.js — a tiny polynomial toolkit for the LCD game.
// Polynomials are arrays of integer coefficients, lowest power first: [-3, 2, 1] is x^2 + 2x - 3.
// Factor "keys" are short strings used to identify a piece: "x+1", "x-2", "2x+3", "x", or a prime like "2".

const Alg = (() => {
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };

  const trim = p => { p = p.slice(); while (p.length > 1 && p[p.length - 1] === 0) p.pop(); return p.length ? p : [0]; };
  const deg = p => { p = trim(p); return p.length === 1 && p[0] === 0 ? -Infinity : p.length - 1; };
  const add = (a, b) => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] || 0) + (b[i] || 0)));
  const scale = (p, k) => trim(p.map(c => c * k));
  const mul = (a, b) => {
    const r = new Array(a.length + b.length - 1).fill(0);
    a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y; }));
    return trim(r);
  };
  const pow = (p, n) => { let r = [1]; for (let i = 0; i < n; i++) r = mul(r, p); return r; };
  const equal = (a, b) => { a = trim(a); b = trim(b); return a.length === b.length && a.every((c, i) => c === b[i]); };

  // ---------- parsing ----------
  // Accepts plain text ("(x+3)(x-1)", "2(x-2)^2") and the LaTeX that MathLive produces.
  function clean(src) {
    return String(src)
      .replace(/\\(left|right|mleft|mright|bigl|bigr|Bigl|Bigr)\b\.?/g, '')
      .replace(/\\(cdot|times|ast)\b/g, '*')
      .replace(/\\(,|;|:|!| |quad|qquad)/g, '')
      .replace(/\\placeholder\{\}/g, '')
      .replace(/[−–—]/g, '-')
      .replace(/[·×]/g, '*')
      .replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/[{\[]/g, '(').replace(/[}\]]/g, ')')
      .replace(/\s+/g, '');
  }

  function tokenize(s) {
    const out = [];
    for (let i = 0; i < s.length;) {
      const c = s[i];
      if (/\d/.test(c)) { let j = i; while (j < s.length && /\d/.test(s[j])) j++; out.push({ t: 'num', v: +s.slice(i, j) }); i = j; }
      else if (c === 'x' || c === 'X') { out.push({ t: 'x' }); i++; }
      else if ('+-*^()'.includes(c)) { out.push({ t: c }); i++; }
      else throw new Error(c === '\\' ? 'unknown command' : 'unexpected "' + c + '"');
    }
    return out;
  }

  // Grammar: expr = term (± term)* ; term = unary (['*'] unary)* ; unary = '-' unary | power ; power = atom ['^' num] ; atom = num | x | ( expr )
  function parse(src) {
    const toks = tokenize(clean(src));
    if (!toks.length) throw new Error('empty');
    let i = 0;
    const peek = () => toks[i] && toks[i].t;
    const eat = t => { if (peek() !== t) throw new Error('expected ' + t); return toks[i++]; };
    function expr() {
      const terms = [term()];
      while (peek() === '+' || peek() === '-') { const op = toks[i++].t; const t = term(); terms.push(op === '-' ? { k: 'neg', a: t } : t); }
      return terms.length === 1 ? terms[0] : { k: 'add', terms };
    }
    function term() {
      const fs = [unary()];
      while (peek() === '*' || peek() === 'num' || peek() === 'x' || peek() === '(') { if (peek() === '*') i++; fs.push(unary()); }
      return fs.length === 1 ? fs[0] : { k: 'mul', fs };
    }
    function unary() { if (peek() === '-') { i++; return { k: 'neg', a: unary() }; } if (peek() === '+') { i++; return unary(); } return power(); }
    function power() {
      const base = atom();
      if (peek() === '^') {
        i++;
        let n;
        if (peek() === '(') { i++; n = eat('num').v; eat(')'); } else n = eat('num').v;
        if (n > 12) throw new Error('exponent too large');
        return { k: 'pow', a: base, n };
      }
      return base;
    }
    function atom() {
      const t = peek();
      if (t === 'num') return { k: 'num', v: toks[i++].v };
      if (t === 'x') { i++; return { k: 'x' }; }
      if (t === '(') { i++; const e = expr(); eat(')'); return { k: 'paren', a: e }; }
      throw new Error('unexpected end');
    }
    const tree = expr();
    if (i < toks.length) throw new Error('extra input');
    return tree;
  }

  function evalPoly(n) {
    switch (n.k) {
      case 'num': return [n.v];
      case 'x': return [0, 1];
      case 'neg': return scale(evalPoly(n.a), -1);
      case 'paren': return evalPoly(n.a);
      case 'add': return n.terms.reduce((s, t) => add(s, evalPoly(t)), [0]);
      case 'mul': return n.fs.reduce((s, f) => mul(s, evalPoly(f)), [1]);
      case 'pow': return pow(evalPoly(n.a), n.n);
    }
  }

  // Split a parsed expression into the factors the student wrote: a constant and a list of polynomials.
  function splitFactors(n) {
    switch (n.k) {
      case 'neg': { const r = splitFactors(n.a); r.c = -r.c; return r; }
      case 'paren': return splitFactors(n.a);
      case 'mul': return n.fs.map(splitFactors).reduce((a, b) => ({ c: a.c * b.c, ps: a.ps.concat(b.ps) }), { c: 1, ps: [] });
      case 'pow': { const r = splitFactors(n.a); const out = { c: Math.pow(r.c, n.n), ps: [] }; for (let k = 0; k < n.n; k++) out.ps.push(...r.ps); return out; }
      default: { const p = evalPoly(n); return deg(p) <= 0 ? { c: p[0], ps: [] } : { c: 1, ps: [p] }; }
    }
  }

  function primes(n) {
    n = Math.abs(n); const out = [];
    for (let d = 2; d * d <= n; d++) while (n % d === 0) { out.push(String(d)); n /= d; }
    if (n > 1) out.push(String(n));
    return out;
  }

  // ---------- keys ----------
  function keyOfLinear(a, b) { // a > 0, gcd(a, b) = 1
    const ax = (a === 1 ? '' : a) + 'x';
    return b === 0 ? ax : ax + (b > 0 ? '+' : '-') + Math.abs(b);
  }
  // Turn a factor key into its polynomial.
  const keyPoly = key => evalPoly(parse(key));
  const isConst = key => /^\d+$/.test(key);
  // Display LaTeX for one factor piece.
  const keyTex = key => (isConst(key) || /^\d*x$/.test(key)) ? key : '(' + key + ')';

  // Expand a list of keys into a polynomial.
  const expand = keys => keys.reduce((p, k) => mul(p, keyPoly(k)), [1]);

  // LaTeX for a polynomial, highest power first.
  function polyTex(p) {
    p = trim(p);
    let s = '';
    for (let i = p.length - 1; i >= 0; i--) {
      const c = p[i]; if (!c) continue;
      const abs = Math.abs(c);
      const mono = i === 0 ? String(abs) : (abs === 1 ? '' : abs) + (i === 1 ? 'x' : 'x^{' + i + '}');
      s += s ? (c < 0 ? '-' : '+') + mono : (c < 0 ? '-' : '') + mono;
    }
    return s || '0';
  }

  // Sort order for keys: constants, then x, then linear factors by their root.
  function keyOrder(a, b) {
    const rank = k => {
      if (isConst(k)) return [0, +k, 0];
      const [c0, c1] = keyPoly(k);
      return [c0 === 0 ? 1 : 2, -c0 / c1, c1];
    };
    const ra = rank(a), rb = rank(b);
    return ra[0] - rb[0] || (ra[0] === 0 ? ra[1] - rb[1] : Math.abs(ra[1]) - Math.abs(rb[1]) || ra[1] - rb[1] || ra[2] - rb[2]);
  }

  // LaTeX for a product of keys with exponents, e.g. 6x(x+1)^2(x-2).
  // With wrap ((key, exponent) → LaTeX), each factor is drawn by wrap, e.g. as a colored tile,
  // and numbers stay separate (2·3 rather than 6) so each keeps its own color.
  function productTex(keys, wrap) {
    if (!keys.length) return '1';
    const counts = {};
    keys.forEach(k => { counts[k] = (counts[k] || 0) + 1; });
    const ks = Object.keys(counts).sort(keyOrder);
    const exp = k => counts[k] > 1 ? '^{' + counts[k] + '}' : '';
    if (wrap) {
      return ks.map((k, i) => (i && isConst(k) && isConst(ks[i - 1]) ? '\\cdot ' : '') + wrap(k, exp(k))).join('');
    }
    let num = 1, s = '';
    ks.forEach(k => {
      if (isConst(k)) { num *= Math.pow(+k, counts[k]); return; }
      s += keyTex(k) + exp(k);
    });
    return (num !== 1 || !s ? num : '') + s;
  }

  // ---------- checking a student's factorization ----------
  // target: polynomial. Returns { ok, keys } or { ok:false, msg (may contain $tex$) }.
  function checkFactorization(input, target) {
    let tree;
    try { tree = parse(input); } catch (e) { return { ok: false, msg: "I couldn't read that. Check your parentheses and signs." }; }
    const got = evalPoly(tree);
    if (!equal(got, target)) return { ok: false, msg: 'Close, but those multiply to $' + polyTex(got) + '$, not $' + polyTex(target) + '$.' };

    const { c, ps } = splitFactors(tree);
    let sign = Math.sign(c) || 1;
    const keys = primes(c);
    for (const p of ps) {
      const d = deg(p);
      if (d >= 2) {
        return ps.length === 1 && Math.abs(c) === 1
          ? { ok: false, msg: 'Write it as a product of factors, like $(x+a)(x+b)$.' }
          : { ok: false, msg: '$' + polyTex(p) + '$ can still be factored.' };
      }
      let [b, a] = p;
      const g = gcd(a, b);
      if (g > 1) return { ok: false, msg: '$' + polyTex(p) + '$ still has a common factor of $' + g + '$.' };
      if (a < 0) { a = -a; b = -b; sign = -sign; }
      keys.push(keyOfLinear(a, b));
    }
    if (sign < 0) return { ok: false, msg: 'That works, but try writing each factor with a positive $x$ term, like $(x-2)$ instead of $(2-x)$.' };
    return { ok: true, keys: keys.sort(keyOrder) };
  }

  return { parse, evalPoly, polyTex, productTex, keyTex, keyPoly, keyOrder, expand, checkFactorization, isConst, mul, add, scale, equal, primes };
})();

if (typeof module !== 'undefined') module.exports = Alg;
