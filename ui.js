import { loadComposition, saveComposition } from "./composition.js?v=3";
import {
  state as s,
  names,
  params,
  presets,
  preset,
  randomize,
  waves,
  clamp,
} from "./state.js";
import { start, stream, update } from "./audio.js";
import { toggle, hit, reset, playKey } from "./sequencer.js?v=2";
import { coords, animate } from "./sky.js?v=2";
const $ = (q) => document.querySelector(q),
  voice = () => s.voices[s.active],
  sky = $("#sky");
// Keep the desktop proportions when a large viewport would stretch the atlas.
let scale;
function fitInstrument() {
  scale = Math.max(1, Math.min(innerWidth / 1470, innerHeight / 900));
  document.body.style.setProperty("--instrument-scale", scale);
}
fitInstrument();
window.addEventListener("resize", fitInstrument);

const undoStack = [];
let lastUndo;
function checkpoint() {
  const snapshot = JSON.stringify({
    tempo: s.tempo,
    active: s.active,
    voices: s.voices,
    live: s.live,
  });
  if (snapshot === lastUndo) return;
  undoStack.push(snapshot);
  if (undoStack.length > 100) undoStack.shift();
  lastUndo = snapshot;
}
document.addEventListener("keydown", (e) => {
  if (
    e.key.toLowerCase() !== "z" ||
    !(e.metaKey || e.ctrlKey) ||
    e.altKey ||
    e.shiftKey ||
    $("dialog")?.open
  ) return;
  e.preventDefault();
  const previous = undoStack.pop();
  if (!previous) return;
  const snapshot = JSON.parse(previous);
  Object.assign(s, snapshot);
  lastUndo = undoStack.at(-1);
  render();
  showTempo();
  update();
  showLive();
  saveComposition("");
});

