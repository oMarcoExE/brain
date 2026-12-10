// Efeitos sonoros sintetizados com Web Audio: nada de arquivos, tudo gerado na hora.

type SoundName = "tap" | "nav" | "capture" | "success" | "check" | "uncheck" | "open" | "pop" | "error" | "whoosh";

let ctx: AudioContext | null = null;
let enabled = true;
let volume = 0.5;

export const configureSound = (opts: { enabled: boolean; volume: number }) => {
  enabled = opts.enabled;
  volume = opts.volume;
};

const audio = () => {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
};

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.2, glideTo?: number) {
  const ac = audio();
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain * volume, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(start: number, dur: number, gain = 0.08, from = 800, to = 3000) {
  const ac = audio();
  const t0 = ac.currentTime + start;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain * volume, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export function play(name: SoundName) {
  if (!enabled || volume <= 0) return;
  try {
    switch (name) {
      case "tap":
        tone(880, 0, 0.05, "triangle", 0.08);
        break;
      case "nav":
        tone(520, 0, 0.07, "sine", 0.1, 700);
        break;
      case "open":
        tone(440, 0, 0.09, "sine", 0.12, 660);
        break;
      case "capture":
        noise(0, 0.25, 0.05, 600, 4000);
        tone(660, 0.02, 0.12, "sine", 0.08, 990);
        break;
      case "success":
        tone(659, 0, 0.16, "sine", 0.14);
        tone(880, 0.08, 0.18, "sine", 0.12);
        tone(1319, 0.16, 0.28, "sine", 0.1);
        break;
      case "check":
        tone(1046, 0, 0.08, "triangle", 0.12);
        tone(1568, 0.05, 0.12, "triangle", 0.09);
        break;
      case "uncheck":
        tone(700, 0, 0.08, "triangle", 0.09, 500);
        break;
      case "pop":
        tone(300, 0, 0.08, "sine", 0.18, 900);
        break;
      case "whoosh":
        noise(0, 0.35, 0.07, 300, 2500);
        break;
      case "error":
        tone(220, 0, 0.14, "square", 0.05);
        tone(180, 0.12, 0.18, "square", 0.05);
        break;
    }
  } catch {
    // áudio indisponível: segue em silêncio
  }
}
