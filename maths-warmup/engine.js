// Makes the number chains. No page code in here, so tests can run it in Node.
(function (root) {
  'use strict';
  // steps = how many instructions after "Start with", beat = seconds each one is on screen, cap = biggest running total
  const ROUNDS = [
    { steps: [4, 5], beat: 3, cap: 100 },
    { steps: [6, 7], beat: 2.2, cap: 144 },
    { steps: [8, 10], beat: 1.5, cap: 200 }
  ];
  const between = (a, b, rnd) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

  // Within the 12 times table, or a sum that is easy for another reason.
  function easyTimes(a, n) {
    if (a <= 12 && n <= 12) return true;
    if (n === 2) return a <= 25 || (a <= 50 && (a % 10 <= 4 || a % 5 === 0));
    if (n === 10) return a <= 20;
    return a % 10 === 0 && n <= 10;                       // 20 x 4, 30 x 3
  }
  function easyDivide(a, n) {
    if (a % n) return false;
    const q = a / n;
    if (q < 2) return false;
    if (n === 2) return a <= 40 || a % 10 === 0 || Math.floor(a / 10) % 2 === 0;
    if (q <= 12) return true;
    return a % 10 === 0 && (n === 10 || (a / 10) % n === 0); // 120 / 3
  }

  const apply = (v, s) => s.op === '+' ? v + s.n : s.op === '-' ? v - s.n : s.op === '*' ? v * s.n : s.op === '/' ? v / s.n : v * v;
  function say(s) {
    if (s.op === 'sq') return 'Square it';
    if (s.op === '+') return 'Add ' + s.n;
    if (s.op === '-') return 'Subtract ' + s.n;
    if (s.op === '*') return s.n === 2 ? 'Double it' : 'Multiply by ' + s.n;
    return s.n === 2 ? 'Halve it' : 'Divide by ' + s.n;
  }

  // Every step allowed from this running total, sorted by operation.
  function options(v, cap, square) {
    const out = { '+': [], '-': [], '*': [], '/': [], sq: [] };
    const add = v <= 20 ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 20];
    for (const n of add) { if (v + n <= cap) out['+'].push(n); if (v - n >= 2) out['-'].push(n); }
    for (let n = 2; n <= 12; n++) {
      if (v * n <= cap && easyTimes(v, n)) out['*'].push(n);
      if (easyDivide(v, n)) out['/'].push(n);
    }
    if (square && v >= 2 && v <= 9) out.sq.push(0);
    return out;
  }

  const WEIGHT = { '+': 3, '-': 3, '*': 4, '/': 5, sq: 6 };

  function attempt(round, square, start, rnd) {
    const r = ROUNDS[round], count = between(r.steps[0], r.steps[1], rnd), steps = [];
    let v = start;
    for (let i = 0; i < count; i++) {
      const opts = options(v, r.cap, square && !steps.some(s => s.op === 'sq'));
      const last = steps[i - 1], before = steps[i - 2], recent = steps.slice(-3);
      const cameFrom = before ? before.total : last ? start : null;
      const bag = [];
      for (const op of Object.keys(opts)) {
        if (last && before && last.op === op && before.op === op) continue;     // never three of a kind in a row
        opts[op] = opts[op].filter(n =>
          apply(v, { op, n }) !== cameFrom &&                                   // never straight back where we came from
          !recent.some(s => s.op === op && s.n === n));
        if (opts[op].length) for (let k = 0; k < WEIGHT[op]; k++) bag.push(op);
      }
      if (!bag.length) return null;
      const op = pick(bag, rnd), step = { op, n: pick(opts[op], rnd) };
      v = apply(v, step);
      steps.push({ op, n: step.n, text: say(step), total: v });
    }
    const has = op => steps.some(s => s.op === op);
    if (!has('*') || !(has('+') || has('-'))) return null;
    if (round > 0 && !(has('/') && has('+') && has('-'))) return null;
    if (square && !has('sq')) return null;
    if (v > 100 || steps.filter(s => s.total > 100).length > 2) return null;    // big totals are a quick visit, not the whole round
    return { start, steps, answer: v };
  }

  // avoid = start numbers already used in this warm-up
  function makeRound(round, square, avoid, rnd) {
    rnd = rnd || Math.random;
    for (;;) {
      const start = between(2, 20, rnd);
      if (avoid && avoid.includes(start)) continue;
      const made = attempt(round, square, start, rnd);
      if (made) return made;
    }
  }

  const api = { ROUNDS, makeRound, apply, easyTimes, easyDivide };
  if (typeof module !== 'undefined') module.exports = api; else root.Warmup = api;
})(this);
