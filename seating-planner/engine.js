/*
  Seating Planner engine: furniture shapes, seat positions, ready-made layouts and the shuffle.
  No page code in here, so it can be tested with: node seating-planner/tests/engine.test.js

  Units are roughly centimetres. Angles are degrees clockwise. A student at an unturned desk
  faces up the page (towards the board), with the chair below the desk.
*/
(function (root) {
  'use strict';

  const CARD_W = 74, CARD_H = 42;      // the name card drawn at each seat
  const NEAR = 135;                    // closer than this counts as "near each other"
  const WELL_APART = 260;              // "well apart" means at least this far, at different tables
  const rad = d => d * Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let counter = 0;
  const uid = p => p + Date.now().toString(36) + (counter++).toString(36) + Math.floor(Math.random() * 1296).toString(36);

  function turn(x, y, deg) {
    const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
    return { x: x * c - y * s, y: x * s + y * c };
  }
  function place(it, x, y) {
    const p = turn(x, y, it.rot || 0);
    return { x: it.x + p.x, y: it.y + p.y };
  }

  // ---------------------------------------------------------------- furniture

  const ring = n => Math.max(72, (CARD_H + 1) / Math.sin(Math.PI / n));
  const arc = n => Math.max(84, 41 / Math.sin(Math.PI / (2 * n)));
  const poly = (n, r, off) => Array.from({ length: n }, (_, i) => {
    const a = rad(off + i * 360 / n);
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  const box = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const line = (n, pitch, y, dy, flip) => Array.from({ length: n }, (_, i) => ({
    x: (flip ? -1 : 1) * (i - (n - 1) / 2) * pitch, y, dx: 0, dy
  }));
  const around = (n, r) => Array.from({ length: n }, (_, i) => {
    const a = rad(90 + i * 360 / n);
    return { x: r * Math.cos(a), y: r * Math.sin(a), dx: Math.cos(a), dy: Math.sin(a) };
  });
  // Seats down both long sides. The bottom side gets the extra one if the number is odd.
  const twoSides = (n, pitch, y) => line(Math.ceil(n / 2), pitch, y, 1).concat(line(Math.floor(n / 2), pitch, -y, -1, true));

  /* Each kind: name, group ('desk' | 'table' | 'room'), size(it) => {w,h}, outline(it) => points,
     seats(it) => [{x,y,dx,dy}] where (dx,dy) points from the table to the chair.
     n = [default, min, max, step] when the number of seats can change. */
  const KINDS = {
    desk: { name: 'Desk', group: 'desk', size: () => ({ w: 80, h: 54 }), seats: () => [{ x: 0, y: 0, dx: 0, dy: 1 }] },
    double: { name: 'Double desk', group: 'desk', size: () => ({ w: 160, h: 54 }), seats: () => line(2, 80, 0, 1) },
    tridesk: { name: 'Triangle desk', group: 'desk', size: () => ({ w: 104, h: 76 }),
      outline: () => [[0, -44], [52, 32], [-52, 32]], seats: () => [{ x: 0, y: 11, dx: 0, dy: 1 }] },
    trapdesk: { name: 'Trapezium desk', group: 'desk', size: () => ({ w: 112, h: 56 }),
      outline: () => [[-34, -28], [34, -28], [56, 28], [-56, 28]], seats: () => [{ x: 0, y: 4, dx: 0, dy: 1 }] },
    long: { name: 'Long table', group: 'table', n: [6, 2, 14, 1], size: it => ({ w: Math.ceil(it.n / 2) * 80 + 10, h: 84 }),
      seats: it => twoSides(it.n, 80, 38) },
    square: { name: 'Square table', group: 'table', n: [4, 4, 8, 4], size: it => (it.n > 4 ? { w: 176, h: 176 } : { w: 112, h: 112 }),
      seats: it => {
        const big = it.n > 4, e = big ? 85 : 50, out = [];
        for (let k = 0; k < 4; k++) for (const o of big ? [-40, 40] : [0]) {
          const p = turn(-o, e, k * 90), d = turn(0, 1, k * 90);
          out.push({ x: p.x, y: p.y, dx: d.x, dy: d.y });
        }
        return out;
      } },
    round: { name: 'Round table', group: 'table', n: [4, 2, 10, 1], size: it => ({ w: 2 * ring(it.n) - 12, h: 2 * ring(it.n) - 12 }),
      outline: it => poly(32, ring(it.n) - 6, 0), seats: it => around(it.n, ring(it.n)) },
    hex: { name: 'Hexagon table', group: 'table', size: () => ({ w: 184, h: 160 }), outline: () => poly(6, 92, 0), seats: () => around(6, 86) },
    half: { name: 'Half-moon table', group: 'table', n: [5, 3, 8, 1], size: it => ({ w: 2 * arc(it.n) - 8, h: arc(it.n) + 20 }),
      outline: it => {
        const r = arc(it.n) - 4, o = r / 2, pts = [];
        for (let i = 0; i <= 18; i++) pts.push([r * Math.cos(rad(i * 10)), r * Math.sin(rad(i * 10)) - o]);
        return pts.concat([[-r, -24 - o], [r, -24 - o]]);
      },
      seats: it => Array.from({ length: it.n }, (_, i) => {
        const a = rad((i + 0.5) / it.n * 180), r = arc(it.n);
        return { x: r * Math.cos(a), y: r * Math.sin(a) - (r - 4) / 2, dx: Math.cos(a), dy: Math.sin(a) };
      }) },
    trap: { name: 'Trapezium table', group: 'table', size: () => ({ w: 200, h: 96 }),
      outline: () => [[-56, -48], [56, -48], [100, 48], [-100, 48]],
      seats: () => [{ x: -42, y: 44, dx: 0, dy: 1 }, { x: 42, y: 44, dx: 0, dy: 1 }, { x: -80, y: -4, dx: -0.91, dy: -0.41 },
        { x: 0, y: -44, dx: 0, dy: -1 }, { x: 80, y: -4, dx: 0.91, dy: -0.41 }] },
    tri: { name: 'Triangle table', group: 'table', size: () => ({ w: 170, h: 147 }), outline: () => poly(3, 98, -90),
      seats: () => [90, 210, 330].map(a => ({ x: 46 * Math.cos(rad(a)), y: 46 * Math.sin(rad(a)), dx: Math.cos(rad(a)), dy: Math.sin(rad(a)) })) },
    island: { name: 'Lab island bench', group: 'table', n: [6, 2, 12, 1], size: it => ({ w: Math.ceil(it.n / 2) * 84 + 60, h: 120 }),
      seats: it => twoSides(it.n, 84, 54) },
    bench: { name: 'Lab bench (one side)', group: 'table', n: [4, 1, 10, 1], size: it => ({ w: it.n * 84 + 8, h: 62 }), seats: it => line(it.n, 84, 10, 1) },
    mat: { name: 'Floor mat', group: 'table', n: [12, 2, 40, 1], size: it => ({ w: matCols(it.n) * 82 + 16, h: Math.ceil(it.n / matCols(it.n)) * 56 + 16 }),
      seats: it => {
        const c = matCols(it.n), r = Math.ceil(it.n / c);
        return Array.from({ length: it.n }, (_, i) => ({ x: (i % c - (c - 1) / 2) * 82, y: (Math.floor(i / c) - (r - 1) / 2) * 56, dx: 0, dy: 1, floor: true }));
      } },
    board: { name: 'Board', group: 'room', wall: true, w: 300, h: 16 },
    screen: { name: 'Screen', group: 'room', wall: true, w: 160, h: 14 },
    door: { name: 'Door', group: 'room', wall: true, w: 90, h: 12 },
    window: { name: 'Window', group: 'room', wall: true, w: 150, h: 10 },
    teacher: { name: 'Teacher desk', group: 'room', w: 130, h: 62 },
    demo: { name: 'Demonstration bench', group: 'room', w: 260, h: 66 },
    shelf: { name: 'Shelves', group: 'room', w: 160, h: 38 },
    cupboard: { name: 'Cupboard', group: 'room', w: 100, h: 50 },
    sink: { name: 'Sink', group: 'room', w: 70, h: 50 },
    fume: { name: 'Fume cupboard', group: 'room', w: 130, h: 70 },
    shower: { name: 'Safety shower', group: 'room', w: 56, h: 56 },
    other: { name: 'Something else', group: 'room', w: 90, h: 60 }
  };
  function matCols(n) { return n <= 4 ? n : Math.min(8, Math.ceil(Math.sqrt(n * 1.5))); }

  function make(kind, x, y, extra) {
    const k = KINDS[kind], it = { id: uid('i'), kind, x, y, rot: 0 };
    if (k.n) it.n = k.n[0];
    if (k.w) { it.w = k.w; it.h = k.h; }
    return Object.assign(it, extra);
  }
  const sizeOf = it => KINDS[it.kind].size ? KINDS[it.kind].size(it) : { w: it.w, h: it.h };
  const localOutline = it => {
    const k = KINDS[it.kind], s = sizeOf(it);
    return k.outline ? k.outline(it) : box(s.w, s.h);
  };
  const outline = it => localOutline(it).map(p => place(it, p[0], p[1]));
  const hasSeats = it => !!KINDS[it.kind].seats;

  // ---------------------------------------------------------------- shapes

  function inside(p, pts) {
    let r = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) r = !r;
    }
    return r;
  }
  function nearestOnSegment(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l, 0, 1);
    const q = { x: a.x + t * dx, y: a.y + t * dy };
    return { q, t, d: Math.hypot(p.x - q.x, p.y - q.y) };
  }
  // Gap between two convex shapes; negative means they overlap by that much.
  function gap(A, B) {
    let best = -Infinity;
    for (const [P, Q] of [[A, B], [B, A]]) for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b.x - a.x, b.y - a.y);
      if (l < 0.01) continue;
      const nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l;
      const pr = R => R.map(p => p.x * nx + p.y * ny);
      const p = pr(P), q = pr(Q);
      best = Math.max(best, Math.min(...q) - Math.max(...p), Math.min(...p) - Math.max(...q));
    }
    if (best <= 0) return best;
    let d = Infinity;
    for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++)
      d = Math.min(d, nearestOnSegment(p, Q[i], Q[(i + 1) % Q.length]).d);
    return d;
  }
  function bounds(pts) {
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }

  // ---------------------------------------------------------------- the room

  const ROOM_SHAPES = {
    rectangle: { name: 'Rectangle', pts: [[0, 0], [1, 0], [1, 1], [0, 1]] },
    lshape: { name: 'L-shape', pts: [[0, 0], [1, 0], [1, 0.62], [0.68, 0.62], [0.68, 1], [0, 1]] },
    corner: { name: 'Cut corner', pts: [[0, 0], [1, 0], [1, 0.72], [0.78, 1], [0, 1]] },
    slant: { name: 'Slanted wall', pts: [[0, 0], [0.8, 0], [1, 1], [0, 1]] },
    fan: { name: 'Fan', pts: [[0.16, 0], [0.84, 0], [1, 1], [0, 1]] },
    alcove: { name: 'Alcove', pts: [[0, 0], [1, 0], [1, 0.76], [0.7, 0.76], [0.7, 1], [0.3, 1], [0.3, 0.76], [0, 0.76]] }
  };
  const roomPoints = (shape, w, h) => ROOM_SHAPES[shape].pts.map(p => ({ x: Math.round(p[0] * w), y: Math.round(p[1] * h) }));

  // Slide a wall item (board, door...) to the closest wall, facing into the room.
  function snapToWall(it, pts) {
    let best = null;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 20) continue;
      const n = nearestOnSegment(it, a, b);
      if (!best || n.d < best.d - 0.01) best = { d: n.d, t: n.t, a, b, len };
    }
    if (!best) return it;
    const { a, b, len } = best, ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    const half = Math.min(it.w / 2 / len, 0.5), t = clamp(best.t, half, 1 - half);
    let nx = -uy, ny = ux;
    const mid = { x: a.x + ux * len * t, y: a.y + uy * len * t };
    if (!inside({ x: mid.x + nx * 3, y: mid.y + ny * 3 }, pts)) { nx = -nx; ny = -ny; }
    it.x = mid.x + nx * it.h / 2; it.y = mid.y + ny * it.h / 2;
    it.rot = (Math.round(Math.atan2(-nx, ny) * 180 / Math.PI * 10) / 10 + 360) % 360;
    return it;
  }

  // The front of the room is wherever the first board is. No board: the top of the page.
  function frontOf(plan) {
    const b = plan.items.find(i => i.kind === 'board') || plan.items.find(i => i.kind === 'screen');
    if (!b) { const r = bounds(plan.room); return { x: r.x + r.w / 2, y: r.y, nx: 0, ny: 1 }; }
    const n = turn(0, 1, b.rot);
    return { x: b.x, y: b.y, nx: n.x, ny: n.y };
  }

  function newRoom() {
    const room = roomPoints('rectangle', 980, 780);
    const items = [make('board', 490, 0), make('teacher', 100, 80), make('door', 980, 700), make('window', 0, 300), make('window', 0, 520)];
    items.forEach(i => KINDS[i.kind].wall && snapToWall(i, room));
    return { room, items };
  }

  /* Work out every seat in the plan: where it is, its number, which table it belongs to,
     who is near it and which areas of the room it is in. */
  function analyse(plan, need) {
    need = need || {};
    const f = frontOf(plan);
    const fd = p => (p.x - f.x) * f.nx + (p.y - f.y) * f.ny;       // distance from the front wall
    const lat = p => -(p.x - f.x) * -f.ny - (p.y - f.y) * f.nx;    // left to right, facing the board
    const its = plan.items.filter(hasSeats).map(it => ({ it, c: { x: it.x, y: it.y }, o: outline(it) }));
    its.sort((a, b) => fd(a.c) - fd(b.c));
    let band = 0, last = null;
    its.forEach(o => { const d = fd(o.c); if (last !== null && d - last > 45) band++; last = d; o.band = band; });
    its.sort((a, b) => a.band - b.band || lat(a.c) - lat(b.c));

    // Desks pushed together count as one table.
    const parent = its.map((_, i) => i);
    const find = i => { while (parent[i] !== i) i = parent[i]; return i; };
    for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++)
      if (find(i) !== find(j) && Math.hypot(its[i].c.x - its[j].c.x, its[i].c.y - its[j].c.y) < 700 && gap(its[i].o, its[j].o) <= 8) parent[find(j)] = find(i);

    const seats = [], all = [], names = new Map();
    let num = 0;
    // Number table by table, starting at the front left.
    its.forEach((_, i) => { const g = find(i); if (!names.has(g)) names.set(g, names.size); });
    its.map((o, i) => ({ o, g: find(i) })).sort((a, b) => names.get(a.g) - names.get(b.g)).forEach(({ o, g }) => {
      const off = o.it.off || [];
      KINDS[o.it.kind].seats(o.it).forEach((s, idx) => {
        const p = place(o.it, s.x, s.y), d = turn(s.dx, s.dy, o.it.rot || 0);
        const seat = { key: o.it.id + ':' + idx, item: o.it, idx, x: p.x, y: p.y, dx: d.x, dy: d.y, floor: s.floor, group: names.get(g), off: off.includes(idx), fd: fd(p) };
        all.push(seat);
        if (!seat.off) { seat.num = ++num; seat.i = seats.length; seats.push(seat); }
      });
    });

    const n = seats.length;
    const near = seats.map(() => new Uint8Array(n)), beside = seats.map(() => new Uint8Array(n)), dist = seats.map(() => new Float32Array(n));
    const nearList = seats.map(() => []), besideList = seats.map(() => []);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) {
      const a = seats[i], b = seats[j], x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y);
      dist[i][j] = d;
      if (d <= NEAR) { near[i][j] = 1; nearList[i].push(j); }
      const alongA = Math.abs(x * a.dx + y * a.dy), alongB = Math.abs(x * b.dx + y * b.dy);
      const sideBySide = alongA < 48 && alongB < 48;
      if (d <= NEAR && (sideBySide || (a.group === b.group && !a.floor))) { beside[i][j] = 1; besideList[i].push(j); }
    }
    const groups = [];
    seats.forEach(s => (groups[s.group] = groups[s.group] || []).push(s.i));

    const ds = seats.map(s => s.fd), lo = n ? Math.min(...ds) : 0, hi = n ? Math.max(...ds) : 0;
    const depth = plan.frontDepth || 40;
    const closest = (kinds, k) => {
      const t = plan.items.filter(i => kinds.includes(i.kind));
      if (!t.length) return null;
      const by = seats.map(s => ({ i: s.i, d: Math.min(...t.map(q => Math.hypot(q.x - s.x, q.y - s.y))) })).sort((a, b) => a.d - b.d);
      return new Set(by.slice(0, Math.max(6, k || 0)).map(o => o.i));
    };
    const zones = {
      front: new Set(seats.filter(s => s.fd <= lo + depth).map(s => s.i)),
      back: new Set(seats.filter(s => s.fd >= hi - 40).map(s => s.i)),
      teacher: closest(plan.items.some(i => i.kind === 'teacher') ? ['teacher'] : ['demo'], need.teacher),
      door: closest(['door'], need.door)
    };
    return { seats, all, groups: groups.filter(Boolean), near, beside, dist, nearList, besideList, zones, front: f, frontLimit: lo + depth, fdRange: [lo, hi] };
  }

  // ---------------------------------------------------------------- ready-made layouts

  const LAYOUTS = {
    rows: { name: 'Rows', fields: { across: ['Desks across', 1, 12], down: ['Rows', 1, 10] } },
    pairs: { name: 'Pairs', fields: { across: ['Pairs across', 1, 6], down: ['Rows', 1, 10] } },
    pods: { name: 'Groups of desks', fields: { size: ['Desks in a group', 3, 8], across: ['Groups across', 1, 6], down: ['Rows of groups', 1, 5] } },
    tables: { name: 'Tables', fields: { kind: ['Table', ['long', 'round', 'square', 'hex', 'half', 'trap', 'tri']], seats: ['Seats at each', 2, 10], across: ['Tables across', 1, 6], down: ['Rows of tables', 1, 5] } },
    horseshoe: { name: 'Horseshoe', fields: { desks: ['Desks', 6, 40] } },
    curved: { name: 'Curved rows', fields: { desks: ['Desks', 4, 40], down: ['Rows', 1, 5] } },
    lab: { name: 'Lab islands', fields: { seats: ['Seats at each', 2, 12], across: ['Benches across', 1, 4], down: ['Rows of benches', 1, 5] } },
    labrows: { name: 'Lab benches in rows', fields: { seats: ['Seats at each', 1, 10], across: ['Benches across', 1, 4], down: ['Rows', 1, 8] } },
    exam: { name: 'Exam rows', fields: { across: ['Desks across', 1, 10], down: ['Rows', 1, 10] } },
    mat: { name: 'Floor mat', fields: { seats: ['Places', 2, 40] } }
  };
  const TABLE_SEATS = { hex: 6, trap: 5, tri: 3 };

  function defaults(type, count) {
    const n = clamp(count || 24, 1, 40), grid = (per, across) => ({ across, down: Math.max(1, Math.ceil(n / per / across)) });
    switch (type) {
      case 'rows': return grid(1, n <= 12 ? 4 : n <= 24 ? 5 : 6);
      case 'pairs': return grid(2, n <= 12 ? 2 : 3);
      case 'pods': return Object.assign({ size: 4 }, grid(4, n <= 16 ? 2 : n <= 24 ? 3 : 4));
      case 'tables': return Object.assign({ kind: 'round', seats: 4 }, grid(4, n <= 16 ? 2 : n <= 24 ? 3 : 4));
      case 'horseshoe': return { desks: Math.max(6, n) };
      case 'curved': return { desks: Math.max(4, n), down: n <= 10 ? 1 : n <= 18 ? 2 : n <= 27 ? 3 : 4 };
      case 'lab': return Object.assign({ seats: 6 }, grid(6, 2));
      case 'labrows': return Object.assign({ seats: 4 }, grid(4, 2));
      case 'exam': return grid(1, n <= 20 ? 4 : 5);
      case 'mat': return { seats: Math.max(2, n) };
    }
  }

  /* Returns {items, w, d}: furniture in a frame where the front wall is y = 0 and x = 0 is the middle,
     and the width and depth the layout needs. availW and availD are what the room offers. */
  function layoutItems(type, o, availW, availD) {
    const items = [], TOP = 150, EDGE = 45;
    const spread = (count, size, minGap, idealGap, avail) => {
      const g = count > 1 ? clamp((avail - count * size) / (count - 1), minGap, idealGap) : 0;
      return { pitch: size + g, total: count * size + (count - 1) * g };
    };
    // A block of equal units, w × h each, with chair room included in h.
    const grid = (across, down, w, h, gx, gy, add) => {
      const X = spread(across, w, gx[0], gx[1], availW - 2 * EDGE), Y = spread(down, h, gy[0], gy[1], availD - TOP - EDGE);
      for (let r = 0; r < down; r++) for (let c = 0; c < across; c++)
        add((c - (across - 1) / 2) * X.pitch, TOP + h / 2 + r * Y.pitch, r, c);
      return { w: X.total + 2 * EDGE, d: TOP + Y.total + EDGE };
    };
    let need;
    if (type === 'rows') need = grid(o.across, o.down, 80, 74, [20, 50], [28, 60], (x, y) => items.push(make('desk', x, y - 10)));
    else if (type === 'exam') need = grid(o.across, o.down, 80, 74, [90, 120], [65, 90], (x, y) => items.push(make('desk', x, y - 10)));
    else if (type === 'pairs') need = grid(o.across, o.down, 160, 74, [60, 110], [28, 60], (x, y) => items.push(make('double', x, y - 10)));
    else if (type === 'pods') {
      const half = Math.floor(o.size / 2), odd = o.size % 2, w = half * 80 + (odd ? 80 : 0), colour = i => i % 8;
      need = grid(o.across, o.down, w, 148, [46, 90], [36, 80], (x, y, r, c) => {
        const x0 = x - (odd ? 27 : 0), col = colour(r * o.across + c);
        for (let i = 0; i < half; i++) {
          items.push(make('desk', x0 + (i - (half - 1) / 2) * 80, y - 27, { rot: 180, colour: col }));
          items.push(make('desk', x0 + (i - (half - 1) / 2) * 80, y + 27, { colour: col }));
        }
        if (odd) items.push(make('desk', x0 + half * 40 + 27, y, { rot: 270, colour: col }));
      });
    } else if (type === 'tables' || type === 'lab' || type === 'labrows') {
      const kind = type === 'tables' ? o.kind : type === 'lab' ? 'island' : 'bench';
      const lim = KINDS[kind].n, probe = make(kind, 0, 0, lim ? { n: kind === 'square' ? (o.seats > 4 ? 8 : 4) : clamp(o.seats, lim[1], lim[2]) } : {});
      const s = sizeOf(probe), one = kind === 'bench', W = one ? s.w : Math.max(s.w, 2 * Math.max(...KINDS[kind].seats(probe).map(q => Math.abs(q.x) + CARD_W / 2 + Math.abs(q.dx) * 14)));
      const H = one ? s.h + 24 : 2 * Math.max(...KINDS[kind].seats(probe).map(q => Math.abs(q.y) + CARD_H / 2 + 14));
      need = grid(o.across, o.down, W, H, [24, 110], [one ? 34 : 24, 80], (x, y, r, c) =>
        items.push(make(kind, x, one ? y - 12 : y, Object.assign({}, probe.n ? { n: probe.n } : {}, { colour: type === 'tables' ? (r * o.across + c) % 8 : undefined }))));
    } else if (type === 'mat') {
      const it = make('mat', 0, 0, { n: o.seats }), s = sizeOf(it);
      it.y = TOP + s.h / 2; items.push(it); need = { w: s.w + 2 * EDGE, d: TOP + s.h + EDGE };
    } else if (type === 'horseshoe') {
      // One or two nested U shapes: desks down both sides and across the back.
      const P = 92, rings = o.desks > 22 ? 2 : 1;
      const cap = (w, s) => 2 * s + Math.max(1, Math.floor((w - 2 * 62) / P));
      const counts = rings === 1 ? [o.desks] : [Math.round(o.desks * 0.62), o.desks - Math.round(o.desks * 0.62)];
      let W = Math.max(availW - 2 * EDGE, 420), side = 1;
      while (cap(W, side) < counts[0] && side < Math.floor((availD - TOP - EDGE - 90) / P)) side++;
      while (cap(W, side) < counts[0]) W += P;
      const u = (n, w, s, bottom) => {
        const back = n - 2 * s;
        for (let i = 0; i < s; i++) {
          const y = bottom - 78 - (s - 1 - i) * P;
          items.push(make('desk', -w / 2 + 40, y, { rot: 90 }), make('desk', w / 2 - 40, y, { rot: 270 }));
        }
        const pitch = Math.min(P + 20, (w - 124) / Math.max(1, back));
        for (let i = 0; i < back; i++) items.push(make('desk', (i - (back - 1) / 2) * pitch, bottom - 27));
      };
      const bottom = TOP + side * P + 78;
      u(counts[0], W, side, bottom);
      if (rings === 2) {
        const w2 = W - 270;
        let s2 = Math.max(1, side - 1);
        while (s2 > 1 && counts[1] - 2 * s2 < Math.min(3, Math.floor((w2 - 124) / P))) s2--;
        const capBack = Math.max(1, Math.floor((w2 - 124) / P));
        let n2 = counts[1], extra = 0;
        if (n2 - 2 * s2 > capBack) { extra = n2 - 2 * s2 - capBack; n2 -= extra; }
        u(n2, w2, s2, bottom - 130);
        for (let i = 0; i < extra; i++) items.push(make('desk', (i - (extra - 1) / 2) * 106, bottom - 285));
      }
      need = { w: W + 2 * EDGE, d: bottom + 20 + EDGE };
    } else if (type === 'curved') {
      // Arcs centred on the board, each row a little longer than the one in front.
      const rows = o.down, weights = Array.from({ length: rows }, (_, r) => 3 + r), sum = weights.reduce((a, b) => a + b, 0);
      let left = o.desks, maxX = 0, maxY = 0;
      const counts = weights.map((w, r) => { const c = r === rows - 1 ? left : Math.min(left, Math.round(o.desks * w / sum)); left -= c; return c; });
      let R = 300;
      counts.forEach(c => {
        if (!c) return;
        let step = 96 / R;
        const span = Math.min(rad(130), (c - 1) * step * 1.15);
        if (c > 1) { if ((c - 1) * step > rad(130)) R = 96 * (c - 1) / rad(130); step = Math.max(96 / R, span / (c - 1)); }
        for (let i = 0; i < c; i++) {
          const a = (i - (c - 1) / 2) * step, x = R * Math.sin(a), y = R * Math.cos(a) - 110;
          items.push(make('desk', x, y, { rot: Math.round(-a * 180 / Math.PI) }));
          maxX = Math.max(maxX, Math.abs(x) + 50); maxY = Math.max(maxY, y + 50);
        }
        R += 118;
      });
      const minY = Math.min(...items.map(i => i.y)) - 40;
      if (minY < TOP) { items.forEach(i => { i.y += TOP - minY; }); maxY += TOP - minY; }
      need = { w: 2 * maxX + 2 * EDGE, d: maxY + EDGE };
    }
    return { items, w: need.w, d: need.d };
  }

  /* Swap the seating in a plan for a ready-made layout. Keeps the board, doors and other furniture.
     The room grows if the layout needs more space. Returns {grew, dropped}. */
  function applyLayout(plan, type, o) {
    const f = frontOf(plan), sideways = Math.abs(f.nx) > Math.abs(f.ny);
    let b = bounds(plan.room);
    let got = layoutItems(type, o, sideways ? b.h : b.w, sideways ? b.w : b.h);
    const sx = Math.max(1, (sideways ? got.d : got.w) / b.w), sy = Math.max(1, (sideways ? got.w : got.d) / b.h);
    const grew = sx > 1.001 || sy > 1.001;
    if (grew) {
      const st = p => { p.x = Math.round(b.x + (p.x - b.x) * sx); p.y = Math.round(b.y + (p.y - b.y) * sy); };
      plan.room.forEach(st);
      plan.items.filter(i => !hasSeats(i)).forEach(i => { st(i); if (KINDS[i.kind].wall) snapToWall(i, plan.room); });
      b = bounds(plan.room);
    }
    const rot = sideways ? (f.nx > 0 ? 270 : 90) : (f.ny > 0 ? 0 : 180), cx = b.x + b.w / 2, cy = b.y + b.h / 2, D = sideways ? b.w : b.h;
    const out = got.items.map(i => {
      const p = turn(i.x, i.y - D / 2, rot);
      return Object.assign(i, { x: Math.round(cx + p.x), y: Math.round(cy + p.y), rot: (i.rot + rot) % 360 });
    });
    const keep = out.filter(i => outline(i).every(p => inside(p, plan.room) || plan.room.some((a, k) => nearestOnSegment(p, a, plan.room[(k + 1) % plan.room.length]).d < 6)));
    plan.items = plan.items.filter(i => !hasSeats(i)).concat(keep);
    return { grew, dropped: out.length - keep.length };
  }

  // Turn the whole room a quarter turn clockwise.
  function turnRoom(plan) {
    const h = bounds(plan.room).h, y0 = bounds(plan.room).y, x0 = bounds(plan.room).x;
    const t = p => { const x = p.x - x0, y = p.y - y0; p.x = h - y; p.y = x; };
    plan.room.forEach(t);
    plan.items.forEach(i => { t(i); i.rot = ((i.rot || 0) + 90) % 360; });
  }

  // ---------------------------------------------------------------- rules

  const TAG_RULES = {
    none: 'Just a label',
    front: 'Sits at the front',
    back: 'Sits at the back',
    teacher: 'Sits near the teacher',
    door: 'Sits near the door',
    spread: 'Kept away from each other',
    together: 'Sit at the same table',
    alone: 'Has empty seats around them'
  };
  const fullName = s => (s.first + ' ' + (s.last || '')).trim();
  // First names, with as much of the surname as it takes to tell two students apart.
  function shortNames(students) {
    const out = {};
    students.forEach(s => {
      const twins = students.filter(t => t !== s && t.first.toLowerCase() === s.first.toLowerCase());
      let k = 0;
      if (twins.length && s.last) { k = 1; while (k < s.last.length && twins.some(t => (t.last || '').slice(0, k).toLowerCase() === s.last.slice(0, k).toLowerCase())) k++; }
      out[s.id] = k ? s.first + ' ' + s.last.slice(0, k) : s.first;
    });
    return out;
  }
  const listNames = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

  /* Turn a class's rules into things that can be checked.
     pos[i] is the seat index of student i, or -1 if they have no seat.
     cost(pos) is 0 when the rule is kept. */
  function compile(cls, plan, an) {
    const st = cls.students, ix = {}, nm = shortNames(st), out = [];
    st.forEach((s, i) => { ix[s.id] = i; });
    const { near, beside, dist, zones, seats, nearList } = an;
    const add = (text, who, must, cost, extra) => out.push(Object.assign({ text, who, must, w: must ? 1000 : 45, cost }, extra));

    const linked = (rel, who) => pos => {              // number of separate clumps, minus one
      const p = who.map(i => pos[i]).filter(s => s >= 0);
      if (p.length < 2) return 0;
      const seen = new Set([0]), q = [0];
      while (q.length) { const a = q.pop(); for (let j = 0; j < p.length; j++) if (!seen.has(j) && rel(p[a], p[j])) { seen.add(j); q.push(j); } }
      if (seen.size === p.length) return 0;
      let far = 0;
      for (let j = 1; j < p.length; j++) far += dist[p[0]][p[j]];
      return (p.length - seen.size) + far / 20000;     // the small part guides the search closer together
    };

    (cls.rules || []).forEach(r => {
      const who = r.members.map(m => ix[m]).filter(i => i !== undefined);
      if (who.length < 2) return;
      const names = who.map(i => nm[st[i].id]), must = r.must !== false;
      if (r.type === 'apart') {
        const far = r.level === 'far';
        const text = listNames(names) + (far ? ': well apart' : ': not near each other');
        add(text, who, must, pos => {
          let c = 0;
          for (let a = 0; a < who.length; a++) for (let b = a + 1; b < who.length; b++) {
            const p = pos[who[a]], q = pos[who[b]];
            if (p < 0 || q < 0) continue;
            if (far) { if (dist[p][q] < WELL_APART || seats[p].group === seats[q].group) c += 1 + (WELL_APART - Math.min(WELL_APART, dist[p][q])) / 2000; }
            else if (near[p][q]) c++;
          }
          return c;
        }, { rule: r.id });
      } else {
        const table = r.level === 'table';
        add(listNames(names) + (table ? ': same table' : ': side by side'), who, must,
          linked(table ? (p, q) => seats[p].group === seats[q].group || beside[p][q] : (p, q) => beside[p][q], who), { rule: r.id });
      }
    });

    (cls.tags || []).forEach(t => {
      const who = st.map((s, i) => i).filter(i => (st[i].tags || []).includes(t.id)), must = t.must !== false;
      if (!who.length || !t.rule || t.rule === 'none') return;
      if (t.rule === 'spread') {
        if (who.length > 1) add('“' + t.name + '” students: not near each other', who, must, pos => {
          let c = 0;
          for (let a = 0; a < who.length; a++) for (let b = a + 1; b < who.length; b++) if (pos[who[a]] >= 0 && pos[who[b]] >= 0 && near[pos[who[a]]][pos[who[b]]]) c++;
          return c;
        }, { tag: t.id });
      } else if (t.rule === 'together') {
        if (who.length > 1) add('“' + t.name + '” students: same table', who, must, linked((p, q) => seats[p].group === seats[q].group || beside[p][q], who), { tag: t.id });
      } else if (t.rule === 'alone') {
        who.forEach(i => add(nm[st[i].id] + ': empty seats around them', [i], must, pos => {
          if (pos[i] < 0) return 0;
          let c = 0;
          for (let j = 0; j < pos.length; j++) if (j !== i && pos[j] >= 0 && near[pos[i]][pos[j]]) c++;
          return c;
        }, { tag: t.id, global: true }));
      } else {
        const z = zones[t.rule], words = { front: 'at the front', back: 'at the back', teacher: 'near the teacher', door: 'near the door' }[t.rule];
        who.forEach(i => add(nm[st[i].id] + ': ' + words, [i], must, z ? pos => (pos[i] < 0 || z.has(pos[i]) ? 0 : 1) : () => 1, { tag: t.id, zone: t.rule }));
      }
    });
    return out;
  }

  const needCounts = cls => {
    const c = {};
    (cls.tags || []).forEach(t => { if (t.rule === 'teacher' || t.rule === 'door') c[t.rule] = (c[t.rule] || 0) + cls.students.filter(s => (s.tags || []).includes(t.id)).length; });
    return c;
  };
  const positions = (cls, plan, an) => {
    const at = {};
    an.seats.forEach(s => { const id = plan.seats[s.key]; if (id) at[id] = s.i; });
    return cls.students.map(s => (at[s.id] === undefined ? -1 : at[s.id]));
  };

  // Check the chart as it stands. Returns one line for each rule, with a hint when it can't work.
  function check(cls, plan, an) {
    an = an || analyse(plan, needCounts(cls));
    const pos = positions(cls, plan, an), cs = compile(cls, plan, an), zoneNeed = {};
    cs.forEach(c => { if (c.zone && c.must) zoneNeed[c.zone] = (zoneNeed[c.zone] || 0) + 1; });
    return cs.map(c => {
      const seated = c.who.filter(i => pos[i] >= 0).length;
      const waiting = seated < c.who.length && (c.who.length === 1 || seated < 2);
      const ok = !waiting && c.cost(pos) === 0;
      let hint = '';
      if (!ok && !waiting) {
        const z = an.zones[c.zone];
        if (c.zone && !z) hint = c.zone === 'door' ? 'There is no door in this room yet.' : 'There is no teacher desk in this room yet.';
        else if (c.zone && zoneNeed[c.zone] > z.size) hint = zoneNeed[c.zone] + ' students need these ' + z.size + ' seats.';
        else if (c.who.length === 1 && (plan.locks || []).includes(cls.students[c.who[0]].id)) hint = 'This student is locked to their seat.';
        else {
          const r = c.rule && cls.rules.find(q => q.id === c.rule);
          if (r && cls.rules.some(q => q.type !== r.type && q.members.filter(m => r.members.includes(m)).length > 1)) hint = 'Another rule asks for the opposite.';
          else if (c.who.every(i => (plan.locks || []).includes(cls.students[i].id))) hint = 'These students are all locked to their seats.';
        }
      }
      return { text: c.text, ok, waiting, must: c.must, hint, rule: c.rule, tag: c.tag, who: c.who.map(i => cls.students[i].id) };
    });
  }

  const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  // Who is sitting beside whom, so that the next shuffle can avoid the same pairs.
  function neighbourPairs(cls, plan, an) {
    an = an || analyse(plan);
    const out = [];
    an.seats.forEach(s => an.besideList[s.i].forEach(j => {
      const a = plan.seats[s.key], b = plan.seats[an.seats[j].key];
      if (j > s.i && a && b) out.push(pairKey(a, b));
    }));
    return out;
  }

  // ---------------------------------------------------------------- the shuffle

  /* Finds a new chart. opts: {rand, ms}. Locked students stay put.
     Starts from a random chart, then keeps swapping students, accepting swaps that keep more rules
     (and, early on, a few that don't, so it doesn't get stuck). Returns {seats, unseated, broken}. */
  function shuffle(cls, plan, opts) {
    opts = opts || {};
    const rand = opts.rand || Math.random, st = cls.students, prefs = cls.prefs || {};
    const an = analyse(plan, needCounts(cls)), n = an.seats.length, S = st.length;
    const cs = compile(cls, plan, an), now = positions(cls, plan, an);
    const locked = st.map((s, i) => now[i] >= 0 && (plan.locks || []).includes(s.id));
    const taken = new Set(now.filter((p, i) => locked[i]));
    const free = an.seats.map(s => s.i).filter(i => !taken.has(i)), movers = st.map((_, i) => i).filter(i => !locked[i]);

    const byStudent = st.map(() => []), globals = [];
    cs.forEach(c => { if (c.global) globals.push(c); else c.who.forEach(i => byStudent[i].push(c)); });

    // Gentle preferences, worth much less than any rule.
    const recent = new Map();
    if (prefs.recent !== false) (plan.history || []).slice(-3).forEach((h, k, a) => h.forEach(p => recent.set(p, (recent.get(p) || 0) + 1 + k / a.length)));
    const recentIx = st.map(() => new Map());
    recent.forEach((v, key) => {
      const [a, b] = key.split('|').map(id => st.findIndex(s => s.id === id));
      if (a >= 0 && b >= 0) { recentIx[a].set(b, v); recentIx[b].set(a, v); }
    });
    const traits = [];
    if (prefs.gender === 'mix' || prefs.gender === 'same') {
      const kinds = [...new Set(st.map(s => s.gender).filter(Boolean))];
      kinds.forEach(k => traits.push({ mode: prefs.gender, v: st.map(s => (s.gender ? (s.gender === k ? 1 : 0) : null)), w: 14 }));
    }
    if (prefs.level === 'mix' || prefs.level === 'same') traits.push({ mode: prefs.level, v: st.map(s => (s.level ? (s.level - 1) / 4 : null)), w: 22 });
    traits.forEach(t => { const v = t.v.filter(x => x !== null); t.mean = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; });

    const at = new Int16Array(n).fill(-1);             // which student is in each seat
    const soloCost = i => {                            // preferences about one student
      const p = pos[i];
      if (p < 0) return (st[i].away ? 0 : 6);
      let c = 0;
      if (prefs.move && !locked[i] && p === now[i]) c += 200;
      if (prefs.frontFirst) c += (an.seats[p].fd - an.fdRange[0]) / 12;
      if (recentIx[i].size) for (const j of an.besideList[p]) { const o = at[j]; if (o >= 0 && recentIx[i].has(o)) c += 4 * recentIx[i].get(o); }
      return c;
    };
    // With seats to spare, fill the tables evenly rather than leaving someone on their own.
    const even = !prefs.frontFirst && S < n && an.groups.some(g => g.length >= 3);
    const mixCost = () => {
      let c = 0;
      if (even) for (const g of an.groups) if (g.length >= 3) { let k = 0; for (const s of g) if (at[s] >= 0) k++; c += k * k / g.length * 6; }
      for (const t of traits) {
        for (const g of an.groups) {
          if (g.length < 3) continue;
          let sum = 0, k = 0, sq = 0;
          for (const s of g) { const v = at[s] >= 0 ? t.v[at[s]] : null; if (v !== null) { sum += v; sq += v * v; k++; } }
          if (k < 2) continue;
          c += t.w * (t.mode === 'mix' ? Math.abs(sum - k * t.mean) : (sq - sum * sum / k) * 2);
        }
        for (let s = 0; s < n; s++) {                  // single desks and pairs: compare neighbours instead
          if (an.groups[an.seats[s].group].length >= 3 || at[s] < 0) continue;
          for (const j of an.besideList[s]) if (j > s && at[j] >= 0) {
            const a = t.v[at[s]], b = t.v[at[j]];
            if (a !== null && b !== null) c += t.w * 0.5 * (t.mode === 'mix' ? 1 - Math.abs(a - b) : Math.abs(a - b));
          }
        }
      }
      return c;
    };
    const pos = now.slice();
    const local = (a, b) => {
      let c = 0;
      for (const r of byStudent[a]) c += r.w * r.cost(pos);
      if (b >= 0) for (const r of byStudent[b]) if (!r.who.includes(a)) c += r.w * r.cost(pos);
      for (const r of globals) c += r.w * r.cost(pos);
      return c;
    };
    const total = () => { let c = 0; for (const r of cs) c += r.w * r.cost(pos); for (let i = 0; i < S; i++) c += soloCost(i); return c + (traits.length || even ? mixCost() : 0); };
    const softAll = () => { let c = 0; for (let i = 0; i < S; i++) c += soloCost(i); return c + (traits.length || even ? mixCost() : 0); };
    const hasSoft = traits.length || even || prefs.move || prefs.frontFirst || recent.size || S > n;

    let best = null, bestCost = Infinity;
    const start = Date.now(), limit = opts.ms || 900;
    const spare = movers.length + 1;
    for (let round = 0; round < 40; round++) {
      // Random start.
      const seatsLeft = free.slice(), order = movers.slice();
      for (const a of [seatsLeft, order]) for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      at.fill(-1);
      st.forEach((_, i) => { pos[i] = locked[i] ? now[i] : -1; });
      order.forEach((i, k) => { pos[i] = k < seatsLeft.length ? seatsLeft[k] : -1; });
      pos.forEach((p, i) => { if (p >= 0) at[p] = i; });
      let cost = total();
      if (cost < bestCost) { bestCost = cost; best = pos.slice(); }
      const steps = movers.length && free.length ? 9000 : 0;
      let soft = hasSoft ? softAll() : 0;
      for (let k = 0; k < steps && cost > 0; k++) {
        const T = 60 * Math.pow(0.02, k / steps);
        const a = movers[Math.floor(rand() * movers.length)];
        const pick = Math.floor(rand() * (free.length + (S > n ? spare : 0)));
        const target = pick < free.length ? free[pick] : -1, from = pos[a];
        const b = target >= 0 ? at[target] : movers[pick - free.length - 1] === undefined ? -1 : movers[pick - free.length - 1];
        if (b === a || (target === from && target >= 0)) continue;
        const to = b >= 0 ? pos[b] : target;
        if (to === from) continue;
        if (b < 0 && to < 0) continue;                 // never stand someone up when there is a seat
        const before = local(a, b);
        const put = (i, p) => { pos[i] = p; if (p >= 0) at[p] = i; };
        if (from >= 0) at[from] = -1;
        if (to >= 0) at[to] = -1;
        put(a, to); if (b >= 0) put(b, from);
        const s2 = hasSoft ? softAll() : 0, d = local(a, b) - before + s2 - soft;
        if (d <= 0 || rand() < Math.exp(-d / T)) {
          cost += d; soft = s2;
          if (cost < bestCost - 1e-9) { bestCost = cost; best = pos.slice(); }
        } else {
          if (from >= 0) at[from] = -1;
          if (to >= 0) at[to] = -1;
          put(a, from); if (b >= 0) put(b, to);
        }
      }
      if (bestCost < 1000 && (!hasSoft || round >= 5)) break;
      if (Date.now() - start > limit) break;
    }
    const seats = {};
    best.forEach((p, i) => { if (p >= 0) seats[an.seats[p].key] = st[i].id; });
    return { seats, unseated: best.filter(p => p < 0).length, broken: cs.filter(c => c.must && c.cost(best) > 0).length };
  }

  /* Keep everyone in the same order when the furniture changes. Students whose seat still exists stay in it. */
  function reseat(cls, plan, order) {
    const an = analyse(plan), keys = new Set(an.seats.map(s => s.key)), here = new Set(cls.students.map(s => s.id)), placed = new Set(), seats = {};
    Object.keys(plan.seats).forEach(k => { const id = plan.seats[k]; if (keys.has(k) && here.has(id) && !placed.has(id)) { seats[k] = id; placed.add(id); } });
    const left = (order || []).filter(id => here.has(id) && !placed.has(id));
    an.seats.forEach(s => { if (!seats[s.key] && left.length) seats[s.key] = left.shift(); });
    plan.seats = seats;
    const now = new Set(Object.values(seats));
    plan.locks = (plan.locks || []).filter(id => now.has(id));
  }
  const seatOrder = (plan, an) => (an || analyse(plan)).seats.map(s => plan.seats[s.key]).filter(Boolean);

  // ---------------------------------------------------------------- class lists

  function parseCSV(text) {
    const first = text.split(/\r?\n/)[0], sep = first.includes('\t') ? '\t' : first.includes(',') ? ',' : first.includes(';') ? ';' : ',';
    const rows = [[]];
    let cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
      else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
      else if (c === sep) { rows[rows.length - 1].push(cell.trim()); cell = ''; }
      else if (c === '\n') { rows[rows.length - 1].push(cell.trim()); cell = ''; rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    rows[rows.length - 1].push(cell.trim());
    return rows.filter(r => r.some(Boolean));
  }
  const splitName = s => {
    s = s.replace(/\s+/g, ' ').trim();
    if (s.includes(',')) { const [l, f] = s.split(',').map(x => x.trim()); return { first: f || l, last: f ? l : '' }; }
    const i = s.indexOf(' ');
    return i < 0 ? { first: s, last: '' } : { first: s.slice(0, i), last: s.slice(i + 1) };
  };
  /* Reads a pasted list: one name on each line ("First Last" or "Last, First"), or a table with headings.
     Understands class lists from the marks database (student_id, first_name, last_name, ...)
     and Student Sorter files (name, academic_rating, avoid, pair).
     Returns {students, rules, notes}. */
  function parseList(text) {
    text = String(text || '').replace(/^\uFEFF/, '').trim();
    const out = { students: [], rules: [], notes: [] };
    if (!text) return out;
    const rows = parseCSV(text), head = rows[0].map(h => h.toLowerCase().replace(/[^a-z]+/g, ' ').trim());
    const col = (...names) => head.findIndex(h => names.includes(h));
    const c = { first: col('first name', 'firstname', 'first', 'given name', 'given names', 'preferred name'), last: col('last name', 'lastname', 'last', 'surname', 'family name'),
      name: col('name', 'student', 'student name', 'full name'), sid: col('student id', 'id', 'student number', 'srn'), gender: col('gender', 'sex'),
      level: col('academic rating', 'level', 'rating'), avoid: col('avoid'), pair: col('pair'), note: col('note', 'notes') };
    const student = o => Object.assign({ id: uid('s'), first: '', last: '', tags: [] }, o);
    if (c.first < 0 && c.name < 0) {
      text.split(/\r?\n/).map(l => l.replace(/^\s*\d+[.)\s]\s*/, '').replace(/\t+/g, ' ').trim()).filter(Boolean).forEach(l => out.students.push(student(splitName(l))));
      return out;
    }
    const codes = { avoid: {}, pair: {} };
    rows.slice(1).forEach(r => {
      const get = i => (i >= 0 ? r[i] || '' : ''), nm = c.first >= 0 ? { first: get(c.first), last: get(c.last) } : splitName(get(c.name));
      if (!nm.first && nm.last) { nm.first = nm.last; nm.last = ''; }
      if (!nm.first) return;
      const s = student(nm), g = get(c.gender).toUpperCase()[0], l = Math.round(Number(get(c.level)));
      if (get(c.sid)) s.sid = get(c.sid);
      if (g) s.gender = g === 'F' || g === 'G' ? 'F' : g === 'M' || g === 'B' ? 'M' : 'X';
      if (l >= 1) s.level = Math.min(5, l);
      if (get(c.note)) s.note = get(c.note);
      get(c.avoid).split(/[,;\s]+/).filter(Boolean).forEach(k => (codes.avoid[k] = codes.avoid[k] || []).push(s.id));
      const p = get(c.pair).toUpperCase();
      if (p) (codes.pair[p] = codes.pair[p] || []).push(s.id);
      out.students.push(s);
    });
    Object.values(codes.avoid).filter(m => m.length > 1).forEach(members => out.rules.push({ id: uid('r'), type: 'apart', level: 'near', members, must: true }));
    Object.values(codes.pair).filter(m => m.length > 1).forEach(members => out.rules.push({ id: uid('r'), type: 'together', level: 'next', members, must: true }));
    return out;
  }

  root.Seating = { KINDS, LAYOUTS, TABLE_SEATS, ROOM_SHAPES, TAG_RULES, CARD_W, CARD_H, NEAR, uid, turn, place, make, sizeOf, localOutline, outline, hasSeats, inside, gap, bounds,
    nearestOnSegment, roomPoints, snapToWall, frontOf, newRoom, analyse, defaults, applyLayout, turnRoom, compile, check, needCounts, neighbourPairs, shuffle, reseat, seatOrder,
    parseList, shortNames, fullName, listNames, pairKey };
  if (typeof module !== 'undefined') module.exports = root.Seating;
})(typeof window !== 'undefined' ? window : globalThis);
