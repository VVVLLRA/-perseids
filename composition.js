import { state } from "./state.js";

const key = "perseids.composition.v1";

export function saveComposition(preset, composition = state) {
  const { active, voices, live } = composition;
  const { tempo } = state;
  try {
    sessionStorage.setItem(key, JSON.stringify({ active, tempo, voices, live, preset }));
  } catch (error) {
    console.warn("Не удалось сохранить композицию", error);
  }
}

export function loadComposition() {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch (error) {
    console.warn("Не удалось загрузить композицию", error);
    return null;
  }
}
