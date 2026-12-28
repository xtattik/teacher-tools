/* Draws a room as SVG text. Colours are written into the picture itself so that it can be saved or printed. */
(function () {
  'use strict';
  const E = window.Seating, r1 = v => Math.round(v * 10) / 10;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // [table, name card] for each table colour
  const COLOURS = [['#f3c5bd', '#fdf0ed'], ['#b9d3f0', '#edf4fc'], ['#bfe0c3', '#eef8ef'], ['#f1dc9b', '#fdf7e3'], ['#d3c3ea', '#f5f0fb'], ['#f3cfa6', '#fdf3e7'], ['#b2dedd', '#eaf7f7'], ['#eebfd6', '#fceef5']];
  const COLOUR_NAMES = ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'Teal', 'Pink'];
  const WOOD = ['#e6cfa6', '#fffdf8'], LAB = ['#c9ced6', '#ffffff'];
  const tint = it => (it.colour >= 0 ? COLOURS[it.colour % 8] : it.kind === 'island' || it.kind === 'bench' ? LAB : WOOD);
  const code = t => { const w = t.name.trim().split(/\s+/); return (w.length > 1 ? w.map(x => x[0]).join('') : t.name.replace(/[^A-Za-z0-9]/g, '')).slice(0, 3).toUpperCase() || '•'; };
  const FURNITURE = { board: '#2f5d50', screen: '#3b4252', door: '#8d6a45', window: '#8ec3e6', teacher: '#a98254', demo: '#aab1bd', shelf: '#b08a5b', cupboard: '#c2a47c', sink: '#a9c7d8', fume: '#9fb0c0', shower: '#f0b429', other: '#c9c5d6' };

  function text(x, y, s, size, o) {
    o = o || {};
    return `<text x="${r1(x)}" y="${r1(y)}" font-size="${r1(size)}" text-anchor="${o.anchor || 'middle'}" font-family="Segoe UI, Roboto, Arial, sans-serif" font-weight="${o.w || 600}" fill="${o.fill || '#201d2e'}"${o.more || ''}>${esc(s)}</text>`;
  }
  const fit = (s, max, w) => Math.min(max, w / Math.max(1, s.length * 0.56));

  /* o: {an, names, students, tags, selectedItems, selectedStudent, selectedSeat, flip, mode, show, showTags, locks, roll, picked, broken, frontBand, bad, corners, guides} */
  function room(plan, o) {
    const an = o.an, b = E.bounds(plan.room), cx = b.x + b.w / 2, cy = b.y + b.h / 2, out = [];
    // Flipping turns the picture half way round but leaves the writing the right way up.
    const V = p => (o.flip ? { x: 2 * cx - p.x, y: 2 * cy - p.y } : { x: p.x, y: p.y });
    const R = d => ((d || 0) + (o.flip ? 180 : 0)) % 360;
    const path = pts => 'M' + pts.map(p => r1(p.x) + ' ' + r1(p.y)).join('L') + 'Z';
    const M = 26;
    const floor = path(plan.room.map(V)), id = 'f' + (room.n = (room.n || 0) + 1);
    out.push(`<defs><clipPath id="${id}"><path d="${floor}"/></clipPath></defs><path d="${floor}" fill="#f8f7fb" stroke="#4b465f" stroke-width="7" stroke-linejoin="round" data-floor="1"/>`);
    if (o.mode === 'room') {
      let g = '';
      for (let x = Math.ceil(b.x / 100) * 100; x < b.x + b.w; x += 100) g += `M${x} ${b.y}V${b.y + b.h}`;
      for (let y = Math.ceil(b.y / 100) * 100; y < b.y + b.h; y += 100) g += `M${b.x} ${y}H${b.x + b.w}`;
      out.push(`<path d="${g}" stroke="#e4e1ee" stroke-width="1" clip-path="url(#${id})" pointer-events="none"/>`);
    }
    if (o.frontBand && an.seats.length) {
      const f = an.front, a = an.fdRange[0] - 34, z = Math.max(...[...an.zones.front].map(i => an.seats[i].fd)) + 27, s = 3000, tx = -f.ny, ty = f.nx;
      const at = (d, l) => V({ x: f.x + f.nx * d + tx * l, y: f.y + f.ny * d + ty * l });
      out.push(`<path d="${path([at(a, -s), at(a, s), at(z, s), at(z, -s)])}" fill="#fff0c9" opacity=".75" clip-path="url(#${id})" pointer-events="none"/>`);
    }

    const selected = new Set(o.selectedItems || []), bad = new Set(o.bad || []);
    const draw = it => {
      const k = E.KINDS[it.kind], c = V(it), rot = R(it.rot), s = E.sizeOf(it), pts = E.localOutline(it), d = 'M' + pts.map(p => r1(p[0]) + ' ' + r1(p[1])).join('L') + 'Z';
      const seats = E.hasSeats(it), fill = seats ? tint(it)[0] : it.kind === 'other' && it.colour >= 0 ? COLOURS[it.colour][0] : FURNITURE[it.kind];
      const sel = selected.has(it.id), stroke = sel ? '#4a3a8c' : bad.has(it.id) ? '#c62828' : '#5a5470', sw = sel || bad.has(it.id) ? 4 : 1.6;
      let extra = '';
      if (it.kind === 'door') extra = `<path d="M${-s.w / 2} ${s.h / 2}V${s.w}A${s.w} ${s.w} 0 0 0 ${s.w / 2} ${s.h / 2}" fill="none" stroke="#8d6a45" stroke-width="1.6" stroke-dasharray="6 5"/>`;
      if (it.kind === 'island') extra = [-1, 1].map(q => `<rect x="${q * (s.w / 2 - 17) - 12}" y="-14" width="24" height="28" rx="5" fill="#a9c7d8" stroke="#6b7a88"/>`).join('') + `<path d="M${-s.w / 2 + 34} 0H${s.w / 2 - 34}" stroke="#8a93a1" stroke-width="2"/>`;
      if (it.kind === 'sink') extra = `<rect x="${-s.w / 2 + 9}" y="${-s.h / 2 + 9}" width="${s.w - 18}" height="${s.h - 18}" rx="7" fill="#e4f1f7" stroke="#6b7a88"/>`;
      if (it.kind === 'shelf') { for (let x = -s.w / 2 + 8, i = 0; x < s.w / 2 - 9; x += 10, i++) extra += `<rect x="${x}" y="${-s.h / 2 + 6}" width="8" height="${Math.max(4, s.h - 12)}" fill="${COLOURS[i % 8][0]}"/>`; }
      const label = it.label || (seats ? '' : { teacher: 'Teacher', board: 'Board', screen: 'Screen', demo: 'Demo bench', cupboard: 'Cupboard', fume: 'Fume cupboard', shower: 'Safety shower', other: 'Label me' }[it.kind] || '');
      const steep = Math.abs(Math.sin(rot * Math.PI / 180)) > 0.72, long = steep ? s.h : s.w;
      let name = '';
      if (label && !(E.KINDS[it.kind].group === 'desk')) {
        const size = Math.min(it.kind === 'board' || it.kind === 'screen' ? 13 : seats ? 16 : 15, 17), light = ['board', 'screen', 'teacher', 'fume'].includes(it.kind);
        const vertical = k.wall && steep, w = vertical ? s.w : long;
        name = text(c.x, c.y + size * 0.34, label, k.wall ? size : fit(label, size, Math.max(w - 8, 44)), { fill: light && it.kind !== 'fume' ? '#fff' : '#201d2e', w: 700, more: ' pointer-events="none"' + (vertical ? ` transform="rotate(-90 ${r1(c.x)} ${r1(c.y)})"` : '') });
      }
      const live = o.mode === 'room' ? ` data-item="${it.id}" tabindex="0" role="button" aria-label="${esc((it.label ? it.label + ', ' : '') + k.name)}${sel ? ', selected' : ''}"` : '';
      return `<g${live}><g transform="translate(${r1(c.x)} ${r1(c.y)}) rotate(${r1(rot)})"><path class="hit" d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>${extra}</g>${name}</g>`;
    };
    const seated = plan.items.filter(E.hasSeats), other = plan.items.filter(i => !E.hasSeats(i));
    // Chairs first, so that desks sit on top of them.
    const chairs = [], cards = [];
    an.all.forEach(s => {
      const p = V(s), dx = o.flip ? -s.dx : s.dx, dy = o.flip ? -s.dy : s.dy, it = s.item, sid = s.off ? null : plan.seats[s.key], st = sid && o.students[sid];
      const deskDepth = E.KINDS[it.kind].group === 'desk' || it.kind === 'bench' ? 30 : 0;
      const ext = Math.max(Math.abs(dx) * E.CARD_W / 2 + Math.abs(dy) * E.CARD_H / 2, deskDepth) + 5;
      if (!s.floor && !s.off) chairs.push(`<rect x="-19" y="-11" width="38" height="22" rx="8" fill="#8f8aa8" stroke="#5a5470" stroke-width="1.4" transform="translate(${r1(p.x + dx * ext)} ${r1(p.y + dy * ext)}) rotate(${r1(Math.atan2(dy, dx) * 180 / Math.PI - 90)})"/>`);
      const w = E.CARD_W, h = E.CARD_H, x = p.x - w / 2, y = p.y - h / 2, inner = [];
      const isSel = (st && o.selectedStudent === sid) || o.selectedSeat === s.key, status = o.roll && st ? o.roll[sid] : null;
      let fill = tint(it)[1], stroke = '#8b86a3', sw = 1.3, dash = '';
      if (status) fill = { P: '#d3efdd', A: '#f8d2ce', L: '#ffe7ae' }[status];
      if (st && o.broken && o.broken.has(sid)) { stroke = '#c62828'; sw = 3; }
      if (o.picked && o.picked === sid) { fill = '#ffd34d'; stroke = '#8a5a00'; sw = 4; }
      if (isSel) { stroke = '#4a3a8c'; sw = 5; }
      let aria;
      if (st) {
        const nm = o.names[sid], show = o.show || 'names', tags = o.showTags ? (st.tags || []).map(t => o.tags[t]).filter(Boolean) : [];
        const away = !!st.away && o.mode !== 'present', low = tags.length || status || away;
        const label = show === 'numbers' ? String(s.num) : nm;
        // Long double names go on two lines.
        const sp = label.lastIndexOf(' '), two = label.length > 10 && sp > 2 && !low;
        if (two) { const a = label.slice(0, sp), z = label.slice(sp + 1), sz = Math.min(fit(a, 16, w - 8), fit(z, 16, w - 8)); inner.push(text(p.x, p.y - 2, a, sz), text(p.x, p.y + sz * 0.98, z, sz)); }
        else { const sz = fit(label, show === 'numbers' ? 24 : 19, w - 8); inner.push(text(p.x, p.y + sz * 0.35 - (low ? 7 : 0), label, sz, away ? { fill: '#77728c', more: ' text-decoration="line-through"' } : {})); }
        if (show === 'both') inner.push(text(x + 4, y + 10, s.num, 9.5, { anchor: 'start', fill: '#5d5a70' }));
        if (status) inner.push(text(p.x, p.y + 15, { P: 'Here', A: 'Away', L: 'Late' }[status], 11.5, { w: 700 }));
        else if (away) inner.push(text(p.x, p.y + 15, 'Away', 11, { fill: '#77728c' }));
        else if (tags.length) {
          const cs = tags.map(t => ({ c: code(t), f: t.colour })), ws = cs.map(q => q.c.length * 6.2 + 7), tot = ws.reduce((a, q) => a + q + 2, -2), k = Math.min(1, (w - 6) / tot);
          let tx = p.x - tot * k / 2;
          cs.forEach((q, i) => { inner.push(`<rect x="${r1(tx)}" y="${r1(p.y + 5)}" width="${r1(ws[i] * k)}" height="12.5" rx="3.5" fill="${esc(q.f)}"/>`, text(tx + ws[i] * k / 2, p.y + 14.4, q.c, 9 * Math.max(k, 0.75), { fill: '#fff', w: 700 })); tx += (ws[i] + 2) * k; });
        }
        if (o.locks && o.locks.has(sid)) inner.push(`<g transform="translate(${r1(x + w - 5)} ${r1(y + 3)})"><circle r="9" fill="#4a3a8c"/><rect x="-4" y="-1" width="8" height="6" rx="1" fill="#fff"/><path d="M-2.5 -1V-3a2.5 2.5 0 0 1 5 0V-1" fill="none" stroke="#fff" stroke-width="1.5"/></g>`);
        aria = nm + ', seat ' + s.num + (tags.length ? ', ' + tags.map(t => t.name).join(', ') : '') + (o.locks && o.locks.has(sid) ? ', locked' : '') + (status ? ', ' + { P: 'here', A: 'away', L: 'late' }[status] : '');
      } else if (s.off) {
        fill = 'none'; stroke = '#a9a4bd'; dash = ' stroke-dasharray="4 4"'; aria = 'Seat kept empty';
        inner.push(`<path d="M${r1(p.x - 9)} ${r1(p.y - 9)}l18 18m0-18l-18 18" stroke="#a9a4bd" stroke-width="3" fill="none"/>`);
      } else {
        fill = o.mode === 'present' ? 'none' : '#ffffff'; dash = ' stroke-dasharray="5 4"'; aria = 'Empty seat ' + s.num;
        if (o.mode !== 'present' || o.show !== 'names') inner.push(text(p.x, p.y + 5, s.num, 14, { fill: '#8b86a3', w: 500 }));
        else { stroke = 'none'; }
      }
      const live = o.mode === 'present' || o.mode === 'print' || (o.mode === 'room' && !o.block) ? ' pointer-events="none"' : ` data-seat="${s.key}" tabindex="0" role="button" aria-label="${esc(aria)}"${isSel ? ' aria-pressed="true"' : ''}`;
      if (s.off && (o.mode === 'present' || o.mode === 'print')) return;
      cards.push(`<g class="${st ? 'has' : ''}"${live}><rect class="hit" x="${r1(x)}" y="${r1(y)}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash}${fill === 'none' ? ' pointer-events="all"' : ''}/>${inner.join('')}</g>`);
    });
    out.push(other.filter(i => i.kind !== 'board').map(draw).join(''), chairs.join(''), other.filter(i => i.kind === 'board').map(draw).join(''), seated.map(draw).join(''), cards.join(''));
    (o.guides || []).forEach(g => out.push(`<path d="${g.x !== undefined ? `M${g.x} ${b.y}V${b.y + b.h}` : `M${b.x} ${g.y}H${b.x + b.w}`}" stroke="#d6336c" stroke-width="1.5" stroke-dasharray="7 5" pointer-events="none"/>`));
    if (o.marquee) { const m = o.marquee; out.push(`<rect x="${Math.min(m.x0, m.x1)}" y="${Math.min(m.y0, m.y1)}" width="${Math.abs(m.x1 - m.x0)}" height="${Math.abs(m.y1 - m.y0)}" fill="#4a3a8c" fill-opacity=".1" stroke="#4a3a8c" stroke-dasharray="6 4" pointer-events="none"/>`); }
    if (o.corners) plan.room.forEach((p, i) => {
      const q = plan.room[(i + 1) % plan.room.length];
      out.push(`<circle cx="${(p.x + q.x) / 2}" cy="${(p.y + q.y) / 2}" r="10" fill="#fff" stroke="#4a3a8c" stroke-width="2" data-mid="${i}" style="cursor:copy"/>` + text((p.x + q.x) / 2, (p.y + q.y) / 2 + 5, '+', 16, { fill: '#4a3a8c', more: ' pointer-events="none"' }));
      out.push(`<circle cx="${p.x}" cy="${p.y}" r="14" fill="${o.corner === i ? '#ffb000' : '#4a3a8c'}" stroke="#fff" stroke-width="3" data-corner="${i}" style="cursor:move"/>`);
    });
    const vb = [b.x - M, b.y - M, b.w + 2 * M, b.h + 2 * M].map(r1);
    return `<svg xmlns="http://www.w3.org/2000/svg" class="${o.mode}" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet"${o.mode === 'print' || o.mode === 'present' ? ' role="img" aria-label="Seating plan"' : ''}>${out.join('')}</svg>`;
  }

  // Small pictures for the furniture buttons.
  function icon(kind) {
    const it = E.make(kind, 0, 0), s = E.sizeOf(it), pts = E.localOutline(it), seats = E.hasSeats(it) ? E.KINDS[kind].seats(it) : [], pad = seats.length ? 30 : 10;
    const w = s.w + 2 * pad + 10, h = Math.max(s.h, 30) + 2 * pad + 10;
    return `<svg viewBox="${-w / 2} ${-h / 2} ${w} ${h}" aria-hidden="true">${seats.map(p => `<circle cx="${p.x + p.dx * (E.KINDS[kind].group === 'desk' ? 38 : 24)}" cy="${p.y + p.dy * (E.KINDS[kind].group === 'desk' ? 38 : 24)}" r="14" fill="#8f8aa8"/>`).join('')}<path d="M${pts.map(p => p.join(' ')).join('L')}Z" fill="${seats.length ? tint(it)[0] : FURNITURE[kind]}" stroke="#5a5470" stroke-width="${Math.max(2, w / 70)}"/></svg>`;
  }
  function layoutIcon(type) {
    const p = Object.assign(E.newRoom(), { seats: {} });
    const demo = { rows: { across: 4, down: 3 }, pairs: { across: 2, down: 3 }, pods: { size: 4, across: 2, down: 2 }, tables: { kind: 'round', seats: 4, across: 2, down: 2 }, horseshoe: { desks: 14 }, curved: { desks: 14, down: 3 }, lab: { seats: 6, across: 2, down: 2 }, labrows: { seats: 4, across: 2, down: 3 }, exam: { across: 4, down: 3 }, mat: { seats: 18 } }[type];
    E.applyLayout(p, type, demo);
    const b = E.bounds(p.room), its = p.items.filter(E.hasSeats), chairs = its.map(it => E.KINDS[it.kind].seats(it).map(s => { const q = E.place(it, s.x + s.dx * 34, s.y + s.dy * 34); return `<circle cx="${r1(q.x)}" cy="${r1(q.y)}" r="17" fill="#8f8aa8"/>`; }).join('')).join('');
    return `<svg viewBox="${b.x} ${b.y} ${b.w} ${b.h}" aria-hidden="true"><rect x="${b.x + 5}" y="${b.y + 5}" width="${b.w - 10}" height="${b.h - 10}" fill="#fff" stroke="#8b86a3" stroke-width="12"/><rect x="${b.x + b.w / 2 - 170}" y="${b.y + 12}" width="340" height="26" fill="#2f5d50"/>${type === 'mat' ? '' : chairs}${its.map(it => `<path d="M${E.outline(it).map(q => r1(q.x) + ' ' + r1(q.y)).join('L')}Z" fill="${tint(it)[0]}" stroke="#5a5470" stroke-width="7"/>`).join('')}</svg>`;
  }
  const shapeIcon = s => `<svg viewBox="-4 -4 108 78" aria-hidden="true"><path d="M${E.ROOM_SHAPES[s].pts.map(p => p[0] * 100 + ' ' + p[1] * 70).join('L')}Z" fill="#fff" stroke="#4b465f" stroke-width="5" stroke-linejoin="round"/></svg>`;

  window.Draw = { room, icon, layoutIcon, shapeIcon, esc, code, COLOURS, COLOUR_NAMES };
})();
