import { AmbientConfig, NoteKey, PadPreset, PadVoicing } from '../types/show';

const KEY_TO_MIDI: Record<NoteKey, number> = {
  C: 48,
  'C#': 49,
  D: 50,
  'D#': 51,
  E: 52,
  F: 53,
  'F#': 54,
  G: 55,
  'G#': 56,
  A: 57,
  'A#': 58,
  B: 59,
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function getVoicingIntervals(voicing: PadVoicing): number[] {
  switch (voicing) {
    case 'major':
      return [-12, 0, 4, 7, 12];
    case 'minor':
      return [-12, 0, 3, 7, 12];
    case 'neutral':
    default:
      return [-12, 0, 7, 12];
  }
}

interface ActiveVoice {
  voiceGain: GainNode;
  filter: BiquadFilterNode;
  oscillators: OscillatorNode[];
  lfo?: OscillatorNode;
}

export class AmbientPadEngine {
  private ctx: AudioContext;
  private outputNode: AudioNode;
  private dryGain: GainNode;
  private wetGain: GainNode;
  private convolver: ConvolverNode;
  private currentVoice: ActiveVoice | null = null;
  private config: AmbientConfig;

  constructor(ctx: AudioContext, destination: AudioNode, initialConfig: AmbientConfig) {
    this.ctx = ctx;
    this.outputNode = destination;
    this.config = { ...initialConfig };

    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this.createStereoReverbIR(3.4, 2.2);

    this.dryGain.connect(this.outputNode);
    this.convolver.connect(this.wetGain);
    this.wetGain.connect(this.outputNode);

    this.applyReverbMix(this.config.reverb);
  }

  private createStereoReverbIR(durationSec: number, decay: number): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return impulse;
  }

  private brightnessToHz(brightness: number): number {
    // 0 -> 260Hz, 1 -> 5200Hz exponential
    const clamped = Math.max(0, Math.min(1, brightness));
    return 260 * Math.pow(20, clamped);
  }

  private applyReverbMix(reverb: number): void {
    const now = this.ctx.currentTime;
    const wet = Math.max(0, Math.min(1, reverb)) * 0.85;
    const dry = 1 - wet * 0.45;
    this.dryGain.gain.setTargetAtTime(dry, now, 0.05);
    this.wetGain.gain.setTargetAtTime(wet, now, 0.05);
  }

  private spawnVoice(
    key: NoteKey,
    voicing: PadVoicing,
    preset: PadPreset,
    octaveShift: -1 | 0 | 1,
    brightness: number,
    fadeInSec: number,
  ): ActiveVoice {
    const now = this.ctx.currentTime;
    const rootMidi = KEY_TO_MIDI[key] + octaveShift * 12;
    const intervals = getVoicingIntervals(voicing);

    const voiceGain = this.ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(0.38, now + Math.max(0.25, fadeInSec));

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(preset === 'dark-strings' ? 1.8 : 0.9, now);
    const cutoff = this.brightnessToHz(brightness);
    filter.frequency.setValueAtTime(cutoff, now);

    // Subtle LFO movement on filter for organic breathing pad
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(preset === 'shimmer' ? 0.22 : 0.14, now);
    lfoGain.gain.setValueAtTime(cutoff * 0.14, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    const oscillators: OscillatorNode[] = [];

    intervals.forEach((semi, idx) => {
      const freq = midiToFreq(rootMidi + semi);
      const isOctaveOrShimmer = preset === 'shimmer' && idx >= 2;

      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();

      // Preset wave shapes & detune spreads
      if (preset === 'warm-analog') {
        oscA.type = 'sawtooth';
        oscB.type = 'triangle';
        oscA.detune.setValueAtTime(-7, now);
        oscB.detune.setValueAtTime(7, now);
      } else if (preset === 'shimmer') {
        oscA.type = 'triangle';
        oscB.type = 'sine';
        oscA.detune.setValueAtTime(-5, now);
        oscB.detune.setValueAtTime(5, now);
      } else if (preset === 'dark-strings') {
        oscA.type = 'sawtooth';
        oscB.type = 'sawtooth';
        oscA.detune.setValueAtTime(-11, now);
        oscB.detune.setValueAtTime(11, now);
      } else {
        // cathedral-organ
        oscA.type = 'sine';
        oscB.type = 'triangle';
        oscA.detune.setValueAtTime(-2, now);
        oscB.detune.setValueAtTime(2, now);
      }

      oscA.frequency.setValueAtTime(freq, now);
      oscB.frequency.setValueAtTime(isOctaveOrShimmer ? freq * 2 : freq, now);

      const weight = idx === 0 ? 0.26 : idx === 1 ? 0.34 : 0.2;
      noteGain.gain.setValueAtTime(weight, now);

      oscA.connect(noteGain);
      oscB.connect(noteGain);
      noteGain.connect(filter);

      oscA.start(now);
      oscB.start(now);
      oscillators.push(oscA, oscB);
    });

    filter.connect(voiceGain);
    voiceGain.connect(this.dryGain);
    voiceGain.connect(this.convolver);

    return { voiceGain, filter, oscillators, lfo };
  }

  private stopVoice(voice: ActiveVoice, fadeOutSec: number): void {
    const now = this.ctx.currentTime;
    const fade = Math.max(0.02, fadeOutSec);
    voice.voiceGain.gain.cancelScheduledValues(now);
    voice.voiceGain.gain.setValueAtTime(voice.voiceGain.gain.value, now);
    voice.voiceGain.gain.linearRampToValueAtTime(0.0001, now + fade);

    window.setTimeout(() => {
      voice.oscillators.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      });
      try {
        voice.lfo?.stop();
        voice.lfo?.disconnect();
        voice.filter.disconnect();
        voice.voiceGain.disconnect();
      } catch {
        // ignore
      }
    }, fade * 1000 + 60);
  }

  public updateConfig(nextConfig: AmbientConfig): void {
    const prev = this.config;
    this.config = { ...nextConfig };

    this.applyReverbMix(nextConfig.reverb);

    if (this.currentVoice) {
      const now = this.ctx.currentTime;
      this.currentVoice.filter.frequency.setTargetAtTime(
        this.brightnessToHz(nextConfig.brightness),
        now,
        0.08,
      );
    }

    const keyChanged = prev.activeKey !== nextConfig.activeKey;
    const toneStructureChanged =
      prev.voicing !== nextConfig.voicing ||
      prev.preset !== nextConfig.preset ||
      prev.octaveShift !== nextConfig.octaveShift;

    if (nextConfig.activeKey === null) {
      if (this.currentVoice) {
        this.stopVoice(this.currentVoice, nextConfig.crossfadeSec);
        this.currentVoice = null;
      }
      return;
    }

    if (keyChanged || toneStructureChanged || !this.currentVoice) {
      const oldVoice = this.currentVoice;
      this.currentVoice = this.spawnVoice(
        nextConfig.activeKey,
        nextConfig.voicing,
        nextConfig.preset,
        nextConfig.octaveShift,
        nextConfig.brightness,
        nextConfig.crossfadeSec,
      );
      if (oldVoice) {
        this.stopVoice(oldVoice, nextConfig.crossfadeSec);
      }
    }
  }

  public fadeOut(durationSec = 2.0): void {
    this.config = { ...this.config, activeKey: null };
    if (this.currentVoice) {
      this.stopVoice(this.currentVoice, durationSec);
      this.currentVoice = null;
    }
  }

  public hardStop(): void {
    this.config = { ...this.config, activeKey: null };
    if (this.currentVoice) {
      this.stopVoice(this.currentVoice, 0.015);
      this.currentVoice = null;
    }
  }
}
