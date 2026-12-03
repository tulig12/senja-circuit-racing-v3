// Senja Circuit v3 — world: the track, the race state, the driving.
// No drawing and no browser in here: step() advances the simulation and
// returns what happened, so the caller can react with sound and messages.

import {
  CAR_H, CAR_W, CHECKPOINTS, CONTROL_POINTS, LAP_COUNT, LAKE,
  PAD_SPOTS, PHYSICS, PLAYER_DEF, RIVALS, TRACK_HALF, WORLD_H, WORLD_W,
} from './config.js';
import { makeRng, range } from './random.js';

// ---------------------------------------------------------------- the track

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const PER_SEG = 24;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < PER_SEG; k++) raw.push(catmullRom(p0, p1, p2, p3, k / PER_SEG));
  }
  // s = 0 is the start line, on the south straight at control point 1:
  // rotate the samples so the loop's first point sits there, ahead of the
  // grid and the market stalls, not out by the warung corner.
  raw.push(...raw.splice(0, PER_SEG));
  // Three gentle smoothing passes over the closed polyline: Catmull-Rom
  // overshoots where the direction changes fast, and a kinked ribbon
  // makes every car brake to a crawl. Smoothing rounds the kinks out.
  for (let pass = 0; pass < 3; pass++) {
    const m = raw.length;
    const next = [];
    for (let i = 0; i < m; i++) {
      const a = raw[(i - 1 + m) % m];
      const b = raw[i];
      const c = raw[(i + 1) % m];
      next.push([(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]);
    }
    for (let i = 0; i < m; i++) raw[i] = next[i];
  }
  const m = raw.length;
  const dist = new Float64Array(m + 1);
  for (let i = 0; i < m; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % m];
    dist[i + 1] = dist[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = dist[m];
  const angle = new Float64Array(m);
  const curve = new Float64Array(m);
  for (let i = 0; i < m; i++) {
    const a = raw[(i - 1 + m) % m];
    const b = raw[(i + 1) % m];
    angle[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  // Curvature in its own pass: it reads neighbouring tangents, which must
  // all exist before any of them is used.
  for (let i = 0; i < m; i++) {
    let d = angle[(i + 1) % m] - angle[(i - 1 + m) % m];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const ds = dist[Math.min(i + 2, m)] - dist[Math.max(i - 1, 0)] || 1;
    curve[i] = d / ds;
  }

  function wrapS(s) {
    let v = s % length;
    if (v < 0) v += length;
    return v;
  }
  function indexAt(s) {
    const w = wrapS(s);
    let lo = 0;
    let hi = m;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (dist[mid] <= w) lo = mid + 1;
      else hi = mid;
    }
    return Math.max(0, lo - 1);
  }
  function pointAt(s) {
    const i = indexAt(s);
    const j = (i + 1) % m;
    const seg = dist[j === 0 ? m : j] - dist[i] || 1;
    const f = Math.min(1, Math.max(0, (wrapS(s) - dist[i]) / seg));
    const a = raw[i];
    const b = raw[j];
    return {
      x: a[0] + (b[0] - a[0]) * f,
      y: a[1] + (b[1] - a[1]) * f,
      angle: angle[i],
      curve: curve[i],
      index: i,
    };
  }
  function curvatureAt(s) {
    return curve[indexAt(s)];
  }
  function nearest(x, y, hint) {
    let best = hint;
    let bestD = Infinity;
    for (let k = -48; k <= 48; k++) {
      const i = (hint + k + m) % m;
      const dx = raw[i][0] - x;
      const dy = raw[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    const p = raw[best];
    const nx = -(Math.sin(angle[best]));
    const ny = Math.cos(angle[best]);
    const lat = (x - p[0]) * nx + (y - p[1]) * ny;
    return { index: best, s: dist[best], dist: Math.sqrt(bestD), lat };
  }
  return {
    points: raw, length, angle, curve, dist,
    wrapS, indexAt, pointAt, curvatureAt, nearest,
  };
}

// ---------------------------------------------------------------- scenery

function inLake(x, y, pad) {
  const dx = (x - LAKE.x) / (LAKE.rx + pad);
  const dy = (y - LAKE.y) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
}

export function buildScenery(track, seed) {
  const rng = makeRng(seed);
  const palms = [];
  let guard = 0;
  while (palms.length < 64 && guard++ < 900) {
    const x = range(rng, 90, WORLD_W - 90);
    const y = range(rng, 90, WORLD_H - 90);
    let far = true;
    for (let i = 0; i < track.points.length; i += 8) {
      const p = track.points[i];
      if (Math.hypot(p[0] - x, p[1] - y) < TRACK_HALF + 95) { far = false; break; }
    }
    if (!far || inLake(x, y, 60)) continue;
    palms.push({ x, y, s: range(rng, 0.7, 1.3), lean: range(rng, -0.3, 0.3) });
  }
  const stalls = [];
  for (let x = 760; x <= 2080; x += 165) {
    stalls.push({ x, y: 2295, w: 110, hue: ['#c23b2e', '#2f6fd0', '#e07b1f', '#2e8b57'][stalls.length % 4] });
  }
  const crowd = [];
  for (let i = 0; i < 90; i++) {
    crowd.push({ x: range(rng, 700, 2150), y: range(rng, 2240, 2340), c: ['#e8e8e8', '#f2c200', '#d0342c', '#2f6fd0', '#e75480'][i % 5] });
  }
  for (let i = 0; i < 26; i++) {
    crowd.push({ x: range(rng, 700, 2150), y: range(rng, 1900, 1975), c: ['#e8e8e8', '#f2c200', '#2e8b57', '#8a4fd0'][i % 4] });
  }
  const poles = [];
  for (let x = 720; x <= 2120; x += 175) poles.push({ x, y: 2265 });
  return {
    palms,
    stalls,
    crowd,
    poles,
    mosque: { x: 3590, y: 1470 },
    warung: { x: 470, y: 1660 },
    paddies: [
      { x: 2980, y: 300, w: 640, h: 250, rot: 0.1 },
      { x: 900, y: 200, w: 540, h: 210, rot: -0.07 },
    ],
  };
}

// ---------------------------------------------------------------- the race

export function createRace(track, scenery, seed) {
  const rng = makeRng(seed);
  const pads = PAD_SPOTS.map(([x, y]) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < track.points.length; i++) {
      const p = track.points[i];
      const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { s: track.dist[best], x: track.points[best][0], y: track.points[best][1], angle: track.angle[best], flash: 0 };
  });

  const state = {
    track, scenery, pads,
    phase: 'title', // title | countdown | race | finished
    countdownT: 0,
    raceTime: 0,
    time: 0,
    dusk: 0,
    banner: null,
    bannerT: 0,
    skids: [],
    smoke: [],
    streaks: [],
    player: null,
    rivals: [],
    order: [],
    paused: false,
  };

  function placeOnGrid(car, sOff, lat) {
    const s = track.wrapS(sOff);
    const p = track.pointAt(s);
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    car.x = p.x + nx * lat;
    car.y = p.y + ny * lat;
    car.angle = p.angle;
    // s stays wrapped [0, length) for lookups; total is the continuous
    // distance from the line (negative on the grid) for progress and rank.
    car.s = s;
    car.total = sOff;
    car.idx = p.index;
  }

  function reset() {
    state.phase = 'title';
    state.coverMode = false;
    state.countdownT = 0;
    state.raceTime = 0;
    state.time = 0;
    state.dusk = 0;
    state.banner = null;
    state.skids = [];
    state.smoke = [];
    state.streaks = [];
    const grid = [
      { s: -40, lat: -55 }, { s: -40, lat: 55 },
      { s: -115, lat: -55 }, { s: -115, lat: 55 },
      { s: -190, lat: -55 }, { s: -190, lat: 55 },
      { s: -265, lat: -55 }, { s: -265, lat: 55 },
    ];
    const player = {
      def: PLAYER_DEF, isPlayer: true,
      x: 0, y: 0, angle: 0, vx: 0, vy: 0, vf: 0,
      s: 0, total: 0, idx: 0, lat: 0, lap: 1, nextCp: 0, progress: 0,
      offTrack: false, drifting: false,
      boostCharge: 0, boostT: 0, nitro: 1, nitroT: 0, padCd: 0, thudCd: 0,
      lapStart: 0, lapTimes: [], bestLap: 0, finishTime: 0, finished: false,
    };
    placeOnGrid(player, grid[5].s, grid[5].lat);
    player.progress = player.total;
    state.player = player;
    state.rivals = RIVALS.map((def, i) => {
      const slot = [0, 1, 2, 3, 4, 6, 7][i];
      const r = {
        def, isPlayer: false,
        x: 0, y: 0, angle: 0,
        s: 0, total: 0, lateral: 0, speed: 0, lap: 1, progress: 0,
        finishTime: 0, finished: false,
        mistakeT: range(rng, 12, 26), slideT: 0, slideLat: 0,
        baseOffset: range(rng, -28, 28),
        wobble: range(rng, 0, 6.28),
      };
      placeOnGrid(r, grid[slot].s, grid[slot].lat);
      r.lateral = grid[slot].lat;
      r.progress = r.total;
      return r;
    });
    updateOrder();
  }

  function updateOrder() {
    const all = [state.player, ...state.rivals];
    state.order = [...all].sort((a, b) => b.progress - a.progress);
  }

  function playerPosition() {
    return state.order.indexOf(state.player) + 1;
  }

  function showBanner(text, dur = 1.6) {
    state.banner = text;
    state.bannerT = dur;
  }

  function startCountdown() {
    state.phase = 'countdown';
    state.countdownT = 3.4;
    state.raceTime = 0;
  }

  function lapFactorOf(def, lap) {
    if (def.style === 'fade') return lap === 1 ? 1 : lap === 2 ? 0.96 : 0.92;
    if (def.style === 'climb') return lap === 1 ? 0.93 : lap === 2 ? 1.0 : 1.07;
    return 1;
  }

  function maxCurveAhead(s, from, to) {
    let k = 0;
    for (let d = from; d <= to; d += 40) k = Math.max(k, Math.abs(track.curvatureAt(s + d)));
    return k;
  }

  function stepPlayer(dt, input) {
    const p = state.player;
    const P = PHYSICS;
    const fwdX = Math.cos(p.angle);
    const fwdY = Math.sin(p.angle);
    const rgtX = -fwdY;
    const rgtY = fwdX;
    let vf = p.vx * fwdX + p.vy * fwdY;
    let vl = p.vx * rgtX + p.vy * rgtY;

    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const speedRatio = Math.min(1, Math.abs(vf) / P.maxSpeed);
    const dirSign = vf >= 0 ? 1 : -1;
    if (steer !== 0 && Math.abs(vf) > 12) {
      const rate = P.steerRate * (1 - (1 - P.steerHighSpeed) * speedRatio);
      p.angle += steer * rate * dt * dirSign;
    }

    if (input.up) vf += P.accel * dt;
    if (input.down) {
      if (vf > 30) vf -= P.brake * dt;
      else vf = Math.max(-P.reverseMax, vf - P.accel * 0.55 * dt);
    }
    vf *= Math.exp(-P.drag * dt);
    if (p.offTrack) vf *= Math.exp(-P.grassDrag * dt);

    // Brake is boost: hard late braking into a corner charges the gauge,
    // and getting back on the gas fires it down the straight.
    const cornerAhead = maxCurveAhead(p.s, 60, 300);
    const brakingHard = input.down && vf > 240;
    if (brakingHard && cornerAhead > 0.0016) {
      p.boostCharge = Math.min(1, p.boostCharge + dt * (0.8 + (vf / P.maxSpeed) * 1.2) * Math.min(1.8, cornerAhead / 0.0016));
    } else {
      p.boostCharge = Math.max(0, p.boostCharge - dt * 0.22);
    }
    let fired = false;
    if (p.boostCharge > 0.2 && !input.down && input.up && vf > 150 && p.boostT <= 0) {
      p.boostT = 0.5 + p.boostCharge * 1.8;
      p.boostCharge = 0;
      fired = true;
    }
    if (p.boostT > 0) {
      p.boostT -= dt;
      vf += P.boostAccel * dt;
    }
    if (p.nitroT > 0) {
      p.nitroT -= dt;
      vf += P.nitroAccel * dt;
    } else {
      p.nitro = Math.min(1, p.nitro + dt / P.nitroRecharge);
    }
    if (input.boostPressed && p.nitro >= 1 && p.nitroT <= 0 && state.phase === 'race') {
      p.nitroT = P.nitroTime;
      p.nitro = 0;
    }
    const top = p.boostT > 0 ? P.boostTop : p.nitroT > 0 ? P.nitroTop : P.maxSpeed;
    if (vf > top) vf = Math.max(top, vf - 260 * dt);
    if (vf < -P.reverseMax) vf = -P.reverseMax;

    // Drift: a real sideways slide — steady cornering stays under the
    // line, a hard flick or late braking crosses it and leaves marks.
    p.drifting = Math.abs(vl) > 130 || (brakingHard && Math.abs(vf) > 380);
    const grip = p.drifting ? P.driftGrip : P.grip;
    vl *= Math.exp(-grip * dt);

    p.vx = fwdX * vf + rgtX * vl;
    p.vy = fwdY * vf + rgtY * vl;
    p.vf = vf;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Skid marks and smoke while sliding.
    if (p.drifting && Math.abs(vf) > 200) {
      const bx = p.x - fwdX * 16;
      const by = p.y - fwdY * 16;
      state.skids.push({ x1: bx - rgtX * 9, y1: by - rgtY * 9, x2: bx - rgtX * 9 - p.vx * dt, y2: by - rgtY * 9 - p.vy * dt, life: 5 });
      state.skids.push({ x1: bx + rgtX * 9, y1: by + rgtY * 9, x2: bx + rgtX * 9 - p.vx * dt, y2: by + rgtY * 9 - p.vy * dt, life: 5 });
      if (state.smoke.length < 90) {
        state.smoke.push({ x: bx, y: by, vx: -p.vx * 0.12 + range(rng, -14, 14), vy: -p.vy * 0.12 + range(rng, -14, 14), life: 0.7, max: 0.7, size: 9 });
      }
    }
    if (state.skids.length > 420) state.skids.splice(0, state.skids.length - 420);

    // Boost streaks.
    if ((p.boostT > 0 || p.nitroT > 0) && state.streaks.length < 60) {
      state.streaks.push({ x: p.x - fwdX * 26, y: p.y - fwdY * 26, a: p.angle + Math.PI, life: 0.35, max: 0.35 });
    }

    // Fence: the world ends a little past the asphalt.
    const near = track.nearest(p.x, p.y, p.idx);
    p.idx = near.index;
    p.lat = near.lat;
    p.offTrack = Math.abs(near.lat) > TRACK_HALF - 6;
    const prevS = p.s;
    p.s = near.s;
    // Unwrap the delta so total stays continuous across the line.
    let ds = near.s - prevS;
    if (ds < -track.length / 2) ds += track.length;
    else if (ds > track.length / 2) ds -= track.length;
    p.total += ds;
    if (p.thudCd > 0) p.thudCd -= dt;
    if (Math.abs(near.lat) > TRACK_HALF + 55) {
      const sign = near.lat > 0 ? 1 : -1;
      const px = track.points[near.index][0];
      const py = track.points[near.index][1];
      const nx = -Math.sin(track.angle[near.index]);
      const ny = Math.cos(track.angle[near.index]);
      p.x = px + nx * (TRACK_HALF + 55) * sign;
      p.y = py + ny * (TRACK_HALF + 55) * sign;
      p.vx *= 0.55;
      p.vy *= 0.55;
      p.vf *= 0.6;
      if (p.thudCd <= 0) { p.thudCd = 0.5; state.events.thud = true; }
    }

    // Boost pads.
    if (p.padCd > 0) p.padCd -= dt;
    for (const pad of pads) {
      let ds = Math.abs(p.s - pad.s);
      ds = Math.min(ds, track.length - ds);
      if (ds < 34 && Math.abs(p.lat) < TRACK_HALF && p.padCd <= 0) {
        p.vf = Math.min(P.boostTop, p.vf + P.padBoost);
        p.vx = Math.cos(p.angle) * p.vf;
        p.vy = Math.sin(p.angle) * p.vf;
        p.padCd = 1.5;
        pad.flash = 0.6;
        state.events.pad = true;
      }
    }

    // Checkpoints, then the start line: a lap only counts with all of them.
    if (!p.finished) {
      const cpS = CHECKPOINTS[p.nextCp] * track.length;
      if (prevS < cpS && p.s >= cpS) {
        p.nextCp++;
        state.events.chime = true;
      }
      if (prevS > track.length * 0.7 && p.s < track.length * 0.3) {
        if (p.nextCp >= CHECKPOINTS.length) {
          const lapTime = state.raceTime - p.lapStart;
          p.lapTimes.push(lapTime);
          if (!p.bestLap || lapTime < p.bestLap) p.bestLap = lapTime;
          p.lap += 1;
          p.nextCp = 0;
          state.events.chime = true;
          if (p.lap > LAP_COUNT) {
            p.finished = true;
            p.finishTime = state.raceTime;
            state.phase = 'finished';
            state.events.finished = true;
            showBanner('FINISH!', 2.5);
          } else {
            p.lapStart = state.raceTime;
            showBanner(p.lap === LAP_COUNT ? 'FINAL LAP' : `LAP ${p.lap}`, 1.6);
            state.events.lap = p.lap;
          }
        } else {
          p.nextCp = 0;
        }
      }
    }
    p.progress = p.total;
    return { fired };
  }

  function stepRival(r, dt) {
    const P = PHYSICS;
    const def = r.def;
    const factor = lapFactorOf(def, r.lap);
    const top = P.maxSpeed * def.top * factor;
    const kAhead = maxCurveAhead(r.s, 100, 380);
    let vCorner = Math.sqrt(700 / Math.max(kAhead, 0.0004)) * def.corner;
    if (def.style === 'straight' && kAhead < 0.0006) vCorner *= 1.06;
    const target = Math.min(top, vCorner);
    const rate = target < r.speed ? 640 : 350;
    r.speed += Math.max(-rate * dt, Math.min(rate * dt, target - r.speed));

    // Mistakes: Sari brakes too late and slides wide, the others wobble.
    r.mistakeT -= dt;
    if (r.mistakeT <= 0) {
      r.mistakeT = range(rng, 13, 26) / (0.4 + def.top);
      if (def.style === 'late' || rng() < 0.45) {
        r.slideT = 1.1;
        r.slideLat = (rng() < 0.5 ? -1 : 1) * range(rng, 38, 62);
        r.speed *= def.style === 'late' ? 0.8 : 0.94;
      }
    }
    const kNear = track.curvatureAt(r.s + 150);
    let latTarget = Math.max(-68, Math.min(68, -kNear * 12000)) + r.baseOffset * 0.5;
    if (def.style === 'defend') {
      const dp = state.player.progress - r.progress;
      if (dp > -170 && dp < 0) latTarget = state.player.lat * 0.8;
    }
    if (r.slideT > 0) {
      r.slideT -= dt;
      latTarget = r.slideLat;
    }
    latTarget += Math.sin(state.time * 0.7 + r.wobble) * 7;
    r.lateral += Math.max(-150 * dt, Math.min(150 * dt, latTarget - r.lateral));

    r.total += r.speed * dt;
    r.s = track.wrapS(r.total);
    r.lap = Math.max(1, Math.floor(r.total / track.length) + 1);
    if (r.total >= LAP_COUNT * track.length && !r.finished) {
      r.finished = true;
      r.finishTime = state.raceTime;
    }
    if (r.finished) r.speed = Math.min(r.speed, P.maxSpeed * 0.5);
    const p = track.pointAt(r.s);
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    r.x = p.x + nx * r.lateral;
    r.y = p.y + ny * r.lateral;
    r.angle = p.angle;
    r.progress = r.total;
  }

  function step(dt, input) {
    state.events = {};
    state.time += dt;
    if (state.bannerT > 0) {
      state.bannerT -= dt;
      if (state.bannerT <= 0) state.banner = null;
    }
    for (const pad of pads) if (pad.flash > 0) pad.flash -= dt;
    for (let i = state.skids.length - 1; i >= 0; i--) {
      state.skids[i].life -= dt;
      if (state.skids[i].life <= 0) state.skids.splice(i, 1);
    }
    for (let i = state.smoke.length - 1; i >= 0; i--) {
      const s = state.smoke[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.size += 14 * dt;
      if (s.life <= 0) state.smoke.splice(i, 1);
    }
    for (let i = state.streaks.length - 1; i >= 0; i--) {
      state.streaks[i].life -= dt;
      if (state.streaks[i].life <= 0) state.streaks.splice(i, 1);
    }

    if (state.phase === 'countdown') {
      state.countdownT -= dt;
      if (state.countdownT <= 0) {
        state.phase = 'race';
        state.player.lapStart = 0;
        showBanner('GO!', 1.0);
        state.events.go = true;
      }
      return state.events;
    }
    if (state.phase !== 'race') return state.events;

    state.raceTime += dt;
    const fired = stepPlayer(dt, input).fired;
    if (fired) state.events.boostFired = true;
    for (const r of state.rivals) stepRival(r, dt);

    // Bumps: the player against rivals, rivals against each other.
    const p = state.player;
    for (const r of state.rivals) {
      const dx = p.x - r.x;
      const dy = p.y - r.y;
      const d = Math.hypot(dx, dy);
      if (d < 36 && d > 0.01) {
        const push = (36 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        p.x += nx * push;
        p.y += ny * push;
        p.vx *= 0.97;
        p.vy *= 0.97;
        r.speed *= 0.99;
        if (p.thudCd <= 0) { p.thudCd = 0.5; state.events.thud = true; }
      }
    }
    for (let i = 0; i < state.rivals.length; i++) {
      for (let j = i + 1; j < state.rivals.length; j++) {
        const a = state.rivals[i];
        const b = state.rivals[j];
        let ds = Math.abs(a.s - b.s);
        ds = Math.min(ds, track.length - ds);
        if (ds < 46 && Math.abs(a.lateral - b.lateral) < 34) {
          const push = a.lateral < b.lateral ? -3 : 3;
          a.lateral = Math.max(-80, Math.min(80, a.lateral + push));
          b.lateral = Math.max(-80, Math.min(80, b.lateral - push));
        }
      }
    }

    // Dusk deepens with the race: lap 1 orange, lap 2 purple, lap 3 dark.
    state.dusk = Math.max(0, Math.min(1, p.progress / (LAP_COUNT * track.length)));
    updateOrder();
    return state.events;
  }

  // Autopilot: drives the player's car like a rival, for testing and demos.
  function autopilot() {
    const p = state.player;
    const ahead = track.pointAt(p.s + 280);
    const dx = ahead.x - p.x;
    const dy = ahead.y - p.y;
    let want = Math.atan2(dy, dx) - p.angle;
    while (want > Math.PI) want -= 2 * Math.PI;
    while (want < -Math.PI) want += 2 * Math.PI;
    // Traffic: if a rival sits right ahead on the same line, steer around
    // them instead of ploughing into their bumper.
    for (const r of state.rivals) {
      const dp = r.progress - p.progress;
      if (dp > 0 && dp < 130 && Math.abs(r.lateral - p.lat) < 42) {
        want += r.lateral > p.lat ? -0.2 : 0.2;
        break;
      }
    }
    const kAhead = maxCurveAhead(p.s, 80, 320);
    const vCorner = Math.sqrt(700 / Math.max(kAhead, 0.0004));
    const target = Math.min(PHYSICS.maxSpeed * 0.99, vCorner * 0.97);
    const up = p.vf < target;
    const down = p.vf > target + 40;
    return {
      up, down,
      left: want < -0.05,
      right: want > 0.05,
      boostPressed: p.nitro >= 1 && kAhead < 0.0007 && p.vf > 420,
    };
  }

  function finalOrder() {
    const all = [state.player, ...state.rivals];
    const finished = all.filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
    const rest = all.filter((c) => !c.finished).sort((a, b) => b.progress - a.progress);
    return [...finished, ...rest];
  }

  reset();
  return {
    state, reset, startCountdown, step, autopilot, playerPosition, finalOrder,
  };
}
