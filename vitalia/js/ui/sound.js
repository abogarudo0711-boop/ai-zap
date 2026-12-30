/**
 * sound.js
 * Web Audio API による外部ファイル不要のTCGサウンドエフェクトエンジン
 */

let audioCtx = null;
let enabled = true;

export function setSoundEnabled(flag) {
  enabled = !!flag;
}

function getCtx() {
  if (!enabled) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, type = 'sine', volume = 0.14, delay = 0, endFreq = null) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const SFX = {
  tap() {
    playTone(540, 0.06, 'triangle', 0.09, 0, 720);
  },
  flip() {
    playTone(320, 0.09, 'sine', 0.11, 0, 880);
  },
  ripPack() {
    const ctx = getCtx();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(4200, ctx.currentTime + 0.26);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    playTone(523, 0.22, 'triangle', 0.12, 0.12, 1046);
  },
  rareReveal(rank = 4) {
    const notes = rank >= 6
      ? [523, 659, 784, 1046, 1318, 1568]
      : rank >= 5
        ? [523, 659, 784, 1046, 1318]
        : [523, 659, 784, 1046];
    notes.forEach((f, idx) => {
      playTone(f, 0.34, 'triangle', 0.13, idx * 0.075);
      playTone(f * 2, 0.22, 'sine', 0.05, idx * 0.075 + 0.02);
    });
  },
  energy() {
    playTone(440, 0.12, 'sine', 0.12, 0, 880);
    playTone(660, 0.14, 'triangle', 0.10, 0.06, 1100);
  },
  attack() {
    playTone(190, 0.18, 'sawtooth', 0.16, 0, 52);
    playTone(110, 0.22, 'square', 0.11, 0.03, 38);
  },
  heal() {
    [523, 659, 784].forEach((f, i) => playTone(f, 0.2, 'sine', 0.11, i * 0.06));
  },
  evolve() {
    [392, 523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.24, 'triangle', 0.12, i * 0.055));
  },
  zone() {
    playTone(220, 0.45, 'sawtooth', 0.12, 0, 880);
    [523, 659, 784, 1046, 1318].forEach((f, i) => playTone(f, 0.38, 'triangle', 0.14, 0.1 + i * 0.06));
  },
  cheat() {
    playTone(280, 0.24, 'sawtooth', 0.13, 0, 140);
    playTone(415, 0.26, 'triangle', 0.12, 0.07, 622);
    playTone(311, 0.32, 'sawtooth', 0.10, 0.14, 185);
  },
  spell() {
    [440, 554, 659, 880].forEach((f, i) => playTone(f, 0.18, 'triangle', 0.10, i * 0.045));
  },
  battleStart() {
    [392, 523, 659, 784].forEach((f, i) => playTone(f, 0.22, 'triangle', 0.13, i * 0.06));
  },
  coinToss() {
    // 金属コインを弾く澄んだ「キーン！」＋空中回転の軽快なキラめき
    playTone(2180, 0.28, 'sine', 0.13, 0, 2640);
    playTone(3280, 0.18, 'triangle', 0.07, 0.02, 2900);
    [0.14, 0.28, 0.42, 0.56, 0.70].forEach((t, i) => {
      playTone(1450 + i * 110, 0.055, 'sine', 0.05, t, 1750 + i * 90);
    });
  },
  coinLand(isHeads = true) {
    if (isHeads) {
      playTone(880, 0.16, 'triangle', 0.13, 0, 1046);
      playTone(1318, 0.28, 'triangle', 0.14, 0.06, 1568);
      playTone(2093, 0.22, 'sine', 0.07, 0.1);
    } else {
      playTone(440, 0.16, 'triangle', 0.13, 0, 330);
      playTone(294, 0.28, 'sine', 0.12, 0.07, 220);
    }
  },
  ko() {
    playTone(240, 0.28, 'sawtooth', 0.15, 0, 75);
    [587, 784, 1046].forEach((f, i) => playTone(f, 0.24, 'triangle', 0.12, 0.12 + i * 0.06));
  },
  victory() {
    const seq = [523, 659, 784, 1046, 784, 1046];
    const times = [0, 0.1, 0.2, 0.32, 0.48, 0.58];
    seq.forEach((f, i) => playTone(f, 0.3, 'triangle', 0.14, times[i]));
  },
  defeat() {
    [392, 349, 311, 261].forEach((f, i) => playTone(f, 0.28, 'sine', 0.11, i * 0.14));
  }
};
