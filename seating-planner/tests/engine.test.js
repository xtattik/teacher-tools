// Run with: node seating-planner/tests/engine.test.js
const assert = require('assert');
const E = require('../engine.js');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL: ' + name + '\n  ' + e.message); process.exitCode = 1; } };
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const klass = n => ({ students: Array.from({ length: n }, (_, i) => ({ id: 's' + i, first: 'Student' + i, last: 'X', tags: [] })), rules: [], tags: [], prefs: {} });
const planFor = (type, n, over) => { const p = Object.assign(E.newRoom(), { seats: {}, locks: [], history: [] }); const r = E.applyLayout(p, type, Object.assign(E.defaults(type, n), over)); return Object.assign(p, { result: r }); };
const seatAt = (an, plan, id) => an.seats.find(s => plan.seats[s.key] === id);

for (const type of Object.keys(E.LAYOUTS)) for (const n of [1, 8, 15, 24, 30, 36]) test('layout ' + type + ' for ' + n, () => {
  const p = planFor(type, n), an = E.analyse(p), its = p.items.filter(E.hasSeats);
  assert(an.seats.length >= n, 'only ' + an.seats.length + ' seats');
  assert.strictEqual(p.result.dropped, 0, 'dropped');
  for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) assert(E.gap(E.outline(its[i]), E.outline(its[j])) > -3, 'furniture overlaps by ' + E.gap(E.outline(its[i]), E.outline(its[j])));
  for (let i = 0; i < an.seats.length; i++) for (let j = i + 1; j < an.seats.length; j++) {
    const a = an.seats[i], b = an.seats[j];
    assert(Math.abs(a.x - b.x) >= E.CARD_W - 14 || Math.abs(a.y - b.y) >= E.CARD_H - 9, 'name cards overlap: ' + [a.x - b.x, a.y - b.y]);
  }
});
for (const kind of Object.keys(E.KINDS)) if (E.KINDS[kind].n) for (let n = E.KINDS[kind].n[1]; n <= E.KINDS[kind].n[2]; n += E.KINDS[kind].n[3]) test(kind + ' with ' + n, () =>
  assert.strictEqual(E.KINDS[kind].seats(E.make(kind, 0, 0, { n })).length, n));

test('layout works with the board on any wall', () => {
  for (let k = 0; k < 4; k++) {
    const p = Object.assign(E.newRoom(), { seats: {}, locks: [] });
    for (let i = 0; i < k; i++) E.turnRoom(p);
    E.applyLayout(p, 'rows', { across: 5, down: 5 });
    const an = E.analyse(p);
    assert.strictEqual(an.seats.length, 25);
    assert.strictEqual(an.zones.front.size, 5, 'front row on turn ' + k + ' has ' + an.zones.front.size);
    const s = an.seats[0];
    assert(s.dx * an.front.nx + s.dy * an.front.ny > 0.99, 'desks face the board');
    const right = { x: -an.front.ny * -1, y: -an.front.nx }; // to the right when facing the board
    assert((an.seats[1].x - s.x) * right.x + (an.seats[1].y - s.y) * right.y > 0, 'seat 2 is right of seat 1');
  }
});
test('desks pushed together are one table; rows are not', () => {
  assert.strictEqual(E.analyse(planFor('pods', 24)).groups.length, 6);
  assert.strictEqual(E.analyse(planFor('rows', 24)).groups.length, 25);
});
test('exam desks are not near each other', () => { const an = E.analyse(planFor('exam', 20)); assert(an.nearList.every(l => !l.length)); });
test('side by side does not mean in front or behind', () => {
  const p = planFor('rows', 25, { across: 5, down: 5 }), an = E.analyse(p);
  assert.strictEqual(an.besideList[0].length, 1);
});

