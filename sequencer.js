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
function schedule() {
  const duration = 15 / state.tempo;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.01;
  while (next < ctx.currentTime + 0.09) {
    state.events.push({ step, t: next, duration });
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
