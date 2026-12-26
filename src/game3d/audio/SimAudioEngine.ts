const STARTUP_ENGINE_MP3 =
  '/assets/aistudio/freesound_community-start-up-engine-crf1000-africa-twin-2-40419_918ad3ff.mp3';
const MOTORBIKE_ROAR_MP3 =
  '/assets/aistudio/floraphonic-motorbike-pass-by-1-187903_52faa426.mp3';

/**
 * Real-recorded + procedural hybrid motorcycle audio engine:
 * - Decodes uploaded CRF1000 Africa Twin startup & idle MP3 + motorbike roar/pass-by MP3
 * - Crossfades real idle & throttle roar loops with RPM-scaled playbackRate
 * - Falls back cleanly to a warm low-pass Web Audio purr while buffers decode
 * - Provides horn, impact bump, cash chime, rain ambience, and NPC pass-by swoosh
 */
export class SimAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Real MP3 buffers & looping sources
  private startupBuffer: AudioBuffer | null = null;
  private roarBuffer: AudioBuffer | null = null;
  private idleSource: AudioBufferSourceNode | null = null;
  private idleGain: GainNode | null = null;
  private roarSource: AudioBufferSourceNode | null = null;
  private roarGain: GainNode | null = null;
  private loadingStarted = false;
  private pendingStartupPlay = false;
  private lastPassByAt = 0;

  // Instant synthetic backup while MP3s finish decoding
  private synthOsc: OscillatorNode | null = null;
  private synthGain: GainNode | null = null;
  private synthFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private muted = false;

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 1, this.ctx.currentTime, 0.05);
    }
    if (this.rainGain && this.ctx && mute) {
      this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.setupSynthFallback();
      this.setupRainAmbience();
      void this.loadAudioBuffers();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private async loadAudioBuffers(): Promise<void> {
    if (this.loadingStarted || !this.ctx) return;
    this.loadingStarted = true;
    try {
      const [startResp, roarResp] = await Promise.all([
        fetch(STARTUP_ENGINE_MP3),
        fetch(MOTORBIKE_ROAR_MP3),
      ]);
      if (!this.ctx) return;
      if (startResp.ok) {
        const arr = await startResp.arrayBuffer();
        if (this.ctx) {
          this.startupBuffer = await this.ctx.decodeAudioData(arr);
          this.startIdleLoop();
          if (this.pendingStartupPlay) {
            this.pendingStartupPlay = false;
            this.playEngineStartup();
          }
        }
      }
      if (roarResp.ok && this.ctx) {
        const arr = await roarResp.arrayBuffer();
        if (this.ctx) {
          this.roarBuffer = await this.ctx.decodeAudioData(arr);
          this.startRoarLoop();
        }
      }
    } catch {
      // Fallback synth continues seamlessly if audio fetch/decode fails offline
    }
  }

  private startIdleLoop(): void {
    if (!this.ctx || !this.masterGain || !this.startupBuffer || this.idleSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.startupBuffer;
    src.loop = true;
    const dur = this.startupBuffer.duration;
    // Steady motorcycle idle segment sits in the back half of the startup clip
    if (dur > 9) {
      src.loopStart = 5.2;
      src.loopEnd = Math.min(dur - 0.4, 10.6);
    }
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(0, dur > 9 ? 5.2 : 0);

    this.idleSource = src;
    this.idleGain = gain;
  }

  private startRoarLoop(): void {
    if (!this.ctx || !this.masterGain || !this.roarBuffer || this.roarSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.roarBuffer;
    src.loop = true;
    const dur = this.roarBuffer.duration;
    if (dur > 10) {
      src.loopStart = 2.8;
      src.loopEnd = Math.min(dur - 0.5, 11.2);
    }
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(0, dur > 10 ? 2.8 : 0);

    this.roarSource = src;
    this.roarGain = gain;
  }

  public playEngineStartup(): void {
    this.unlock();
    if (this.muted) return;
    if (!this.ctx || !this.masterGain) return;
    if (!this.startupBuffer) {
      this.pendingStartupPlay = true;
      return;
    }
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.startupBuffer;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.setValueAtTime(0.26, now + 3.4);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 4.8);
      src.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, 0, Math.min(5.0, this.startupBuffer.duration));
    } catch {
      // ignore
    }
  }

  public playNpcPassBy(proximity01: number): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.roarBuffer) return;
    const nowMs = performance.now();
    if (nowMs - this.lastPassByAt < 4500) return;
    this.lastPassByAt = nowMs;

    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.roarBuffer;
      src.playbackRate.value = 1.05 + proximity01 * 0.2;
      const gain = this.ctx.createGain();
      const peak = 0.06 + proximity01 * 0.14;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
      src.connect(gain);
      gain.connect(this.masterGain);
      const startOffset = Math.min(3.0, Math.max(0, this.roarBuffer.duration - 2.2));
      src.start(now, startOffset, 1.9);
    } catch {
      // ignore
    }
  }

  private setupSynthFallback(): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 210;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start();

    this.synthOsc = osc;
    this.synthFilter = filter;
    this.synthGain = gain;
  }

  private setupRainAmbience(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    this.rainGain = gain;
  }

  public updateLoop(
    speedKmh: number,
    throttle01: number,
    rainLevel: number,
    isActive: boolean
  ): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.muted || !isActive) {
      this.idleGain?.gain.setTargetAtTime(0, t, 0.08);
      this.roarGain?.gain.setTargetAtTime(0, t, 0.08);
      this.synthGain?.gain.setTargetAtTime(0, t, 0.08);
      this.rainGain?.gain.setTargetAtTime(0, t, 0.1);
      return;
    }

    const speed01 = Math.min(1, speedKmh / 95);
    const hasRealIdle = Boolean(this.idleSource && this.idleGain);
    const hasRealRoar = Boolean(this.roarSource && this.roarGain);

    if (hasRealIdle && this.idleSource && this.idleGain) {
      const idleRate = 0.9 + speed01 * 0.65 + throttle01 * 0.18;
      const idleVol = 0.16 * (1 - speed01 * 0.45) + throttle01 * 0.04;
      this.idleSource.playbackRate.setTargetAtTime(idleRate, t, 0.07);
      this.idleGain.gain.setTargetAtTime(idleVol, t, 0.08);
    }

    if (hasRealRoar && this.roarSource && this.roarGain) {
      const roarRate = 0.85 + speed01 * 0.62 + throttle01 * 0.15;
      const roarDrive = Math.max(speed01 * 0.85, throttle01 * 0.65);
      const roarVol = Math.min(0.24, Math.max(0, (roarDrive - 0.12) * 0.28));
      this.roarSource.playbackRate.setTargetAtTime(roarRate, t, 0.08);
      this.roarGain.gain.setTargetAtTime(roarVol, t, 0.09);
    }

    if (this.synthOsc && this.synthFilter && this.synthGain) {
      if (hasRealIdle) {
        // Subtle sub-bass reinforcement under real MP3 engine sample
        const subFreq = 46 + speedKmh * 0.95 + throttle01 * 18;
        this.synthOsc.frequency.setTargetAtTime(subFreq, t, 0.06);
        this.synthFilter.frequency.setTargetAtTime(125, t, 0.06);
        this.synthGain.gain.setTargetAtTime(0.014, t, 0.08);
      } else {
        const rpmFreq = 52 + speedKmh * 1.45 + throttle01 * 28;
        const vol = 0.025 + Math.min(0.055, speed01 * 0.035 + throttle01 * 0.02);
        this.synthOsc.frequency.setTargetAtTime(rpmFreq, t, 0.06);
        this.synthFilter.frequency.setTargetAtTime(180 + speedKmh * 5.2, t, 0.06);
        this.synthGain.gain.setTargetAtTime(vol, t, 0.08);
      }
    }

    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(rainLevel * 0.045, t, 0.2);
    }
  }

  public playHorn(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (const offset of [0, 0.14]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(490, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.11, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    }
  }

  public playCrash(intensity01: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    gain.gain.setValueAtTime(0.08 + intensity01 * 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playCashChime(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.09, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.24);
    });
  }

  public dispose(): void {
    try {
      this.idleSource?.stop();
      this.roarSource?.stop();
      this.synthOsc?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.masterGain = null;
    this.idleSource = null;
    this.idleGain = null;
    this.roarSource = null;
    this.roarGain = null;
    this.synthOsc = null;
    this.synthGain = null;
    this.rainGain = null;
  }
}

