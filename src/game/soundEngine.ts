import { WeaponId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.5;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public playShot(weapon: WeaponId, volumeScale = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (weapon === 'knife') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(600, now + 0.12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18 * volumeScale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.15);
      return;
    }

    // Gunfire noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = weapon === 'm4a1s' ? 'lowpass' : 'bandpass';

    const gain = ctx.createGain();
    const punchOsc = ctx.createOscillator();
    const punchGain = ctx.createGain();

    if (weapon === 'ak47') {
      filter.frequency.setValueAtTime(1450, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.16);
      filter.Q.value = 0.9;
      gain.gain.setValueAtTime(0.38 * volumeScale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      punchOsc.frequency.setValueAtTime(150, now);
      punchOsc.frequency.exponentialRampToValueAtTime(45, now + 0.09);
      punchGain.gain.setValueAtTime(0.32 * volumeScale, now);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    } else if (weapon === 'm4a1s') {
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.09);
      gain.gain.setValueAtTime(0.22 * volumeScale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      punchOsc.frequency.setValueAtTime(190, now);
      punchOsc.frequency.exponentialRampToValueAtTime(65, now + 0.06);
      punchGain.gain.setValueAtTime(0.18 * volumeScale, now);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    } else if (weapon === 'awp') {
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.42);
      filter.Q.value = 0.6;
      gain.gain.setValueAtTime(0.55 * volumeScale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      punchOsc.frequency.setValueAtTime(125, now);
      punchOsc.frequency.exponentialRampToValueAtTime(28, now + 0.22);
      punchGain.gain.setValueAtTime(0.45 * volumeScale, now);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else {
      // deagle
      filter.frequency.setValueAtTime(1700, now);
      filter.frequency.exponentialRampToValueAtTime(340, now + 0.2);
      gain.gain.setValueAtTime(0.36 * volumeScale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      punchOsc.frequency.setValueAtTime(175, now);
      punchOsc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
      punchGain.gain.setValueAtTime(0.3 * volumeScale, now);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    }

    noise.connect(filter).connect(gain).connect(ctx.destination);
    punchOsc.connect(punchGain).connect(ctx.destination);

    noise.start(now);
    noise.stop(now + 0.5);
    punchOsc.start(now);
    punchOsc.stop(now + 0.26);
  }

  public playHit(headshot: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = headshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 1950 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 1150 : 280, now + (headshot ? 0.11 : 0.05));
    gain.gain.setValueAtTime(headshot ? 0.28 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (headshot ? 0.12 : 0.06));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.35].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 340 : 520, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 220 : 680, now + offset + 0.05);
      gain.gain.setValueAtTime(0.08, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  public playFootstep() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.08);
  }

  public playBombBeep(pitch = 2200) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playExplosion() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + 1.1);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 1.25);
  }

  public playRoundEnd(win: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = win ? [440, 554.37, 659.25] : [330, 293.66, 220];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.14, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.36);
    });
  }
}

export const soundEngine = new SoundEngine();
