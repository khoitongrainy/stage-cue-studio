import { getAudioFile } from '../storage/db';
import {
  ALL_NOTE_KEYS,
  AmbientConfig,
  CustomPadPack,
  NoteKey,
  PadPreset,
  PadVoicing,
} from '../types/show';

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

const KEY_TO_FILENAME: Record<NoteKey, string> = {
  C: 'C',
  'C#': 'Cs',
  D: 'D',
  'D#': 'Ds',
  E: 'E',
  F: 'F',
  'F#': 'Fs',
  G: 'G',
  'G#': 'Gs',
  A: 'A',
  'A#': 'As',
  B: 'B',
};

export const STUDIO_PAD_ANCHORS: Record<string, NoteKey[]> = {
  'studio-warm': ALL_NOTE_KEYS,
  'studio-shimmer': ['C', 'D', 'G', 'A'],
  'studio-strings': ['C', 'D', 'A'],
  'studio-piano': ['C', 'D', 'E', 'G', 'A'],
};

export function isStudioOrCustomPreset(preset: string): boolean {
  return preset in STUDIO_PAD_ANCHORS || preset.startsWith('custom:');
}

function getStudioPadUrl(preset: string, key: NoteKey): string {
  const folder = preset.replace('studio-', '');
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}pads/${folder}/${KEY_TO_FILENAME[key]}.mp3`;
}

export function getAllStudioPadUrls(): string[] {
  const urls: string[] = [];
  for (const [preset, keys] of Object.entries(STUDIO_PAD_ANCHORS)) {
    for (const key of keys) {
      urls.push(getStudioPadUrl(preset, key));
    }
  }
  return urls;
}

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

function resolveNearestAnchor(
  targetKey: NoteKey,
  availableKeys: NoteKey[],
  octaveShift: -1 | 0 | 1,
): { anchorKey: NoteKey; playbackRate: number } {
  const targetIdx = ALL_NOTE_KEYS.indexOf(targetKey);
  let bestKey = availableKeys[0];
  let bestDiff = 999;

  for (const k of availableKeys) {
    const idx = ALL_NOTE_KEYS.indexOf(k);
    let diff = targetIdx - idx;
    if (diff > 6) diff -= 12;
    if (diff < -6) diff += 12;
    if (Math.abs(diff) < Math.abs(bestDiff)) {
      bestDiff = diff;
      bestKey = k;
    }
  }

  const totalSemitones = bestDiff + octaveShift * 12;
  return {
    anchorKey: bestKey,
    playbackRate: Math.pow(2, totalSemitones / 12),
  };
}

interface ActiveVoice {
  voiceGain: GainNode;
  filter: BiquadFilterNode;
  oscillators: OscillatorNode[];
  lfo?: OscillatorNode;
  activeSources: Set<AudioBufferSourceNode>;
  loopTimers: Set<number>;
  stopped: boolean;
}

export class AmbientPadEngine {
  private ctx: AudioContext;
  private outputNode: AudioNode;
  private dryGain: GainNode;
  private wetGain: GainNode;
  private convolver: ConvolverNode;
  private currentVoice: ActiveVoice | null = null;
  private config: AmbientConfig;
  private customPacks: CustomPadPack[] = [];
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingPromises = new Map<string, Promise<AudioBuffer>>();
  private activeRequestId = 0;

  constructor(
    ctx: AudioContext,
    destination: AudioNode,
    initialConfig: AmbientConfig,
  ) {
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

  public setCustomPadPacks(packs: CustomPadPack[]): void {
    this.customPacks = packs;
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

  private brightnessToHz(brightness: number, isSample: boolean): number {
    const clamped = Math.max(0, Math.min(1, brightness));
    if (isSample) {
      // Sample pads sound lush and natural: 500Hz up to 16000Hz
      return 500 * Math.pow(32, clamped);
    }
    return 260 * Math.pow(20, clamped);
  }

  private applyReverbMix(reverb: number): void {
    const now = this.ctx.currentTime;
    const wet = Math.max(0, Math.min(1, reverb)) * 0.85;
    const dry = 1 - wet * 0.45;
    this.dryGain.gain.setTargetAtTime(dry, now, 0.05);
    this.wetGain.gain.setTargetAtTime(wet, now, 0.05);
  }

  private async loadUrlBuffer(url: string): Promise<AudioBuffer> {
    const cached = this.bufferCache.get(url);
    if (cached) return cached;

    const existing = this.loadingPromises.get(url);
    if (existing) return existing;

    const promise = (async () => {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Không tải được Studio Pad (${res.status})`);
      }
      const arr = await res.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arr.slice(0));
      this.bufferCache.set(url, decoded);
      return decoded;
    })();

    this.loadingPromises.set(url, promise);
    try {
      return await promise;
    } finally {
      this.loadingPromises.delete(url);
    }
  }

  private async loadIndexedDbBuffer(fileId: string): Promise<AudioBuffer> {
    const cacheKey = `idb:${fileId}`;
    const cached = this.bufferCache.get(cacheKey);
    if (cached) return cached;

    const existing = this.loadingPromises.get(cacheKey);
    if (existing) return existing;

    const promise = (async () => {
      const rec = await getAudioFile(fileId);
      if (!rec) {
        throw new Error('Không tìm thấy file Ambient Pad trong bộ nhớ');
      }
      const arr = await rec.blob.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arr.slice(0));
      this.bufferCache.set(cacheKey, decoded);
      return decoded;
    })();

    this.loadingPromises.set(cacheKey, promise);
    try {
      return await promise;
    } finally {
      this.loadingPromises.delete(cacheKey);
    }
  }

  private spawnSampleVoice(
    buffer: AudioBuffer,
    playbackRate: number,
    brightness: number,
    fadeInSec: number,
  ): ActiveVoice {
    const now = this.ctx.currentTime;

    const voiceGain = this.ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(0.88, now + Math.max(0.25, fadeInSec));

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(0.7, now);
    filter.frequency.setValueAtTime(this.brightnessToHz(brightness, true), now);

    filter.connect(voiceGain);
    voiceGain.connect(this.dryGain);
    voiceGain.connect(this.convolver);

    const voice: ActiveVoice = {
      voiceGain,
      filter,
      oscillators: [],
      activeSources: new Set(),
      loopTimers: new Set(),
      stopped: false,
    };

    // Trim MP3 encoder edge silence slightly and crossfade-loop seamlessly across two alternating decks
    const rawDuration = buffer.duration;
    const trimEdge = rawDuration > 6 ? 0.18 : 0;
    const usableBufferDur = Math.max(0.5, rawDuration - trimEdge * 2);
    const effectiveDur = usableBufferDur / playbackRate;
    const overlapSec = Math.min(4.0, Math.max(0.4, effectiveDur * 0.25));
    const stepSec = Math.max(0.4, effectiveDur - overlapSec);

    const scheduleDeck = (isFirst: boolean) => {
      if (voice.stopped) return;
      const startAt = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(playbackRate, startAt);

      const deckGain = this.ctx.createGain();
      if (isFirst) {
        deckGain.gain.setValueAtTime(1, startAt);
      } else {
        deckGain.gain.setValueAtTime(0.0001, startAt);
        deckGain.gain.linearRampToValueAtTime(1, startAt + overlapSec);
      }

      const fadeOutStart = startAt + stepSec;
      deckGain.gain.setValueAtTime(1, fadeOutStart);
      deckGain.gain.linearRampToValueAtTime(0.0001, fadeOutStart + overlapSec);

      src.connect(deckGain);
      deckGain.connect(filter);

      src.start(startAt, trimEdge, usableBufferDur);
      voice.activeSources.add(src);

      src.onended = () => {
        voice.activeSources.delete(src);
        try {
          src.disconnect();
          deckGain.disconnect();
        } catch {
          // ignore
        }
      };

      const nextTimer = window.setTimeout(() => {
        voice.loopTimers.delete(nextTimer);
        scheduleDeck(false);
      }, stepSec * 1000);
      voice.loopTimers.add(nextTimer);
    };

    scheduleDeck(true);
    return voice;
  }

  private spawnSynthVoice(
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
    const cutoff = this.brightnessToHz(brightness, false);
    filter.frequency.setValueAtTime(cutoff, now);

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

    return {
      voiceGain,
      filter,
      oscillators,
      lfo,
      activeSources: new Set(),
      loopTimers: new Set(),
      stopped: false,
    };
  }

  private stopVoice(voice: ActiveVoice, fadeOutSec: number): void {
    if (voice.stopped) return;
    voice.stopped = true;

    voice.loopTimers.forEach((t) => window.clearTimeout(t));
    voice.loopTimers.clear();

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
      voice.activeSources.forEach((src) => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // ignore
        }
      });
      voice.activeSources.clear();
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

  private async activateVoiceForConfig(
    cfg: AmbientConfig,
    requestId: number,
  ): Promise<void> {
    if (!cfg.activeKey) return;

    const studioAnchors = STUDIO_PAD_ANCHORS[cfg.preset];
    if (studioAnchors) {
      try {
        const { anchorKey, playbackRate } = resolveNearestAnchor(
          cfg.activeKey,
          studioAnchors,
          cfg.octaveShift,
        );
        const url = getStudioPadUrl(cfg.preset, anchorKey);
        const buffer = await this.loadUrlBuffer(url);
        if (requestId !== this.activeRequestId) return;

        const oldVoice = this.currentVoice;
        this.currentVoice = this.spawnSampleVoice(
          buffer,
          playbackRate,
          cfg.brightness,
          cfg.crossfadeSec,
        );
        if (oldVoice) {
          this.stopVoice(oldVoice, cfg.crossfadeSec);
        }
        return;
      } catch (err) {
        console.warn('Falling back to synth pad:', err);
        if (requestId !== this.activeRequestId) return;
      }
    }

    if (cfg.preset.startsWith('custom:')) {
      const packId = cfg.preset.slice('custom:'.length);
      const pack = this.customPacks.find((p) => p.id === packId);
      const availableKeys = pack
        ? (Object.keys(pack.keyFiles).filter(
            (k) => Boolean(pack.keyFiles[k as NoteKey]),
          ) as NoteKey[])
        : [];
      if (pack && availableKeys.length > 0) {
        try {
          const { anchorKey, playbackRate } = resolveNearestAnchor(
            cfg.activeKey,
            availableKeys,
            cfg.octaveShift,
          );
          const fileId = pack.keyFiles[anchorKey]!;
          const buffer = await this.loadIndexedDbBuffer(fileId);
          if (requestId !== this.activeRequestId) return;

          const oldVoice = this.currentVoice;
          this.currentVoice = this.spawnSampleVoice(
            buffer,
            playbackRate,
            cfg.brightness,
            cfg.crossfadeSec,
          );
          if (oldVoice) {
            this.stopVoice(oldVoice, cfg.crossfadeSec);
          }
          return;
        } catch (err) {
          console.warn('Custom pad failed, falling back to synth:', err);
          if (requestId !== this.activeRequestId) return;
        }
      }
    }

    // Synth fallback or explicit synth preset
    const oldVoice = this.currentVoice;
    this.currentVoice = this.spawnSynthVoice(
      cfg.activeKey,
      cfg.voicing,
      cfg.preset,
      cfg.octaveShift,
      cfg.brightness,
      cfg.crossfadeSec,
    );
    if (oldVoice) {
      this.stopVoice(oldVoice, cfg.crossfadeSec);
    }
  }

  public updateConfig(nextConfig: AmbientConfig): void {
    const prev = this.config;
    this.config = { ...nextConfig };

    this.applyReverbMix(nextConfig.reverb);

    const isSample = isStudioOrCustomPreset(nextConfig.preset);
    if (this.currentVoice) {
      const now = this.ctx.currentTime;
      this.currentVoice.filter.frequency.setTargetAtTime(
        this.brightnessToHz(nextConfig.brightness, isSample),
        now,
        0.08,
      );
    }

    const keyChanged = prev.activeKey !== nextConfig.activeKey;
    const toneStructureChanged =
      prev.preset !== nextConfig.preset ||
      prev.octaveShift !== nextConfig.octaveShift ||
      (!isSample && prev.voicing !== nextConfig.voicing);

    if (nextConfig.activeKey === null) {
      this.activeRequestId += 1;
      if (this.currentVoice) {
        this.stopVoice(this.currentVoice, nextConfig.crossfadeSec);
        this.currentVoice = null;
      }
      return;
    }

    if (keyChanged || toneStructureChanged || !this.currentVoice) {
      this.activeRequestId += 1;
      const reqId = this.activeRequestId;
      void this.activateVoiceForConfig(nextConfig, reqId);
    }
  }

  public fadeOut(durationSec = 2.0): void {
    this.activeRequestId += 1;
    this.config = { ...this.config, activeKey: null };
    if (this.currentVoice) {
      this.stopVoice(this.currentVoice, durationSec);
      this.currentVoice = null;
    }
  }

  public hardStop(): void {
    this.activeRequestId += 1;
    this.config = { ...this.config, activeKey: null };
    if (this.currentVoice) {
      this.stopVoice(this.currentVoice, 0.015);
      this.currentVoice = null;
    }
  }
}
