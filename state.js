export const names = ["Созвездие", "Поток", "Пришельцы"];
export const presets = ["Августовская ночь", "Лунная пыль", "Полярное сияние"];
export const waves = ["Синус", "Треугольник", "Пила", "Меандр"];
export const params = {
  volume: ["Громкость", 0, 100],
  pan: ["Панорама", -100, 100],
  cut: ["Срез", 100, 12000],
  q: ["Резонанс", 0, 12],
  a: ["Атака", 0, 1500],
  d: ["Спад", 5, 1500],
  s: ["Удержание", 0, 100],
  r: ["Хвост", 10, 5000],
  delay: ["Эхо", 0, 100],
  verb: ["Реверб.", 0, 100],
  noise: ["Шум", 0, 100],
  drive: ["Перегруз", 0, 100],
  rate: ["Частота", 0.1, 12],
  depth: ["Глубина", 0, 100],
  chance: ["Шанс", 0, 100],
  drift: ["Дрейф", 0, 100],
  density: ["Плотность", 0, 100],
};
export const state = {
  active: 0,
  tempo: 92,
  playing: false,
  step: -1,
  voices: [],
  events: [],
  live: { notes: [], mute: false },
};
export const clamp = (n, max, min = 0) => Math.max(min, Math.min(max, n));
export const pick = (n) => Math.floor(Math.random() * n);
export function randomize(v) {
  v.notes = Array.from({ length: 16 }, () =>
    Math.random() < (v.id ? 0.3 : 0.54)
      ? { y: pick(19) + 2, v: 40 + pick(61) }
      : null,
  );
}
export function preset(i) {
  state.tempo = [92, 68, 124][i];
  state.voices = names.map((_, id) => {
    const v = {
      id,
      volume: id ? 51 : 74,
      pan: id ? 22 : -9,
      cut: id ? 4600 : 2600,
      q: 2,
      a: id ? 5 : 24,
      d: 340,
      s: 31,
      r: id ? 1900 : 1340,
      delay: 32,
      verb: 52,
      noise: id ? 38 : 2,
      drive: 0,
      rate: 1.6,
      depth: 8,
      chance: 100,
      density: 42,
      drift: 0,
      wave: id ? 0 : 1,
      filter: 0,
      mute: false,
      notes: (id
        ? [0, 0, 6, 0, 0, 0, 19, 0, 0, 0, 0, 13, 0, 0, 18, 0]
        : [6, 0, 11, 0, 9, 0, 0, 16, 0, 12, 0, 7, 0, 0, 10, 0]
      ).map((y, j) => (y ? { y, v: [75, 56, 95, 64, 84][j % 5] } : null)),
    };
    if (i && id !== 2) {
      const pattern =
        i === 1
          ? [
              [13, 0, 0, 16, 0, 0, 8, 0, 11, 0, 0, 0, 7, 0, 0, 6],
              [0, 19, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 15, 0],
            ]
          : [
              [4, 7, 0, 11, 0, 14, 9, 0, 6, 0, 8, 12, 16, 0, 12, 0],
              [0, 0, 13, 0, 8, 0, 0, 17, 0, 15, 0, 0, 0, 6, 0, 12],
            ];
      v.notes = pattern[id].map((y, j) =>
        y ? { y, v: 50 + ((j * 17) % 48) } : null,
      );
      Object.assign(v, {
        wave: i - 1,
        delay: i * 21,
        verb: i === 1 ? 80 : 30,
        a: i === 1 ? 210 : 6,
        cut: 1700 * i,
      });
    }
    if (id === 2) {
      const calls = [
        [0, 14, 0, 0, 0, 7, 0, 0, 18, 0, 0, 0, 0, 12, 0, 5],
        [0, 0, 6, 0, 0, 12, 0, 0, 0, 0, 0, 17, 0, 8, 0, 0],
        [0, 0, 0, 17, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 19, 0],
      ];
      Object.assign(v, {
        volume: 39,
        pan: 0,
        wave: 3,
        cut: 2200,
        noise: 0,
        a: 4,
        d: 95,
        s: 14,
        r: 175,
        delay: 19,
        verb: 25,
        notes: calls[i].map((y, j) =>
          y ? { y, v: 60 + ((j * 13) % 36) } : null,
        ),
      });
    }
    return v;
  });
}
preset(0);
