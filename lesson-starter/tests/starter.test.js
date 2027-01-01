// Checks every question and the card picking: node lesson-starter/tests/starter.test.js
const fs = require('fs'), path = require('path'), assert = require('assert'), dir = path.join(__dirname, '..');
const L = require('../engine.js'), html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
for (const f of fs.readdirSync(path.join(dir, 'banks'))) { assert(html.includes(`banks/${f}"`), `index.html does not load banks/${f}`); require('../banks/' + f); }

// Reads a sum from a Stage 6 card, such as "√(2 × 3 × 10⁸ ÷ 4)", and works it out. Gives null if it isn't a plain sum.
const js = s => s.replace(/<\/?b>|\u202f/g, '').replace(/(\d) × 10<sup>(−?\d+)<\/sup>/g, (_, d, e) => `${d}e${e.replace('−', '-')}`).replace(/ 10<sup>(−?\d+)<\/sup>/g, (_, e) => ` 1e${e.replace('−', '-')}`)
  .replace(/<sup>(\d+)<\/sup>/g, '**$1').replace(/<sup>(−[\d.]+)<\/sup>/g, '**($1)').replace(/<span class="frac"><span>(.*?)<\/span><span>(.*?)<\/span><\/span>/g, '(($1)/($2))')
  .replace(/(sin|cos|tan) (\d[\d.]*)°/g, 'L.$1($2)').replace(/(sin|tan)⁻¹\(/g, 'L.a$1(').replace(/√\(/g, 'Math.sqrt(').replace(/∛\(/g, 'Math.cbrt(').replace(/\blog\(/g, 'Math.log10(').replace(/½/g, '0.5').replace(/(\d)π/g, '$1*π').replace(/π/g, 'Math.PI')
  .replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
function work(s) {
  const x = js(s).trim();
  if (!/\d/.test(x) || !/^[-\d.e+*/() ]+$/.test(x.replace(/L\.a?(sin|cos|tan)|Math\.(sqrt|cbrt|log10|PI)/g, ''))) return null;
  try { return (0, eval)(`(L) => ${x}`)(L); } catch (e) { return null; }
}
// Each side of "sum = answer" must agree, to the figures shown.
function checkSums(line, id) {
  let n = 0; const sides = line.replace(/<svg.*?<\/svg>/g, '').split(' = ');
  for (let i = 1; i < sides.length; i++) {
    const left = sides[i - 1].split(/: |, |[.;] |\bso |<b>(?=\d)/).pop(), m = sides[i].replace(/<\/?b>|\u202f/g, '').match(/^[+−]?\d[\d.]*( × 10<sup>−?\d+<\/sup>)?/), v = work(left);
    if (!m || v === null || /^[\d.e+ -]+$/.test(js(left)) && !/ [-+] /.test(js(left))) continue;
    const shown = m[0].replace(/\.$/, ''), ans = work(shown), digits = shown.split(' ')[0], step = Math.abs(ans / Number(digits.replace('−', '-')) || 1) * 10 ** -(digits.split('.')[1] || '').length;
    const whole = !digits.includes('.') && ans >= 1000 ? Math.abs(ans) * 0.006 : 0; n++; // 15 300 is rounded to 3 figures
    assert(Math.abs(v - ans) <= Math.max(step * 0.51, whole), `${id}: ${line} (really ${v})`);
  }
  return n;
}

// Atoms and charge on one side of a chem() equation, such as "Cu<sup>2+</sup> + 2e<sup>−</sup>"
function atoms(side) {
  const n = { charge: 0 }, add = (el, k) => { n[el] = (n[el] || 0) + k; };
  for (const t of side.split(' + ')) {
    let [, k, f] = t.trim().replace(/\((s|l|g|aq)\)/g, '').match(/^(\d*)(.+)$/); k = +k || 1;
    f = f.replace(/<sup>(\d*)([+−])<\/sup>/g, (_, c, s) => { n.charge += k * (+c || 1) * (s === '+' ? 1 : -1); return ''; }).replace(/<\/?su[bp]>/g, '');
    for (let was; was !== f;) { was = f; f = f.replace(/\(([^()]+)\)(\d*)/g, (_, g, m) => g.repeat(+m || 1)); }
    for (const [, el, s] of f.matchAll(/([A-Z][a-z]?)(\d*)/g)) add(el, k * (+s || 1));
  }
  return n;
}
// Every card, 200 times for the ones with random numbers
let made = 0, sums = 0, eqs = 0; const unread = [];
for (const u of L.units) {
  assert(L.BRANCHES.includes(u.branch) && u.title && u.page.endsWith('/'), u.id);
  assert(u.cards.length >= 12, `${u.id} has only ${u.cards.length} cards`);
  for (const k of Object.keys(L.KINDS)) assert(u.cards.some(c => c.kind === k), `${u.id} has no ${k} cards`);
  for (const c of u.cards) { let read = 0; for (let i = 0; i < (c.kind === 'calc' ? 200 : 1); i++) {
    const card = L.deal(c, L.dice()), q = card.q.replace(/\u00a0/g, ' '), a = card.a.map(x => x.replace(/\u00a0/g, ' ')), all = [q, ...a].join(' '), text = all.replace(/<[^>]*>/g, ' '); made++;
    assert(q && a.length && a.every(Boolean), `${c.id}: empty part`);
    assert(!(u.stage === 6 ? /\d\.\d{6,}/ : /\d\.\d{4,}/).test(text) && !/undefined|\bNaN\b|Infinity|\[object|--|−−/.test(text), `${c.id}: ${text}`);
    for (const t of ['b', 'span', 'sub', 'sup', 'small', 'i', 'table']) assert.equal((all.match(new RegExp(`<${t}[ >]`, 'g')) || []).length, (all.match(new RegExp(`</${t}>`, 'g')) || []).length, `${c.id}: <${t}> not closed`);
    for (const [, eq] of all.matchAll(/<span class="eq">(.*?)<\/span>/g)) { const [l, r] = eq.split(/ [→⇌] /).map(atoms); eqs++; try { assert.deepEqual(l, r); } catch (e) { assert(false, `${c.id}: not balanced: ${eq.replace(/<[^>]*>/g, '')}`); } }
    if (u.stage === 6) { for (const line of a) { const n = checkSums(line, c.id); sums += n; read += n; } continue; }
    // Sums written out in full, such as "14 + 9 = 23", must be right.
    const plain = all.replace(/<span class="frac"><span>(.*?)<\/span><span>(.*?)<\/span><\/span>/g, '($1) ÷ ($2)').replace(/<[^>]*>|\u202f/g, '');
    for (const [m, sum, unit, ans] of plain.matchAll(/((?:\(*\d[\d.]*\)*)(?: [+−×÷] \(*\d[\d.]*\)*)+)( [^\s=\d]+)? = \$?(−?\d[\d.]*)/g)) {
      const v = eval(sum.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')); sums++;
      assert(Math.abs(v - Number(ans.replace('−', '-').replace(/\.$/, ''))) < 0.006, `${c.id}: ${m}`);
    }
  } if (u.stage === 6 && c.kind === 'calc' && !read) unread.push(c.id); }
}

// Equations balance
const count = side => { const n = {}; for (const t of side.split(' + ')) { const [, k, f] = t.match(/^(\d*)(.+)$/); const flat = f.replace(/\(([^)]+)\)(\d+)/g, (_, g, m) => g.repeat(m)); for (const [, e, s] of flat.matchAll(/([A-Z][a-z]?)(\d*)/g)) n[e] = (n[e] || 0) + (+k || 1) * (+s || 1); } return n; };
for (const [raw, done] of L.units.flatMap(u => u.equations || [])) {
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
console.log(`OK: ${L.units.length} units, ${L.units.reduce((n, u) => n + u.cards.length, 0)} cards, ${made} questions made, ${sums} sums and ${eqs} equations checked`);
if (process.argv.includes('--unread')) console.log('No sum the test can read in: ' + unread.join(' '));
