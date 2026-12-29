import { state, clamp } from "./state.js";
import { ctx, meters } from "./audio.js";
const sky = document.querySelector("canvas"),
  g = sky.getContext("2d"),
  bg = document.createElement("canvas"),
  b = bg.getContext("2d");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const theme = getComputedStyle(document.documentElement);
const tone = (name) => theme.getPropertyValue("--" + name).trim();
const ink = tone("color-paper"),
  black = tone("color-ink");
const atlasFont = tone("font-display");
const fade = (color, opacity) =>
  "color-mix(in srgb," + color + " " + opacity + "%,transparent)";
let w, h, seed;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const X = (i) => ((i + 0.5) * w) / 16,
  Y = (y) => h * 0.735 - (y * (h * 0.735 - 62)) / 22;
export function coords(e) {
  const r = sky.getBoundingClientRect();
  const y = ((e.clientY - r.top) * h) / r.height;
  return [
    clamp(Math.floor(((e.clientX - r.left) * 16) / r.width), 15),
    clamp(
      Math.round(((h * 0.735 - y) * 22) / (h * 0.735 - 62)),
      22,
    ),
  ];
}
function glow(c, x, y, r, color) {
  const grad = c.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, "transparent");
  c.fillStyle = grad;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function resize() {
  seed = 936;
  w = bg.width = sky.width = sky.clientWidth;
  h = bg.height = sky.height = sky.clientHeight;
  b.fillStyle = black;
  b.fillRect(0, 0, w, h);
  b.fillStyle = ink;
  for (let i = 0; i < (w * h) / 9; i++) {
    b.globalAlpha = rand() ** 9 * 0.55;
    b.fillRect(rand() * w, rand() * h, 1, 1);
  }
  b.globalAlpha = 1;
  b.strokeStyle = fade(ink, 55);
  b.font = "15px " + atlasFont;
  b.textAlign = "center";
  const columns = w < 600 ? 6 : 12;
  for (let i = 0; i <= columns; i++) {
    const t = i / columns - 0.5;
    b.beginPath();
    b.moveTo(w * (0.5 + t * 0.77), 0);
    b.lineTo(w * (0.5 + t * 1.04), h);
    b.stroke();
    if (i && i < columns)
      b.fillText(70 - (i * 60) / columns + "°", w * (0.5 + t * 1.02), h - 10);
  }
  for (let i = 0; i < 5; i++) {
    const y = h * (0.02 + i * 0.19);
    b.beginPath();
    b.moveTo(0, y);
    b.quadraticCurveTo(w / 2, y + h * 0.28, w, y);
    b.stroke();
  }
  b.font = "16px " + atlasFont;
  for (let i = 0; i < w / 17; i++) {
    const x = rand() * w,
      y = rand() * h,
      r = 2 + rand() ** 3 * 6;
    b.fillRect(x - r, y, 2 * r, 1.4);
    b.fillRect(x, y - r, 1.4, 2 * r);
    if (r > 5) b.fillText("αβγδελμ"[i % 7], x + 11, y + 11);
  }
  b.font = (w < 600 ? 16 : 23) + "px " + atlasFont;
  b.strokeStyle = black;
  b.lineWidth = 5;
  for (const [label, x, y] of [
    ["Кассиопея", 0.72, 0.15],
    ["Персей", 0.24, 0.79],
    ["Андромеда", 0.76, 0.83],
  ]) {
    b.strokeText(label, x * w, y * h);
    b.fillText(label, x * w, y * h);
  }
}
new ResizeObserver(resize).observe(sky);
document.fonts.ready.then(resize);
const data = new Float32Array(1024);
let last,
  peaks = [],
  power = 0;
