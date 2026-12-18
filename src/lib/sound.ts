/**
 * Procedural Web Audio API Tactile Chess Sound Engine
 * Zero external MP3 dependencies · <2ms trigger latency · Offline ready
 */

import { triggerHaptic } from "./native";
import type { EmoteId } from "./emotes";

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
  private hapticsEnabled = true;
  public configure(s: {
    soundEnabled: boolean;
    moveSounds: boolean;
    captureSounds: boolean;
    hapticsEnabled?: boolean;
  }) {
    this.muted = !s.soundEnabled;
    this.moveSounds = s.moveSounds;
    this.captureSounds = s.captureSounds;
    if (typeof s.hapticsEnabled === "boolean") {
      this.hapticsEnabled = s.hapticsEnabled;
    }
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
    const canHaptic = this.hapticsEnabled && !this.muted;
    if (canHaptic) {
      if ((effect === "move" || effect === "castle") && this.moveSounds)
        triggerHaptic("move");
      else if (effect === "capture" && this.captureSounds)
        triggerHaptic("capture");
      else if (effect === "check") triggerHaptic("check");
      else if (effect === "brilliant" || effect === "best" || effect === "victory")
        triggerHaptic("success");
      else if (effect === "blunder" || effect === "lowTime")
        triggerHaptic("warning");
    }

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

  private glide(
    ctx: AudioContext,
    startTime: number,
    fromFreq: number,
    toFreq: number,
    duration: number,
    gainPeak = 0.11,
    type: OscillatorType = "sine",
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, toFreq),
      startTime + duration,
    );

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noisePuff(
    ctx: AudioContext,
    startTime: number,
    duration = 0.16,
    gainPeak = 0.08,
    centerFreq = 1800,
  ) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(centerFreq, startTime);
    filter.Q.setValueAtTime(1.1, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
  }

  /** Expressive short Web Audio synth cues for Clash Royale-style emotes */
  public playEmote(kind: EmoteId | "taunt", haptic = true) {
    if (haptic && this.hapticsEnabled && !this.muted) {
      if (kind === "angry" || kind === "wow") triggerHaptic("capture");
      else if (kind === "crown" || kind === "thumbsup")
        triggerHaptic("success");
      else triggerHaptic("move");
    }

    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (kind) {
      case "laugh":
        // Bouncy "he-he-he-haw" staccato chuckle
        this.glide(ctx, now, 420, 560, 0.095, 0.11, "triangle");
        this.glide(ctx, now + 0.11, 460, 620, 0.095, 0.11, "triangle");
        this.glide(ctx, now + 0.22, 500, 670, 0.095, 0.12, "triangle");
        this.glide(ctx, now + 0.34, 440, 250, 0.22, 0.13, "triangle");
        break;
      case "thumbsup":
        this.glide(ctx, now, 340, 520, 0.06, 0.09, "sine");
        this.tone(ctx, now + 0.06, 659.25, 0.14, 0.09, "triangle");
        this.tone(ctx, now + 0.13, 1046.5, 0.22, 0.1, "sine");
        break;
      case "cry":
        this.glide(ctx, now, 520, 390, 0.18, 0.09, "sine");
        this.glide(ctx, now + 0.19, 440, 310, 0.18, 0.09, "sine");
        this.glide(ctx, now + 0.38, 350, 220, 0.28, 0.1, "triangle");
        break;
      case "angry":
        this.glide(ctx, now, 185, 118, 0.24, 0.075, "sawtooth");
        this.glide(ctx, now + 0.06, 150, 96, 0.22, 0.075, "triangle");
        this.noisePuff(ctx, now + 0.05, 0.18, 0.065, 2200);
        break;
      case "wow":
        this.glide(ctx, now, 280, 860, 0.18, 0.11, "sine");
        this.tone(ctx, now + 0.17, 1174.66, 0.16, 0.07, "triangle");
        break;
      case "sweat":
        this.glide(ctx, now, 660, 410, 0.11, 0.085, "sine");
        this.glide(ctx, now + 0.1, 410, 590, 0.14, 0.08, "sine");
        break;
      case "think":
        this.tone(ctx, now, 392, 0.12, 0.08, "triangle");
        this.tone(ctx, now + 0.13, 493.88, 0.12, 0.08, "triangle");
        this.glide(ctx, now + 0.26, 523.25, 622.25, 0.18, 0.085, "sine");
        break;
      case "crown":
        this.tone(ctx, now, 523.25, 0.16, 0.09, "triangle");
        this.tone(ctx, now + 0.07, 659.25, 0.16, 0.09, "triangle");
        this.tone(ctx, now + 0.14, 783.99, 0.2, 0.1, "triangle");
        this.tone(ctx, now + 0.22, 1046.5, 0.34, 0.11, "sine");
        break;
      case "taunt":
        this.glide(ctx, now, 420, 680, 0.085, 0.085, "sine");
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
