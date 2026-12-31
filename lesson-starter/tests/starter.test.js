// Checks every question and the card picking: node lesson-starter/tests/starter.test.js
const fs = require('fs'), path = require('path'), assert = require('assert'), dir = path.join(__dirname, '..');
const L = require('../engine.js'), html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
for (const f of fs.readdirSync(path.join(dir, 'banks'))) { assert(html.includes(`banks/${f}"`), `index.html does not load banks/${f}`); require('../banks/' + f); }

// Every card, 200 times for the ones with random numbers
let made = 0, sums = 0;
for (const u of L.units) {
  assert(L.BRANCHES.includes(u.branch) && u.title && u.page.endsWith('/'), u.id);
  assert(u.cards.length >= 12, `${u.id} has only ${u.cards.length} cards`);
  for (const k of Object.keys(L.KINDS)) assert(u.cards.some(c => c.kind === k), `${u.id} has no ${k} cards`);
  for (const c of u.cards) for (let i = 0; i < (c.kind === 'calc' ? 200 : 1); i++) {
    const { q, a } = L.deal(c, L.dice()), all = [q, ...a].join(' '), text = all.replace(/<[^>]*>/g, ' '); made++;
    assert(q && a.length && a.every(Boolean), `${c.id}: empty part`);
    assert(!/undefined|NaN|Infinity|\[object|\d\.\d{4,}|--|−−/.test(text), `${c.id}: ${text}`);
    for (const t of ['b', 'span', 'sub', 'small', 'i', 'table']) assert.equal((all.match(new RegExp(`<${t}[ >]`, 'g')) || []).length, (all.match(new RegExp(`</${t}>`, 'g')) || []).length, `${c.id}: <${t}> not closed`);
    // Sums written out in full, such as "14 + 9 = 23", must be right.
    const plain = all.replace(/<span class="frac"><span>(.*?)<\/span><span>(.*?)<\/span><\/span>/g, '($1) ÷ ($2)').replace(/<[^>]*>|\u202f/g, '');
    for (const [m, sum, unit, ans] of plain.matchAll(/((?:\(*\d[\d.]*\)*)(?: [+−×÷] \(*\d[\d.]*\)*)+)( [^\s=\d]+)? = \$?(−?\d[\d.]*)/g)) {
      const v = eval(sum.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')); sums++;
      assert(Math.abs(v - Number(ans.replace('−', '-').replace(/\.$/, ''))) < 0.006, `${c.id}: ${m}`);
    }
  }
}

// Equations balance
const count = side => { const n = {}; for (const t of side.split(' + ')) { const [, k, f] = t.match(/^(\d*)(.+)$/); const flat = f.replace(/\(([^)]+)\)(\d+)/g, (_, g, m) => g.repeat(m)); for (const [, e, s] of flat.matchAll(/([A-Z][a-z]?)(\d*)/g)) n[e] = (n[e] || 0) + (+k || 1) * (+s || 1); } return n; };
for (const [raw, done] of L.units.find(u => u.id === 's5-reactions').equations) {
  const [l, r] = done.split(' → '); assert.deepEqual(count(l), count(r), done);
  const [x, y] = raw.split(' → '); assert.notDeepEqual(count(x), count(y), raw + ' is already balanced');
  assert.equal(done.replace(/(^| )\d+(?=[A-Z(])/g, '$1'), raw);
}

// Genetics
assert.deepEqual(L.offspring('Pp', 'Pp'), [['PP', 'Pp'], ['Pp', 'pp']]); assert.equal(L.cross('p', 'P'), 'Pp');

// Picking
const by = id => L.units.find(u => u.id === id), kinds = Object.keys(L.KINDS), gen = by('s5-inheritance'), chem = by('s5-reactions'), dna = by('s5-dna');
for (let i = 0; i < 300; i++) {
  const c = L.starter({ n: 5, focus: [gen, dna], review: [chem], reviewCards: 2, kinds });
  assert.equal(c.length, 5); assert.equal(new Set(c.map(x => x.id)).size, 5);
  assert.equal(c.filter(x => x.role === 'review' && x.unit === chem).length, 2);
  assert(c.some(x => x.unit === gen) && c.some(x => x.unit === dna));
  const s = L.swap(c[0], c, { units: [gen, dna], kinds }); assert(!c.some(x => x.id === s.id)); assert.equal(s.unit, c[0].unit);
}
assert(L.starter({ n: 4, focus: [gen], review: [], reviewCards: 2, kinds: ['calc'] }).every(c => c.kind === 'calc'));
assert.equal(L.starter({ n: 6, focus: [], review: [chem], reviewCards: 1, kinds }).length, 6);
// Goes through the whole unit before repeating a card
let seen = []; const rounds = Math.floor(gen.cards.length / 4);
for (let i = 0; i < rounds; i++) seen.push(...L.starter({ n: 4, focus: [gen], review: [], reviewCards: 0, kinds, seen }).map(c => c.id));
assert.equal(new Set(seen).size, rounds * 4);
console.log(`OK: ${L.units.length} units, ${L.units.reduce((n, u) => n + u.cards.length, 0)} cards, ${made} questions made, ${sums} sums checked`);
