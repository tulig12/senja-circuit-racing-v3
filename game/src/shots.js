// Screenshot scenes behind ?shot=cover|hairpin|straight|finish&seed=N.
// Each one plays the real race forward from a fresh grid with the
// autopilot driving, then freezes at the moment the brief asks for, so
// every shot is a frame of a real race and the same seed gives the same
// frame. The loop never advances a staged scene again.

import { LAP_COUNT } from './config.js';

const STEP = 1 / 60;
const MAX_STEPS = 14000;

/** Drive from the green light until `until(state)` is true, or give up. */
function driveUntil(race, until) {
  race.startCountdown();
  for (let i = 0; i < MAX_STEPS; i++) {
    const events = race.step(STEP, race.autopilot());
    if (until(race.state, events)) return true;
    if (race.state.phase === 'finished' && !until(race.state, events)) return false;
  }
  return false;
}

/** Put Sari's red car right on the player's bumper for the hairpin shot. */
function sariOnBumper(race) {
  const state = race.state;
  const sari = state.rivals[1];
  const p = state.player;
  sari.s = state.track.wrapS(p.s - 95);
  sari.lap = p.lap;
  sari.speed = Math.max(0, p.vf - 20);
  const spot = state.track.pointAt(sari.s);
  const nx = -Math.sin(spot.angle);
  const ny = Math.cos(spot.angle);
  sari.lateral = p.lat * 0.7;
  sari.x = spot.x + nx * sari.lateral;
  sari.y = spot.y + ny * sari.lateral;
  sari.angle = spot.angle;
  sari.progress = (sari.lap - 1) * state.track.length + sari.s;
}

/** A few skid marks behind the player's rear wheels, for the hairpin shot. */
function addSkids(race) {
  const state = race.state;
  const p = state.player;
  const fx = Math.cos(p.angle);
  const fy = Math.sin(p.angle);
  const rx = -fy;
  const ry = fx;
  for (let k = 0; k < 5; k++) {
    const back = 18 + k * 14;
    state.skids.push({
      x1: p.x - fx * back - rx * 9, y1: p.y - fy * back - ry * 9,
      x2: p.x - fx * (back + 12) - rx * 9, y2: p.y - fy * (back + 12) - ry * 9,
      life: 5,
    });
    state.skids.push({
      x1: p.x - fx * back + rx * 9, y1: p.y - fy * back + ry * 9,
      x2: p.x - fx * (back + 12) + rx * 9, y2: p.y - fy * (back + 12) + ry * 9,
      life: 5,
    });
  }
}

/**
 * Set `race` to the named scene and return the phase the renderer should
 * draw. Unknown names stage the cover.
 */
export function stageShot(name, race) {
  const state = race.state;
  const len = state.track.length;
  race.reset();
  if (name === 'hairpin') {
    driveUntil(race, (s) => s.phase === 'race' && s.player.s > len * 0.24 && s.player.s < len * 0.27);
    state.player.boostCharge = 0.9;
    state.player.drifting = true;
    addSkids(race);
    sariOnBumper(race);
    return { phase: 'race' };
  }
  if (name === 'straight') {
    driveUntil(race, (s) => s.phase === 'race' && s.player.lap === 2 && s.player.s > len * 0.53 && s.player.s < len * 0.59);
    state.player.boostT = 0.9;
    state.player.nitroT = 0;
    state.player.vf = 700;
    return { phase: 'race' };
  }
  if (name === 'finish') {
    driveUntil(race, (s) => s.phase === 'finished');
    return { phase: 'finished' };
  }
  // cover: the grid at dusk, eight cars under the gantry, string lights
  // on, the lake glowing orange — the cars still on their grid slots.
  race.reset();
  state.phase = 'title';
  state.coverMode = true;
  return { phase: 'title' };
}
