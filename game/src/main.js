// Senja Circuit v3 — boot and the one loop. Input is read every frame,
// the world advances in fixed 1/60 s steps, the renderer paints what is
// there. Title -> countdown -> race -> results, with P to pause and M to
// mute. ?seed=N fixes the race. ?shot=cover|hairpin|straight|finish stages
// that scene instead of running the loop and sets window.__shotReady.
// ?autoplay=1 starts the race at once with the autopilot driving, for
// play-testing a full three laps headlessly.

import { LAP_COUNT } from './config.js';
import { makeRng } from './random.js';
import { buildScenery, buildTrack, createRace } from './world.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autoplay = params.get('autoplay') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : (Math.floor(Math.random() * 4294967296) >>> 0);

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const track = buildTrack();
const scenery = buildScenery(track, seed);
const race = createRace(track, scenery, seed);
const renderer = createRenderer(canvas);
const input = makeInput(canvas);
const audio = makeAudio();

let statusTimer = 0;

window.addEventListener('error', (e) => {
  statusEl.textContent = `ERROR: ${e.message}`;
});

function report() {
  const s = race.state;
  const p = s.player;
  statusEl.textContent = JSON.stringify({
    phase: s.phase,
    lap: Math.min(p.lap, LAP_COUNT),
    pos: race.playerPosition(),
    time: +s.raceTime.toFixed(2),
    speed: Math.round(Math.abs(p.vf || 0)),
    finished: p.finished,
    bestLap: p.bestLap ? +p.bestLap.toFixed(2) : 0,
    order: s.phase === 'finished' ? race.finalOrder().map((c) => c.def.name) : undefined,
  });
}

function runShot(name) {
  stageShot(name, race);
  report();
  // Paint synchronously, twice: a headless screenshot may capture before
  // the first animation frame is ever produced, and the canvas must
  // already hold the staged scene when it does.
  renderer.draw(race.state, race.playerPosition(), race.finalOrder());
  renderer.draw(race.state, race.playerPosition(), race.finalOrder());
  window.__shotReady = true;
  // Keep painting on later frames too, so the shimmer and the countdown
  // lights stay alive for a viewer that keeps the page open.
  requestAnimationFrame(function paint() {
    renderer.draw(race.state, race.playerPosition(), race.finalOrder());
    requestAnimationFrame(paint);
  });
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function startRace() {
    audio.ensure();
    audio.click();
    race.reset();
    race.startCountdown();
    report();
  }

  function restartRace() {
    audio.ensure();
    race.reset();
    race.startCountdown();
    report();
  }

  function handleKeys() {
    const s = race.state;
    if (input.mute) audio.toggleMute();
    if (s.phase === 'title' && (input.enter || input.clicked)) {
      startRace();
    } else if (s.phase === 'finished' && (input.restart || input.clicked)) {
      restartRace();
    } else if (input.pause && (s.phase === 'race' || s.phase === 'countdown')) {
      s.paused = !s.paused;
    }
    if (input.wasPressed('Space') || input.clicked) audio.ensure();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    const s = race.state;
    if (!s.paused && (s.phase === 'countdown' || s.phase === 'race')) {
      while (accumulator >= STEP) {
        const drive = autoplay ? race.autopilot() : {
          up: input.up,
          down: input.down,
          left: input.left,
          right: input.right,
          boostPressed: input.wasPressed('Space') || input.clicked,
        };
        const events = race.step(STEP, drive);
        if (events.chime) audio.chime();
        if (events.thud) audio.thud();
        if (events.pad) audio.whoosh();
        if (events.boostFired) audio.whoosh();
        if (events.go) audio.click();
        if (events.finished) audio.cheer();
        accumulator -= STEP;
        if (s.phase === 'finished') break;
      }
    } else {
      accumulator = 0;
    }
    const p = s.player;
    audio.engine(Math.min(1, Math.abs(p.vf || 0) / 640), p.boostT > 0 || p.nitroT > 0, s.phase === 'race');
    renderer.draw(s, race.playerPosition(), s.phase === 'finished' ? race.finalOrder() : []);
    statusTimer += 1;
    if (statusTimer >= 30) {
      statusTimer = 0;
      report();
    }
    input.endFrame();
  }

  if (autoplay) {
    race.reset();
    race.startCountdown();
  }
  report();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
