/**
 * Lightweight procedural Web Audio engine for the open-world city game.
 * Zero horror drones — clean vehicle engine, horn, police siren, rain ambience,
 * footsteps, cash chimes, collision thuds, and mission fanfare.
 */
export class OpenWorldAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private rainNoise: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private volume = 0.72;
  private muted = false;
  private unlocked = false;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Engine hum loop (quiet by default until driving)
      const engOsc = ctx.createOscillator();
      engOsc.type = 'sawtooth';
      engOsc.frequency.value = 58;
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 210;
      const engGain = ctx.createGain();
      engGain.gain.value = 0;
      engOsc.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(master);
      engOsc.start();
      this.engineOsc = engOsc;
      this.engineGain = engGain;

      // Police siren loop (two-tone wail modulated dynamically in update)
      const sirOsc = ctx.createOscillator();
      sirOsc.type = 'triangle';
      sirOsc.frequency.value = 660;
      const sirGain = ctx.createGain();
      sirGain.gain.value = 0;
      sirOsc.connect(sirGain);
      sirGain.connect(master);
      sirOsc.start();
      this.sirenOsc = sirOsc;
      this.sirenGain = sirGain;

      // Soft rain white noise filtered down
      const sampleRate = ctx.sampleRate;
      const buf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1100;
      rainFilter.Q.value = 0.5;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      noise.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      noise.start();
      this.rainNoise = noise;
      this.rainGain = rainGain;

      this.unlocked = true;
    } catch {
      // Audio unavailable in restricted sandbox
    }
  }

  public setVolume(volume: number, muted = false): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public updateContinuous(params: {
    driving: boolean;
    speedRatio: number;
    sirenIntensity: number; // 0..1 based on wanted & police distance
    rainIntensity: number; // 0..1
    elapsedSec: number;
    paused: boolean;
  }): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.sirenGain || !this.sirenOsc || !this.rainGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (params.paused) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      this.rainGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const engVol = params.driving ? 0.065 + Math.min(1, params.speedRatio) * 0.075 : 0;
    const engFreq = 54 + Math.min(1.4, params.speedRatio) * 95;
    this.engineGain.gain.setTargetAtTime(engVol, now, 0.06);
    this.engineOsc.frequency.setTargetAtTime(engFreq, now, 0.06);

    const sirVol = Math.max(0, Math.min(1, params.sirenIntensity)) * 0.075;
    const sirFreq = 620 + Math.sin(params.elapsedSec * 5.2) * 190;
    this.sirenGain.gain.setTargetAtTime(sirVol, now, 0.08);
    this.sirenOsc.frequency.setTargetAtTime(sirFreq, now, 0.05);

    const rVol = Math.max(0, Math.min(1, params.rainIntensity)) * 0.06;
    this.rainGain.gain.setTargetAtTime(rVol, now, 0.2);
  }

  public playHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const freq of [392, 494]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 1200;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
      gain.gain.setValueAtTime(0.08, now + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.32);
    }
  }

  public playCashChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [659.25, 880, 1174.66];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.001, now + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.11, now + i * 0.06 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.34);
    });
  }

  public playMissionComplete(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.001, now + i * 0.09);
      gain.gain.linearRampToValueAtTime(0.14, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.48);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.5);
    });
  }

  public playCollision(intensity = 0.6): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    const v = Math.min(0.2, 0.06 + intensity * 0.14);
    gain.gain.setValueAtTime(v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.11);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  private radioGain: GainNode | null = null;
  private radioStation: 'OFF' | 'City FM' | 'Sunset Vibe' | 'Night Drive' = 'OFF';
  private radioStep = 0;
  private radioAccum = 0;

  public setRadioStation(station: 'OFF' | 'City FM' | 'Sunset Vibe' | 'Night Drive'): void {
    this.radioStation = station;
    this.radioStep = 0;
    this.radioAccum = 0;
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(station === 'OFF' ? 0 : 0.045, this.ctx.currentTime, 0.12);
    }
  }

  public tickRadio(dt: number, paused: boolean): void {
    if (paused || this.muted || this.radioStation === 'OFF' || !this.ctx || !this.masterGain) return;
    if (!this.radioGain) {
      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.value = 0.045;
      this.radioGain.connect(this.masterGain);
    }
    const interval = this.radioStation === 'City FM' ? 0.55 : this.radioStation === 'Sunset Vibe' ? 0.9 : 0.42;
    this.radioAccum += dt;
    if (this.radioAccum < interval) return;
    this.radioAccum -= interval;

    const now = this.ctx.currentTime;
    const banks: Record<string, number[]> = {
      'City FM': [220, 261.63, 329.63, 392, 329.63, 293.66, 261.63, 246.94],
      'Sunset Vibe': [174.61, 220, 261.63, 329.63, 196, 246.94, 293.66, 261.63],
      'Night Drive': [146.83, 174.61, 220, 261.63, 164.81, 220, 246.94, 293.66],
    };
    const seq = banks[this.radioStation] ?? banks['City FM'];
    const freq = seq[this.radioStep % seq.length];
    this.radioStep += 1;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = this.radioStation === 'Sunset Vibe' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + interval * 0.92);
    osc.connect(g);
    g.connect(this.radioGain);
    osc.start(now);
    osc.stop(now + interval * 0.96);
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.sirenOsc?.stop();
      this.rainNoise?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.radioGain = null;
    this.unlocked = false;
  }
}
