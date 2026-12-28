/* Class Sorter page. The list is kept in this browser (localStorage); nothing is sent anywhere. */
(function () {
  'use strict';
  const S = window.Sorter, KEY = 'class-sorter-v1', $ = (q, r) => (r || document).querySelector(q), $$ = (q, r) => [...(r || document).querySelectorAll(q)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const main = $('#main'), dlg = $('#dlg');
  const MODES = { extension: ['Extension class', 'Class 1 takes the strongest students. The rest are mixed.'], streamed: ['Fully streamed', 'Classes run from strongest to weakest.'], mixed: ['Mixed ability', 'Ignores ratings. Only the avoid and pair codes count.'] };
  // The page makes classes from a year group, or groups from one class. Each keeps its own list, settings and result.
  const UNITS = { class: ['class', 'classes', 'Class'], group: ['group', 'groups', 'Group'] };
  const say = t => (st.unit === 'group' ? t.replace(/\bclasses\b/g, 'groups').replace(/\bclass\b/g, 'group').replace(/\bClasses\b/g, 'Groups').replace(/\bClass\b/g, 'Group') : t);
  const blank = () => ({ unit: 'class', other: { text: '', n: '', max: '', mode: 'mixed', limit: 0, students: [], classes: null, notes: [] }, text: '', n: '', max: '', mode: 'extension', limit: 0, students: [], classes: null, notes: [], priv: true });
  let st = blank(), undo = [], canSave = true, error = '';
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.students)) { st = Object.assign(blank(), d); if (!MODES[st.mode]) st.mode = 'extension'; if (!UNITS[st.unit]) st.unit = 'class'; }
  } catch (e) { /* nothing saved yet, or saving is blocked */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); canSave = true; } catch (e) { canSave = false; } };
  const byId = id => st.students.find(s => s.id === id), full = () => st.classes.map(c => ({ name: c.name, students: c.ids.map(byId).filter(Boolean) }));
  const change = fn => { undo.push(JSON.stringify([st.students, st.classes])); if (undo.length > 60) undo.shift(); fn(); save(); render(); };
  let timer; const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 4000); };
  function download(name, text) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv' })); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }

  function setup() {
    return `<div class="setup"><section class="box"><div class="row between"><h2>1. Your student list</h2><div class="row"><button type="button" class="btn sm" data-act="demo">Try the demo list</button><button type="button" class="btn sm" data-act="demofile">Save the demo file</button></div></div>
      <label class="drop" id="drop"><input type="file" id="file" accept=".csv,.txt,.tsv"><strong>Open a CSV file</strong>, or drop one here</label>
      <label class="field"><span>Or paste from a spreadsheet, with the headings</span><textarea id="text" rows="8" spellcheck="false" placeholder="name,academic_rating,avoid,pair&#10;Ana Lee,4,X1,A">${esc(st.text)}</textarea></label>
      <p class="small" id="found" style="font-weight:600"></p>
      <details><summary>What the columns mean</summary><table><tr><th>Heading</th><th>What goes in it</th></tr><tr><td><code>name</code></td><td>The student’s name. The only column you must have. Separate <code>first_name</code> and <code>last_name</code> columns work too.</td></tr><tr><td><code>academic_rating</code></td><td>1 to 5, where 5 is the strongest. Blank counts as 3.</td></tr><tr><td><code>avoid</code></td><td>Students with the same code go in <strong>different</strong> ${UNITS[st.unit][1]}. One student can have several, such as <code>X1, X2</code>.</td></tr><tr><td><code>pair</code></td><td>Students with the same letter go in the <strong>same</strong> ${UNITS[st.unit][0]}.</td></tr></table><p class="small muted" style="margin-top:6px">Leave avoid and pair blank for most students. In Excel, use File, Save As, CSV, or just copy the cells and paste them above.</p></details></section>
      <section class="box"><h2>2. How to sort</h2><div class="row" role="group" aria-label="What to make" style="margin-top:8px"><button type="button" class="btn sm" data-act="unit" data-v="class" aria-pressed="${st.unit === 'class'}">Classes from a year group</button><button type="button" class="btn sm" data-act="unit" data-v="group" aria-pressed="${st.unit === 'group'}">Groups from one class</button></div>${Object.keys(MODES).map(m => `<label class="mode"><input type="radio" name="mode" value="${m}"${st.mode === m ? ' checked' : ''}><span><strong>${say(MODES[m][0])}</strong><small>${say(MODES[m][1])}</small></span></label>`).join('')}
      <div class="row" style="flex-wrap:nowrap;margin-top:6px"><label class="field" style="flex:1"><span>Number of ${UNITS[st.unit][1]}</span><input type="number" id="n" min="1" max="50" value="${esc(st.n)}" placeholder="Such as ${st.unit === 'group' ? 6 : 4}"></label><label class="field" style="flex:1"><span>Most in a ${UNITS[st.unit][0]}</span><input type="number" id="max" min="1" max="200" value="${esc(st.max)}" placeholder="Such as ${st.unit === 'group' ? 4 : 28}"></label></div>
      <p class="small muted">Fill in one and the other is worked out. Avoid codes matter most, then ability, then pairs. Everything else is random, so sorting again gives a new mix.</p>
      <button type="button" class="btn main big" data-act="sort">${st.classes ? 'Sort again' : 'Sort into ' + UNITS[st.unit][1]}</button>${error ? `<div class="note bad" role="alert">${esc(error)}</div>` : ''}${canSave ? '' : '<div class="note warn">This browser isn’t letting the page save, so download your classes before you close it.</div>'}</section></div>`;
  }
  function results() {
    if (!st.classes) return '';
    const cs = full(), issues = S.check(cs, st.limit), bad = new Set(issues.flatMap(i => i.who));
    return `<section class="box"><div class="row between"><div><h2>3. Your ${UNITS[st.unit][1]}</h2><p class="muted small">${st.students.length} students in ${cs.length} ${UNITS[st.unit][cs.length === 1 ? 0 : 1]}. ${say('Drag a student to another class, or click them to move them or change their codes. Click a class name to rename it.')}</p></div>
      <div class="row noprint"><button type="button" class="btn sm main" data-act="sort">Sort again</button><button type="button" class="btn sm" data-act="undo"${undo.length ? '' : ' disabled'}>Undo</button><button type="button" class="btn sm" data-act="priv" aria-pressed="${!st.priv}">Names only</button><button type="button" class="btn sm" data-act="print">Print</button></div></div>
      ${issues.length ? `<div class="note warn"><strong>${issues.length} ${issues.length === 1 ? 'thing' : 'things'} to check</strong><ul>${issues.map(i => `<li>${esc(i.text)}</li>`).join('')}</ul></div>` : `<div class="note ok">Every avoid and pair code is kept, and no ${UNITS[st.unit][0]} is over the limit.</div>`}
      ${st.notes.length ? `<details><summary>${st.notes.length} ${st.notes.length === 1 ? 'note' : 'notes'} about your list</summary><ul>${st.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>` : ''}
      <div class="row noprint" style="margin-top:12px"><button type="button" class="btn main" data-act="savecols">Save ${UNITS[st.unit][0]} lists</button><button type="button" class="btn" data-act="savelist">Save everything</button><span class="small muted">${say('Class lists have names only, one column for each class.')} “Everything” adds ratings and codes, and opens here again later.</span></div>
      <div class="classes">${cs.map((c, i) => `<div class="class" data-class="${i}"><div class="head"><div class="row between"><h3><button type="button" class="link" data-act="rename" data-v="${i}">${esc(c.name)}</button></h3><strong>${c.students.length}</strong></div>${st.priv ? `<div class="spread" title="How many students have each rating">${[1, 2, 3, 4, 5].map(r => `<span class="r${r}">${r}: ${c.students.filter(s => s.rating === r).length}</span>`).join('')}</div><p class="small muted" style="margin-top:4px">Average rating ${c.students.length ? (c.students.reduce((t, s) => t + s.rating, 0) / c.students.length).toFixed(1) : '–'}</p>` : ''}</div>
        <ul class="students">${c.students.map(s => `<li><button type="button" class="stu${st.priv && bad.has(s.id) ? ' bad' : ''}" draggable="true" data-act="stu" data-v="${s.id}"><span class="n">${esc(s.name)}</span>${st.priv ? `<span class="tag r${s.rating}" title="Rating">${s.rating}</span>${S.codes(s.avoid).map(k => `<span class="tag a" title="Avoid code">${esc(k)}</span>`).join('')}${s.pair ? `<span class="tag p" title="Pair code">${esc(s.pair)}</span>` : ''}` : ''}</button></li>`).join('')}</ul>
        ${st.unit === 'group' ? '' : `<div class="foot noprint"><button type="button" class="btn sm" data-act="seat" data-v="${i}"${c.students.length ? '' : ' disabled'}>Save for Seating Planner</button></div>`}</div>`).join('')}</div>
      <p class="noprint" style="margin-top:16px"><button type="button" class="btn sm" data-act="clear">Clear everything from this computer</button></p></section>`;
  }
  function found() {
    const el = $('#found'); if (!el) return;
    if (!st.text.trim()) { el.textContent = ''; return; }
    const p = S.parse(st.text); el.textContent = p.error || `Found ${p.students.length} students.` + (p.notes.length ? ' ' + p.notes.slice(0, 3).join(' ') + (p.notes.length > 3 ? ` And ${p.notes.length - 3} more notes.` : '') : '');
  }
  function render() { const y = scrollY; main.innerHTML = setup() + results(); found(); scrollTo(0, y); }

  function setText(t, andOpen) {
    st.text = t.replace(/^\uFEFF/, ''); error = '';
    const p = S.parse(st.text);
    // A list saved from this page already says which class everyone is in.
    if (andOpen && p.classes) change(() => { st.students = p.students; st.classes = p.classes; st.notes = p.notes; st.limit = Number(st.max) || 0; }), toast('Opened with everyone in their saved classes.');
    else { save(); render(); }
  }
  const readFile = f => f && f.text().then(t => setText(t, true));
  function sortNow() {
    const p = S.parse(st.text), whole = v => v === '' || (/^\d+$/.test(v) && Number(v) > 0);
    error = p.error || (!st.n && !st.max ? say('Fill in the number of classes, or the most students in a class.') : !whole(st.n) || !whole(st.max) || Number(st.n) > 50 ? say('Use whole numbers above 0, with no more than 50 classes.') : '');
    if (error) return render();
    const z = S.sizes(p.students.length, Number(st.n) || 0, Number(st.max) || 0);
    if (z.classes > 50) { error = say('That makes ' + z.classes + ' classes. Allow more students in each class.'); return render(); }
    const again = !!st.classes, mixed = S.mix(p.students, z.classes, z.max, st.mode, again ? st.classes.map(c => c.ids) : null, null, st.unit === 'group');
    change(() => {
      const names = st.classes && st.classes.length === z.classes ? st.classes.map(c => c.name) : null;
      st.students = p.students; st.notes = p.notes; st.limit = z.max;
      st.classes = mixed.classes.map((c, i) => ({ name: names ? names[i] : UNITS[st.unit][2] + ' ' + (i + 1), ids: c.map(s => s.id) }));
    });
    if (again) toast(mixed.same ? say('The codes and settings leave no other mix to try, so the classes are the same.') : 'New mix made. Undo brings back the last one.');
    $('.classes').closest('.box').scrollIntoView({ behavior: 'smooth' });
  }
  const move = (id, to) => change(() => { st.classes.forEach(c => { c.ids = c.ids.filter(x => x !== id); }); st.classes[to].ids.push(id); });
  const dialog = html => { dlg.innerHTML = `<form method="dialog">${html}</form>`; dlg.showModal(); };
  const END = '<div class="row end"><button type="button" class="btn" data-act="cancel">Cancel</button><button type="submit" class="btn main">Save</button></div>';
  let onSave = null;
  dlg.addEventListener('submit', e => { e.preventDefault(); const f = onSave; dlg.close(); if (f) f(); });
  function editStudent(id) {
    const s = byId(id), at = st.classes.findIndex(c => c.ids.includes(id));
    dialog(`<h2>${esc(s.name)}</h2><label class="field"><span>${UNITS[st.unit][2]}</span><select id="dC">${st.classes.map((c, i) => `<option value="${i}"${i === at ? ' selected' : ''}>${esc(c.name)} (${c.ids.length})</option>`).join('')}</select></label><label class="field"><span>Rating</span><select id="dR">${[1, 2, 3, 4, 5].map(r => `<option${r === s.rating ? ' selected' : ''}>${r}</option>`).join('')}</select></label><label class="field"><span>Avoid codes</span><input type="text" id="dA" value="${esc(s.avoid)}" placeholder="Such as X1, X2"></label><label class="field"><span>Pair code</span><input type="text" id="dP" value="${esc(s.pair)}" placeholder="Such as A"></label>${END}`);
    onSave = () => { const v = { rating: Number($('#dR').value), avoid: $('#dA').value.trim(), pair: $('#dP').value.trim().toUpperCase() }, to = Number($('#dC').value), coded = v.rating !== s.rating || v.avoid !== s.avoid || v.pair !== s.pair;
      if (!coded && to === at) return;
      change(() => { Object.assign(s, v); if (to !== at) { st.classes[at].ids = st.classes[at].ids.filter(x => x !== id); st.classes[to].ids.push(id); } if (coded) syncText(); }); };
  }
  // Keep the list in step with changes made to a student, so that "Sort again" uses them.
  const syncText = () => { const order = { name: '', students: st.students }; st.text = S.listCSV([order]).split('\r\n').map(l => l.replace(/,[^,]*$/, '')).join('\n').trim(); };
  const ACT = {
    unit: d => { if (d.v === st.unit) return;
      const next = st.other, now = {}; Object.keys(next).forEach(k => { now[k] = st[k]; }); if (!next.text) next.text = st.text;
      Object.assign(st, next, { other: now, unit: d.v }); undo = []; error = ''; save(); render(); },
    demo: () => { const g = st.unit === 'group'; if (!st.n && !st.max) { if (g) st.max = '4'; else st.n = '3'; } setText(g ? window.DEMO_CLASS_CSV : window.DEMO_CSV); },
    demofile: () => (st.unit === 'group' ? download('demo-class.csv', window.DEMO_CLASS_CSV) : download('demo-students.csv', window.DEMO_CSV)), sort: sortNow, cancel: () => dlg.close(),
    undo: () => { [st.students, st.classes] = JSON.parse(undo.pop()); if (st.classes) syncText(); save(); render(); }, priv: () => { st.priv = !st.priv; save(); render(); }, print: () => window.print(),
    savecols: () => download(UNITS[st.unit][0] + '-lists.csv', S.columnsCSV(full())), savelist: () => download('sorted-students.csv', S.listCSV(full())),
    seat: d => { const c = full()[d.v]; download(c.name.replace(/[^\w -]+/g, '') + ' for seating planner.csv', S.listCSV([c])); toast('In the Seating Planner, make a new class and open this file.'); },
    stu: d => editStudent(d.v),
    rename: d => { const c = st.classes[d.v]; dialog(`<h2>Rename ${UNITS[st.unit][0]}</h2><label class="field"><span>Name</span><input type="text" id="dN" maxlength="40" value="${esc(c.name)}"></label>${END}`); $('#dN').select(); onSave = () => { const v = $('#dN').value.trim(); if (v) change(() => { c.name = v; }); }; },
    clear: () => { dialog(`<h2>Clear everything?</h2><p>This removes the list and the ${UNITS[st.unit][1]} from this browser. Files you have saved are not touched. It can’t be undone.</p>${END.replace('Save', 'Clear')}`); onSave = () => { st = blank(); undo = []; error = ''; save(); render(); }; }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b.dataset); });
  main.addEventListener('input', e => { const t = e.target; if (t.id === 'text') { st.text = t.value; found(); } else if (t.id === 'n') st.n = t.value.trim(); else if (t.id === 'max') st.max = t.value.trim(); else if (t.name === 'mode') st.mode = t.value; else return; save(); });
  main.addEventListener('change', e => { if (e.target.id === 'file') readFile(e.target.files[0]); });
  // Dragging: files onto the box, students between classes.
  let lifted = null;
  main.addEventListener('dragstart', e => { const s = e.target.closest('.stu'); if (!s) return; lifted = s.dataset.v; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', s.textContent); s.classList.add('lift'); });
  main.addEventListener('dragend', () => { lifted = null; $$('.lift, .over').forEach(x => x.classList.remove('lift', 'over')); });
  const target = e => (lifted ? e.target.closest('.class') : e.target.closest('#drop'));
  document.addEventListener('dragover', e => { const t = target(e); $$('.over').forEach(x => x !== t && x.classList.remove('over')); if (t || !lifted) e.preventDefault(); if (t) t.classList.add('over'); });
  document.addEventListener('drop', e => { const t = target(e); if (lifted || e.dataTransfer.files.length) e.preventDefault(); if (!t) return; if (!lifted) return readFile(e.dataTransfer.files[0]); const id = lifted, to = Number(t.dataset.class); lifted = null; if (!st.classes[to].ids.includes(id)) move(id, to); else render(); });
  render();
})();
