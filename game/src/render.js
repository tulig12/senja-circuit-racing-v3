// Senja Circuit v3 — render: the dusk lakeside circuit, the cars, the HUD.
// One canvas, flat painterly shapes, the light deepening lap by lap.

import {
  CAR_H, CAR_W, LAP_COUNT, LAKE, PALETTES, TRACK_HALF, VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { makeRng, range } from './random.js';

const TAU = Math.PI * 2;

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mixHex(a, b, f) {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * f)},${Math.round(A[1] + (B[1] - A[1]) * f)},${Math.round(A[2] + (B[2] - A[2]) * f)})`;
}
function paletteAt(dusk) {
  const f = Math.max(0, Math.min(1, dusk)) * (PALETTES.length - 1);
  const i = Math.min(PALETTES.length - 2, Math.floor(f));
  const t = f - i;
  const A = PALETTES[i];
  const B = PALETTES[i + 1];
  const out = {};
  for (const k of Object.keys(A)) {
    out[k] = typeof A[k] === 'string' && A[k][0] === '#' ? mixHex(A[k], B[k], t) : A[k] + (B[k] - A[k]) * t;
  }
  return out;
}

export function formatTime(s) {
  if (!isFinite(s) || s <= 0) return '--:--.--';
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(2)}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const grassTufts = [];
  {
    const rng = makeRng(20261203);
    for (let i = 0; i < 140; i++) {
      grassTufts.push({ x: range(rng, 40, WORLD_W - 40), y: range(rng, 40, WORLD_H - 40), r: range(rng, 14, 46) });
    }
  }
  let mapCache = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
  }
  resize();
  window.addEventListener('resize', resize);

  function text(value, x, y, size, color, align = 'left', weight = '700') {
    ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function drawPalm(x, y, s, lean, pal) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    ctx.strokeStyle = '#5a3d24';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(4 * s, -14 * s, 0, -26 * s);
    ctx.stroke();
    ctx.fillStyle = pal === 3 ? '#2c4a22' : '#3f6b2a';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4;
      ctx.beginPath();
      ctx.moveTo(0, -26 * s);
      ctx.quadraticCurveTo(Math.cos(a) * 20 * s, -26 * s + Math.sin(a) * 20 * s - 6 * s, Math.cos(a) * 26 * s, -26 * s + Math.sin(a) * 26 * s + 8 * s);
      ctx.quadraticCurveTo(Math.cos(a) * 12 * s, -26 * s + Math.sin(a) * 12 * s + 4 * s, 0, -26 * s);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCar(car, pal, isPlayer, t) {
    const boosting = car.boostT > 0 || car.nitroT > 0;
    ctx.save();
    ctx.translate(car.x, car.y);
    // Headlight cones on the last lap, when dusk is deep.
    if (pal.light > 0.66) {
      const grad = ctx.createRadialGradient(0, 0, 20, 30, 0, 190);
      grad.addColorStop(0, 'rgba(255, 240, 180, 0.28)');
      grad.addColorStop(1, 'rgba(255, 240, 180, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(18, -10);
      ctx.lineTo(190, -52);
      ctx.lineTo(190, 52);
      ctx.lineTo(18, 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.rotate(car.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(3, 4, CAR_W / 2 + 2, CAR_H / 2 + 3, 0, 0, TAU);
    ctx.fill();
    if (boosting) {
      const flick = 26 + Math.sin(t * 40) * 8;
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.moveTo(-CAR_W / 2, -8);
      ctx.lineTo(-CAR_W / 2 - flick, 0);
      ctx.lineTo(-CAR_W / 2, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.moveTo(-CAR_W / 2, -4);
      ctx.lineTo(-CAR_W / 2 - flick * 0.6, 0);
      ctx.lineTo(-CAR_W / 2, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = car.def.color;
    roundRect(ctx, -CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 7);
    ctx.fill();
    ctx.strokeStyle = car.def.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(20, 24, 34, 0.85)';
    roundRect(ctx, 2, -8, 12, 16, 3);
    ctx.fill();
    ctx.fillStyle = car.def.dark;
    roundRect(ctx, -CAR_W / 2 + 2, -CAR_H / 2 + 2, 6, CAR_H - 4, 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-2, 0, 8.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.def.num), -2, 0.5);
    // Headlights and tail lights.
    ctx.fillStyle = pal.light > 0.66 ? '#fff6c8' : '#ffe9a8';
    ctx.fillRect(CAR_W / 2 - 3, -9, 3, 4);
    ctx.fillRect(CAR_W / 2 - 3, 5, 3, 4);
    ctx.fillStyle = pal.light > 0.66 ? '#ff2e2e' : '#c22';
    ctx.fillRect(-CAR_W / 2, -9, 3, 4);
    ctx.fillRect(-CAR_W / 2, 5, 3, 4);
    if (isPlayer) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      roundRect(ctx, -CAR_W / 2 - 4, -CAR_H / 2 - 4, CAR_W + 8, CAR_H + 8, 9);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWorld(state, t) {
    const track = state.track;
    const pal = paletteAt(state.dusk);
    const p = state.player;
    // Camera: follow the player with a little look-ahead.
    const base = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    const zoom = state.phase === 'title' ? 0.6 : 0.82;
    const scale = base * zoom;
    let cx = p.x + Math.cos(p.angle) * Math.min(120, Math.abs(p.vf || 0) * 0.22);
    let cy = p.y + Math.sin(p.angle) * Math.min(120, Math.abs(p.vf || 0) * 0.22);
    if (state.phase === 'title') {
      const g = track.pointAt(-140);
      cx = g.x;
      cy = g.y;
    }
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2 - cx * scale, canvas.height / 2 - cy * scale);

    // Grass and the lake.
    ctx.fillStyle = pal.grass;
    ctx.fillRect(-600, -600, WORLD_W + 1200, WORLD_H + 1200);
    ctx.fillStyle = pal.grassDark;
    for (const tuft of grassTufts) {
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(tuft.x, tuft.y, tuft.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const pad of state.scenery.paddies) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.rot);
      ctx.fillStyle = '#8fae4e';
      ctx.fillRect(-pad.w / 2, -pad.h / 2, pad.w, pad.h);
      ctx.strokeStyle = 'rgba(60, 90, 30, 0.6)';
      ctx.lineWidth = 3;
      for (let y = -pad.h / 2 + 18; y < pad.h / 2; y += 22) {
        ctx.beginPath();
        ctx.moveTo(-pad.w / 2 + 8, y);
        ctx.lineTo(pad.w / 2 - 8, y);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(LAKE.x, LAKE.y);
    const lakeGrad = ctx.createRadialGradient(0, 0, 60, 0, 0, LAKE.rx);
    lakeGrad.addColorStop(0, pal.lakeGlow);
    lakeGrad.addColorStop(0.45, pal.lake);
    lakeGrad.addColorStop(1, pal.lake);
    ctx.fillStyle = lakeGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, LAKE.rx, LAKE.ry, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const yy = -LAKE.ry * 0.5 + i * LAKE.ry * 0.25;
      const wob = Math.sin(t * 1.3 + i * 2.1) * 14;
      ctx.beginPath();
      ctx.moveTo(-LAKE.rx * 0.55 + wob, yy);
      ctx.quadraticCurveTo(0, yy + 6, LAKE.rx * 0.55 - wob, yy);
      ctx.stroke();
    }
    ctx.restore();

    // Asphalt ribbon, edge lines, kerbs on the corners.
    const pts = track.points;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = pal.asphalt;
    ctx.lineWidth = TRACK_HALF * 2;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = pal.line;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const a = track.angle[i];
        const x = pts[i][0] + -Math.sin(a) * side * (TRACK_HALF - 8);
        const y = pts[i][1] + Math.cos(a) * side * (TRACK_HALF - 8);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < pts.length; i += 5) {
      const k = track.curve[i];
      if (Math.abs(k) < 0.0012) continue;
      const side = k > 0 ? -1 : 1;
      const a = track.angle[i];
      const nx = -Math.sin(a) * side;
      const ny = Math.cos(a) * side;
      const seg = Math.floor(i / 5) % 2 === 0 ? pal.kerbA : pal.kerbB;
      ctx.strokeStyle = seg;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(pts[i][0] + nx * (TRACK_HALF + 2), pts[i][1] + ny * (TRACK_HALF + 2));
      const j = (i + 5) % pts.length;
      const a2 = track.angle[j];
      const nx2 = -Math.sin(a2) * side;
      const ny2 = Math.cos(a2) * side;
      ctx.lineTo(pts[j][0] + nx2 * (TRACK_HALF + 2), pts[j][1] + ny2 * (TRACK_HALF + 2));
      ctx.stroke();
    }

    // Glowing speed strips.
    for (const pad of state.pads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      const pulse = 0.55 + Math.sin(t * 4) * 0.2 + pad.flash;
      ctx.fillStyle = `rgba(64, 224, 255, ${Math.min(1, pulse)})`;
      ctx.shadowColor = '#40e0ff';
      ctx.shadowBlur = 22;
      ctx.fillRect(-8, -TRACK_HALF + 10, 16, (TRACK_HALF - 10) * 2);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(-2, -TRACK_HALF + 10, 4, (TRACK_HALF - 10) * 2);
      ctx.restore();
    }

    // Start line: checkers, then the gantry.
    {
      const g = track.pointAt(0);
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 12; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f2e8';
          ctx.fillRect(-8 + r * 8, -TRACK_HALF + c * (TRACK_HALF * 2 / 12), 8, TRACK_HALF * 2 / 12);
        }
      }
      ctx.restore();
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.fillStyle = '#22242c';
      ctx.fillRect(-6, -TRACK_HALF - 34, 12, 34);
      ctx.fillRect(-6, TRACK_HALF, 12, 34);
      ctx.fillStyle = '#f2c200';
      ctx.fillRect(-10, -TRACK_HALF - 46, 20, 12);
      ctx.fillStyle = '#1c1c22';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.translate(0, -TRACK_HALF - 40);
      ctx.rotate(Math.PI / 2);
      ctx.fillText('SENJA CIRCUIT', 0, 0);
      ctx.restore();
      ctx.restore();
    }

    // Scenery: mosque by the hairpin, warung by the south-west corner,
    // market stalls and string lights along the start straight, the crowd.
    {
      const m = state.scenery.mosque;
      ctx.fillStyle = '#e8ddc4';
      ctx.fillRect(m.x - 46, m.y - 30, 92, 60);
      ctx.fillStyle = '#2e8b57';
      ctx.beginPath();
      ctx.arc(m.x, m.y - 30, 30, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(m.x - 4, m.y - 74, 8, 18);
      ctx.fillStyle = '#c9a227';
      ctx.beginPath();
      ctx.arc(m.x, m.y - 76, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e8ddc4';
      ctx.fillRect(m.x + 58, m.y - 90, 12, 120);
      ctx.fillStyle = '#2e8b57';
      ctx.beginPath();
      ctx.moveTo(m.x + 52, m.y - 90);
      ctx.lineTo(m.x + 70, m.y - 90);
      ctx.lineTo(m.x + 64, m.y - 112);
      ctx.closePath();
      ctx.fill();
    }
    {
      const w = state.scenery.warung;
      ctx.fillStyle = '#8a5a2e';
      ctx.fillRect(w.x - 34, w.y - 18, 68, 36);
      ctx.fillStyle = '#c23b2e';
      ctx.beginPath();
      ctx.moveTo(w.x - 42, w.y - 16);
      ctx.lineTo(w.x + 42, w.y - 16);
      ctx.lineTo(w.x, w.y - 44);
      ctx.closePath();
      ctx.fill();
    }
    for (const stall of state.scenery.stalls) {
      ctx.fillStyle = '#6b4a2a';
      ctx.fillRect(stall.x - stall.w / 2, stall.y - 14, stall.w, 28);
      ctx.fillStyle = stall.hue;
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? stall.hue : '#f5f2e8';
        ctx.fillRect(stall.x - stall.w / 2 + i * (stall.w / 6), stall.y - 26, stall.w / 6, 14);
      }
    }
    // String lights: poles, sagging wire, glowing bulbs.
    ctx.strokeStyle = '#3a2c1c';
    ctx.lineWidth = 3;
    const poles = state.scenery.poles;
    for (let i = 0; i < poles.length; i++) {
      ctx.beginPath();
      ctx.moveTo(poles[i].x, poles[i].y);
      ctx.lineTo(poles[i].x, poles[i].y - 64);
      ctx.stroke();
    }
    ctx.strokeStyle = '#2c2114';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < poles.length; i++) {
      const x0 = poles[i].x;
      const y0 = poles[i].y - 64;
      if (i === 0) ctx.moveTo(x0, y0);
      else {
        const px = poles[i - 1].x;
        const py = poles[i - 1].y - 64;
        ctx.quadraticCurveTo((px + x0) / 2, Math.max(py, y0) + 26, x0, y0);
      }
    }
    ctx.stroke();
    const glow = pal.light;
    for (let i = 0; i < poles.length - 1; i++) {
      const x0 = poles[i].x;
      const y0 = poles[i].y - 64;
      const x1 = poles[i + 1].x;
      const y1 = poles[i + 1].y - 64;
      for (let k = 1; k <= 5; k++) {
        const f = k / 6;
        const bx = x0 + (x1 - x0) * f;
        const by = y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 26;
        ctx.fillStyle = `rgba(255, 214, 120, ${0.35 + glow * 0.65})`;
        ctx.beginPath();
        ctx.arc(bx, by, 4 + glow * 2.5, 0, TAU);
        ctx.fill();
      }
    }
    for (const person of state.scenery.crowd) {
      ctx.fillStyle = person.c;
      ctx.beginPath();
      ctx.arc(person.x, person.y, 4, 0, TAU);
      ctx.fill();
    }
    for (const palm of state.scenery.palms) drawPalm(palm.x, palm.y, palm.s, palm.lean, Math.floor(state.dusk * 2.99));

    // Skid marks, smoke, boost streaks.
    ctx.strokeStyle = 'rgba(15,15,18,0.55)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const s of state.skids) {
      ctx.globalAlpha = Math.min(0.6, s.life / 5);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const s of state.smoke) {
      ctx.fillStyle = `rgba(210, 210, 210, ${(s.life / s.max) * 0.35})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    for (const s of state.streaks) {
      ctx.globalAlpha = s.life / s.max;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.cos(s.a) * 60, s.y + Math.sin(s.a) * 60);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // The cars: rivals first, the player on top.
    for (const r of state.rivals) drawCar(r, pal, false, t);
    drawCar(p, pal, true, t);

    // The first-ten-seconds lesson, over the road to the hairpin.
    if (state.phase === 'race' && p.lap === 1 && p.nextCp === 0) {
      const h = track.pointAt(track.length * 0.21);
      ctx.save();
      ctx.translate(h.x, h.y - 150);
      ctx.fillStyle = 'rgba(20, 20, 26, 0.75)';
      roundRect(ctx, -150, -26, 300, 44, 10);
      ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.font = '700 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('REM LAMBAT = BOOST', 0, -3);
      ctx.restore();
    }
  }

  function drawMinimap(state) {
    const track = state.track;
    const w = 210;
    const h = 132;
    const x0 = 24;
    const y0 = canvas.height - h - 24;
    if (!mapCache) {
      const pts = track.points;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const pt of pts) {
        minX = Math.min(minX, pt[0]);
        minY = Math.min(minY, pt[1]);
        maxX = Math.max(maxX, pt[0]);
        maxY = Math.max(maxY, pt[1]);
      }
      mapCache = { minX, minY, sx: (w - 16) / (maxX - minX), sy: (h - 16) / (maxY - minY) };
    }
    const m = mapCache;
    const px = (wx) => x0 + 8 + (wx - m.minX) * m.sx;
    const py = (wy) => y0 + 8 + (wy - m.minY) * m.sy;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(16, 18, 24, 0.72)';
    roundRect(ctx, x0 - 8, y0 - 8, w + 16, h + 16, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < track.points.length; i++) {
      const pt = track.points[i];
      if (i === 0) ctx.moveTo(px(pt[0]), py(pt[1]));
      else ctx.lineTo(px(pt[0]), py(pt[1]));
    }
    ctx.closePath();
    ctx.stroke();
    for (const car of [state.player, ...state.rivals]) {
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(px(car.x), py(car.y), car.isPlayer ? 5.5 : 4, 0, TAU);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawHud(state, position) {
    const p = state.player;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 6;
    text(`LAP ${Math.min(p.lap, LAP_COUNT)}/${LAP_COUNT}`, 28, 52, 40, '#fff', 'left', '800');
    text(`P${position}`, 28, 100, 30, '#ffe27a', 'left', '800');
    text(formatTime(state.raceTime), 28, 132, 22, '#e8e6da', 'left', '600');
    if (p.bestLap) text(`TERBAIK ${formatTime(p.bestLap)}`, 28, 158, 16, '#c8c4b2', 'left', '600');
    ctx.shadowBlur = 0;

    // Speed, needle gauge, brake-boost gauge, nitro — bottom right.
    const kmh = Math.round(Math.abs(p.vf || 0) * 0.31);
    const gx = canvas.width - 250;
    const gy = canvas.height - 168;
    ctx.fillStyle = 'rgba(16, 18, 24, 0.72)';
    roundRect(ctx, gx - 16, gy - 24, 250, 150, 12);
    ctx.fill();
    text(String(kmh), gx + 170, gy + 46, 54, '#fff', 'right', '800');
    text('km/h', gx + 178, gy + 46, 20, '#c8c4b2', 'left', '600');
    // Needle gauge, tucked in the panel's top-left corner.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(gx + 32, gy + 26, 20, Math.PI * 0.75, Math.PI * 2.25);
    ctx.stroke();
    const ratio = Math.min(1, Math.abs(p.vf || 0) / 780);
    ctx.strokeStyle = p.boostT > 0 || p.nitroT > 0 ? '#40e0ff' : '#f2c200';
    ctx.beginPath();
    ctx.arc(gx + 32, gy + 26, 20, Math.PI * 0.75, Math.PI * 0.75 + ratio * Math.PI * 1.5);
    ctx.stroke();
    // Brake-boost gauge: fills when you brake late into a corner.
    text('REM BOOST', gx, gy + 84, 14, '#ffe27a', 'left', '700');
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, gx, gy + 92, 218, 12, 6);
    ctx.fill();
    if (p.boostCharge > 0.02) {
      ctx.fillStyle = '#ff9a2e';
      roundRect(ctx, gx, gy + 92, 218 * p.boostCharge, 12, 6);
      ctx.fill();
    }
    if (p.boostT > 0) {
      text('BOOST!', gx + 218, gy + 84, 14, '#40e0ff', 'right', '800');
    }
    text('NITRO — Space / klik', gx, gy + 120, 13, p.nitro >= 1 ? '#40e0ff' : '#9a978a', 'left', '600');
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, gx + 150, gy + 110, 68, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#40e0ff';
    roundRect(ctx, gx + 150, gy + 110, 68 * p.nitro, 10, 5);
    ctx.fill();

    drawMinimap(state);

    // Speed lines at the screen edge while boosting.
    if (p.boostT > 0 || p.nitroT > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      const rng = makeRng(Math.floor(performance.now() / 90));
      for (let i = 0; i < 10; i++) {
        const edge = Math.floor(rng() * 4);
        const along = rng();
        let x1;
        let y1;
        let x2;
        let y2;
        if (edge === 0) { x1 = along * canvas.width; y1 = 0; x2 = x1; y2 = 90; }
        else if (edge === 1) { x1 = along * canvas.width; y1 = canvas.height; x2 = x1; y2 = canvas.height - 90; }
        else if (edge === 2) { x1 = 0; y1 = along * canvas.height; x2 = 90; y2 = y1; }
        else { x1 = canvas.width; y1 = along * canvas.height; x2 = canvas.width - 90; y2 = y1; }
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }

    // Countdown lights and banners.
    if (state.phase === 'countdown') {
      const n = Math.ceil(state.countdownT - 0.4);
      const label = state.countdownT <= 0.4 ? 'GO!' : String(Math.max(1, n));
      ctx.fillStyle = 'rgba(16, 18, 24, 0.55)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      text(label, canvas.width / 2, canvas.height / 2 - 20, 110, label === 'GO!' ? '#40e0ff' : '#ff5a4e', 'center', '800');
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = state.countdownT < 3.4 - i ? '#ff2e2e' : 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.arc(canvas.width / 2 - 70 + i * 70, canvas.height / 2 + 80, 22, 0, TAU);
        ctx.fill();
      }
    } else if (state.banner && state.phase !== 'finished') {
      text(state.banner, canvas.width / 2, 150, 54, '#ffe27a', 'center', '800');
    }
  }

  function drawTitle(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(14, 12, 22, 0.62)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2 - 40;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10;
    text('SENJA CIRCUIT', cx, cy - 60, 72, '#ffe27a', 'center', '800');
    text('Balapan senja di tepi danau — rem adalah boost', cx, cy - 12, 26, '#fff', 'center', '600');
    text('8 mobil • 3 lap • Danau Telaga Senja', cx, cy + 28, 20, '#e8e6da', 'center', '600');
    text('↑/W gas   ↓/S rem   ← →/A D belok   Space/klik nitro', cx, cy + 74, 19, '#c8c4b2', 'center', '600');
    text('Rem lambat sebelum tikungan mengisi boost — keluar tikungan, boost menyala.', cx, cy + 104, 19, '#c8c4b2', 'center', '600');
    text('P jeda   •   M bisu', cx, cy + 134, 19, '#c8c4b2', 'center', '600');
    const pulse = 0.65 + Math.sin(performance.now() / 400) * 0.35;
    ctx.globalAlpha = pulse;
    text('Tekan Enter atau klik untuk balapan', cx, cy + 190, 26, '#40e0ff', 'center', '700');
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function drawResults(state, order) {
    const p = state.player;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(14, 12, 22, 0.72)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const w = 560;
    const h = 130 + order.length * 34 + 70;
    const x = (canvas.width - w) / 2;
    const y = (canvas.height - h) / 2;
    ctx.fillStyle = 'rgba(22, 24, 32, 0.96)';
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = '#f2c200';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 16);
    ctx.stroke();
    text('HASIL BALAPAN', canvas.width / 2, y + 56, 40, '#ffe27a', 'center', '800');
    text(`Waktu total  ${formatTime(p.finishTime)}    •    Lap terbaik  ${formatTime(p.bestLap)}`, canvas.width / 2, y + 92, 19, '#e8e6da', 'center', '600');
    order.forEach((car, i) => {
      const rowY = y + 128 + i * 34;
      const time = car.finished ? formatTime(car.finishTime) : '—';
      const line = `P${i + 1}   ${car.def.name}${car.isPlayer ? '  (kamu)' : ''}`;
      text(line, x + 36, rowY, 20, car.isPlayer ? '#ffe27a' : '#fff', 'left', car.isPlayer ? '800' : '600');
      text(time, x + w - 36, rowY, 20, '#c8c4b2', 'right', '600');
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(x + w - 120, rowY - 7, 7, 0, TAU);
      ctx.fill();
    });
    text('Tekan R atau klik untuk balapan lagi', canvas.width / 2, y + h - 24, 20, '#40e0ff', 'center', '700');
  }

  function drawPaused() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(14, 12, 22, 0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    text('JEDA', canvas.width / 2, canvas.height / 2 - 10, 64, '#fff', 'center', '800');
    text('Tekan P untuk lanjut', canvas.width / 2, canvas.height / 2 + 40, 22, '#c8c4b2', 'center', '600');
  }

  function draw(state, position, order) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#14101e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawWorld(state, performance.now() / 1000);
    if (state.phase === 'title') {
      // coverMode stages the grid for the cover screenshot: the world and
      // the HUD, but no title text over it.
      if (state.coverMode) drawHud(state, position);
      else drawTitle(state);
    } else if (state.phase === 'finished') {
      drawHud(state, position);
      drawResults(state, order);
    } else {
      drawHud(state, position);
      if (state.paused) drawPaused();
    }
  }

  return { draw, drawWorld, drawHud };
}
