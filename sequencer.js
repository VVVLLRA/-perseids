import { state, pick, clamp } from "./state.js";
import { start, ctx, sound } from "./audio.js";
let step = 0,
  next,
  timer;
export function hit(v, n, t = ctx.currentTime, x = state.step) {
  if (v.mute) return;
  const cancel = sound(v, n, t);
  state.events.push({ ...n, x, t, cancel, id: v.id });
}
// Keep the current step and the look-ahead steps on the audio clock.
const clock = [];
export function playKey(id, y, recording) {
  start();
  const voice = state.voices[id];
  const note = { y, v: 90 };
  const time = ctx.currentTime;
  const current = clock.findLast((e) => e.t <= time) ?? clock[0];
  const x = current?.step ?? y - 5;
  hit(voice, note, time, x);
  if (recording && current && !voice.mute) {
    const offset = clamp((time - current.t) / current.duration, 0.999);
    state.live.notes.push({ ...note, id, step: x, offset });
  }
}
function schedule() {
  const duration = 15 / state.tempo;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.01;
  while (next < ctx.currentTime + 0.09) {
    const event = { step, t: next, duration };
    state.events.push(event);
    clock.push(event);
    while (clock.length > 1 && clock[1].t <= ctx.currentTime) clock.shift();
    if (!state.live.mute) {
      for (const note of state.live.notes) {
        if (note.step === step)
          hit(state.voices[note.id], { y: note.y, v: note.v }, next + note.offset * duration, step);
      }
    }
    for (const v of state.voices) {
      const n = v.notes[step];
      if (!n || Math.random() * 100 >= v.chance) continue;
      if (Math.random() * 100 < v.drift)
        n.y = clamp(n.y + (pick(2) ? 1 : -1), 22);
      hit(v, n, next, step);
      if (v.id === 1 && Math.random() * 100 < v.density)
        hit(
          v,
          { y: pick(23), v: n.v * 0.55 },
          next + duration * 0.5,
          step + 0.5,
        );
    }
    step = (step + 1) % 16;
    next += duration;
  }
}
export function toggle() {
  start();
  state.playing = !state.playing;
  if (state.playing) {
    next = ctx.currentTime + 0.035;
    schedule();
    timer = setInterval(schedule, 22);
  } else {
    clearInterval(timer);
    clock.length = 0;
    step = (state.step + 1) % 16;
    for (const e of state.events) if (e.t > ctx.currentTime) e.cancel?.();
    state.events = [];
  }
}
export function reset() {
  if (state.playing) toggle();
  step = 0;
  state.step = -1;
}
