(function () {
  'use strict';
  const $ = id => document.getElementById(id), W = window.Warmup, words = $('words');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let rounds = [null, null, null];   // the number chain for each round, once it has been played
  let done = [false, false, false];  // has the answer been revealed?
  let now = 0, state = 'ready', timer = 0;   // ready -> playing -> waiting -> revealed

  // Settings are remembered on this computer. Private windows can refuse, which is fine.
  try { const s = JSON.parse(localStorage.getItem('maths-warmup')); if (s) { $('pace').value = s.pace; $('square').checked = !!s.square; } } catch (e) {}
  if (!$('pace').value) $('pace').value = '1';
  const save = () => { try { localStorage.setItem('maths-warmup', JSON.stringify({ pace: $('pace').value, square: $('square').checked })); } catch (e) {} };

  // Put new words up. The old ones drift up and fade as the new ones arrive.
  function put(text, cls, ms) {
    const el = document.createElement('p');
    el.textContent = text; if (cls) el.className = cls;
    const old = [...words.children];
    words.append(el);
    old.forEach(o => {
      if (!ms || o.dataset.leaving) return o.remove();
      o.dataset.leaving = '1'; o.setAttribute('aria-hidden', 'true');
      o.animate([{ opacity: .55, transform: 'none' }, { opacity: 0, transform: calm.matches ? 'none' : 'translateY(-1.3em) scale(.7)' }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish = () => o.remove();
    });
    if (ms) el.animate([{ opacity: 0, transform: calm.matches ? 'none' : 'translateY(.35em)' }, { opacity: 1, transform: 'none' }], { duration: ms * .5, easing: 'ease-out' });
  }

  function draw() {
    document.body.classList.toggle('playing', state === 'playing');
    $('rounds').replaceChildren(...rounds.map((r, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Round ' + (i + 1) + (done[i] ? ': ' + r.answer : '');
      b.setAttribute('aria-current', i === now); b.disabled = state === 'playing';
      b.onclick = () => ready(i);
      return b;
    }));
    const last = now === 2;
    $('go').textContent = { ready: 'Start round ' + (now + 1), playing: 'Stop', waiting: 'Reveal', revealed: last ? 'New warm-up' : 'Start round ' + (now + 2) }[state];
    $('go').classList.toggle('main', state !== 'playing');
    $('again').hidden = state !== 'waiting' && state !== 'revealed';
    $('show').hidden = state !== 'revealed';
    $('show').textContent = $('working').hidden ? 'Show the steps' : 'Hide the steps';
    words.classList.toggle('withsteps', !$('working').hidden);
  }

  function ready(i) {
    clearTimeout(timer); now = i; state = 'ready'; $('working').hidden = true;
    put(i === 0 ? 'Pens and paper ready' : 'Ready for round ' + (i + 1) + '?', 'quietly'); draw();
  }
  function fresh() { rounds = [null, null, null]; done = [false, false, false]; ready(0); }

  function play(i, same) {
    clearTimeout(timer); now = i;
    if (!same || !rounds[i]) {
      rounds[i] = W.makeRound(i, $('square').checked, rounds.filter((r, k) => r && k !== i).map(r => r.start));
      done[i] = false;
    }
    state = 'playing'; $('working').hidden = true;
    const r = rounds[i], beat = W.ROUNDS[i].beat * 1000 * Number($('pace').value), fade = Math.min(600, beat * .4);
    const lines = ['Start with ' + r.start, ...r.steps.map(s => s.text)];
    put('Round ' + (i + 1), 'quietly'); draw();
    let k = 0;
    const next = () => {
      if (k === lines.length) { state = 'waiting'; put('Write it down', '', fade); draw(); return; }
      put(lines[k], '', fade);
      timer = setTimeout(next, k++ === 0 ? Math.max(beat, 1800) : beat);   // a moment to take in the first number
    };
    timer = setTimeout(next, 1500);
  }

  function reveal() {
    state = 'revealed'; done[now] = true;
    const r = rounds[now];
    put(String(r.answer), 'answer');
    $('working').replaceChildren(...[{ text: 'Start with', total: r.start }, ...r.steps].map(s => {
      const li = document.createElement('li'), b = document.createElement('b');
      b.textContent = s.total; li.append(s.text, b); return li;
    }));
    draw();
  }

  function go() {
    if (state === 'ready') play(now);
    else if (state === 'playing') ready(now);
    else if (state === 'waiting') reveal();
    else if (now < 2) play(now + 1);
    else fresh();
  }

  $('go').onclick = go;
  $('again').onclick = () => { play(now, true); $('go').focus(); };
  $('show').onclick = () => { $('working').hidden = !$('working').hidden; draw(); };
  $('fresh').onclick = fresh;
  $('pace').onchange = $('square').onchange = save;
  if (!document.documentElement.requestFullscreen) $('full').hidden = true;
  $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
  document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });
  // Space, right arrow or a slide clicker does the same as the big button. It never stops a round part way.
  document.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest('select, input')) return;
    const click = e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && (!e.target.closest('button') || e.target === $('go')));
    if (!click) return;
    e.preventDefault();
    if (state !== 'playing') go();
  });
  // Firefox presses a focused button when Space is let go, which would count twice.
  document.addEventListener('keyup', e => { if (e.key === ' ' && e.target === $('go')) e.preventDefault(); });
  ready(0);
})();
