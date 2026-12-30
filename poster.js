const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const poster = document.querySelector("#poster");
const pause = document.querySelector("#pause");
const music = document.querySelector("#music");
const back = document.querySelector("nav a");
document.querySelector("h1 path").setAttribute("d", alienPath);
const tempo = document.querySelector("#tempo");
const slower = document.querySelector("#slower");
const faster = document.querySelector("#faster");
const guide = document.querySelector("dialog");
document.querySelector("#help").onclick = () => guide.showModal();
let bpm = tempo.valueAsNumber;

function setTempo(value) {
  bpm = Math.max(+tempo.min, Math.min(+tempo.max, Math.round(value)));
  tempo.value = bpm;
  slower.disabled = bpm === +tempo.min;
  faster.disabled = bpm === +tempo.max;
}
tempo.oninput = () => {
  if (tempo.value && tempo.validity.valid) setTempo(tempo.valueAsNumber);
};
tempo.onchange = () => setTempo(tempo.value ? tempo.valueAsNumber : bpm);
slower.onclick = () => setTempo(bpm - 1);
faster.onclick = () => setTempo(bpm + 1);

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
  beats = 0;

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
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = style.color;
  ctx.font = "13px KeletiPoster, " + style.fontFamily;
  const offset = Math.round(w * ((beats % notes.length) / notes.length));
  // Draw the part crossing the right edge at the left edge in the same frame.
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

const audio = new AudioContext();
const notes = [
  220, 330, 440, 523.25, 392, 330, 261.63, 330, 196, 293.66, 392, 440, 523.25,
  392, 330, 261.63,
];

function pulse(beat) {
  const t = audio.currentTime;
  const tone = audio.createOscillator();
  const level = audio.createGain();
  tone.type = "triangle";
  tone.frequency.value = notes[beat % notes.length];
  level.gain.setValueAtTime(0, t);
  level.gain.linearRampToValueAtTime(beat % 4 ? 0.075 : 0.12, t + 0.006);
  level.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
  tone.connect(level).connect(audio.destination);
  tone.start(t);
  tone.stop(t + 0.22);
}

function tick(now) {
  const previous = Math.floor(beats);
  if (lastTime !== undefined) beats += ((now - lastTime) * bpm) / 60000;
  lastTime = now;
  const beat = Math.floor(beats);
  const moved = beat !== previous;
  if (moved && music.ariaPressed === "true" && audio.state === "running")
    pulse(beat);
  draw(moved);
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
  if (timer !== null && music.ariaPressed === "true") audio.resume();
  else audio.suspend();
}
music.onclick = () => {
  music.ariaPressed = String(music.ariaPressed !== "true");
  syncAudio();
};
// Browsers can keep the context suspended until the first user gesture.
function unlockAudio() {
  if (
    audio.state === "suspended" &&
    timer !== null &&
    music.ariaPressed === "true"
  )
    audio.resume();
}
document.addEventListener("click", unlockAudio);
document.addEventListener("keydown", unlockAudio);
back.onclick = () => {
  if (
    document.referrer &&
    new URL(document.referrer).origin === location.origin &&
    history.length === 1
  )
    window.close();
};

document.addEventListener("visibilitychange", () => {
  lastTime = undefined;
});
reduced.onchange = () => play(!reduced.matches);
play(!reduced.matches);
document.fonts.load("13px KeletiPoster", "ПЕРСЕИДЫ FM").then(() => draw());
