// node maths-warmup/tests/warmup.test.js
const assert = require('assert'), W = require('../engine.js');
const seen = {};
for (const square of [false, true]) for (let round = 0; round < 3; round++) for (let i = 0; i < 20000; i++) {
  const r = W.makeRound(round, square, [7]), rule = W.ROUNDS[round], why = JSON.stringify(r);
  assert(r.start >= 2 && r.start <= 20 && r.start !== 7, why);
  assert(r.steps.length >= rule.steps[0] && r.steps.length <= rule.steps[1], why);
  let v = r.start;
  for (const s of r.steps) {
    const from = v;
    v = { '+': v + s.n, '-': v - s.n, '*': v * s.n, '/': v / s.n, sq: v * v }[s.op];
    assert(Number.isInteger(v) && v >= 2 && v <= rule.cap && v === s.total, why);
    if (s.op === '*') assert((from <= 12 && s.n <= 12) || s.n === 2 || s.n === 10 || from % 10 === 0, why);
    if (s.op === 'sq') assert(square && from <= 9, why);
    seen[s.text] = (seen[s.text] || 0) + 1;
  }
  assert.strictEqual(v, r.answer);
  assert(v <= 100 && r.steps.filter(s => s.total > 100).length <= 2, why);
  const t = [r.start, ...r.steps.map(s => s.total)];
  assert(t.every((x, k) => k < 2 || x !== t[k - 2]), why);
  assert.strictEqual(r.steps.filter(s => s.op === 'sq').length, square ? 1 : 0, why);
}
console.log('120,000 rounds passed,', Object.keys(seen).length, 'different instructions');
if (process.argv[2]) for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const x = W.makeRound(r, i === 4); console.log(r + 1, x.start, x.steps.map(s => s.text + '=' + s.total).join(', ')); }
