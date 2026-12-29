import { state } from "./state.js";
export let ctx, meters, stream;
let chains,
  noise,
  initialized = false;
function connect(...nodes) {
  nodes.reduce((a, b) => a.connect(b));
  return nodes[0];
}
function buffer(seconds, channels) {
  const b = ctx.createBuffer(
    channels,
    Math.ceil(ctx.sampleRate * seconds),
    ctx.sampleRate,
  );
  for (let j = 0; j < channels; j++) {
    const a = b.getChannelData(j);
    for (let i = 0; i < a.length; i++)
      a[i] =
        (Math.random() * 2 - 1) *
        (channels === 1 ? 1 : (1 - i / a.length) ** 3);
  }
  return b;
}
export function start() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  const master = ctx.createDynamicsCompressor(),
    split = ctx.createChannelSplitter(2);
  const dest = ctx.createMediaStreamDestination();
  stream = dest.stream;
  master.connect(dest);
  master.connect(ctx.destination);
  master.connect(split);
  meters = [0, 1].map((i) => {
    const m = ctx.createAnalyser();
    m.fftSize = 1024;
    split.connect(m, i);
    return m;
  });
  noise = buffer(2, 1);
  const impulse = buffer(3, 2);
  chains = state.voices.map(() => {
    const gain = () => ctx.createGain(),
      tone = gain(),
      hiss = gain(),
      filter = ctx.createBiquadFilter(),
      delay = ctx.createDelay(),
      echo = gain(),
      feedback = gain(),
      room = ctx.createConvolver(),
      wet = gain(),
      pan = ctx.createStereoPanner(),
      out = gain(),
      lfo = ctx.createOscillator(),
      depth = gain(),
      shape = ctx.createWaveShaper(),
      pre = gain(),
      post = gain();
    shape.curve = Float32Array.from({ length: 2049 }, (_, i) =>
      Math.tanh((i / 1024 - 1) * 1.5),
    );
    connect(tone, filter, pre, shape, post, pan, out, master);
    hiss.connect(filter);
    connect(post, delay, echo, pan);
    connect(delay, feedback, delay);
    feedback.gain.value = 0.35;
    room.buffer = impulse;
    connect(post, room, wet, pan);
    connect(lfo, depth, filter.detune);
    lfo.start();
    return {
      tone,
      hiss,
      filter,
      delay,
      echo,
      wet,
      pan,
      out,
      lfo,
      depth,
      pre,
      post,
    };
  });
  update();
  initialized = true;
  return ctx.resume();
}
export function update() {
  if (!ctx) return;
  const set = (p, x) =>
    initialized
      ? p.setTargetAtTime(x, ctx.currentTime, 0.025)
      : p.setValueAtTime(x, ctx.currentTime);
  chains.forEach((c, i) => {
    const v = state.voices[i],
      boost = 1 + v.drive * 0.15;
    c.filter.type = ["lowpass", "highpass", "bandpass"][v.filter];
    set(c.filter.frequency, v.cut);
    set(c.filter.Q, v.q);
    set(c.pan.pan, v.pan / 100);
    set(c.out.gain, v.mute ? 0 : v.volume / 240);
    set(c.hiss.gain, v.noise / 100);
    set(c.pre.gain, boost);
    set(c.post.gain, 1 / Math.sqrt(boost));
    set(c.delay.delayTime, 22.5 / state.tempo);
    set(c.echo.gain, v.delay / 100);
    set(c.wet.gain, v.verb / 65);
    set(c.lfo.frequency, v.rate);
    set(c.depth.gain, v.depth * 12);
  });
}
export function sound(v, n, t) {
  const c = chains[v.id],
    o = ctx.createOscillator(),
    h = ctx.createBufferSource();
  const midi = 48 + 12 * Math.floor(n.y / 5) + [0, 2, 3, 7, 10][n.y % 5];
  const f = 440 * 2 ** ((midi - 69) / 12);
  o.type = ["sine", "triangle", "sawtooth", "square"][v.wave];
  o.frequency.value = f;
  if (v.id === 1) {
    o.frequency.setValueAtTime(f * 2, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.42, t + 0.45);
  }
  if (v.id === 2) {
    o.frequency.setValueAtTime(f / 2, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.035);
    o.frequency.setValueAtTime(f * 1.5, t + 0.08);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.14);
  }
  h.buffer = noise;
  h.loop = true;
  const peak = n.v / 320,
    a = t + 0.002 + v.a / 1000,
    d = a + v.d / 1000,
    end = d + 0.09 + v.r / 1000;
  for (const [src, target] of [
    [o, c.tone],
    [h, c.hiss],
  ]) {
    const env = ctx.createGain(),
      p = env.gain;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, a);
    p.linearRampToValueAtTime((peak * v.s) / 100, d);
    p.setValueAtTime((peak * v.s) / 100, d + 0.09);
    p.exponentialRampToValueAtTime(0.00001, end);
    connect(src, env, target);
    src.start(t);
    src.stop(end + 0.01);
  }
  return () => {
    o.stop();
    h.stop();
  };
}