const symbols = ["star", "meteor", "alien"];
const paths = {
  alien: alienPath,
  play: "M6 3L21 12 6 21Z",
  pause: "M6 4h4v16H6zM14 4h4v16h-4z",
  stop: "M5 5h14v14H5Z",
  rec: "M5 12a7 7 0 1 1 14 0a7 7 0 1 1-14 0",
  star: "M12 0l2 9 10 3-10 2-2 10-2-10-10-2 10-3Z",
  meteor: "M3 19L23 2 7 21ZM2 15L17 4 3 12ZM10 21L22 9 14 20Z",
  move: "M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4",
  size: "M3 12a9 9 0 1 1 18 0a9 9 0 1 1-18 0M9 12a3 3 0 1 1 6 0a3 3 0 1 1-6 0",
  erase: "M3 14l11-11 7 7-11 11H9zM8 9l7 7M10 21h11",
  dice: "M3 3h18v18H3zM7 7h2v2H7zM11 11h2v2h-2zM15 15h2v2h-2z",
  trash: "M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 9v9M14 9v9",
  sound: "M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" ' +
  (["play", "stop", "rec", "pause", ...symbols].includes(k)
    ? 'fill="currentColor"'
    : 'stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round"') +
  '><path d="' +
  paths[k] +
  '"/></svg>';
$("h1 a").insertAdjacentHTML("beforeend", icon("alien"));
function button(parent, k, title, fn, label = "") {
  const el = document.createElement("button");
  el.title = title;
  if (!label && title) el.setAttribute("aria-label", title);
  el.innerHTML = (k ? icon(k) : "") + label;
  el.onclick = fn;
  parent.append(el);
  return el;
}
const options = (a) =>
  a.map((x, i) => '<option value="' + i + '">' + x + "</option>").join("");
$("#preset").innerHTML = options(presets);
const saved = loadComposition();
if (saved) {
  Object.assign(s, saved);
  $("#preset").value = s.preset;
}
window.addEventListener("pagehide", () => {
  reset();
  transport();
  saveComposition($("#preset").value);
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) setTempo(loadComposition()?.tempo ?? s.tempo);
});
$("#preset").onchange = (e) => {
  checkpoint();
  preset(+e.target.value);
  render();
  update();
};
const tempo = $("#tempo");
function showTempo() {
  tempo.value = s.tempo;
  $("#slower").disabled = s.tempo <= +tempo.min;
  $("#faster").disabled = s.tempo >= +tempo.max;
}
function setTempo(value) {
  checkpoint();
  s.tempo = value;
  showTempo();
  update();
}
tempo.oninput = () => {
  if (tempo.value && tempo.validity.valid) setTempo(tempo.valueAsNumber);
};
tempo.onchange = showTempo;
$("#slower").onclick = () => setTempo(s.tempo - 1);
$("#faster").onclick = () => setTempo(s.tempo + 1);
$("#help").onclick = () => $("dialog").showModal();
$("#close").onclick = () => $("dialog").close();
$("#levels").innerHTML = "<div>Л<i></i></div><div>П<i></i></div>";
for (const id of ["play", "stop", "rec"]) $("#" + id).innerHTML = icon(id);
$("#play").onclick = () => {
  toggle();
  transport();
};
$("#stop").onclick = () => {
  reset();
  transport();
};
let recording = false;
const liveSteps = Array.from({ length: 16 }, () =>
  $("#liveSteps").appendChild(document.createElement("i")),
);
$("#liveClear").innerHTML = icon("trash");
function showLive() {
  $("#overdub span").textContent = recording ? "● Записать" : "Свой слой";
  $("#overdub").title = recording ? "Завершить запись слоя" : "Записать живую игру с клавиатуры";
  $("#overdub").setAttribute("aria-pressed", recording);
  const mute = $("#liveMute");
  mute.innerHTML = icon(s.live.mute ? "mute" : "sound");
  mute.title = s.live.mute ? "Включить живой слой" : "Заглушить живой слой";
  mute.setAttribute("aria-label", s.live.mute ? "Включить" : "Заглушить");
  $("#liveMute").disabled = $("#liveClear").disabled = !s.live.notes.length;
  $("#liveSteps").classList.toggle("silent", s.live.mute);
  for (const cell of liveSteps) cell.classList.remove("filled");
  for (const note of s.live.notes) liveSteps[note.step].classList.add("filled");
}
$("#overdub").onclick = () => {
  recording = !recording;
  if (recording) {
    checkpoint();
    s.live.mute = false;
    if (!s.playing) toggle();
  }
  transport();
};
$("#liveMute").onclick = () => {
  checkpoint();
  s.live.mute = !s.live.mute;
  showLive();
};
$("#liveClear").onclick = () => {
  checkpoint();
  s.live.notes = [];
  s.live.mute = false;
  recording = false;
  showLive();
};
showLive();
function transport() {
  if (!s.playing) recording = false;
  showLive();
  $("#play").innerHTML = icon(s.playing ? "pause" : "play");
  refresh();
}
let recorder;
$("#rec").onclick = () => {
  if (recorder?.state === "recording") {
    recorder.stop();
    return;
  }
  start();
  try {
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = ({ data }) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(data);
      a.download =
        "Персеиды-" +
        Date.now() +
        (data.type.includes("mp4")
          ? ".m4a"
          : data.type.includes("ogg")
            ? ".ogg"
            : ".webm");
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    };
    recorder.onstop = () => $("#rec").classList.remove("on");
    recorder.start();
    $("#rec").classList.add("on");
  } catch {
    alert("Браузер не поддерживает запись звука");
  }
};
let tool = 0;
["star", "size", "erase", "dice"].forEach((k, i) => {
  const b = button(
    $("#tools"),
    k,
    ["Разместить", "Размер", "Стирать", "Случайная партия"][i],
    () => {
      if (i === 3) {
        checkpoint();
        randomize(voice());
        refresh();
        return;
      }
      $("#tools").children[tool].setAttribute("aria-pressed", false);
      tool = i;
      b.setAttribute("aria-pressed", true);
    },
    ["Разместить", "Размер", "Стирать", "Случайно"][i],
  );
  if (i < 3) b.setAttribute("aria-pressed", i === 0);
});
const cells = [];
function refresh() {
  liveSteps.forEach((cell, i) => cell.classList.toggle("now", i === s.step));
  $("#position").textContent =
    String(Math.max(1, s.step + 1)).padStart(2, "0") + " / 16";
  s.voices.forEach((v, j) =>
    v.notes.forEach((n, i) => {
      const b = cells[j][i];
      b.className =
        "cell" + (n ? " filled" : "") + (s.step === i ? " now" : "");
      b.style.setProperty("--v", (n ? n.v * 0.24 : 0) + "px");
      b.setAttribute("aria-pressed", !!n);
      b.title =
        "Шаг " + (i + 1) + (n ? ", высота " + n.y + ", сила " + n.v : "");
    }),
  );
}
function preview(v, n, i) {
  start();
  hit(v, n, undefined, i);
}
function select(j) {
  s.active = j;
  render();
}
function render() {
  showTempo();
  $("#lanes").replaceChildren();
  s.voices.forEach((v, j) => {
    const row = document.createElement("div");
    row.className =
      "row" + (j === s.active ? " chosen" : "") + (v.mute ? " muted" : "");
    row.style.setProperty("--c", j ? "var(--gold)" : "var(--violet)");
    $("#lanes").append(row);
    const selector = button(
      row,
      symbols[j],
      "Настроить голос",
      () => select(j),
      names[j],
    );
    selector.className = "voice";
    selector.setAttribute("aria-pressed", j === s.active);
    button(
      row,
      v.mute ? "mute" : "sound",
      v.mute ? "Включить" : "Заглушить",
      () => {
        checkpoint();
        v.mute = !v.mute;
        update();
        render();
      },
    );
    const lane = document.createElement("div");
    lane.className = "lane";
    row.append(lane);
    cells[j] = v.notes.map((_, i) => {
      const b = button(
        lane,
        null,
        "",
        () => {
          checkpoint();
          if (v.notes[i]) v.notes[i] = null;
          else preview(v, (v.notes[i] = { y: 10, v: 72 }), i);
          refresh();
        },
        String(i + 1).padStart(2, "0"),
      );
      b.onkeydown = (e) => {
        if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        const n = (v.notes[i] ??= { y: 10, v: 72 }),
          dir = e.key === "ArrowUp" ? 1 : -1;
        if (e.shiftKey) n.v = clamp(n.v + dir * 5, 100, 5);
        else n.y = clamp(n.y + dir, 22);
        preview(v, n, i);
        refresh();
      };
      return b;
    });
    button(row, "trash", "Очистить дорожку", () => {
      checkpoint();
      v.notes.fill(null);
      refresh();
    });
  });
  refresh();
  const panel = $("#panel"),
    v = voice();
  panel.replaceChildren();
  panel.style.setProperty("--c", v.id ? "var(--gold)" : "var(--violet)");
  function group(title, keys) {
    const el = document.createElement("div");
    el.className = "group";
    el.style.setProperty("--count", keys.length || 2);
    el.innerHTML = "<h3>" + title + "</h3>";
    panel.append(el);
    keys.forEach((k) => knob(el, v, k));
    return el;
  }
  const osc = group(names[v.id], []);
  osc.querySelector("h3").insertAdjacentHTML("afterbegin", icon(symbols[v.id]));
  for (const [k, list] of [
    ["wave", waves],
    ["filter", ["ФНЧ", "ФВЧ", "Полосовой"]],
  ]) {
    const el = document.createElement("select");
    el.innerHTML = options(list);
    el.value = v[k];
    el.title = k === "wave" ? "Форма волны" : "Фильтр";
    el.onchange = () => {
      checkpoint();
      v[k] = +el.value;
      update();
    };
    osc.append(el);
  }
  group("Микшер", ["volume", "pan"]);
  group("Фильтр", ["cut", "q"]);
  group("Огибающая", ["a", "d", "s", "r"]);
  group("Эффекты", ["delay", "verb", "noise", "drive"]);
  group("Модулятор", ["rate", "depth"]);
  group(
    "Секвенсор",
    v.id === 1 ? ["chance", "drift", "density"] : ["chance", "drift"],
  );
}
function knob(parent, v, k) {
  const [title, min, max] = params[k],
    step = max > 100 ? 5 : max === 12 ? 0.1 : 1;
  const el = document.createElement("div");
  el.className = "knob";
  el.title = title + ", тяните вверх или вниз";
  el.tabIndex = 0;
  el.role = "slider";
  el.setAttribute("aria-label", title);
  el.setAttribute("aria-valuemin", min);
  el.setAttribute("aria-valuemax", max);
  el.innerHTML =
    '<div class="dial"><i></i></div>' + title + "<output></output>";
  parent.append(el);
  function draw() {
    el.style.setProperty("--arc", ((v[k] - min) / (max - min)) * 280 + "deg");
    el.lastChild.textContent =
      v[k] +
      (["a", "d", "r"].includes(k)
        ? " мс"
        : ["cut", "rate"].includes(k)
          ? " Гц"
          : k === "q"
            ? ""
            : "%");
    el.setAttribute("aria-valuenow", v[k]);
  }
  function set(x) {
    if (v[k] === +clamp(x, max, min).toFixed(step < 1 ? 1 : 0)) return;
    if (!el.dataset.undoing) checkpoint();
    v[k] = +clamp(x, max, min).toFixed(step < 1 ? 1 : 0);
    update();
    draw();
  }
  let startValue, gestureSnapshot;
  el.onpointerdown = (e) => {
    startValue = v[k];
    gestureSnapshot = lastUndo;
    if (e.pointerType === "touch" && !e.target.closest(".dial")) return;
    const y = e.clientY,
      old = v[k];
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (e) =>
      set(old + ((y - e.clientY) * (max - min)) / (150 * scale));
  };
  el.onlostpointercapture = () => {
    el.onpointermove = null;
    if (startValue !== v[k] && gestureSnapshot) {
      undoStack.pop();
      lastUndo = undoStack.at(-1);
      checkpoint();
    }
  };
  el.onkeydown = (e) => {
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      set(v[k] + (["ArrowUp", "ArrowRight"].includes(e.key) ? step : -step));
    }
  };
  el.onwheel = (e) => {
    e.preventDefault();
    set(v[k] - Math.sign(e.deltaY) * step);
  };
  draw();
}
sky.oncontextmenu = (e) => e.preventDefault();
let lastTouchTap, touchStart;
sky.onpointerdown = (e) => {
  let [i, y] = coords(e);
  const v = voice();
  if (e.pointerType === "touch") {
    const now = performance.now();
    touchStart = { x: e.clientX, y: e.clientY };
    if (lastTouchTap?.i === i && now - lastTouchTap.time < 420 && v.notes[i]) {
      checkpoint();
      v.notes[i] = null;
      lastTouchTap = touchStart = null;
      refresh();
      return;
    }
    lastTouchTap = { i, time: now };
  } else {
    lastTouchTap = touchStart = null;
  }
  if (e.button === 2 || tool === 2) {
    if (v.notes[i]) checkpoint();
    v.notes[i] = null;
    refresh();
    return;
  }
  if (tool && !v.notes[i]) return;
  checkpoint();
  const n = (v.notes[i] ??= { y, v: 75 }),
    old = n.v,
    top = e.clientY;
  if (!tool) n.y = y;
  sky.setPointerCapture(e.pointerId);
  sky.onpointermove = (e) => {
    if (
      touchStart &&
      Math.hypot(e.clientX - touchStart.x, e.clientY - touchStart.y) > 8
    )
      lastTouchTap = null;
    const [x, y] = coords(e);
    if (tool === 1)
      n.v = clamp(Math.round(old + (top - e.clientY) / scale), 100, 5);
    else if (!v.notes[x] || x === i) {
      v.notes[i] = null;
      v.notes[x] = n;
      i = x;
      n.y = y;
    }
    refresh();
  };
  preview(v, n, i);
  refresh();
};
sky.onlostpointercapture = () => (sky.onpointermove = null);
sky.onwheel = (e) => {
  const n = voice().notes[coords(e)[0]];
  if (n) {
    e.preventDefault();
    n.v = clamp(n.v - Math.sign(e.deltaY) * 5, 100, 5);
    refresh();
  }
};
const keyRows = [
  [..."QWERTYUIOP"].map(k => "Key" + k).concat("BracketLeft", "BracketRight"),
  [..."ASDFGHJKL"].map(k => "Key" + k).concat("Semicolon", "Quote"),
  [..."ZXCVBNM"].map(k => "Key" + k).concat("Comma", "Period"),
];
document.addEventListener("keydown", (e) => {
  if (
    e.repeat ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    $("dialog").open ||
    e.target.matches("input,select")
  )
    return;
  if (["Backquote", "Backslash"].includes(e.code)) {
    e.preventDefault();
    $("#tools").children[0].click();
    return;
  }
  if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    const cell = e.target instanceof Element ? e.target.closest(".cell") : null;
    if (cell) {
      const row = cell.closest(".row");
      const voiceId = [...document.querySelectorAll(".row")].indexOf(row);
      const noteIndex = [...row.querySelectorAll(".cell")].indexOf(cell);
      if (s.voices[voiceId].notes[noteIndex]) {
        checkpoint();
        s.voices[voiceId].notes[noteIndex] = null;
        refresh();
      }
    } else {
      $("#tools").children[2].click();
    }
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    $("#play").click();
  }
  if (["1", "2", "3"].includes(e.key)) select(+e.key - 1);
  for (const [id, row] of keyRows.entries()) {
    const i = row.indexOf(e.code);
    if (i < 0) continue;
    e.preventDefault();
    if (recording) checkpoint();
    playKey(id, i + 5, recording);
    if (recording) showLive();
    break;
  }
});
render();
animate(refresh);
