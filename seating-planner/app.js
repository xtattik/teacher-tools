/* Seating Planner page. Everything is kept in this browser (localStorage); nothing is sent anywhere. */
(function () {
  'use strict';
  const E = window.Seating, D = window.Draw, esc = D.esc, KEY = 'seating-planner-v1';
  const $ = (q, r) => (r || document).querySelector(q), $$ = (q, r) => Array.from((r || document).querySelectorAll(q));
  const clone = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const main = $('#main'), dlg = $('#dlg');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const TAG_COLOURS = ['#b45309', '#b3261e', '#a21caf', '#6d28d9', '#1d4ed8', '#0f766e', '#3f7d20', '#475569'];
  const GENDERS = { F: 'Female', M: 'Male', X: 'Another' };
  const LEVELS = { 1: '1 Needs most support', 2: '2', 3: '3 Middle', 4: '4', 5: '5 Strongest' };

  // ---------------------------------------------------------------- data
  const newTags = () => [
    { name: 'Chatty', rule: 'spread' }, { name: 'Front', rule: 'front' }, { name: 'Near teacher', rule: 'teacher' }, { name: 'Near door', rule: 'door' },
    { name: 'Learning support', rule: 'none' }, { name: 'EAL/D', rule: 'none' }, { name: 'High potential', rule: 'none' }
  ].map((t, i) => Object.assign({ id: E.uid('t'), must: true, colour: TAG_COLOURS[i] }, t));
  const newPlan = (name, count) => {
    const p = Object.assign({ id: E.uid('p'), name, seats: {}, locks: [], history: [] }, E.newRoom());
    E.applyLayout(p, 'rows', E.defaults('rows', count));
    p.layout = { type: 'rows', o: E.defaults('rows', count) };
    return p;
  };
  function newClass(name, students, rules) {
    const p = newPlan('Main plan', students.length);
    return { id: E.uid('c'), name, students, rules: rules || [], tags: newTags(), prefs: { recent: true }, plans: [p], plan: p.id, roll: {}, picked: [] };
  }
  function sample() {
    const names = 'Asha Verma,Ben Carter,Chloe Nguyen,Dan Okafor,Ella Rossi,Finn Murphy,Grace Kim,Harry Lowe,Isla Brown,Jack Tran,Kira Singh,Leo Haddad,Mia Walsh,Noah Petrov,Olive Chan,Poppy Ross,Quinn Adler,Ravi Mehta,Sam Doyle,Sam Fisher,Tara Bose,Umar Aziz,Violet Hart,Will Stone,Yuki Mori,Zane Cole'.split(',');
    const students = E.parseList(names.join('\n')).students, c = newClass('Sample class', students), id = n => students[n].id, tag = n => c.tags[n].id;
    c.sample = true;
    students.forEach((s, i) => { s.gender = 'FMFMFMFMFMFMFMFFXMMFFMFMFM'[i]; s.level = [3, 2, 4, 3, 5, 1, 4, 3, 2, 3, 5, 2, 3, 4, 3, 1, 4, 5, 2, 3, 3, 4, 2, 3, 4, 1][i]; });
    [[3, 0], [9, 0], [11, 0], [25, 0], [5, 1], [22, 1], [15, 2], [16, 3], [5, 4], [15, 4], [24, 5], [4, 6], [17, 6]].forEach(([s, t]) => students[s].tags.push(tag(t)));
    students[22].note = 'Forgets glasses, so needs to be close to the board.';
    c.rules = [{ id: E.uid('r'), type: 'apart', level: 'far', members: [id(1), id(3)], must: true }, { id: E.uid('r'), type: 'apart', level: 'near', members: [id(7), id(23), id(25)], must: true }, { id: E.uid('r'), type: 'together', level: 'next', members: [id(24), id(6)], must: true }];
    const p = c.plans[0], lab = newPlan('Lab groups', 26), o = { size: 4, across: 3, down: 3 };
    E.applyLayout(p, 'pods', o); p.layout = { type: 'pods', o };
    const l = { seats: 6, across: 2, down: 3 }; E.applyLayout(lab, 'lab', l); lab.layout = { type: 'lab', o: l };
    lab.items.push(E.make('fume', 900, 95), E.make('sink', 40, 400, { rot: 90 }));
    c.plans.push(lab);
    c.plans.forEach(q => { q.seats = E.shuffle(c, q).seats; });
    return c;
  }
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d), arr = v => (Array.isArray(v) ? v : []), str = v => (v == null ? '' : String(v));
  // Tidy anything loaded from storage or a backup file, so a damaged file can't break the page.
  function clean(s) {
    const out = { v: 1, classes: [], current: s && s.current };
    arr(s && s.classes).forEach(c => {
      if (!c || typeof c !== 'object') return;
      const students = arr(c.students).filter(x => x && x.id && x.first).map(x => { const o = { id: str(x.id), first: str(x.first), last: str(x.last), tags: arr(x.tags).map(str) }; if (x.sid) o.sid = str(x.sid); if (GENDERS[x.gender]) o.gender = x.gender; if (x.level >= 1 && x.level <= 5) o.level = Math.round(x.level); if (x.note) o.note = str(x.note); return o; });
      const plans = arr(c.plans).map(p => {
        const room = arr(p.room).filter(q => q && isFinite(q.x) && isFinite(q.y)).map(q => ({ x: +q.x, y: +q.y }));
        const items = arr(p.items).filter(i => i && E.KINDS[i.kind] && isFinite(i.x) && isFinite(i.y)).map(i => {
          const k = E.KINDS[i.kind], o = { id: str(i.id), kind: i.kind, x: +i.x, y: +i.y, rot: num(i.rot, 0) };
          if (k.n) o.n = clamp(Math.round(num(i.n, k.n[0])), k.n[1], k.n[2]);
          if (k.w) { o.w = clamp(num(i.w, k.w), 5, 1500); o.h = clamp(num(i.h, k.h), 5, 1500); }
          if (num(i.colour, -1) >= 0) o.colour = Math.round(i.colour) % 8;
          if (i.label) o.label = str(i.label); if (arr(i.off).length) o.off = i.off.map(Number);
          return o;
        });
        const seats = {}; Object.keys(p.seats || {}).forEach(k => { seats[k] = str(p.seats[k]); });
        const layout = p.layout && E.LAYOUTS[p.layout.type] && p.layout.o ? { type: p.layout.type, o: Object.assign(E.defaults(p.layout.type, 24), p.layout.o) } : undefined;
        return Object.assign(room.length > 2 ? { room, items } : E.newRoom(), { id: str(p.id) || E.uid('p'), name: str(p.name) || 'Plan', seats, locks: arr(p.locks).map(str), history: arr(p.history).filter(Array.isArray).slice(-3), layout, frontDepth: num(p.frontDepth, undefined) });
      });
      if (!plans.length) plans.push(newPlan('Main plan', students.length));
      const tags = arr(c.tags).filter(t => t && t.id).map(t => ({ id: str(t.id), name: str(t.name) || 'Tag', rule: E.TAG_RULES[t.rule] ? t.rule : 'none', must: t.must !== false, colour: /^#[0-9a-f]{6}$/i.test(t.colour) ? t.colour : TAG_COLOURS[0] }));
      const ids = new Set(students.map(x => x.id));
      const rules = arr(c.rules).filter(r => r && r.id).map(r => ({ id: str(r.id), type: r.type === 'together' ? 'together' : 'apart', level: str(r.level), members: arr(r.members).map(str).filter(m => ids.has(m)), must: r.must !== false })).filter(r => r.members.length > 1);
      const o = { id: str(c.id) || E.uid('c'), name: str(c.name) || 'Class', students, rules, tags, prefs: Object.assign({}, c.prefs), plans, plan: plans.some(p => p.id === c.plan) ? c.plan : plans[0].id, roll: Object.assign({}, c.roll), picked: arr(c.picked) };
      if (c.sample) o.sample = true;
      out.classes.push(o);
    });
    if (!out.classes.length) out.classes.push(sample());
    if (!out.classes.some(c => c.id === out.current)) out.current = out.classes[0].id;
    return out;
  }

  let canSave = true, state;
  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); canSave = true; } catch (e) { canSave = false; } }
  state = clean(load() || {});
  const ui = { tab: 'seating', sel: null, seat: null, items: [], show: 'names', tags: true, flip: false, block: false, corners: false, corner: null, moving: false, pick: null, guides: null, marquee: null };
  const cls = () => state.classes.find(c => c.id === state.current) || state.classes[0];
  const plan = () => { const c = cls(); return c.plans.find(p => p.id === c.plan) || c.plans[0]; };
  const student = id => cls().students.find(s => s.id === id);

  // Undo keeps earlier copies of the class (but not the roll, which is a record).
  const undo = [], redo = [];
  const snap = () => { const c = cls(), o = Object.assign({}, c); delete o.roll; delete o.picked; return JSON.stringify(o); };
  function keep(before) { if (before !== snap()) { undo.push(before); if (undo.length > 80) undo.shift(); redo.length = 0; } }
  function edit(fn) { const b = snap(), r = fn(cls(), plan()); keep(b); save(); render(); return r; }
  function back(from, to) {
    if (!from.length) return;
    const old = JSON.parse(from.pop()), i = state.classes.findIndex(c => c.id === old.id);
    if (i < 0) return;
    to.push(snap());
    state.classes[i] = Object.assign(old, { roll: state.classes[i].roll, picked: state.classes[i].picked });
    ui.items = ui.items.filter(id => plan().items.some(x => x.id === id)); if (ui.sel && !student(ui.sel)) ui.sel = null;
    save(); render();
  }
  function go(classId, planId) { if (classId) state.current = classId; if (planId) cls().plan = planId; undo.length = redo.length = 0; Object.assign(ui, { sel: null, seat: null, items: [], pick: null, moving: false, corner: null, corners: false, block: false }); save(); render(); }

  let toastTimer;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 4200); }

  // ---------------------------------------------------------------- small builders
  const btn = (act, text, o) => { o = o || {}; return `<button type="button" class="btn ${o.c || ''}" data-act="${act}"${o.v !== undefined ? ` data-v="${esc(o.v)}"` : ''}${o.on !== undefined ? ` aria-pressed="${!!o.on}"` : ''}${o.off ? ' disabled' : ''}${o.t ? ` title="${esc(o.t)}"` : ''}>${text}</button>`; };
  const seg = (act, opts, now, label) => `<div class="seg" role="group" aria-label="${esc(label)}">${opts.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${esc(v)}" aria-pressed="${v === now}">${esc(t)}</button>`).join('')}</div>`;
  const stepper = (act, k, label, v, min, max, shown) => `<div class="stepper"><span>${esc(label)}</span><div><button type="button" data-act="${act}" data-k="${k}" data-v="-1" aria-label="${esc(label)}: less"${v <= min ? ' disabled' : ''}>−</button><output>${esc(shown === undefined ? v : shown)}</output><button type="button" data-act="${act}" data-k="${k}" data-v="1" aria-label="${esc(label)}: more"${v >= max ? ' disabled' : ''}>+</button></div></div>`;
  const chip = (act, v, text, on, colour, extra) => `<button type="button" class="chip" data-act="${act}" data-v="${esc(v)}" aria-pressed="${!!on}"${colour ? ` style="--c:${esc(colour)}"` : ''}${extra || ''}>${esc(text)}</button>`;
  const options = (o, now) => Object.keys(o).map(k => `<option value="${esc(k)}"${String(now) === k ? ' selected' : ''}>${esc(o[k])}</option>`).join('');

  // ---------------------------------------------------------------- drawing the page
  let an, checks, names;
  function refresh() {
    const c = cls(), p = plan(), r = c.roll[today()] || {};
    c.students.forEach(s => { s.away = r[s.id] === 'A'; });
    an = E.analyse(p, E.needCounts(c)); names = E.shortNames(c.students);
    checks = E.check(c, p, an);
  }
  const byId = list => { const o = {}; list.forEach(x => { o[x.id] = x; }); return o; };
  const base = () => ({ an, names, students: byId(cls().students), tags: byId(cls().tags), show: ui.show });
  function problems() {                                 // furniture outside the room or overlapping
    const p = plan(), bad = new Set(), o = p.items.map(i => ({ i, o: E.outline(i), wall: E.KINDS[i.kind].wall }));
    o.forEach((a, x) => {
      if (!a.wall && a.o.some(q => !E.inside(q, p.room) && !p.room.some((w, k) => E.nearestOnSegment(q, w, p.room[(k + 1) % p.room.length]).d < 4))) bad.add(a.i.id);
      if (!a.wall) for (let y = x + 1; y < o.length; y++) if (!o[y].wall && E.gap(a.o, o[y].o) < -4) { bad.add(a.i.id); bad.add(o[y].i.id); }
    });
    return [...bad];
  }
  let badItems = [];
  function stage() {
    const el = $('#plan'); if (!el) return;
    const c = cls(), o = base();
    if (ui.tab === 'room') Object.assign(o, { mode: 'room', selectedItems: ui.items, bad: badItems, block: ui.block, corners: ui.corners, corner: ui.corner, guides: ui.guides, marquee: ui.marquee, frontBand: true, showTags: false });
    else if (ui.tab === 'roll') Object.assign(o, { mode: 'seating', roll: c.roll[today()] || {}, picked: ui.pick, flip: ui.flip });
    else Object.assign(o, { mode: 'seating', showTags: ui.tags, frontBand: ui.tags && c.tags.some(t => t.rule === 'front'), locks: ui.tags ? new Set(plan().locks) : null, selectedStudent: ui.sel, selectedSeat: ui.seat, flip: ui.flip, broken: ui.tags ? new Set(checks.filter(x => !x.ok && x.must).flatMap(x => x.who)) : null });
    el.innerHTML = D.room(plan(), o);
  }
  const focusKey = el => (!el || el === document.body ? null : el.id ? { id: el.id } : { d: JSON.stringify(Object.assign({}, el.dataset)) });
  function render() {
    refresh();
    const f = focusKey(document.activeElement), scroll = $$('.panel, .sheet').map(e => e.scrollTop), was = main.dataset.tab;
    badItems = ui.tab === 'room' ? problems() : [];
    $('#classPick').innerHTML = state.classes.map(c => `<option value="${esc(c.id)}"${c === cls() ? ' selected' : ''}>${esc(c.name)}</option>`).join('') + '<option value="+">New class…</option>';
    $('#planPick').innerHTML = cls().plans.map(p => `<option value="${esc(p.id)}"${p === plan() ? ' selected' : ''}>${esc(p.name)}</option>`).join('') + '<option value="+">New plan…</option>';
    $$('.tabs button').forEach(b => { if (b.dataset.tab === ui.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('#notice').innerHTML = !canSave ? '<div class="bar"><strong>This browser is not letting the page save.</strong> Your changes will be lost when you close it. Use “Classes, plans and backup” to save a file.</div>'
      : cls().sample ? '<div class="bar"><span class="grow">This is a sample class with made-up students. Press <strong>Shuffle</strong>, drag students between seats, or click one to see their settings. Everything stays on this computer.</span>' + btn('newclass', 'Start my own class', { c: 'small main' }) + '</div>' : '';
    main.innerHTML = ui.tab === 'students' ? studentsTab() : `<div class="split"><section class="stage" aria-label="Classroom">${tools()}<div class="plan" id="plan"></div></section><aside class="panel">${ui.tab === 'room' ? roomPanel() : ui.tab === 'roll' ? rollPanel() : seatingPanel()}</aside></div>`;
    main.dataset.tab = ui.tab;
    stage();
    if (was === ui.tab) $$('.panel, .sheet').forEach((e, i) => { e.scrollTop = scroll[i] || 0; });
    if (f && !dlg.open) { const el = f.id ? document.getElementById(f.id) : $$('[data-act],[data-ch],[data-seat],[data-item],[data-tab]').find(e => JSON.stringify(Object.assign({}, e.dataset)) === f.d); if (el) el.focus({ preventScroll: true }); }
  }
  function tools() {
    const u = btn('undo', 'Undo', { c: 'small', off: !undo.length }) + btn('redo', 'Redo', { c: 'small', off: !redo.length }) + '<span class="sep"></span>';
    if (ui.tab === 'room') {
      const n = ui.items.length;
      return `<div class="tools">${u}${btn('rot', 'Turn 90°', { c: 'small', v: 90, off: !n })}${btn('rot', 'Turn 15°', { c: 'small', v: 15, off: !n })}${btn('copy', 'Copy', { c: 'small', off: !n })}${btn('del', 'Remove', { c: 'small', off: !n })}<span class="sep"></span>${btn('all', 'Select all seating', { c: 'small' })}${btn('block', 'Block seats', { c: 'small', on: ui.block, t: 'Choose seats nobody should use' })}</div>`;
    }
    return `<div class="tools">${ui.tab === 'seating' ? u : ''}${seg('show', [['names', 'Names'], ['numbers', 'Numbers'], ['both', 'Both']], ui.show, 'Seats show')}${btn('flip', 'Flip view', { c: 'small', on: ui.flip, t: 'See the room from the front, as you do when teaching' })}${ui.tab === 'seating' ? btn('tags', 'Hide private details', { c: 'small', on: !ui.tags, t: 'Hides tags, locks and rule warnings on the plan' }) : ''}</div>`;
  }

  // ---- Seating
  const mark = c => (c.ok ? '<span class="mark ok">Kept</span>' : c.waiting ? '<span class="mark wait">Not seated</span>' : `<span class="mark no">${c.must ? 'Not kept' : 'Missed'}</span>`);
  const waiting = () => { const s = new Set(Object.values(plan().seats)); return cls().students.filter(x => !s.has(x.id)); };
  function seatingPanel() {
    if (ui.sel && student(ui.sel)) return studentPanel(student(ui.sel));
    const c = cls(), w = waiting(), seatObj = ui.seat && an.all.find(s => s.key === ui.seat);
    if (seatObj) return `<div class="row between"><h2>${seatObj.off ? 'Blocked seat' : 'Empty seat ' + seatObj.num}</h2><button type="button" class="x" data-act="close" aria-label="Close">×</button></div>
      <p style="margin:10px 0">${btn('offseat', seatObj.off ? 'Use this seat again' : 'Keep this seat empty', { v: seatObj.key })}</p>
      ${seatObj.off ? '' : `<h3>Seat someone here</h3><div class="names">${c.students.map(s => `<button type="button" data-act="seathere" data-v="${esc(s.id)}">${esc(names[s.id])}</button>`).join('')}</div>`}`;
    const must = checks.filter(x => x.must), bad = must.filter(x => !x.ok && !x.waiting), missed = checks.filter(x => !x.must && !x.ok && !x.waiting), locks = plan().locks.length;
    const status = !checks.length ? '<div class="status none">No rules yet. Click a student to add tags or keep them apart from someone.</div>'
      : bad.length ? `<div class="status bad">${bad.length} of ${must.length} rules not kept</div>` : must.some(x => x.waiting) ? '<div class="status none">Some students with rules have no seat yet.</div>' : `<div class="status ok">All ${must.length} rules kept${missed.length ? ', ' + missed.length + ' “try to” missed' : ''}</div>`;
    return `${btn('shuffle', 'Shuffle', { c: 'main big', off: !c.students.length || !an.seats.length })}
      <p class="muted small-text" style="margin-top:6px">Makes a new plan that keeps your rules. ${locks ? locks + (locks === 1 ? ' locked student stays' : ' locked students stay') + ' put.' : ''}</p>
      ${status}
      ${[...bad, ...missed].length ? '<ul class="rules">' + [...bad, ...missed].map(x => `<li>${mark(x)}<span>${esc(x.text)}${x.hint ? `<small>${esc(x.hint)}</small>` : ''}</span></li>`).join('') + '</ul>' : ''}
      <div class="tray" id="tray"><div class="row between"><strong>${w.length ? w.length + ' without a seat' : 'Everyone has a seat'}</strong><span class="muted small-text">${an.seats.length} seats, ${c.students.length} students</span></div>
        ${w.length ? `<div class="chips" style="margin-top:8px">${w.map(s => `<button type="button" class="chip wait" data-stu="${esc(s.id)}" data-act="pickstu" data-v="${esc(s.id)}">${esc(names[s.id])}</button>`).join('')}</div>` : ''}
        <p class="muted small-text" style="margin-top:6px">${w.length ? 'Drag a name onto a seat.' : 'Drag a student here to take them off the plan.'}</p></div>
      <div class="row">${btn('lockall', 'Lock everyone', { c: 'small' })}${btn('unlockall', 'Unlock all', { c: 'small', off: !locks })}${btn('clearseats', 'Clear seats', { c: 'small', off: !Object.keys(plan().seats).length })}</div>
      ${w.length && an.seats.length < c.students.length ? `<p style="margin-top:10px">There aren’t enough seats. ${btn('toroom', 'Add desks', { c: 'small' })}</p>` : ''}
      <hr><h3 style="margin-top:0">When you shuffle</h3>${prefsHtml()}
      <hr><div class="legend">${c.tags.filter(t => c.students.some(s => s.tags.includes(t.id))).map(t => `<span><span class="code" style="background:${esc(t.colour)}">${esc(D.code(t))}</span>${esc(t.name)}</span>`).join('')}</div>
      <p class="muted small-text" style="margin-top:8px">Drag a student onto another seat to move or swap them. Click a student for their tags, rules and lock.</p>`;
  }
  function prefsHtml() {
    const p = cls().prefs, sw = (k, on, t, d) => `<label class="switch"><input type="checkbox" data-ch="pref" data-k="${k}"${on ? ' checked' : ''}><span>${t}<small>${d}</small></span></label>`;
    return `<div class="field"><span>Gender at each table</span>${seg('prefgender', [['', 'Any'], ['mix', 'Mix'], ['same', 'Group']], p.gender || '', 'Gender at each table')}</div>
      <div class="field"><span>Levels at each table</span>${seg('preflevel', [['', 'Any'], ['mix', 'Mix'], ['same', 'Group']], p.level || '', 'Levels at each table')}</div>
      ${sw('recent', p.recent !== false, 'Give students new neighbours', 'Looks back at the last three shuffles')}${sw('move', p.move, 'Everyone moves', 'Nobody keeps the seat they have now')}${sw('frontFirst', p.frontFirst, 'Fill the front first', 'Leaves the empty seats at the back')}`;
  }
  const ruleText = r => E.listNames(r.members.map(m => names[m])) + (r.type === 'apart' ? (r.level === 'far' ? ': well apart' : ': not near each other') : r.level === 'table' ? ': same table' : ': side by side');
  function studentPanel(s) {
    const c = cls(), seat = an.seats.find(x => plan().seats[x.key] === s.id), locked = plan().locks.includes(s.id), rules = c.rules.filter(r => r.members.includes(s.id));
    if (ui.moving) return `<h2>Move ${esc(names[s.id])}</h2><p style="margin:10px 0">Click the seat to move to. If someone is already there, they swap.</p>${btn('stopmove', 'Cancel')}`;
    return `<div class="row between"><div><h2>${esc(E.fullName(s))}</h2><p class="muted small-text">${seat ? 'Seat ' + seat.num : 'No seat yet'}</p></div><button type="button" class="x" data-act="close" aria-label="Close">×</button></div>
      <h3>Tags</h3><div class="chips">${c.tags.map(t => chip('tag', t.id, t.name, s.tags.includes(t.id), t.colour, ` data-s="${esc(s.id)}"`)).join('')}<button type="button" class="chip" data-act="newtag">+ New tag</button></div>
      <h3>Seat</h3>
      <label class="switch"><input type="checkbox" data-ch="lock"${locked ? ' checked' : ''}${seat ? '' : ' disabled'}><span>Lock to this seat<small>Shuffle won’t move them</small></span></label>
      <label class="switch"><input type="checkbox" data-ch="away"${s.away ? ' checked' : ''}><span>Away today<small>Also marks them away on today’s roll</small></span></label>
      <div class="row" style="margin-top:4px">${btn('move', seat ? 'Move or swap' : 'Choose a seat', { c: 'small' })}${btn('unseat', 'Take off the plan', { c: 'small', off: !seat })}</div>
      <h3>Rules with other students</h3>
      ${rules.length ? '<ul class="rules">' + rules.map(r => { const k = checks.find(x => x.rule === r.id); return `<li>${k ? mark(k) : ''}<span>${esc(ruleText(r))}</span><button type="button" class="link" data-act="editrule" data-v="${esc(r.id)}">Change</button></li>`; }).join('') + '</ul>' : '<p class="muted small-text">None yet.</p>'}
      <div class="row" style="margin-top:8px">${btn('newrule', 'Keep apart from…', { c: 'small', v: 'apart' })}${btn('newrule', 'Sit with…', { c: 'small', v: 'together' })}</div>
      <h3>About</h3>
      <div class="row"><label class="grow small-text">Gender<div class="field" style="margin:2px 0"><select data-ch="gender" data-s="${esc(s.id)}"><option value="">Not set</option>${options(GENDERS, s.gender)}</select></div></label><label class="grow small-text">Level<div class="field" style="margin:2px 0"><select data-ch="level" data-s="${esc(s.id)}"><option value="">Not set</option>${options(LEVELS, s.level)}</select></div></label></div>
      <label class="field"><span>Private note</span><textarea rows="2" data-ch="note" data-s="${esc(s.id)}">${esc(s.note)}</textarea></label>
      ${btn('editstudent', 'Edit name', { c: 'small', v: s.id })}`;
  }

  // ---- Room
  const PALETTE = [['Desks', ['desk', 'double', 'tridesk', 'trapdesk']], ['Tables', ['long', 'round', 'square', 'hex', 'half', 'trap', 'tri', 'mat']], ['Science lab', ['island', 'bench', 'demo', 'sink', 'fume', 'shower']], ['Room', ['teacher', 'board', 'screen', 'door', 'window', 'shelf', 'cupboard', 'other']]];
  const m = v => (v / 100).toFixed(1) + ' m';
  function roomPanel() {
    const p = plan(), sel = p.items.filter(i => ui.items.includes(i.id)), b = E.bounds(p.room), L = p.layout;
    const head = sel.length ? itemPanel(sel) : ui.block ? '<h2>Block seats</h2><p style="margin:8px 0">Click a seat to keep it empty. Click it again to use it.</p>' + btn('block', 'Done', { c: 'main' }) + '<hr>' : '';
    const layoutBox = L ? `<div class="box" style="margin-top:10px;padding:10px 12px"><strong>${esc(E.LAYOUTS[L.type].name)}</strong>${Object.keys(E.LAYOUTS[L.type].fields).map(k => {
      const f = E.LAYOUTS[L.type].fields[k];
      if (k === 'kind') return `<label class="field"><span>${f[0]}</span><select data-ch="laykind">${options(Object.fromEntries(f[1].map(x => [x, E.KINDS[x].name])), L.o.kind)}</select></label>`;
      if (k === 'seats' && L.type === 'tables') { if (E.TABLE_SEATS[L.o.kind]) return ''; const n = E.KINDS[L.o.kind].n; return stepper('lay', k, f[0], L.o.seats, n[1], Math.min(n[2], 10)); }
      return stepper('lay', k, f[0], L.o[k], f[1], f[2]);
    }).join('')}</div>` : '';
    return `${head}
      ${badItems.length ? `<div class="status bad">${badItems.length} ${badItems.length === 1 ? 'piece is' : 'pieces are'} overlapping or outside the room (red outline).</div>` : ''}
      <h2>Start from a layout</h2><p class="muted small-text" style="margin:2px 0 8px">Replaces the desks. The board, doors and other furniture stay.</p>
      <div class="pal">${Object.keys(E.LAYOUTS).map(k => `<button type="button" data-act="layout" data-v="${k}" aria-pressed="${!!L && L.type === k}">${D.layoutIcon(k)}${E.LAYOUTS[k].name}</button>`).join('')}</div>${layoutBox}
      <p style="margin-top:10px"><strong>${an.seats.length} seats</strong> for ${cls().students.length} students</p>${checks.some(x => x.must && !x.ok) ? '<div class="status none">Some rules aren’t kept in this arrangement. ' + btn('shuffle', 'Shuffle', { c: 'small main' }) + '</div>' : ''}<p>${btn('trim', 'Remove empty desks', { c: 'small', t: 'Takes away desks and tables nobody sits at' })}</p>
      <hr><h2>Add furniture</h2><p class="muted small-text">Click to add, then drag it into place.</p>
      ${PALETTE.map(([t, ks]) => `<h3>${t}</h3><div class="pal">${ks.map(k => `<button type="button" data-act="add" data-v="${k}">${D.icon(k)}${E.KINDS[k].name}</button>`).join('')}</div>`).join('')}
      <hr><h2>Room</h2>
      <div class="pal" style="margin-top:8px">${Object.keys(E.ROOM_SHAPES).map(k => `<button type="button" data-act="shape" data-v="${k}">${D.shapeIcon(k)}${E.ROOM_SHAPES[k].name}</button>`).join('')}</div>
      ${stepper('size', 'w', 'Width (across the page)', b.w, 400, 2000, m(b.w))}${stepper('size', 'h', 'Length (down the page)', b.h, 400, 2000, m(b.h))}
      <div class="row" style="margin:8px 0">${btn('corners', ui.corners ? 'Finish walls' : 'Drag the walls', { c: 'small', on: ui.corners })}${ui.corners && ui.corner !== null ? btn('delcorner', 'Remove this corner', { c: 'small', off: p.room.length < 4 }) : ''}${btn('turnroom', 'Turn the room', { c: 'small' })}</div>
      ${ui.corners ? '<p class="muted small-text">Drag a purple corner to move it. Click a + to add a corner.</p>' : ''}
      ${stepper('depth', 'd', 'Depth of the front area', p.frontDepth || 40, 40, 440, an.zones.front.size + (an.zones.front.size === 1 ? ' seat' : ' seats'))}
      <p class="muted small-text">The yellow area counts as “the front”. It follows the board, so put the board on the wall you teach from.</p>`;
  }
  function itemPanel(sel) {
    const it = sel[0], k = E.KINDS[it.kind], one = sel.length === 1, seats = sel.filter(E.hasSeats);
    let h = `<div class="row between"><h2>${one ? esc(k.name) : sel.length + ' pieces selected'}</h2><button type="button" class="x" data-act="close" aria-label="Close">×</button></div>`;
    if (one && k.n) h += stepper('seatn', 'n', it.kind === 'mat' ? 'Places' : 'Seats', it.n, k.n[1], k.n[2]);
    if (one && k.w) h += `<div class="row" style="margin-top:8px"><label>Width (cm)<br><input type="number" min="20" max="1500" step="5" data-ch="iw" value="${Math.round(it.w)}"></label>${k.wall ? '' : `<label>Depth (cm)<br><input type="number" min="20" max="1500" step="5" data-ch="ih" value="${Math.round(it.h)}"></label>`}</div>`;
    if (one && k.group !== 'desk') h += `<label class="field"><span>Label</span><input type="text" maxlength="24" data-ch="ilabel" value="${esc(it.label)}" placeholder="${seats.length ? 'Table name' : 'Optional'}"></label>`;
    if (seats.length || it.kind === 'other') h += `<div class="field"><span>Colour</span><div class="swatches"><button type="button" data-act="colour" data-v="-1" style="background:#e6cfa6" aria-label="Plain" aria-pressed="${!(it.colour >= 0)}"></button>${D.COLOURS.map((c, i) => `<button type="button" data-act="colour" data-v="${i}" style="background:${c[0]}" aria-label="${D.COLOUR_NAMES[i]}" aria-pressed="${it.colour === i}"></button>`).join('')}</div></div>`;
    return h + '<p class="muted small-text">Arrow keys nudge it. R turns it, Delete removes it. Drag across the floor, or hold Shift and click, to select several.</p><hr>';
  }

  // ---- Students and rules
  function studentsTab() {
    const c = cls(), pr = byId(c.tags);
    return `<div class="sheet"><section class="box"><div class="row between"><div><h2>${esc(c.name)}</h2><p class="muted small-text">${c.students.length} students. Levels and tags are private and never appear when you show the class.</p></div><div class="row">${btn('addstudents', 'Add students', { c: 'main' })}${btn('sortstudents', 'Sort by surname', { c: 'small' })}</div></div>
      ${c.students.length ? `<table class="list"><thead><tr><th>Student</th><th>Gender</th><th>Level</th><th>Tags</th><th>Rules</th></tr></thead><tbody>${c.students.map(s => {
        const n = c.rules.filter(r => r.members.includes(s.id)).length;
        return `<tr><td><button type="button" class="link name" data-act="editstudent" data-v="${esc(s.id)}">${esc(E.fullName(s))}</button>${s.note ? `<div class="muted small-text">${esc(s.note)}</div>` : ''}</td>
        <td><select data-ch="gender" data-s="${esc(s.id)}" aria-label="Gender of ${esc(E.fullName(s))}"><option value="">–</option>${options(GENDERS, s.gender)}</select></td>
        <td><select data-ch="level" data-s="${esc(s.id)}" aria-label="Level of ${esc(E.fullName(s))}"><option value="">–</option>${options({ 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 }, s.level)}</select></td>
        <td><div class="chips">${c.tags.map(t => chip('tag', t.id, t.name, s.tags.includes(t.id), t.colour, ` data-s="${esc(s.id)}"`)).join('')}</div></td>
        <td><button type="button" class="link" data-act="ruleswith" data-v="${esc(s.id)}" aria-label="Rules for ${esc(E.fullName(s))}">${n ? n + (n === 1 ? ' rule' : ' rules') : 'Add'}</button></td></tr>`;
      }).join('')}</tbody></table>` : '<p style="margin-top:14px">No students yet. Press <strong>Add students</strong> and paste your class list.</p>'}</section>
      <div><section class="box"><div class="row between"><h2>Apart and together</h2>${btn('newrule', 'Add a rule', { c: 'small main', off: c.students.length < 2 })}</div>
        ${c.rules.length ? '<ul class="rules">' + c.rules.map(r => { const k = checks.find(x => x.rule === r.id); return `<li>${k ? mark(k) : ''}<span>${esc(ruleText(r))}${r.must ? '' : '<small>Try to</small>'}${k && k.hint ? `<small>${esc(k.hint)}</small>` : ''}</span><button type="button" class="link" data-act="editrule" data-v="${esc(r.id)}">Change</button></li>`; }).join('') + '</ul>' : '<p class="muted" style="margin-top:6px">No rules yet.</p>'}</section>
      <section class="box" style="margin-top:14px"><div class="row between"><h2>Tags</h2>${btn('newtag', 'New tag', { c: 'small' })}</div><p class="muted small-text">A tag can carry a seating rule for everyone who has it.</p>
        ${c.tags.map(t => { const ks = checks.filter(x => x.tag === t.id), bad = ks.filter(x => !x.ok && !x.waiting); return `<div class="tagrow"><span class="code" style="background:${esc(t.colour)}">${esc(D.code(pr[t.id]))}</span><span class="grow"><strong>${esc(t.name)}</strong><br><span class="muted small-text">${esc(E.TAG_RULES[t.rule])}${t.rule !== 'none' && !t.must ? ' (try to)' : ''}</span></span>${ks.length ? (bad.length ? '<span class="mark no">Not kept</span>' : '<span class="mark ok">Kept</span>') : ''}<button type="button" class="link" data-act="edittag" data-v="${esc(t.id)}">Change</button></div>`; }).join('')}</section>
      <section class="box" style="margin-top:14px"><h2>When you shuffle</h2>${prefsHtml()}</section></div></div>`;
  }

  // ---- Roll and picker
  function rollPanel() {
    const c = cls(), r = c.roll[today()] || {}, n = v => c.students.filter(s => r[s.id] === v), P = n('P'), A = n('A'), L = n('L'), left = c.students.length - P.length - A.length - L.length, days = Object.keys(c.roll).length;
    const w = waiting(), pickable = c.students.filter(s => r[s.id] !== 'A'), still = pickable.filter(s => !c.picked.includes(s.id));
    return `<h2>Roll for ${new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      <p class="muted small-text" style="margin:4px 0 8px">Click a student once for here, again for away, and again for late.</p>
      <div class="count P"><span>Here</span><span>${P.length}</span></div><div class="count A"><span>Away${A.length ? ': ' + esc(E.listNames(A.map(s => names[s.id]))) : ''}</span><span>${A.length}</span></div><div class="count L"><span>Late${L.length ? ': ' + esc(E.listNames(L.map(s => names[s.id]))) : ''}</span><span>${L.length}</span></div><div class="count"><span>Not marked</span><span>${left}</span></div>
      ${w.length ? `<h3>Not on the plan</h3><div class="chips">${w.map(s => chip('rollone', s.id, names[s.id] + ({ P: ': here', A: ': away', L: ': late' }[r[s.id]] || ''), !!r[s.id])).join('')}</div>` : ''}
      <div class="row" style="margin-top:10px">${btn('rollrest', left ? 'Mark the other ' + left + ' here' : 'Everyone is marked', { c: 'main', off: !left })}${btn('rollclear', 'Start again', { c: 'small', off: left === c.students.length })}</div>
      <p class="muted small-text" style="margin-top:8px">Kept for each day on this computer. This is not your school’s official roll.</p>${btn('rollcsv', 'Save roll as a spreadsheet (' + days + (days === 1 ? ' day)' : ' days)'), { c: 'small', off: !days })}
      <hr><h2>Pick a student</h2>${ui.pick && student(ui.pick) ? `<div class="picked" aria-live="polite">${esc(names[ui.pick])}</div>` : '<p class="muted small-text" style="margin:4px 0 10px">Chooses someone at random and highlights their seat. Nobody is picked twice until everyone has had a turn.</p>'}
      <div class="row">${btn('pick', 'Pick someone', { c: 'main', off: !pickable.length })}${btn('pickreset', 'Reset turns', { c: 'small', off: !c.picked.length })}</div><p class="muted small-text" style="margin-top:6px">${still.length} still to be picked. Students marked away are skipped.</p>`;
  }

  // ---------------------------------------------------------------- dialogs
  let dialogActs = {};
  function dialog(html, acts) { dialogActs = acts || {}; dlg.innerHTML = `<form method="dialog">${html}</form>`; if (!dlg.open) dlg.showModal(); const f = $('[autofocus]', dlg); if (f) f.focus(); }
  const closeDialog = () => { dlg.close(); dlg.innerHTML = ''; };
  const foot = (ok, label, extra) => `<div class="foot">${extra || ''}${btn('cancel', 'Cancel')}${btn(ok, label, { c: 'main' })}</div>`;
  function confirmBox(title, text, label, fn) { dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="foot">${btn('cancel', 'Cancel')}${btn('yes', label, { c: 'danger' })}</div>`, { yes: () => { closeDialog(); fn(); } }); }
  function askName(title, value, label, fn, more) { dialog(`<h2>${esc(title)}</h2><label class="field"><span>Name</span><input type="text" id="askName" maxlength="40" value="${esc(value)}" autofocus></label>${more || ''}${foot('ok', label)}`, { ok: () => { const v = $('#askName').value.trim(); if (!v) return $('#askName').focus(); fn(v); } }); $('#askName').select(); }

  function ruleDialog(rule, type, first) {
    const r = rule ? clone(rule) : { type: type || 'apart', level: 'near', members: first ? [first] : [], must: true };
    const draw = () => {
      const y = $('.names', dlg) ? $('.names', dlg).scrollTop : 0;
      if (r.type === 'apart' && !['near', 'far'].includes(r.level)) r.level = 'near';
      if (r.type === 'together' && !['next', 'table'].includes(r.level)) r.level = 'next';
      dialog(`<h2>${rule ? 'Change rule' : 'Apart or together'}</h2><div class="row">${seg('rt', [['apart', 'Keep apart'], ['together', 'Keep together']], r.type, 'Kind of rule')}</div>
        <div class="field"><span>How strictly?</span>${r.type === 'apart' ? seg('rl', [['near', 'Not near each other'], ['far', 'Well apart']], r.level, 'Distance') : seg('rl', [['next', 'Side by side'], ['table', 'At the same table']], r.level, 'Distance')}
        <p class="muted small-text" style="margin-top:4px">${{ near: 'Not beside, in front of or behind each other.', far: 'At different tables, at least two or three seats away.', next: 'In neighbouring seats.', table: 'Anywhere at the same table or group of desks.' }[r.level]}</p></div>
        <div class="field"><span>Which students? Click everyone this rule is for.</span><div class="names">${cls().students.map(s => `<button type="button" data-act="rm" data-v="${esc(s.id)}" aria-pressed="${r.members.includes(s.id)}">${esc(names[s.id])}</button>`).join('')}</div></div>
        <label class="switch"><input type="checkbox" id="rTry"${r.must ? '' : ' checked'}><span>Just try<small>Shuffle can break this one if it has to</small></span></label>
        <div class="foot">${rule ? btn('rdel', 'Delete rule', { c: 'danger' }) + '<span class="grow"></span>' : ''}${btn('cancel', 'Cancel')}${btn('rok', rule ? 'Save' : 'Add rule', { c: 'main', off: r.members.length < 2 })}</div>`, {
        rt: d => { r.type = d.v; draw(); }, rl: d => { r.level = d.v; draw(); }, rm: d => { r.members = r.members.includes(d.v) ? r.members.filter(x => x !== d.v) : r.members.concat(d.v); r.must = !$('#rTry').checked; draw(); const el = $(`[data-act=rm][data-v="${CSS.escape(d.v)}"]`, dlg); if (el) el.focus(); },
        rok: () => { r.must = !$('#rTry').checked; closeDialog(); edit(c => { if (rule) Object.assign(c.rules.find(x => x.id === rule.id), r); else c.rules.push(Object.assign({ id: E.uid('r') }, r)); }); },
        rdel: () => { closeDialog(); edit(c => { c.rules = c.rules.filter(x => x.id !== rule.id); }); }
      });
      $('.names', dlg).scrollTop = y;
    };
    draw();
  }
  function tagDialog(tag, forStudent) {
    const t = tag ? clone(tag) : { name: '', rule: 'none', must: true, colour: TAG_COLOURS[cls().tags.length % 8] };
    dialog(`<h2>${tag ? 'Change tag' : 'New tag'}</h2><label class="field"><span>Name</span><input type="text" id="tName" maxlength="24" value="${esc(t.name)}" placeholder="Such as: Reader, Left-handed, Lab leader" autofocus></label>
      <label class="field"><span>Seating rule for everyone with this tag</span><select id="tRule">${options(E.TAG_RULES, t.rule)}</select></label>
      <label class="switch"><input type="checkbox" id="tTry"${t.must ? '' : ' checked'}><span>Just try<small>Shuffle can break this one if it has to</small></span></label>
      <div class="field"><span>Colour</span><div class="swatches">${TAG_COLOURS.map(c => `<button type="button" data-act="tc" data-v="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === t.colour}"></button>`).join('')}</div></div>
      <div class="foot">${tag ? btn('tdel', 'Delete tag', { c: 'danger' }) + '<span class="grow"></span>' : ''}${btn('cancel', 'Cancel')}${btn('tok', tag ? 'Save' : 'Add tag', { c: 'main' })}</div>`, {
      tc: d => { t.colour = d.v; $$('[data-act=tc]', dlg).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === d.v)); },
      tok: () => {
        t.name = $('#tName').value.trim(); if (!t.name) return $('#tName').focus();
        t.rule = $('#tRule').value; t.must = !$('#tTry').checked; closeDialog();
        edit(c => { if (tag) Object.assign(c.tags.find(x => x.id === tag.id), t); else { t.id = E.uid('t'); c.tags.push(t); if (forStudent) student(forStudent).tags.push(t.id); } });
      },
      tdel: () => { closeDialog(); edit(c => { c.tags = c.tags.filter(x => x.id !== tag.id); c.students.forEach(s => { s.tags = s.tags.filter(x => x !== tag.id); }); }); }
    });
  }
  const PASTE = `<label class="field"><span>Class list</span><textarea id="lst" rows="9" placeholder="One student on each line, such as:&#10;Ana Lee&#10;Smith, Ben"></textarea></label>
    <p class="muted small-text">You can paste names from a spreadsheet, or open a CSV file. Files from your marks database (class list) and Student Sorter work too, including levels, “avoid” and “pair”.</p><p style="margin-top:8px"><input type="file" id="lstFile" accept=".csv,.txt,.tsv" aria-label="Open a class list file"></p><p class="small-text" style="margin-top:8px">Not sure what to put in the file? ${btn('demofill', 'Try the demo class', { c: 'small' })} ${btn('demofile', 'Save the demo file', { c: 'small' })}</p><p id="lstNote" class="small-text" style="margin-top:6px;font-weight:600"></p>`;
  function wirePaste() {
    const t = $('#lst'), note = () => { const r = E.parseList(t.value); $('#lstNote').textContent = r.students.length ? 'Found ' + r.students.length + ' students' + (r.rules.length ? ' and ' + r.rules.length + ' rules' : '') + ', starting with ' + E.fullName(r.students[0]) + '.' : ''; };
    t.oninput = note;
    $('[data-act=demofill]', dlg).onclick = () => { t.value = window.DEMO_CLASS_CSV; note(); };
    $('[data-act=demofile]', dlg).onclick = () => download('demo-class.csv', '\uFEFF' + window.DEMO_CLASS_CSV, 'text/csv');
    $('#lstFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(x => { t.value = x; note(); }); };
  }
  function newClassDialog() {
    const plans = state.classes.filter(c => !c.sample).flatMap(c => c.plans.map(p => [p.id, c.name + ': ' + p.name]));
    dialog(`<h2>New class</h2><label class="field"><span>Class name</span><input type="text" id="cName" maxlength="40" placeholder="Such as: 8 Science 2" autofocus></label>${PASTE}
      ${plans.length ? `<label class="field"><span>Classroom</span><select id="cRoom"><option value="">New room</option>${plans.map(([v, t]) => `<option value="${esc(v)}">Copy the room from ${esc(t)}</option>`).join('')}</select></label>` : ''}${foot('ok', 'Create class')}`, {
      ok: () => {
        const name = $('#cName').value.trim(); if (!name) return $('#cName').focus();
        const r = E.parseList($('#lst').value), c = newClass(name, r.students, r.rules), src = $('#cRoom') && state.classes.flatMap(x => x.plans).find(p => p.id === $('#cRoom').value);
        if (src) Object.assign(c.plans[0], { room: clone(src.room), items: clone(src.items), layout: clone(src.layout || null) || undefined, frontDepth: src.frontDepth });
        c.plans[0].seats = E.shuffle(c, c.plans[0]).seats;
        state.classes = state.classes.concat(c); closeDialog(); ui.tab = r.students.length ? 'seating' : 'students'; go(c.id);
      }
    });
    wirePaste();
  }
  const addStudentsDialog = () => {
    dialog(`<h2>Add students to ${esc(cls().name)}</h2>${PASTE}${foot('ok', 'Add students')}`, { ok: () => {
      const r = E.parseList($('#lst').value); if (!r.students.length) return $('#lst').focus();
      closeDialog();
      const have = new Set(cls().students.map(s => E.fullName(s).toLowerCase())), fresh = r.students.filter(s => !have.has(E.fullName(s).toLowerCase())), ids = new Set(fresh.map(s => s.id));
      edit((c, p) => { c.students.push(...fresh); c.rules.push(...r.rules.filter(q => q.members.every(x => ids.has(x)))); delete c.sample; c.plans.forEach(q => E.reseat(c, q, fresh.map(s => s.id))); });
      const skipped = r.students.length - fresh.length;
      toast(fresh.length + ' students added.' + (skipped ? ' ' + skipped + ' were already in the class.' : ''));
    } }); wirePaste(); $('#lst').focus();
  };
  function studentDialog(s) {
    dialog(`<h2>Edit student</h2><label class="field"><span>First name</span><input type="text" id="sF" maxlength="40" value="${esc(s.first)}" autofocus></label><label class="field"><span>Last name</span><input type="text" id="sL" maxlength="40" value="${esc(s.last)}"></label><label class="field"><span>Private note</span><textarea id="sN" rows="2">${esc(s.note)}</textarea></label>
      <div class="foot">${btn('sdel', 'Remove from class', { c: 'danger' })}<span class="grow"></span>${btn('cancel', 'Cancel')}${btn('ok', 'Save', { c: 'main' })}</div>`, {
      ok: () => { const f = $('#sF').value.trim(); if (!f) return $('#sF').focus(); const l = $('#sL').value.trim(), n = $('#sN').value.trim(); closeDialog(); edit(() => Object.assign(student(s.id), { first: f, last: l, note: n })); },
      sdel: () => { closeDialog(); edit(c => { c.students = c.students.filter(x => x.id !== s.id); c.rules.forEach(r => { r.members = r.members.filter(x => x !== s.id); }); c.rules = c.rules.filter(r => r.members.length > 1); c.plans.forEach(p => E.reseat(c, p)); }); toast(E.fullName(s) + ' removed. Press Undo to bring them back.'); }
    });
  }
  function filesDialog() {
    const c = cls();
    dialog(`<h2>Classes</h2>${state.classes.map(x => `<div class="item"><span class="grow"><strong>${esc(x.name)}</strong>${x === c ? ' (open)' : ''}<br><span class="muted small-text">${x.students.length} students</span></span>${x === c ? '' : btn('copen', 'Open', { c: 'small', v: x.id })}${btn('cname', 'Rename', { c: 'small', v: x.id })}${btn('ccopy', 'Copy', { c: 'small', v: x.id })}${btn('cdel', 'Delete', { c: 'small danger', v: x.id })}</div>`).join('')}<p style="margin-top:10px">${btn('newclass', 'New class', { c: 'small main' })}</p>
      <hr><h2>Plans for ${esc(c.name)}</h2><p class="muted small-text">Each plan has its own room and seats. Use them for a second classroom, prac groups or exams.</p>${c.plans.map(p => `<div class="item"><span class="grow"><strong>${esc(p.name)}</strong>${p === plan() ? ' (open)' : ''}</span>${p === plan() ? '' : btn('popen', 'Open', { c: 'small', v: p.id })}${btn('pname', 'Rename', { c: 'small', v: p.id })}${btn('pdel', 'Delete', { c: 'small danger', v: p.id, off: c.plans.length < 2 })}</div>`).join('')}<p style="margin-top:10px">${btn('newplan', 'New plan', { c: 'small main' })}</p>
      <hr><h2>Backup</h2><p class="muted small-text">Your classes are saved only in this browser on this computer. Clearing the browser’s data deletes them, so save a backup now and then. The file includes names, tags and notes, so keep it somewhere private.</p>
      <div class="row" style="margin-top:8px">${btn('backup', 'Save a backup file', { c: 'small' })}<label class="btn small" style="cursor:pointer">Open a backup<input type="file" id="restore" accept=".json" style="width:1px;height:1px;opacity:0;position:absolute"></label></div><div class="foot">${btn('cancel', 'Close')}</div>`, {
      copen: d => { closeDialog(); go(d.v); }, popen: d => { closeDialog(); go(null, d.v); },
      cname: d => { const x = state.classes.find(q => q.id === d.v); askName('Rename class', x.name, 'Save', v => { x.name = v; save(); render(); filesDialog(); }); },
      pname: d => { const x = c.plans.find(q => q.id === d.v); askName('Rename plan', x.name, 'Save', v => { x.name = v; save(); render(); filesDialog(); }); },
      ccopy: d => { const x = clone(state.classes.find(q => q.id === d.v)); x.id = E.uid('c'); x.name += ' (copy)'; x.roll = {}; x.picked = []; state.classes.push(x); save(); render(); filesDialog(); },
      cdel: d => { const x = state.classes.find(q => q.id === d.v); confirmBox('Delete ' + x.name + '?', 'This deletes its students, plans and roll from this computer. It can’t be undone.', 'Delete class', () => { state.classes = state.classes.filter(q => q !== x); state = clean(state); go(state.current); }); },
      pdel: d => { const x = c.plans.find(q => q.id === d.v); confirmBox('Delete the plan ' + x.name + '?', 'The students stay in the class. The room and seats in this plan can’t be brought back.', 'Delete plan', () => { c.plans = c.plans.filter(q => q !== x); if (c.plan === x.id) c.plan = c.plans[0].id; go(); }); },
      backup: () => { download('seating-planner-backup-' + today() + '.json', JSON.stringify(state), 'application/json'); }
    });
    $('#restore').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => {
      let d; try { d = JSON.parse(t); } catch (err) { d = null; }
      if (!d || !Array.isArray(d.classes) || !d.classes.length) { closeDialog(); return toast('That file isn’t a Seating Planner backup.'); }
      const back = clean(d), inn = back.classes, same = inn.filter(x => state.classes.some(q => q.id === x.id)), put = () => { const ids = new Set(inn.map(x => x.id)); state.classes = state.classes.filter(x => !ids.has(x.id) && !x.sample).concat(inn); closeDialog(); go(back.current); toast(inn.length + (inn.length === 1 ? ' class' : ' classes') + ' opened from the backup.'); };
      if (same.length) confirmBox('Replace ' + E.listNames(same.map(x => x.name)) + '?', 'The backup has its own version. Opening it replaces what is on this computer now. Other classes are kept.', 'Replace', put); else put();
    }); };
  }
  function newPlanDialog() {
    const all = state.classes.flatMap(c => c.plans.map(p => [p.id, (c === cls() ? '' : c.name + ': ') + p.name]));
    askName('New plan', '', 'Create plan', name => {
      const src = state.classes.flatMap(c => c.plans).find(p => p.id === $('#pFrom').value), c = cls(), mine = c.plans.includes(src), p = src ? Object.assign(clone(src), { id: E.uid('p'), name, history: [] }) : newPlan(name, c.students.length);
      if (!src || !mine) { p.seats = {}; p.locks = []; p.seats = E.shuffle(c, p).seats; }
      c.plans.push(p); closeDialog(); if (!src) ui.tab = 'room'; go(null, p.id);
    }, `<label class="field"><span>Start with</span><select id="pFrom"><option value="">A new room</option>${all.map(([v, t]) => `<option value="${esc(v)}"${v === plan().id ? ' selected' : ''}>A copy of ${esc(t)}</option>`).join('')}</select></label>`);
  }

  // ---------------------------------------------------------------- showing, printing, saving
  function download(name, data, type) { const a = document.createElement('a'), u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  const pres = $('#present'), pv = { flip: false, show: 'names' };
  function present() {
    refresh();
    pres.hidden = false;
    pres.innerHTML = `<div class="bar"><h2>${esc(cls().name)}</h2>${seg('pshow', [['names', 'Names'], ['numbers', 'Numbers'], ['both', 'Both']], pv.show, 'Seats show')}${btn('pflip', 'Flip view', { on: pv.flip })}${btn('pfull', 'Full screen')}${btn('pexit', 'Exit', { c: 'main' })}</div><div class="plan">${D.room(plan(), Object.assign(base(), { mode: 'present', show: pv.show, flip: pv.flip }))}</div>`;
  }
  function exitPresent() { pres.hidden = true; pres.innerHTML = ''; if (document.fullscreenElement) document.exitFullscreen(); const b = $('[data-act=present]'); if (b) b.focus(); }
  function printDialog() {
    const o = { who: 'student', flip: false, show: 'names' };
    const pic = () => D.room(plan(), Object.assign(base(), { mode: 'print', show: o.show, flip: o.flip, showTags: o.who === 'teacher' }));
    const file = () => (cls().name + ' ' + plan().name).replace(/[^\w -]+/g, '') || 'seating plan';
    const draw = () => dialog(`<h2>Print or save</h2><div class="field"><span>Copy for</span>${seg('w', [['student', 'Students or casuals'], ['teacher', 'Teacher only']], o.who, 'Copy for')}<p class="muted small-text" style="margin-top:4px">${o.who === 'student' ? 'Names and seats only.' : 'Includes tags, and a second page with levels, notes and rules. Keep it private.'}</p></div>
      <div class="field"><span>View</span>${seg('f', [['', 'From the students’ side'], ['1', 'From the front']], o.flip ? '1' : '', 'View')}</div><div class="field"><span>Seats show</span>${seg('s', [['names', 'Names'], ['numbers', 'Numbers'], ['both', 'Both']], o.show, 'Seats show')}</div>
      <div style="border:1px solid var(--line);border-radius:8px;height:250px;padding:6px" class="plan">${pic()}</div><div class="foot">${btn('cancel', 'Cancel')}${btn('png', 'Save as a picture')}${btn('go', 'Print', { c: 'main' })}</div>`, {
      w: d => { o.who = d.v; draw(); }, f: d => { o.flip = !!d.v; draw(); }, s: d => { o.show = d.v; draw(); },
      go: () => {
        const c = cls(), tg = byId(c.tags);
        const list = o.who === 'teacher' ? `<div class="page2"><h1>${esc(c.name)}: teacher notes</h1><table><tr><th>Seat</th><th>Student</th><th>Level</th><th>Tags</th><th>Note</th></tr>${c.students.map(s => { const q = an.seats.find(x => plan().seats[x.key] === s.id); return `<tr><td>${q ? q.num : ''}</td><td>${esc(E.fullName(s))}</td><td>${s.level || ''}</td><td>${esc(s.tags.map(t => tg[t] && tg[t].name).filter(Boolean).join(', '))}</td><td>${esc(s.note)}</td></tr>`; }).join('')}</table>${c.rules.length ? '<p><strong>Rules:</strong> ' + esc(c.rules.map(ruleText).join('; ')) + '</p>' : ''}</div>` : '';
        $('#printArea').innerHTML = `<h1>${esc(c.name)}: ${esc(plan().name)}</h1><div class="chart">${pic()}</div>${list}`;
        closeDialog(); setTimeout(() => window.print(), 60);
      },
      png: () => {
        const svg = pic(), vb = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), k = 2, img = new Image();
        img.onload = () => { const c = document.createElement('canvas'); c.width = vb[2] * k; c.height = vb[3] * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => download(file() + '.png', b)); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${vb[2]}" height="${vb[3]}" `));
      }
    });
    draw();
  }

  // ---------------------------------------------------------------- actions
  const seatOf = id => Object.keys(plan().seats).find(k => plan().seats[k] === id);
  // Put a student in a seat, swapping with whoever is there.
  function moveTo(id, key) {
    const s = an.all.find(x => x.key === key); if (!s) return;
    if (s.off) return toast('That seat is being kept empty.');
    edit((c, p) => { const from = seatOf(id), other = p.seats[key]; if (from === key) return; if (from) delete p.seats[from]; p.seats[key] = id; if (other && from) p.seats[from] = other; if (other && !from) p.locks = p.locks.filter(x => x !== other); });
  }
  const unseat = id => edit((c, p) => { const k = seatOf(id); if (k) delete p.seats[k]; p.locks = p.locks.filter(x => x !== id); });
  const selItems = () => plan().items.filter(i => ui.items.includes(i.id));
  // Change the furniture, keeping students in the same order where their seat has gone.
  const furnish = fn => edit((c, p) => { const order = E.seatOrder(p, an); const r = fn(p, c); E.reseat(c, p, order); return r; });
  function applyLayout(type, o) {
    const r = furnish(p => {
      // Trying out layouts shouldn't keep stretching the room: go back to its size before the last one first.
      const L = p.layout, fixed = () => p.items.filter(i => !E.hasSeats(i)), sig = () => JSON.stringify([p.room, fixed()]);
      if (L && L.before && L.after === sig()) { p.room = clone(L.before.room); p.items = p.items.filter(E.hasSeats).concat(clone(L.before.fixed)); }
      const before = { room: clone(p.room), fixed: clone(fixed()) }, q = E.applyLayout(p, type, o);
      p.layout = Object.assign({ type, o }, q.grew ? { before, after: sig() } : {}); ui.items = [];
      return q;
    });
    if (r.dropped) toast(r.dropped + ' desks didn’t fit in this room shape, so they were left out.'); else if (r.grew) toast('The room was made bigger so that everything fits.');
  }
  function freeSpot(it) {
    const p = plan(), b = E.bounds(p.room);
    const area = i => { const q = E.bounds(E.outline(i)), m = E.hasSeats(i) ? 38 : 0; return [[-m, -m], [q.w + m, -m], [q.w + m, q.h + m], [-m, q.h + m]].map(v => ({ x: q.x + v[0], y: q.y + v[1] })); }, others = p.items.map(area);
    for (let y = b.y + 60; y < b.y + b.h; y += 30) for (let x = b.x + 60; x < b.x + b.w; x += 30) { it.x = x; it.y = y; const o = area(it); if (o.every(q => E.inside(q, p.room)) && others.every(q => E.gap(o, q) > 4)) return it; }
    it.x = b.x + b.w / 2; it.y = b.y + b.h / 2; return it;
  }
  function rotate(deg) {
    furnish(p => {
      const s = selItems().filter(i => !E.KINDS[i.kind].wall); if (!s.length) return;
      const cx = s.reduce((a, i) => a + i.x, 0) / s.length, cy = s.reduce((a, i) => a + i.y, 0) / s.length;
      s.forEach(i => { const q = E.turn(i.x - cx, i.y - cy, deg); i.x = cx + q.x; i.y = cy + q.y; i.rot = (i.rot + deg + 360) % 360; });
    });
  }
  const removeItems = () => { const n = ui.items.length; if (!n) return; furnish(p => { p.items = p.items.filter(i => !ui.items.includes(i.id)); ui.items = []; }); };
  const setRoll = (id, v) => { const c = cls(), d = today(), r = c.roll[d] = c.roll[d] || {}; if (v) r[id] = v; else delete r[id]; if (!Object.keys(r).length) delete c.roll[d]; };
  const cycleRoll = id => { const r = (cls().roll[today()] || {})[id]; setRoll(id, { P: 'A', A: 'L', L: '' }[r] === undefined ? 'P' : { P: 'A', A: 'L', L: '' }[r]); save(); render(); };
  const sizeRoom = (k, d) => furnish(p => { const b = E.bounds(p.room), now = b[k], next = clamp(Math.round(now / 50) * 50 + d * 50, 400, 2000), f = next / now, a = k === 'w' ? 'x' : 'y'; p.room.forEach(q => { q[a] = Math.round(b[a] + (q[a] - b[a]) * f); }); p.items.filter(i => E.KINDS[i.kind].wall).forEach(i => { i[a] = b[a] + (i[a] - b[a]) * f; E.snapToWall(i, p.room); }); });

  const ACT = {
    undo: () => back(undo, redo), redo: () => back(redo, undo),
    files: filesDialog, newclass: newClassDialog, newplan: newPlanDialog, present, print: printDialog, cancel: closeDialog,
    show: d => { ui.show = d.v; render(); }, flip: () => { ui.flip = !ui.flip; render(); }, tags: () => { ui.tags = !ui.tags; render(); },
    close: () => { ui.sel = ui.seat = null; ui.items = []; ui.moving = false; render(); },
    shuffle: () => {
      const r = edit((c, p) => { if (Object.keys(p.seats).length) p.history = p.history.concat([E.neighbourPairs(c, p, an)]).slice(-3); const q = E.shuffle(c, p); p.seats = q.seats; return q; });
      const bad = checks.filter(x => x.must && !x.ok && !x.waiting).length;
      toast(bad ? 'New plan made, but ' + bad + (bad === 1 ? ' rule' : ' rules') + ' couldn’t be kept.' : 'New plan made' + (checks.length ? '. Every rule is kept.' : '.') + (r.unseated ? ' ' + r.unseated + ' students have no seat.' : ''));
    },
    lockall: () => edit((c, p) => { p.locks = Object.values(p.seats); }), unlockall: () => edit((c, p) => { p.locks = []; }),
    clearseats: () => { edit((c, p) => { const k = new Set(p.locks); Object.keys(p.seats).forEach(s => { if (!k.has(p.seats[s])) delete p.seats[s]; }); }); toast('Seats cleared. Locked students stayed. Press Undo to go back.'); },
    toroom: () => { ui.tab = 'room'; ui.sel = ui.seat = null; render(); },
    pickstu: d => { ui.sel = d.v; ui.seat = null; render(); },
    prefgender: d => edit(c => { c.prefs.gender = d.v; }), preflevel: d => edit(c => { c.prefs.level = d.v; }),
    tag: d => edit(() => { const s = student(d.s); s.tags = s.tags.includes(d.v) ? s.tags.filter(t => t !== d.v) : s.tags.concat(d.v); }),
    newtag: () => tagDialog(null, ui.tab === 'seating' ? ui.sel : null), edittag: d => tagDialog(cls().tags.find(t => t.id === d.v)),
    newrule: d => ruleDialog(null, d.v, ui.tab === 'seating' ? ui.sel : null), editrule: d => ruleDialog(cls().rules.find(r => r.id === d.v)),
    ruleswith: d => { const mine = cls().rules.filter(r => r.members.includes(d.v)); if (!mine.length) return ruleDialog(null, 'apart', d.v); ui.tab = 'seating'; ui.sel = d.v; render(); },
    move: () => { ui.moving = true; render(); }, stopmove: () => { ui.moving = false; render(); }, unseat: () => unseat(ui.sel),
    offseat: d => { toggleSeat(d.v); }, seathere: d => { const k = ui.seat; ui.seat = null; ui.sel = null; moveTo(d.v, k); },
    editstudent: d => studentDialog(student(d.v)), addstudents: addStudentsDialog,
    sortstudents: () => edit(c => { c.students.sort((a, b) => (a.last || a.first).localeCompare(b.last || b.first) || a.first.localeCompare(b.first)); }),
    layout: d => applyLayout(d.v, E.defaults(d.v, cls().students.length || 24)),
    lay: d => { const L = plan().layout, o = clone(L.o), st = d.k === 'seats' && L.o.kind === 'square' && L.type === 'tables' ? 4 : 1, f = E.LAYOUTS[L.type].fields[d.k]; o[d.k] = clamp(o[d.k] + Number(d.v) * st, f[1], f[2]); applyLayout(L.type, o); },
    trim: () => { const before = plan().items.length; furnish(p => { const used = new Set(Object.keys(p.seats).map(k => k.split(':')[0])); p.items = p.items.filter(i => !E.hasSeats(i) || used.has(i.id) || (i.off || []).length); }); toast(before - plan().items.length + ' empty desks and tables removed.'); },
    add: d => { furnish(p => { const it = E.make(d.v, 0, 0); if (E.KINDS[d.v].wall) { const b = E.bounds(p.room); it.x = b.x + b.w * 0.75; it.y = b.y + (d.v === 'screen' || d.v === 'board' ? 0 : b.h); E.snapToWall(it, p.room); } else freeSpot(it); p.items.push(it); ui.items = [it.id]; ui.block = false; }); },
    rot: d => rotate(Number(d.v)), del: removeItems,
    copy: () => furnish(p => { const made = selItems().map(i => { const c = Object.assign(clone(i), { id: E.uid('i'), x: i.x + 40, y: i.y + 40 }); if (E.KINDS[c.kind].wall) { c.x = i.x + 60; c.y = i.y + 60; E.snapToWall(c, p.room); } return c; }); p.items.push(...made); ui.items = made.map(i => i.id); }),
    all: () => { ui.items = plan().items.filter(E.hasSeats).map(i => i.id); render(); }, block: () => { ui.block = !ui.block; ui.items = []; ui.corners = false; render(); },
    seatn: d => furnish(p => { const i = p.items.find(x => x.id === ui.items[0]), n = E.KINDS[i.kind].n; i.n = clamp(i.n + Number(d.v) * n[3], n[1], n[2]); if (i.off) i.off = i.off.filter(x => x < i.n); }),
    colour: d => edit(() => { selItems().forEach(i => { if (d.v === '-1') delete i.colour; else i.colour = Number(d.v); }); }),
    shape: d => furnish(p => { const b = E.bounds(p.room); p.room = E.roomPoints(d.v, b.w, b.h).map(q => ({ x: q.x + b.x, y: q.y + b.y })); p.items.filter(i => E.KINDS[i.kind].wall).forEach(i => E.snapToWall(i, p.room)); ui.corner = null; }),
    size: d => sizeRoom(d.k, Number(d.v)), turnroom: () => furnish(p => { E.turnRoom(p); }),
    corners: () => { ui.corners = !ui.corners; ui.corner = null; ui.items = []; ui.block = false; render(); },
    delcorner: () => furnish(p => { p.room.splice(ui.corner, 1); ui.corner = null; p.items.filter(i => E.KINDS[i.kind].wall).forEach(i => E.snapToWall(i, p.room)); }),
    depth: d => edit((c, p) => { p.frontDepth = clamp((p.frontDepth || 40) + Number(d.v) * 40, 40, 440); }),
    rollone: d => cycleRoll(d.v), rollrest: () => { const r = cls().roll[today()] || {}; cls().students.forEach(s => { if (!r[s.id]) setRoll(s.id, 'P'); }); save(); render(); },
    rollclear: () => { delete cls().roll[today()]; save(); render(); },
    rollcsv: () => { const c = cls(), days = Object.keys(c.roll).sort(), q = v => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; download(c.name.replace(/[^\w -]+/g, '') + ' roll.csv', '\uFEFF' + [['First name', 'Last name', ...days]].concat(c.students.map(s => [s.first, s.last || '', ...days.map(d => ({ P: 'Here', A: 'Away', L: 'Late' }[c.roll[d][s.id]] || ''))])).map(r => r.map(q).join(',')).join('\r\n'), 'text/csv'); },
    pick: () => { const c = cls(), r = c.roll[today()] || {}, can = c.students.filter(s => r[s.id] !== 'A'); let left = can.filter(s => !c.picked.includes(s.id)); if (!left.length) { c.picked = []; left = can.filter(s => s.id !== ui.pick); if (!left.length) left = can; } ui.pick = left[Math.floor(Math.random() * left.length)].id; c.picked.push(ui.pick); save(); render(); },
    pickreset: () => { cls().picked = []; ui.pick = null; save(); render(); },
    pshow: d => { pv.show = d.v; present(); }, pflip: () => { pv.flip = !pv.flip; present(); }, pexit: exitPresent, pfull: () => { if (document.fullscreenElement) document.exitFullscreen(); else if (pres.requestFullscreen) pres.requestFullscreen(); }
  };
  function toggleSeat(key) {
    const s = an.all.find(x => x.key === key);
    edit((c, p) => { const i = p.items.find(x => x.id === s.item.id), off = i.off || []; i.off = off.includes(s.idx) ? off.filter(x => x !== s.idx) : off.concat(s.idx); if (!i.off.length) delete i.off; const id = p.seats[key]; delete p.seats[key]; if (id) p.locks = p.locks.filter(x => x !== id); });
  }
  const CH = {
    pref: el => edit(c => { c.prefs[el.dataset.k] = el.checked; }),
    lock: el => edit((c, p) => { p.locks = p.locks.filter(x => x !== ui.sel); if (el.checked) p.locks.push(ui.sel); }),
    away: el => { setRoll(ui.sel, el.checked ? 'A' : ''); save(); render(); },
    gender: el => edit(() => { const s = student(el.dataset.s); if (el.value) s.gender = el.value; else delete s.gender; }),
    level: el => edit(() => { const s = student(el.dataset.s); if (el.value) s.level = Number(el.value); else delete s.level; }),
    note: el => edit(() => { student(el.dataset.s).note = el.value.trim(); }),
    laykind: el => { const o = clone(plan().layout.o); o.kind = el.value; const n = E.KINDS[o.kind].n; if (n) o.seats = o.kind === 'square' ? (o.seats > 4 ? 8 : 4) : clamp(o.seats, n[1], n[2]); applyLayout('tables', o); },
    iw: el => edit((c, p) => { const i = selItems()[0]; i.w = clamp(Number(el.value) || i.w, 20, 1500); if (E.KINDS[i.kind].wall) E.snapToWall(i, p.room); }),
    ih: el => edit(() => { const i = selItems()[0]; i.h = clamp(Number(el.value) || i.h, 20, 1500); }),
    ilabel: el => edit(() => { const i = selItems()[0]; if (el.value.trim()) i.label = el.value.trim(); else delete i.label; })
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]');
    if (t && t.closest('.tabs')) { Object.assign(ui, { tab: t.dataset.tab, sel: null, seat: null, items: [], moving: false, block: false, corners: false, corner: null, pick: null }); return render(); }
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    if (dragged) { dragged = false; return; }
    const fn = (dlg.contains(b) && dialogActs[b.dataset.act]) || ACT[b.dataset.act];
    if (fn) fn(b.dataset);
  });
  document.addEventListener('change', e => { const f = CH[e.target.dataset.ch]; if (f) f(e.target); });
  $('#classPick').onchange = e => { if (e.target.value === '+') { render(); newClassDialog(); } else go(e.target.value); };
  $('#planPick').onchange = e => { if (e.target.value === '+') { render(); newPlanDialog(); } else go(null, e.target.value); };
  dlg.addEventListener('submit', e => e.preventDefault());
  dlg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[type=text]')) { e.preventDefault(); const b = $('.foot .btn.main', dlg); if (b) b.click(); } });
  window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { state = clean(load() || {}); undo.length = redo.length = 0; ui.sel = ui.seat = null; ui.items = []; render(); } });

  // ---------------------------------------------------------------- mouse, touch and keyboard on the plan
  let drag = null, dragged = false;
  const at = e => { const s = $('#plan svg'), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()); return { x: q.x, y: q.y }; };
  function clickSeat(key) {
    const id = plan().seats[key], s = an.all.find(x => x.key === key);
    if (ui.tab === 'room') { if (ui.block) toggleSeat(key); return; }
    if (ui.tab === 'roll') { if (id && !s.off) cycleRoll(id); return; }
    if (ui.moving && ui.sel) { ui.moving = false; return moveTo(ui.sel, key); }
    if (id && !s.off) { ui.sel = ui.sel === id ? null : id; ui.seat = null; } else { ui.seat = ui.seat === key ? null : key; ui.sel = null; }
    render();
  }
  main.addEventListener('pointerdown', e => {
    if (e.button || (drag && drag.id !== e.pointerId)) return;
    dragged = false;
    const chipEl = e.target.closest('[data-stu]'), box = e.target.closest('#plan');
    if (chipEl) { drag = { id: e.pointerId, kind: 'student', stu: chipEl.dataset.stu, sx: e.clientX, sy: e.clientY }; return; }
    if (!box) return;
    const p = at(e), corner = e.target.closest('[data-corner]'), mid = e.target.closest('[data-mid]'), it = e.target.closest('[data-item]'), seat = e.target.closest('[data-seat]');
    const start = { id: e.pointerId, sx: e.clientX, sy: e.clientY, p, before: snap() };
    if (ui.tab === 'room' && (corner || mid)) {
      let i;
      if (mid) { i = Number(mid.dataset.mid) + 1; plan().room.splice(i, 0, { x: Math.round(p.x), y: Math.round(p.y) }); } else i = Number(corner.dataset.corner);
      ui.corner = i; drag = Object.assign(start, { kind: 'corner', i, moved: !!mid });
    } else if (ui.tab === 'room' && it && !ui.block) {
      const id = it.dataset.item;
      if (e.shiftKey || e.ctrlKey || e.metaKey) { ui.items = ui.items.includes(id) ? ui.items.filter(x => x !== id) : ui.items.concat(id); return render(); }
      const fresh = !ui.items.includes(id); if (fresh) ui.items = [id];
      drag = Object.assign(start, { kind: 'items', main: id, order: E.seatOrder(plan(), an), from: selItems().map(i => ({ i: i.id, x: i.x, y: i.y })) });
      if (fresh) stage();
    } else if (seat) drag = Object.assign(start, { kind: 'student', seat: seat.dataset.seat, stu: ui.tab === 'seating' && !ui.moving ? plan().seats[seat.dataset.seat] : null });
    else if (ui.tab === 'room' && !ui.corners && !ui.block) drag = Object.assign(start, { kind: 'marquee' });
    else drag = Object.assign(start, { kind: 'none' });
    if (drag.kind !== 'student') { try { box.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ } e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
  });
  window.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
    drag.moved = true;
    if (drag.kind === 'student') {
      if (!drag.stu) return;
      if (!drag.ghost) { drag.ghost = document.createElement('div'); drag.ghost.className = 'ghost'; drag.ghost.textContent = names[drag.stu]; document.body.append(drag.ghost); }
      drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
      const o = document.elementFromPoint(e.clientX, e.clientY), t = $('#tray'); if (t) t.classList.toggle('over', !!(o && o.closest('#tray')));
      return;
    }
    if (drag.kind === 'none') return;
    const q = at(e);
    if (drag.kind === 'corner') { const c = plan().room[drag.i], r = plan().room, a = r[(drag.i + r.length - 1) % r.length], b = r[(drag.i + 1) % r.length]; c.x = Math.round(q.x / 10) * 10; c.y = Math.round(q.y / 10) * 10; [a, b].forEach(n => { if (Math.abs(n.x - c.x) < 14) c.x = n.x; if (Math.abs(n.y - c.y) < 14) c.y = n.y; }); plan().items.filter(i => E.KINDS[i.kind].wall).forEach(i => E.snapToWall(i, r)); }
    else if (drag.kind === 'marquee') { ui.marquee = { x0: drag.p.x, y0: drag.p.y, x1: q.x, y1: q.y }; const M = ui.marquee; ui.items = plan().items.filter(i => i.x > Math.min(M.x0, M.x1) && i.x < Math.max(M.x0, M.x1) && i.y > Math.min(M.y0, M.y1) && i.y < Math.max(M.y0, M.y1)).map(i => i.id); }
    else if (drag.kind === 'items') dragItems(q.x - drag.p.x, q.y - drag.p.y);
    an = E.analyse(plan(), E.needCounts(cls())); stage();
  });
  /* Move the selected furniture, lining it up with other pieces when it gets close:
     centres in line, or edges touching. */
  function dragItems(dx, dy) {
    const p = plan(), ids = new Set(drag.from.map(f => f.i)), lead = drag.from.find(f => f.i === drag.main), it = p.items.find(i => i.id === drag.main);
    ui.guides = [];
    if (E.KINDS[it.kind].wall && drag.from.length === 1) { it.x = lead.x + dx; it.y = lead.y + dy; E.snapToWall(it, p.room); return; }
    const o = E.bounds(E.outline(it)), snapTo = (k, size, want) => {
      let best = null;
      p.items.forEach(i => { if (ids.has(i.id) || E.KINDS[i.kind].wall) return; const b = E.bounds(E.outline(i)), s = b[size], half = (s + o[size]) / 2, a = k === 'x' ? 'y' : 'x', across = a === 'x' ? 'w' : 'h', off = (a === 'x' ? lead.x + dx : lead.y + dy) - i[a];
        const near = Math.abs(off) < (b[across] + o[across]) / 2 + 10;
        (near ? [0, half, -half] : [0]).forEach(t => { const d = Math.abs(i[k] + t - want); if (d < 9 && (!best || d < best.d)) best = { d, v: i[k] + t, c: t === 0 }; }); });
      if (best) { if (best.c) ui.guides.push({ [k]: best.v }); return best.v; }
      return Math.round(want / 5) * 5;
    };
    const nx = snapTo('x', 'w', lead.x + dx), ny = snapTo('y', 'h', lead.y + dy);
    drag.from.forEach(f => { const i = p.items.find(x => x.id === f.i); if (E.KINDS[i.kind].wall) return; i.x = f.x + nx - lead.x; i.y = f.y + ny - lead.y; });
  }
  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; if (d.ghost) d.ghost.remove();
    if (d.kind === 'student') {
      dragged = !!d.ghost; if (dragged) setTimeout(() => { dragged = false; }, 0);
      if (cancelled) return render();
      if (!d.moved) { if (d.seat) clickSeat(d.seat); return; }
      if (!d.stu) return;
      const o = document.elementFromPoint(e.clientX, e.clientY), s = o && o.closest('[data-seat]');
      if (s) moveTo(d.stu, s.dataset.seat); else if (o && o.closest('#tray')) unseat(d.stu); else render();
      return;
    }
    ui.guides = null; ui.marquee = null;
    if (d.kind === 'none' && !d.moved) { ui.sel = ui.seat = null; ui.corner = null; }
    if (d.kind === 'marquee' && !d.moved) ui.items = [];
    if (d.moved && (d.kind === 'items' || d.kind === 'corner')) { E.reseat(cls(), plan()); keep(d.before); save(); }
    render();
  }
  window.addEventListener('pointerup', e => endDrag(e)); window.addEventListener('pointercancel', e => endDrag(e, true));

  document.addEventListener('keydown', e => {
    if (!pres.hidden) { if (e.key === 'Escape') exitPresent(); return; }
    if (dlg.open || e.target.closest('input, textarea, select')) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); return e.shiftKey ? ACT.redo() : ACT.undo(); }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); return ACT.redo(); }
    const seat = e.target.closest('[data-seat]'), it = e.target.closest('[data-item]');
    if ((k === 'enter' || k === ' ') && seat) { e.preventDefault(); return clickSeat(seat.dataset.seat); }
    if ((k === 'enter' || k === ' ') && it) { e.preventDefault(); ui.items = [it.dataset.item]; return render(); }
    if (k === 'escape') return ACT.close();
    if (ui.tab !== 'room' || !ui.items.length || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 25 : 5, mv = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[k];
    if (mv) { e.preventDefault(); furnish(p => { selItems().forEach(i => { i.x += mv[0]; i.y += mv[1]; if (E.KINDS[i.kind].wall) E.snapToWall(i, p.room); }); }); }
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); removeItems(); } else if (k === 'r') rotate(e.shiftKey ? 15 : 90);
  });

  save(); render();
})();