test('shuffle seats everyone once', () => {
  const c = klass(27), p = planFor('pods', 27), r = E.shuffle(c, p, { rand: rng(1) });
  assert.strictEqual(new Set(Object.values(r.seats)).size, 27);
});
test('shuffle keeps a realistic set of rules, on every layout', () => {
  for (const type of ['rows', 'pairs', 'pods', 'tables', 'horseshoe', 'lab', 'labrows']) for (let seed = 1; seed < 5; seed++) {
    const c = klass(28);
    c.tags = [{ id: 'talk', name: 'Chatty', rule: 'spread' }, { id: 'front', name: 'Front', rule: 'front' }, { id: 'teach', name: 'T', rule: 'teacher' }, { id: 'door', name: 'D', rule: 'door' }];
    [1, 5, 9, 13].forEach(i => c.students[i].tags.push('talk'));
    [2, 6].forEach(i => c.students[i].tags.push('front'));
    c.students[3].tags.push('teach'); c.students[4].tags.push('door');
    c.rules = [{ id: 'a', type: 'apart', level: 'near', members: ['s1', 's2', 's7'] }, { id: 'b', type: 'apart', level: 'far', members: ['s10', 's11'] }, { id: 'c', type: 'together', level: 'next', members: ['s12', 's14'] }, { id: 'd', type: 'together', level: 'table', members: ['s15', 's16'] }];
    c.prefs = { gender: 'mix', level: 'mix' };
    c.students.forEach((s, i) => { s.gender = i % 2 ? 'M' : 'F'; s.level = 1 + i % 5; });
    const p = planFor(type, 28), r = E.shuffle(c, p, { rand: rng(seed) });
    p.seats = r.seats;
    const bad = E.check(c, p).filter(x => !x.ok);
    assert.strictEqual(bad.length, 0, type + ' seed ' + seed + ': ' + bad.map(b => b.text).join('; '));
  }
});
test('locked students stay', () => {
  const c = klass(20), p = planFor('rows', 20); p.seats = E.shuffle(c, p, { rand: rng(2) }).seats;
  p.locks = ['s3', 's4']; const an = E.analyse(p), k3 = seatAt(an, p, 's3').key, k4 = seatAt(an, p, 's4').key;
  for (let i = 0; i < 5; i++) { p.seats = E.shuffle(c, p, { rand: rng(i + 9) }).seats; assert.strictEqual(p.seats[k3], 's3'); assert.strictEqual(p.seats[k4], 's4'); }
});
test('blocked seats are never used', () => {
  const c = klass(20), p = planFor('rows', 25, { across: 5, down: 5 }); p.items.filter(E.hasSeats).slice(0, 5).forEach(i => { i.off = [0]; });
  const r = E.shuffle(c, p, { rand: rng(3) }); p.items.filter(i => i.off).forEach(i => assert(!r.seats[i.id + ':0']));
});
test('everyone moves', () => {
  const c = klass(24), p = planFor('rows', 24); p.seats = E.shuffle(c, p, { rand: rng(4) }).seats; c.prefs.move = true;
  const r = E.shuffle(c, p, { rand: rng(5) }); Object.keys(r.seats).forEach(k => assert.notStrictEqual(r.seats[k], p.seats[k]));
});
test('recent neighbours are avoided', () => {
  const c = klass(24), p = planFor('pairs', 24); p.seats = E.shuffle(c, p, { rand: rng(6) }).seats;
  const old = E.neighbourPairs(c, p); p.history = [old]; p.seats = E.shuffle(c, p, { rand: rng(7) }).seats;
  assert.strictEqual(E.neighbourPairs(c, p).filter(x => old.includes(x)).length, 0);
});
test('mixing gender and level balances tables; grouping sorts them', () => {
  const c = klass(24), p = planFor('pods', 24); c.students.forEach((s, i) => { s.gender = i < 12 ? 'F' : 'M'; });
  const counts = () => { const an = E.analyse(p); return an.groups.map(g => g.filter(i => Number(p.seats[an.seats[i].key].slice(1)) < 12).length); };
  c.prefs = { gender: 'mix' }; p.seats = E.shuffle(c, p, { rand: rng(8) }).seats; assert(counts().every(x => x === 2), 'mix: ' + counts());
  c.prefs = { gender: 'same' }; p.seats = E.shuffle(c, p, { rand: rng(8) }).seats; assert(counts().every(x => x === 0 || x === 4), 'same: ' + counts());
});
test('spare seats are shared out between tables', () => {
  const c = klass(26), p = planFor('pods', 26, { across: 3, down: 3 }); p.seats = E.shuffle(c, p, { rand: rng(3) }).seats;
  const an = E.analyse(p); an.groups.forEach(g => assert(g.filter(i => p.seats[an.seats[i].key]).length >= 2));
});
test('front first leaves the empty seats at the back', () => {
  const c = klass(20), p = planFor('rows', 30, { across: 5, down: 6 }); c.prefs = { frontFirst: true };
  const r = E.shuffle(c, p, { rand: rng(9) }), an = E.analyse(p); assert(an.seats.slice(0, 20).every(s => r.seats[s.key]));
});
test('more students than seats leaves the right number waiting, absent ones first', () => {
  const c = klass(26), p = planFor('rows', 25, { across: 5, down: 5 }); c.students[7].away = true;
  const r = E.shuffle(c, p, { rand: rng(10) }); assert.strictEqual(r.unseated, 1); assert(!Object.values(r.seats).includes('s7'));
});
test('impossible rules are reported with a reason', () => {
  const c = klass(20), p = planFor('rows', 20, { across: 4, down: 5 }); c.tags = [{ id: 'f', name: 'Front', rule: 'front' }];
  c.students.slice(0, 6).forEach(s => s.tags.push('f')); p.seats = E.shuffle(c, p, { rand: rng(1) }).seats;
  const bad = E.check(c, p).filter(x => !x.ok); assert.strictEqual(bad.length, 2); assert(/6 students need these 4 seats/.test(bad[0].hint));
  c.tags = []; c.rules = [{ id: '1', type: 'apart', level: 'near', members: ['s1', 's2'] }, { id: '2', type: 'together', level: 'next', members: ['s1', 's2'] }];
  assert(E.check(c, p).filter(x => !x.ok).some(x => /opposite/.test(x.hint)));
});
test('changing the layout keeps the seating order and drops lost seats', () => {
  const c = klass(24), p = planFor('rows', 24); p.seats = E.shuffle(c, p, { rand: rng(1) }).seats; const order = E.seatOrder(p);
  E.applyLayout(p, 'pods', E.defaults('pods', 24)); E.reseat(c, p, order); assert.deepStrictEqual(E.seatOrder(p), order);
});
test('class lists', () => {
  let r = E.parseList('Ana Lee\nBo\n3. Smith, Cy\n\n'); assert.deepStrictEqual(r.students.map(E.fullName), ['Ana Lee', 'Bo', 'Cy Smith']);
  r = E.parseList('student_id,first_name,last_name,year_group,subject,class_code\n12,Ana,"O\'Neil, Lee",7,Sci,7A'); assert.strictEqual(r.students[0].sid, '12'); assert.strictEqual(r.students[0].last, "O'Neil, Lee");
  r = E.parseList('name,academic_rating,avoid,pair\nAna Lee,5,1,\nBo Hu,2,"1,2",A\nCy Oz,3,2,a'); assert.strictEqual(r.rules.length, 3); assert.strictEqual(r.students[1].level, 2);
  r = E.parseList('Surname\tFirst name\tGender\nLee\tAna\tFemale'); assert.strictEqual(r.students[0].gender, 'F'); assert.strictEqual(r.students[0].last, 'Lee');
});
test('names', () => {
  const n = E.shortNames([{ id: 1, first: 'Al', last: 'Brown' }, { id: 2, first: 'Al', last: 'Bray' }, { id: 3, first: 'Di', last: 'Z' }]); assert.deepStrictEqual(Object.values(n), ['Al Bro', 'Al Bra', 'Di']);
});
{ const c = klass(30), p = planFor('pods', 30); c.prefs = { gender: 'mix' }; c.students.forEach((s, i) => { s.gender = i % 2 ? 'M' : 'F'; }); const t = Date.now(); E.shuffle(c, p); console.log('shuffle time ' + (Date.now() - t) + ' ms'); }
console.log(passed + ' passed');
