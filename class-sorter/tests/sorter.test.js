// Run with: node class-sorter/tests/sorter.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), S = require('../sorter.js');
const demo = S.parse(fs.readFileSync(path.join(__dirname, '../demo-students.csv'), 'utf8'));
const named = cs => cs.map((students, i) => ({ name: 'Class ' + (i + 1), students }));
assert.strictEqual(demo.students.length, 60); assert.strictEqual(demo.notes.length, 0);
for (const mode of ['extension', 'streamed', 'mixed']) for (const n of [2, 3, 4]) {
  const z = S.sizes(60, n, 0), cs = named(S.repair(S.sort(demo.students, n, z.max, mode), z.max)), avoid = S.check(cs, z.max).filter(i => i.type === 'avoid');
  assert.strictEqual(cs.flatMap(c => c.students).length, 60);
  // X2 is shared by four students, so it can only be kept with four classes.
  assert(avoid.every(i => n < 4 && /code X[25]|code X1/.test(i.text) && (n === 2 || /X2/.test(i.text))), mode + n + JSON.stringify(avoid));
  assert(cs.every(c => c.students.length <= z.max));
}
// A saved list opens again with the same classes, ratings and codes.
const cs = named(S.sort(demo.students, 4, 15, 'mixed')), back = S.parse(S.listCSV(cs));
assert.deepStrictEqual(back.classes.map(c => c.ids.length), cs.map(c => c.students.length));
assert.deepStrictEqual(back.students.map(s => [s.name, s.rating, s.avoid, s.pair]), cs.flatMap(c => c.students).map(s => [s.name, s.rating, s.avoid, s.pair]));
// Pasted from a spreadsheet, bad ratings, separate name columns, missing headings.
let r = S.parse('First name\tLast name\tAcademic rating\nAna\tLee\t9\nBo\tHu\t'); assert.deepStrictEqual(r.students.map(s => [s.name, s.rating]), [['Ana Lee', 5], ['Bo Hu', 3]]); assert.strictEqual(r.notes.length, 4);
assert(/heading/.test(S.parse('Ana Lee\nBo Hu').error));
// Two paired students who share an avoid code are separated.
r = S.parse('name,avoid,pair\nA,X1,P\nB,X1,P\nC,,P\nD,,'); assert.strictEqual(S.check(named(S.sort(r.students, 2, 2, 'mixed')), 2).filter(i => i.type === 'avoid').length, 0);
assert(S.listCSV([{ name: '=1+1', students: [{ name: 'A "B", C', rating: 1, avoid: '', pair: '' }] }]).includes('"A ""B"", C",1,,,\'=1+1'));
// Sorting again gives a new mix, and is no worse than the fixed sort on codes, sizes or ability.
for (const mode of ['extension', 'streamed', 'mixed']) for (const n of [2, 3, 4]) {
  const max = S.sizes(60, n, 0).max, count = (cs, t) => S.check(named(cs), max).filter(i => i.type === t).length, fixed = S.repair(S.sort(demo.students, n, max, mode), max), top = cs => cs[0].reduce((t, s) => t + s.rating, 0);
  let before = null;
  for (let i = 0; i < 100; i++) {
    const m = S.mix(demo.students, n, max, mode, before);
    assert(!m.same, mode + n); before = m.classes.map(c => c.map(s => s.id));
    assert.strictEqual(new Set(before.flat()).size, 60);
    assert(count(m.classes, 'avoid') <= count(fixed, 'avoid') && !count(m.classes, 'size'), mode + n);
    if (mode !== 'mixed') assert(top(m.classes) >= top(fixed), mode + n);
  }
}
// With only one possible answer, it says so.
r = S.parse('name,avoid\nA,X\nB,X'); assert(S.mix(r.students, 2, 1, 'mixed', [['s0'], ['s1']]).same);
// One class into groups: nobody lost, nobody left alone, and every code kept.
const small = S.parse(fs.readFileSync(path.join(__dirname, '../../seating-planner/demo-class.csv'), 'utf8')); assert.strictEqual(small.students.length, 26); assert.strictEqual(small.notes.length, 0);
for (const mode of ['extension', 'streamed', 'mixed']) for (let size = 3; size <= 6; size++) for (let total = 20; total <= 26; total++) for (let i = 0; i < 40; i++) {
  const list = small.students.slice(0, total), n = S.sizes(total, 0, size).classes, m = S.mix(list, n, size, mode, null, null, true).classes, where = [mode, size, total, m.map(g => g.length)].join(' ');
  assert.strictEqual(m.flat().length, total); assert(m.every(g => g.length > 1 && g.length <= size), where); assert.strictEqual(S.check(named(m), size).length, 0, where + JSON.stringify(S.check(named(m), size)));
}
// demo.js matches the two demo files.
global.window = {}; require('../demo.js'); assert.strictEqual(window.DEMO_CSV, fs.readFileSync(path.join(__dirname, '../demo-students.csv'), 'utf8')); assert.strictEqual(window.DEMO_CLASS_CSV, fs.readFileSync(path.join(__dirname, '../../seating-planner/demo-class.csv'), 'utf8'));
console.log('all passed');
