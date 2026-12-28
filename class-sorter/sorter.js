/*
  Class Sorter rules: sort() gives the same classes as class_sorter.py, and repair() then swaps
  students to clear any avoid codes it couldn't keep. mix() is what the page uses: both of those with
  the free choices made at random, so that sorting again gives a new set of classes.
  No page code in here. Tests: node class-sorter/tests/sorter.test.js

  A student is {id, name, rating (1-5), avoid ("X1, X2"), pair ("A")}.
  Order of importance: avoid codes, then ability (in the extension and streamed modes), then pairs.
*/
(function (root) {
  'use strict';

  const codes = s => [...new Set(String(s || '').split(/[,;]/).map(c => c.trim()).filter(Boolean))];
  const overlap = (a, b) => { let n = 0; a.forEach(c => { if (b.has(c)) n++; }); return n; };
  const average = list => list.reduce((t, s) => t + s.rating, 0) / list.length;
  const unit = (students, pair) => ({ students, pair, avoid: new Set(students.flatMap(s => codes(s.avoid))), avg: average(students), names: students.map(s => s.name).join(',') });

  // ---------------------------------------------------------------- reading files

  function readTable(text) {
    const first = text.split(/\r?\n/)[0], sep = first.includes('\t') ? '\t' : first.includes(',') || !first.includes(';') ? ',' : ';';
    const rows = [[]];
    let cell = '', quoted = false;
    const endCell = () => { rows[rows.length - 1].push(cell.trim()); cell = ''; };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
      else if (c === sep) endCell();
      else if (c === '\n') { endCell(); rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    endCell();
    return rows;
  }

  /* Returns {students, notes, error, classes}. classes is only there when the file has a "class" column,
     so that a list saved from this page opens with everyone where they were. */
  function parse(text) {
    text = String(text || '').replace(/^\uFEFF/, '').trim();
    const out = { students: [], notes: [], error: '', classes: null };
    if (!text) { out.error = 'There is nothing in that list yet.'; return out; }
    const rows = readTable(text), head = rows[0].map(h => h.toLowerCase().replace(/[\s_-]+/g, '_'));
    const has = (...w) => head.findIndex(h => w.some(x => h.includes(x))), is = (...w) => head.findIndex(h => w.includes(h));
    const c = { first: is('first_name', 'firstname', 'first'), last: is('last_name', 'lastname', 'surname', 'last'), name: has('name'), rating: has('academic', 'rating'), avoid: has('avoid'), pair: has('pair'), cls: is('class', 'new_class') };
    if (c.name < 0) { out.error = 'The first row needs column headings, and one of them must be “name”.'; return out; }
    if (c.rating < 0) out.notes.push('No academic_rating column, so everyone is treated as a 3.');
    if (c.avoid < 0) out.notes.push('No avoid column, so nobody is kept apart.');
    if (c.pair < 0) out.notes.push('No pair column, so nobody is kept together.');
    const groups = new Map();
    rows.slice(1).forEach((r, i) => {
      const get = k => (k >= 0 ? r[k] || '' : ''), name = c.first >= 0 && c.last >= 0 ? (get(c.first) + ' ' + get(c.last)).trim() : get(c.name);
      if (!name) return;
      let rating = 3;
      if (c.rating >= 0) {
        const raw = get(c.rating);
        if (/^[+-]?\d+$/.test(raw)) { rating = Number(raw); if (rating < 1 || rating > 5) { out.notes.push(`Row ${i + 2}, ${name}: rating ${raw} is outside 1 to 5, so ${rating < 1 ? 1 : 5} is used.`); rating = Math.max(1, Math.min(5, rating)); } }
        else out.notes.push(`Row ${i + 2}, ${name}: ${raw ? 'rating “' + raw + '” isn’t a whole number' : 'no rating'}, so 3 is used.`);
      }
      const s = { id: 's' + out.students.length, name, rating, avoid: get(c.avoid), pair: get(c.pair).toUpperCase() };
      out.students.push(s);
      if (c.cls >= 0) { const g = get(c.cls) || 'No class'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(s.id); }
    });
    if (!out.students.length) out.error = 'No students were found under the headings.';
    if (groups.size && !(groups.size === 1 && groups.has('No class'))) out.classes = [...groups].map(([name, ids]) => ({ name, ids }));
    return out;
  }

  // ---------------------------------------------------------------- sorting

  function buildUnits(students, max) {
    const units = [], groups = new Map();
    students.forEach(s => { if (!s.pair) units.push(unit([s], '')); else { if (!groups.has(s.pair)) groups.set(s.pair, []); groups.get(s.pair).push(s); } });
    groups.forEach((group, pair) => {
      // Paired students who share an avoid code are separated: avoid wins.
      const count = {};
      group.forEach(s => codes(s.avoid).forEach(c => { count[c] = (count[c] || 0) + 1; }));
      const clash = s => codes(s.avoid).some(c => count[c] > 1), clean = group.filter(s => !clash(s));
      if (clean.length) units.push(unit(clean, pair));
      group.filter(clash).forEach(s => units.push(unit([s], '')));
    });
    // A pair group bigger than a class has to be split.
    return units.flatMap(u => { if (u.students.length <= max) return [u]; const parts = []; for (let i = 0; i < u.students.length; i += max) parts.push(unit(u.students.slice(i, i + max), u.pair)); return parts; });
  }

  // Works out whichever of the two numbers was left blank.
  function sizes(total, classes, max) {
    if (classes && max) return { classes, max };
    if (classes) return { classes, max: Math.max(1, Math.ceil(total / classes)) };
    if (max) return { classes: Math.max(1, Math.ceil(total / max)), max };
    return { classes: Math.max(2, Math.ceil(total / 25)), max: 25 };
  }

  const shuffle = (list, rand) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* Returns a list of classes, each a list of students. mode: 'extension', 'streamed' or 'mixed'.
     Without rand, ties go by name and by class number. With it (such as Math.random), they are random.
     Streaming fills each class to max before starting the next. With even, it stops at an even share
     instead, so that the last small group isn't left with one student. */
  function sort(students, n, max, mode, rand, even) {
    const built = buildUnits(students, max), units = rand ? shuffle(built, rand) : built, classes = Array.from({ length: n }, () => []), used = classes.map(() => new Set());
    const put = (u, i) => { classes[i].push(...u.students); u.avoid.forEach(c => used[i].add(c)); };
    const share = i => (even && mode === 'streamed' ? Math.min(max, Math.floor(students.length / n) + (i < students.length % n ? 1 : 0)) : max);
    const fits = (u, i) => classes[i].length + u.students.length <= share(i) && !overlap(u.avoid, used[i]);
    const best = (u, extra) => {
      let at = 0, low = Infinity;
      for (const i of rand ? shuffle([...classes.keys()], rand) : classes.keys()) {
        const score = Math.max(0, classes[i].length + u.students.length - max) * 1e6 + overlap(u.avoid, used[i]) * 1e4 + extra(i) + classes[i].length;
        if (score < low) { low = score; at = i; }
      }
      return at;
    };
    const byAbility = () => units.slice().sort((a, b) => b.avg - a.avg || b.students.length - a.students.length);
    // Hardest first: the most common avoid codes, then pairs, then by name.
    const freq = {};
    units.forEach(u => u.avoid.forEach(c => { freq[c] = (freq[c] || 0) + 1; }));
    const hard = u => Math.max(0, ...[...u.avoid].map(c => freq[c])), cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    const hardest = list => list.slice().sort((a, b) => hard(b) - hard(a) || (rand ? b.students.length - a.students.length : 0) || (rand ? 0 : cmp(a.pair || '\xff', b.pair || '\xff') || cmp(a.names, b.names)));

    if (mode === 'streamed') byAbility().forEach(u => { let i = 0; while (i < n && !fits(u, i)) i++; put(u, i < n ? i : best(u, k => k * 1000)); });
    else if (mode === 'mixed') hardest(units).forEach(u => put(u, best(u, () => 0)));
    else {
      const rest = [];
      byAbility().forEach(u => { if (fits(u, 0)) put(u, 0); else rest.push(u); });
      hardest(rest).forEach(u => put(u, best(u, k => (k === 0 ? max * 100 : 0))));
    }
    return classes;
  }

  /* The sort above places students one at a time, so the last few can be left with nowhere clear to go.
     This finds a swap (or a move into a spare place) for each student still sharing a class with someone
     they should avoid. It picks students with the closest ratings and keeps pairs together if it can. */
  function repair(classes, max) {
    const cs = classes.map(c => c.slice()), sets = new Map(classes.flat().map(s => [s, codes(s.avoid)]));
    const clash = (s, list, without) => list.reduce((n, o) => n + (o !== s && o !== without && sets.get(s).some(k => sets.get(o).includes(k)) ? 1 : 0), 0);
    const mates = (s, list, without) => (s.pair ? list.filter(o => o !== s && o !== without && o.pair === s.pair).length : 0);
    for (let guard = 0; guard < 500; guard++) {
      let best = null;
      cs.forEach((from, a) => from.forEach(s => {
        const now = clash(s, from);
        if (!now) return;
        cs.forEach((to, b) => {
          if (a === b) return;
          const offer = (t, gain, cost) => { if (gain > 0 && (!best || gain > best.gain || (gain === best.gain && cost < best.cost))) best = { gain, cost, a, b, s, t }; };
          if (to.length < max) offer(null, now - clash(s, to), 20 * (mates(s, from) - mates(s, to)) + Math.abs(average(to.length ? to : [s]) - s.rating));
          to.forEach(t => offer(t, now + clash(t, to) - clash(s, to, t) - clash(t, from, s), 20 * (mates(s, from) - mates(s, to, t) + mates(t, to) - mates(t, from, s)) + Math.abs(t.rating - s.rating)));
        });
      }));
      if (!best) break;
      const { a, b, s, t } = best;
      if (t) { cs[a][cs[a].indexOf(s)] = t; cs[b][cs[b].indexOf(t)] = s; } else { cs[a].splice(cs[a].indexOf(s), 1); cs[b].push(s); }
    }
    return cs;
  }

  /* Sorts with random ties. A random order can be an unlucky one, so this tries again until the result keeps
     avoid codes, class sizes, ability and pairs at least as well as the fixed sort does, or gives the best it found.
     before: the current classes as lists of ids. The answer is a different grouping if one turns up. */
  function mix(students, n, max, mode, before, rand, even) {
    rand = rand || Math.random;
    const key = lists => lists.map(l => l.slice().sort().join()).sort().join('|'), old = before ? key(before) : '';
    // Lower is better, first number first.
    const score = cs => {
      const issues = check(cs.map(students => ({ name: '', students })), max), count = t => issues.filter(i => i.type === t).length, total = c => c.reduce((t, s) => t + s.rating, 0);
      const ability = mode === 'extension' ? -total(cs[0]) : mode === 'streamed' ? cs.reduce((t, c, i) => t + i * total(c), 0) : 0;
      return [count('avoid'), count('size'), ability, count('pair')];
    };
    const compare = (a, b) => { const i = a.findIndex((v, k) => v !== b[k]); return i < 0 ? 0 : a[i] - b[i]; };
    const goal = score(repair(sort(students, n, max, mode, null, even), max));
    let best = null;
    for (let t = 0; t < 60; t++) {
      const classes = repair(sort(students, n, max, mode, rand, even), max), now = score(classes), same = key(classes.map(c => c.map(s => s.id))) === old;
      if (!best || (best.same && !same && compare(now, goal) <= 0) || (best.same === same && compare(now, best.now) < 0)) best = { classes, now, same };
      if (!best.same && compare(best.now, goal) <= 0) break;
    }
    return { classes: best.classes.map(c => c.sort((a, b) => a.name.localeCompare(b.name))), same: best.same };
  }

  /* Check the classes as they stand, including after students are moved by hand.
     classes: [{name, students}]. Returns [{type, text, who: [ids]}]. */
  function check(classes, max) {
    const out = [], list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
    classes.forEach(c => {
      const by = new Map();
      c.students.forEach(s => codes(s.avoid).forEach(k => { if (!by.has(k)) by.set(k, []); by.get(k).push(s); }));
      by.forEach((who, k) => { if (who.length > 1) out.push({ type: 'avoid', text: `${list(who.map(s => s.name))} share avoid code ${k} but are both in ${c.name}.`.replace('both in', who.length > 2 ? 'all in' : 'both in'), who: who.map(s => s.id) }); });
    });
    const pairs = new Map();
    classes.forEach(c => c.students.forEach(s => { if (s.pair) { if (!pairs.has(s.pair)) pairs.set(s.pair, []); pairs.get(s.pair).push({ s, c }); } }));
    pairs.forEach((who, k) => { if (new Set(who.map(w => w.c)).size > 1) out.push({ type: 'pair', text: `Pair ${k} is split: ${list(who.map(w => w.s.name + ' (' + w.c.name + ')'))}.`, who: who.map(w => w.s.id) }); });
    classes.forEach(c => { if (max && c.students.length > max) out.push({ type: 'size', text: `${c.name} has ${c.students.length} students, which is ${c.students.length - max} over the limit of ${max}.`, who: [] }); });
    return out;
  }

  // ---------------------------------------------------------------- saving files

  // Spreadsheets run cells that start with = + - @ as formulas, so those get a leading apostrophe.
  const cell = v => { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const csv = rows => rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
  const columnsCSV = classes => csv([classes.map(c => c.name)].concat(Array.from({ length: Math.max(0, ...classes.map(c => c.students.length)) }, (_, i) => classes.map(c => (c.students[i] ? c.students[i].name : '')))));
  const listCSV = classes => csv([['name', 'academic_rating', 'avoid', 'pair', 'class']].concat(classes.flatMap(c => c.students.map(s => [s.name, s.rating, s.avoid, s.pair, c.name]))));

  root.Sorter = { parse, sizes, sort, repair, mix, check, codes, columnsCSV, listCSV };
  if (typeof module !== 'undefined') module.exports = root.Sorter;
})(typeof window !== 'undefined' ? window : globalThis);
