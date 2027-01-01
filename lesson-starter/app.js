// Lesson Starter page: the unit picker and the card board. Picking and maths live in engine.js, questions in banks/.
(function () {
  'use strict';
  const L = window.STARTER, $ = id => document.getElementById(id), KEY = 'lesson-starter';
  const SITES = { 4: 'https://stage-4-science-help.xtattik.workers.dev/', 5: 'https://stage-5-science-help.xtattik.workers.dev/', 6: 'https://senior-science-website.pages.dev/' };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // roles: unit id -> 'focus' or 'review'. seen: ids of cards shown lately, newest last.
  let state = { roles: {}, n: 4, review: 1, kinds: Object.keys(L.KINDS) }, seen = [], cards = [];
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.state) { Object.assign(state, s.state); seen = s.seen || []; } } catch (e) { /* storage is off: start fresh */ }
  for (const id of Object.keys(state.roles)) if (!L.units.some(u => u.id === id)) delete state.roles[id];
  const STAGES = [...new Set(L.units.map(u => u.stage))].sort();
  // Which stage the picker shows. Choices in the other stage are kept.
  if (!STAGES.includes(state.stage)) { const u = L.units.find(x => state.roles[x.id]); state.stage = u ? u.stage : STAGES[0]; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ state, seen })); } catch (e) { /* the page still works */ } };
  const chosen = role => L.units.filter(u => state.roles[u.id] === role);
  const mixed = () => new Set(L.units.filter(u => state.roles[u.id]).map(u => u.stage)).size > 1;
  const name = u => (mixed() ? `Stage ${u.stage} ` : '') + esc(u.title);

  // --- Unit picker ---
  function drawUnits() {
    const here = L.units.filter(u => u.stage === state.stage), groups = L.groups(here);
    $('units').innerHTML = groups.map(([title, list]) => `<section class="branch ${list[0].branch.toLowerCase().split(' ')[0]}"><h2>${title}</h2>` + list.map(u =>
      `<div class="unit" data-unit="${u.id}"><div class="name">${esc(u.title)} <a href="${SITES[u.stage]}${u.page}" target="_blank" rel="noopener" aria-label="Open the Stage ${u.stage} notes on ${esc(u.title)}">notes</a></div><div class="seg">` +
      ['focus', 'review'].map(r => `<button data-role="${r}" aria-label="${r === 'focus' ? 'Focus' : 'Review'}: ${esc(u.title)}">${r === 'focus' ? 'Focus' : 'Review'}</button>`).join('') + '</div></div>').join('') + '</section>').join('');
  }
  const seg = (el, list, on) => { el.innerHTML = list.map(([v, t]) => `<button data-v="${v}" aria-pressed="${on(v)}">${t}</button>`).join(''); };

  function refresh() {
    const focus = chosen('focus'), review = chosen('review'), s = L.split(state.n, focus, review, state.review);
    document.querySelectorAll('.unit').forEach(el => {
      const role = state.roles[el.dataset.unit]; el.dataset.on = role || '';
      el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.role === role));
    });
    seg($('stages'), STAGES.map(v => { const n = L.units.filter(u => u.stage === v && state.roles[u.id]).length; return [v, `Stage ${v}` + (n ? ` <small>${n} chosen</small>` : '')]; }), v => v === state.stage);
    $('clear').hidden = !focus.length && !review.length;
    seg($('count'), [2, 3, 4, 5, 6].map(v => [v, v]), v => v === state.n);
    $('reviewField').hidden = !(focus.length && review.length);
    seg($('reviewCount'), Array.from({ length: state.n - 1 }, (_, i) => [i + 1, i + 1]), v => v === s.review);
    seg($('kinds'), Object.entries(L.KINDS), v => state.kinds.includes(v));
    const names = list => list.map(name).join(', '), part = (k, list) => `<b>${k}</b> from ${names(list)}`;
    const none = [...focus, ...review].filter(u => !u.cards.some(c => state.kinds.includes(c.kind)));
    $('summary').innerHTML = !focus.length && !review.length ? 'Choose <b>Focus</b> on at least one unit to begin.'
      : [s.focus ? part(s.focus, focus) : '', s.review ? part(s.review, review) + ' (review)' : ''].filter(Boolean).join(', plus ') + '.' + (none.length ? ` ${names(none)} has none of these question types, so it will use the others.` : '');
    $('show').disabled = !focus.length && !review.length;
    save();
  }
  $('units').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const id = b.closest('.unit').dataset.unit;
    if (state.roles[id] === b.dataset.role) delete state.roles[id]; else state.roles[id] = b.dataset.role;
    refresh();
  });
  // Redrawing the buttons drops keyboard focus, so put it back on the same choice.
  const onSeg = (id, act) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; act(b.dataset.v); refresh(); const same = $(id).querySelector(`[data-v="${b.dataset.v}"]`); if (same) same.focus(); });
  onSeg('stages', v => { state.stage = +v; drawUnits(); });
  $('clear').addEventListener('click', () => { state.roles = {}; refresh(); $('stages').querySelector('[aria-pressed=true]').focus(); });
  onSeg('count', v => { state.n = +v; });
  onSeg('reviewCount', v => { state.review = +v; });
  onSeg('kinds', v => { const k = state.kinds.includes(v) ? state.kinds.filter(x => x !== v) : [...state.kinds, v]; if (k.length) state.kinds = k; });

  // --- Card board ---
  const face = (c, i, back) => `<div class="face ${back ? 'back' : 'front'}"${back ? ' aria-hidden="true"' : ''}><div class="tag"><b>${i + 1}</b> ${c.role === 'review' ? '<i>Review</i> ' : ''}${name(c.unit)}</div><div class="fit"><div class="text">${back ? `<div class="asked">${c.q.replace(/<svg.*?<\/svg>/g, '')}</div>` + c.a.map(l => l.startsWith('<table') ? l : `<p>${l}</p>`).join('') : `<div class="q">${c.q}</div>`}</div></div></div>`;
  const cardHTML = (c, i) => `<div class="card ${c.unit.branch.toLowerCase().split(' ')[0]}" data-i="${i}"><div class="flip" role="button" tabindex="0" aria-pressed="false" aria-label="Card ${i + 1}">${face(c, i, false)}${face(c, i, true)}</div><button class="swap" aria-label="Swap card ${i + 1} for another question">Swap</button></div>`;

  // Finds the biggest text that fits each face.
  function fit(root) {
    root.querySelectorAll('.fit').forEach(box => {
      const t = box.firstElementChild; let lo = 12, hi = Math.min(44, Math.max(20, window.innerWidth / 26));
      const ok = s => { t.style.fontSize = s + 'px'; return t.scrollHeight <= box.clientHeight + 1 && t.scrollWidth <= box.clientWidth + 1; };
      if (!ok(hi)) { while (hi - lo > 0.5) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } ok(lo); }
    });
  }
  const remember = list => { const ids = list.map(c => c.id); seen = seen.filter(id => !ids.includes(id)).concat(ids).slice(-400); save(); };
  const cardEls = () => [...document.querySelectorAll('.card')];
  function flip(el, on) {
    if (!el) return;
    const f = el.querySelector('.flip'), back = on === undefined ? !el.classList.contains('flipped') : on;
    el.classList.toggle('flipped', back); f.setAttribute('aria-pressed', back);
    f.querySelector('.front').setAttribute('aria-hidden', back); f.querySelector('.back').setAttribute('aria-hidden', !back);
    label();
  }
  const label = () => { const e = cardEls(); $('all').textContent = e.length && e.every(c => c.classList.contains('flipped')) ? 'Hide all answers' : 'Show all answers'; };
  function show() {
    cards = L.starter({ n: state.n, focus: chosen('focus'), review: chosen('review'), reviewCards: state.review, kinds: state.kinds, seen });
    remember(cards);
    $('setup').hidden = true; $('board').hidden = false; $('cards').dataset.n = cards.length;
    $('cards').innerHTML = cards.map(cardHTML).join(''); window.scrollTo(0, 0); fit($('cards')); label();
  }
  function choose() { $('board').hidden = true; $('setup').hidden = false; if (document.fullscreenElement) document.exitFullscreen(); $('show').focus(); }

  $('show').addEventListener('click', show); $('again').addEventListener('click', show); $('back').addEventListener('click', choose);
  $('all').addEventListener('click', () => { const e = cardEls(), on = !e.every(c => c.classList.contains('flipped')); e.forEach(c => flip(c, on)); });
  $('cards').addEventListener('click', e => {
    const el = e.target.closest('.card'); if (!el) return;
    if (!e.target.closest('.swap')) return flip(el);
    const i = +el.dataset.i, role = cards[i].role;
    cards[i] = L.swap(cards[i], cards, { units: chosen(role), kinds: state.kinds, seen }); remember([cards[i]]);
    el.outerHTML = cardHTML(cards[i], i); const now = cardEls()[i]; fit(now); label(); now.querySelector('.swap').focus();
  });
  document.addEventListener('keydown', e => {
    if ($('board').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-6]$/.test(e.key)) flip(cardEls()[e.key - 1]);
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('flip')) { e.preventDefault(); flip(e.target.parentElement); }
  });
  const root = document.documentElement; $('full').hidden = !document.fullscreenEnabled;
  $('full').addEventListener('click', () => { const p = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen(); if (p) p.catch(() => { $('full').hidden = true; }); });
  document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });
  let wait; window.addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (!$('board').hidden) fit($('cards')); }, 120); });

  drawUnits(); refresh();
})();
