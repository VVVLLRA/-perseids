import { state } from "./state.js";
import { ctx as audio, update } from "./audio.js";
import { toggle } from "./sequencer.js?v=2";
import { loadComposition, saveComposition } from "./composition.js?v=3";

const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const poster = document.querySelector("#poster");
const pause = document.querySelector("#pause");
const music = document.querySelector("#music");
document.querySelector("h1 path").setAttribute("d", alienPath);
const tempo = document.querySelector("#tempo");
const slower = document.querySelector("#slower");
const faster = document.querySelector("#faster");
const guide = document.querySelector("dialog");
document.querySelector("#help").onclick = () => guide.showModal();
const saved = loadComposition();
if (saved) Object.assign(state, saved);
setTempo(saved ? state.tempo : tempo.valueAsNumber);

function setTempo(value) {
  const previous = state.tempo;
  state.tempo = Math.max(+tempo.min, Math.min(+tempo.max, Math.round(value)));
  if (previous !== state.tempo) {
    // Keep the original notes even when pitch drift is enabled.
    const original = loadComposition();
    saveComposition(original?.preset ?? "0", original ?? state);
  }
  update();
  tempo.value = state.tempo;
  slower.disabled = state.tempo === +tempo.min;
  faster.disabled = state.tempo === +tempo.max;
}
tempo.oninput = () => {
  if (tempo.value && tempo.validity.valid) setTempo(tempo.valueAsNumber);
};
tempo.onchange = () => setTempo(tempo.value ? tempo.valueAsNumber : state.tempo);
slower.onclick = () => setTempo(state.tempo - 1);
faster.onclick = () => setTempo(state.tempo + 1);

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const style = getComputedStyle(document.body);
const messages = [
  "→ БЕЛЫЙ ШУМ • ЧАСТОТА 110 ГЦ | 103.8 FM",
  "→ КОНЕЦ ПЕРЕДАЧИ • ЧАСТОТА 220 ГЦ | 98.6 FM",
  "→ ПРИЁМ СООБЩЕНИЯ • ЧАСТОТА 440 ГЦ | 101.2 FM",
  "→ ПРЯМАЯ ТРАНСЛЯЦИЯ • ЧАСТОТА 880 ГЦ | 107.4 FM",
];
let timer,
  lastTime,
  beats = 0,
  stepCount = -1,
  lastStep;
let direction = 1,
  lastSpace = 0,
  spaceTimer,
  scrollPhase = 0,
  lastDrawBeat = 0;

function draw(move = false) {
  const w = canvas.width,
    h = canvas.height;
  const unit = Math.min(w / 720, h / 300);
  const scale = Math.max(1, Math.round(Math.min(w, h) / 720));
  const boxes = positions.map(([u, v], i) => {
    const text = i < messages.length;
    const width = text ? 320 * unit : 24 * scale;
    const height = text ? 30 * unit : 24 * scale;
    const limitX = w - width,
      limitY = h - height;
    return { x: u * limitX, y: v * limitY, width, height, limitX, limitY };
  });
  if (move) jump(boxes, Math.min(w, h) * 0.055);
  scrollPhase = (scrollPhase + direction * (beats - lastDrawBeat)) % 8;
  scrollPhase = (scrollPhase + 8) % 8;
  lastDrawBeat = beats;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = style.color;
  ctx.font = "13px KeletiPoster, " + style.fontFamily;
  const offset = Math.round(w * (scrollPhase / 8));
  // Draw the part crossing an edge at the opposite edge in the same frame.
  for (const shift of [offset, offset - w]) {
    for (const [i, { x, y, width }] of boxes.entries()) {
      if (x + shift >= w || x + shift + width < 0) continue;
      ctx.save();
      ctx.translate(Math.round(x) + shift, Math.round(y));
      if (i < messages.length) {
        ctx.scale(unit, unit);
        ctx.fillText("ПЕРСЕИДЫ", 0, 10);
        ctx.fillText(messages[i], 0, 23, 312);
      } else {
        ctx.scale(scale, scale);
        ctx.fill(sprites[i - messages.length]);
      }
      ctx.restore();
    }
  }
}

document.addEventListener("keydown", (event) => {
  if (
    event.code !== "Space" ||
    event.repeat ||
    guide.open ||
    event.target instanceof HTMLInputElement
  )
    return;
  event.preventDefault();
  const now = performance.now();
  if (now - lastSpace < 420) {
    clearTimeout(spaceTimer);
    spaceTimer = null;
    direction *= -1;
    lastSpace = 0;
    draw();
  } else {
    lastSpace = now;
    const shouldRun = timer === null;
    spaceTimer = setTimeout(() => {
      lastSpace = 0;
      spaceTimer = null;
      play(shouldRun);
    }, 420);
  }
});

function tick(now) {
  const previous = Math.floor(beats);
  if (audio?.state === "running") {
    const time = audio.currentTime;
    state.events = state.events.filter((event) => {
      if (event.t > time) return true;
      if (event.step !== undefined) {
        stepCount++;
        lastStep = event;
      }
      return false;
    });
    if (lastStep) {
      const fraction = Math.min(1, (time - lastStep.t) / lastStep.duration);
      beats = (stepCount + fraction) / 4;
    }
  } else if (lastTime !== undefined) {
    beats += ((now - lastTime) * state.tempo) / 60000;
  }
  lastTime = now;
  draw(Math.floor(beats) !== previous);
  timer = requestAnimationFrame(tick);
}

function play(running) {
  cancelAnimationFrame(timer);
  lastTime = undefined;
  timer = running ? requestAnimationFrame(tick) : null;
  pause.textContent = running ? "Пауза" : "Пуск";
  syncAudio();
  poster.setAttribute(
    "aria-label",
    running ? "Приостановить анимацию" : "Запустить анимацию",
  );
}
new ResizeObserver(() => {
  canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
  canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
  draw();
}).observe(canvas);
poster.onclick = pause.onclick = () => play(timer === null);
function syncAudio() {
  if (timer === null || music.ariaPressed !== "true") audio?.suspend();
  else if (!state.playing) toggle();
  else audio.resume();
}
music.onclick = () => {
  music.ariaPressed = String(music.ariaPressed !== "true");
  syncAudio();
};
// Browsers can keep the context suspended until the first user gesture.
function unlockAudio() {
  if (
    audio?.state === "suspended" &&
    timer !== null &&
    music.ariaPressed === "true"
  )
    audio.resume();
}
document.addEventListener("click", unlockAudio);
document.addEventListener("keydown", unlockAudio);
window.addEventListener("pagehide", () => audio?.suspend());
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  const current = loadComposition();
  if (current) {
    Object.assign(state, current);
    setTempo(current.tempo);
  }
  syncAudio();
});

document.addEventListener("visibilitychange", () => {
  lastTime = undefined;
});
reduced.onchange = () => play(!reduced.matches);
play(!reduced.matches);
document.fonts.load("13px KeletiPoster", "ПЕРСЕИДЫ FM").then(() => draw());
