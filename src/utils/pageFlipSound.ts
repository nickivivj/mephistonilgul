/**
 * Synthesizes a subtle, organic paper page-turn rustle via Web Audio API
 * (short filtered white noise sweeping through a warm bandpass filter — zero external audio files).
 */

let sharedAudioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;
let lastFlipTimestamp = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
    cachedNoiseBuffer = null;
  }
  return sharedAudioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const duration = 0.28;
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Slightly smoothed pink-ish white noise for softer cream-paper timbre
  let prev = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    prev = prev * 0.35 + white * 0.65;
    data[i] = prev;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

export function playPaperFlipSfx(volume = 0.45): void {
  const clampedVol = Math.max(0, Math.min(1, volume));
  if (clampedVol <= 0.005) return;

  // Gentle 110ms cooldown so rapid slider scrubbing sounds like a smooth riffle
  const nowMs = performance.now();
  if (nowMs - lastFlipTimestamp < 110) return;
  lastFlipTimestamp = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const t0 = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);

  // Bandpass sweep simulating paper lifting, arcing through air, and settling
  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.Q.setValueAtTime(1.35, t0);
  bandpass.frequency.setValueAtTime(950, t0);
  bandpass.frequency.exponentialRampToValueAtTime(2350, t0 + 0.075);
  bandpass.frequency.exponentialRampToValueAtTime(780, t0 + 0.24);

  // Warm lowpass ceiling so there is zero harsh high-frequency hiss
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(3400, t0);

  // Soft paper brush envelope
  const gain = ctx.createGain();
  const peak = clampedVol * 0.22;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.04);
  gain.gain.exponentialRampToValueAtTime(peak * 0.45, t0 + 0.13);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);

  source.connect(bandpass);
  bandpass.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(ctx.destination);

  source.start(t0);
  source.stop(t0 + 0.27);
}

/**
 * Subtle Victorian wooden latch + soft brass shop-door chime when clicking "Mở cửa"
 */
export function playDoorEnterSfx(volume = 0.4): void {
  const clampedVol = Math.max(0, Math.min(1, volume));
  if (clampedVol <= 0.005) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const t0 = ctx.currentTime;

  // 1. Soft wooden latch click (low-mid filtered noise burst ~60ms)
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = getNoiseBuffer(ctx);
  const latchFilter = ctx.createBiquadFilter();
  latchFilter.type = 'bandpass';
  latchFilter.frequency.setValueAtTime(520, t0);
  latchFilter.Q.setValueAtTime(2.2, t0);
  const latchGain = ctx.createGain();
  latchGain.gain.setValueAtTime(0.0001, t0);
  latchGain.gain.exponentialRampToValueAtTime(clampedVol * 0.16, t0 + 0.012);
  latchGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);

  noiseSrc.connect(latchFilter);
  latchFilter.connect(latchGain);
  latchGain.connect(ctx.destination);
  noiseSrc.start(t0);
  noiseSrc.stop(t0 + 0.085);

  // 2. Gentle warm brass door-bell chime (two soft harmonic sines)
  const chimeFreqs = [659.25, 987.77]; // E5 + B5 soft fifth
  chimeFreqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const start = t0 + 0.06 + idx * 0.09;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(
      clampedVol * (idx === 0 ? 0.075 : 0.055),
      start + 0.025
    );
    g.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 1.2);
  });
}