function star(x, y, r, step) {
  g.fillStyle = black;
  g.strokeStyle = ink;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, y, Math.min(r, w / 35), 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.font = "16px " + atlasFont;
  g.textAlign = "center";
  g.lineWidth = 4;
  g.strokeStyle = black;
  g.strokeText(step, x, y - r - 5);
  g.fillStyle = ink;
  g.fillText(step, x, y - r - 5);
}
// Left half of each 11-pixel creature, including the centre column.
const aliens = [
  ".....# ....## ..#### .##### .##.## ###.## #.#### #..#.. ..##..",
  ".#.... ..#... ...### ..#### .##..# ###### .#.### .#.#.. #...#.",
  "...### ..#... .#..## .#..#. .#..## ..#### ...#.# ..#..# .#...#",
  "...... ....## ...#.. ..#### ##.#.# .##### ..#.#. ...#.. ..##..",
  "#..... .#.... ..#### ..#... ..#### ...##. .##### #..#.. ...##.",
  ".....# ...### ..#### .#...# .#.### ###### ..###. .##.## #.....",
  "..#... .##..# .##### ##..## .##### ...#.. .##### .#...# ..#..#",
  "....## ...### ..##.. ..##.. ...### #.#### ##.##. ...#.. ..##..",
  ".#.... .#..## ..###. .##.## ###.## .##### ..#..# .#..#. .#..#.",
  "....## ...### #.##.. ###... .##### ..#### ....## ...#.. ...##.",
  ".....# ....## ....#. ...### ..##.# .##### .#..#. #...#. ...##.",
  "..#... ...#.. ..#### .##..# ###..# .##### ..#.#. .#..#. #....#",
  "...... .....# ...### ..#... .##### ##.#.# .##### ...#.# ....#.",
  ".#...# ..#.## ...### ..##.. .###.. ..#### ...#.# .###.. #...#.",
  "...#.. ..##.. .##### .#..## .##### #..#.. #.#### ..#..# .##..#",
  "....## ...#.. ..#.#. ..#.#. #.#### .##### ...### ..#.#. .#..#.",
].map((pattern) =>
  pattern
    .split(" ")
    .map((half, y) => {
      const row = half + [...half.slice(0, 5)].reverse().join("");
      return [...row]
        .map((pixel, x) =>
          pixel === "#" ? `M${1 + x * 2} ${3 + y * 2}h2v2h-2z` : "",
        )
        .join("");
    })
    .join(""),
);
export const alienPath = aliens[0];
const sprites = aliens.map((path) => new Path2D(path));
function alien(x, y, r, step) {
  const sprite = sprites[step - 1];
  const scale = Math.min(w / 420, (r + 5) / 12);
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(scale, scale);
  g.translate(-12, -11);
  g.strokeStyle = black;
  g.lineWidth = 2;
  g.stroke(sprite);
  g.fillStyle = ink;
  g.fill(sprite, "evenodd");
  g.restore();
}
function meteor(x, y, r) {
  g.strokeStyle = ink;
  g.lineWidth = 1.5;
  g.beginPath();
  for (const angle of [-0.65, -0.5, -0.35]) {
    const length = Math.min(w / 9, r * 4);
    g.moveTo(x, y);
    g.lineTo(x + length * Math.cos(angle), y + length * Math.sin(angle));
  }
  g.stroke();
  g.fillStyle = ink;
  g.beginPath();
  g.arc(x, y, r * 0.42, 0, Math.PI * 2);
  g.fill();
}
const symbols = [star, meteor, alien];
export function animate(refresh) {
  const bars = document.querySelectorAll("#levels i");
  function frame() {
    requestAnimationFrame(frame);
    if (!w) return;
    const now = ctx?.currentTime || 0;
    if (meters) {
      power = 0;
      meters.forEach((m, i) => {
        m.getFloatTimeDomainData(data);
        let p = 0;
        for (const a of data) p += a * a;
        p = Math.min(1, Math.sqrt(p / data.length) * 6);
        power += p;
        bars[i].style.setProperty("--level", p * 100 + "%");
      });
    }
    state.events = state.events.filter((e) => {
      if (e.t > now) return true;
      if (e.step !== undefined) {
        last = e;
        state.step = e.step;
        refresh();
      } else if (!reduced.matches) peaks.push(e);
      return false;
    });
    peaks = peaks.filter((e) => now - e.t < 1.3);
    g.drawImage(bg, 0, 0);
    g.fillStyle = fade(ink, 4);
    for (let i = 1; i < 16; i++) g.fillRect((i * w) / 16, 46, 1, h * 0.7);
    if (state.step >= 0) {
      const x = X(
        last.step +
          (reduced.matches
            ? 0
            : Math.min(1, (now - last.t) / last.duration) - 0.5),
      );
      g.fillStyle = ink;
      g.fillRect(x, 42, 1, h * 0.73);
    }
    g.strokeStyle = fade(ink, state.voices[0].mute ? 14 : 60);
    g.lineWidth = 1;

    g.beginPath();
    state.voices[0].notes.forEach((n, i) => {
      if (n) g.lineTo(X(i), Y(n.y));
    });
    g.stroke();

    for (const v of state.voices) {
      g.globalAlpha = v.mute ? 0.25 : 1;
      v.notes.forEach((n, i) => {
        if (n) symbols[v.id](X(i), Y(n.y), n.v * 0.14 + 3, i + 1);
      });
    }
    g.globalAlpha = 1;
    for (const e of peaks) {
      const t = (now - e.t) / 1.3,
        x = X(e.x),
        y = Y(e.y);
      g.globalAlpha = (1 - t) ** 2;
      if (e.id === 2)
        alien(
          x,
          y - 32 * t,
          e.v * 0.14 + 3 + 6 * Math.sin(t * Math.PI),
          e.x + 1,
        );
      else if (e.id === 1) meteor(x - t * 240, y + t * 152, 16);
      else {
        glow(g, x, y, 55 + power * 42, ink);
        g.strokeStyle = ink;
        g.beginPath();
        g.arc(x, y, 10 + t * 60, 0, 7);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }
  frame();
}
