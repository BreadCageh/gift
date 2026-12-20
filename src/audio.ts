let context: AudioContext | undefined;
let gain: GainNode;
let enabled = true;

export function audio(on = true) {
  enabled = on;
  try {
    if (!context && on) {
      context = new AudioContext();
      gain = context.createGain();
      gain.connect(context.destination);
    }
    if (!context) return;
    if (on) void context.resume().catch(() => {});
    gain.gain.setTargetAtTime(on ? 0.55 : 0, context.currentTime, 0.015);
  } catch {
    /* Silent devices still get the visual sequence. */
  }
}

export function bell(
  frequency: number,
  duration = 0.55,
  delay = 0,
  amplitude = 0.14,
  to = frequency,
) {
  if (!context || !enabled) return;
  const t = context.currentTime + delay,
    osc = context.createOscillator(),
    envelope = context.createGain();
  osc.frequency.setValueAtTime(frequency, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  envelope.gain.setValueAtTime(0.0001, t);
  envelope.gain.exponentialRampToValueAtTime(amplitude, t + 0.018);
  envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(envelope);
  envelope.connect(gain);
  osc.start(t);
  osc.stop(t + duration + 0.01);
}

export function buildup() {
  bell(68, 2.1, 0, 0.3, 310);
  for (let i = 0; i < 13; i++)
    bell(
      245 * 2 ** (i / 6),
      0.42,
      2 * (1 - (1 - i / 13) ** 1.5),
      0.055 + i * 0.005,
    );
}

export function flourish() {
  bell(190, 1.1, 0, 0.43, 35);
  [523, 659, 784, 1047, 1319, 1568, 2093].forEach((hz, i) => {
    bell(hz, 1.9, i * 0.115, 0.15 - i * 0.012);
    bell(hz * 1.004, 1.4, i * 0.115, 0.055);
  });
}
