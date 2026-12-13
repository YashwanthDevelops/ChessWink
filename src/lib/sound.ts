/**
 * Procedural Web Audio API Tactile Chess Sound Engine
 * Zero external MP3 dependencies · <2ms trigger latency · Offline ready
 */

import { triggerHaptic } from "./native";

export type ChessSoundEffect =
  | "move"
  | "capture"
  | "castle"
  | "check"
  | "brilliant"
  | "best"
  | "blunder"
  | "click"
  | "lowTime"
  | "victory";

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private moveSounds = true;
  private captureSounds = true;
  public configure(s: {
    soundEnabled: boolean;
    moveSounds: boolean;
    captureSounds: boolean;
  }) {
    this.muted = !s.soundEnabled;
    this.moveSounds = s.moveSounds;
    this.captureSounds = s.captureSounds;
  }
  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private woodTap(
    ctx: AudioContext,
    startTime: number,
    baseFreq = 195,
    gainPeak = 0.24,
    duration = 0.065,
  ) {
    // Warm wooden body
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(baseFreq * 1.45, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      baseFreq * 0.65,
      startTime + duration,
    );

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);

    // Crisp transient click (filtered noise)
    const bufferSize = Math.floor(ctx.sampleRate * 0.018);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(baseFreq * 6.5, startTime);
    filter.Q.setValueAtTime(1.8, startTime);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(gainPeak * 0.72, startTime);
    nGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.018);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(startTime);
  }

  private tone(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    gainPeak = 0.14,
    type: OscillatorType = "sine",
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public play(effect: ChessSoundEffect) {
    if (effect === "move" || effect === "castle") triggerHaptic("move");
    else if (effect === "capture") triggerHaptic("capture");
    else if (effect === "check") triggerHaptic("check");
    else if (effect === "brilliant" || effect === "best" || effect === "victory")
      triggerHaptic("success");
    else if (effect === "blunder" || effect === "lowTime")
      triggerHaptic("warning");

    if ((effect === "move" || effect === "castle") && !this.moveSounds) return;
    if (effect === "capture" && !this.captureSounds) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (effect) {
      case "move":
        this.woodTap(ctx, now, 210, 0.22, 0.06);
        break;

      case "capture":
        this.woodTap(ctx, now, 150, 0.3, 0.085);
        this.woodTap(ctx, now + 0.018, 280, 0.18, 0.045);
        break;

      case "castle":
        this.woodTap(ctx, now, 200, 0.2, 0.055);
        this.woodTap(ctx, now + 0.08, 235, 0.22, 0.06);
        break;

      case "check":
        this.woodTap(ctx, now, 185, 0.22, 0.06);
        this.tone(ctx, now + 0.02, 880, 0.19, 0.11, "triangle");
        this.tone(ctx, now + 0.02, 1320, 0.14, 0.06, "sine");
        break;

      case "brilliant":
        this.woodTap(ctx, now, 215, 0.2, 0.055);
        this.tone(ctx, now + 0.03, 587.33, 0.22, 0.1, "sine"); // D5
        this.tone(ctx, now + 0.095, 880.0, 0.26, 0.11, "sine"); // A5
        this.tone(ctx, now + 0.16, 1174.66, 0.34, 0.12, "triangle"); // D6
        break;

      case "best":
        this.woodTap(ctx, now, 215, 0.2, 0.055);
        this.tone(ctx, now + 0.04, 659.25, 0.16, 0.08, "sine"); // E5
        this.tone(ctx, now + 0.1, 783.99, 0.22, 0.09, "sine"); // G5
        break;

      case "blunder":
        this.woodTap(ctx, now, 135, 0.24, 0.075);
        this.tone(ctx, now + 0.03, 210, 0.18, 0.1, "triangle");
        this.tone(ctx, now + 0.11, 155, 0.24, 0.11, "triangle");
        break;

      case "click":
        this.woodTap(ctx, now, 420, 0.085, 0.022);
        break;

      case "lowTime":
        this.tone(ctx, now, 960, 0.075, 0.09, "sine");
        break;

      case "victory":
        this.tone(ctx, now, 523.25, 0.22, 0.1, "triangle"); // C5
        this.tone(ctx, now + 0.09, 659.25, 0.24, 0.1, "triangle"); // E5
        this.tone(ctx, now + 0.18, 783.99, 0.28, 0.11, "triangle"); // G5
        this.tone(ctx, now + 0.28, 1046.5, 0.45, 0.12, "sine"); // C6
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
