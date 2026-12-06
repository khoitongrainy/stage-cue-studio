import { getAudioFile } from '../storage/db';
import {
  ActivePlayback,
  AmbientConfig,
  Cue,
  CustomPadPack,
  MixerConfig,
  QuickPad,
  VuLevels,
} from '../types/show';
import { AmbientPadEngine, getAllStudioPadUrls } from './AmbientPadEngine';
import { getBuiltInSfx, SfxHandle } from './BuiltInSfx';

interface ActiveInstance {
  info: ActivePlayback;
  gainNode?: GainNode;
  sourceNode?: AudioBufferSourceNode;
  sfxHandle?: SfxHandle;
  stopTimer?: number;
  fadeOut: (sec: number) => void;
  hardStop: () => void;
}

class StageAudioEngine {
  private ctx: AudioContext | null = null;
  private songsBus!: GainNode;
  private sfxBus!: GainNode;
  private padsBus!: GainNode;
  private padsDuckGain!: GainNode;
  private masterBus!: GainNode;
  private limiter!: DynamicsCompressorNode;

  private songsAnalyser!: AnalyserNode;
  private sfxAnalyser!: AnalyserNode;
  private padsAnalyser!: AnalyserNode;
  private masterAnalyser!: AnalyserNode;

  private padEngine: AmbientPadEngine | null = null;
  private customPadPacks: CustomPadPack[] = [];
  private bufferCache = new Map<string, AudioBuffer>();
  private instances = new Map<string, ActiveInstance>();

  private mixerConfig: MixerConfig = {
    songsVolume: 0.9,
    sfxVolume: 0.88,
    padsVolume: 0.72,
    masterVolume: 0.92,
    songsMuted: false,
    sfxMuted: false,
    padsMuted: false,
    masterMuted: false,
    autoDuckPads: true,
    duckDepth: 0.68,
  };

  private ambientConfig: AmbientConfig = {
    activeKey: null,
    voicing: 'neutral',
    preset: 'warm-analog',
    octaveShift: 0,
    brightness: 0.58,
    reverb: 0.55,
    crossfadeSec: 2.5,
  };

  private initContext(): AudioContext {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.songsBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.padsBus = ctx.createGain();
    this.padsDuckGain = ctx.createGain();
    this.masterBus = ctx.createGain();

    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.setValueAtTime(-3, ctx.currentTime);
    this.limiter.knee.setValueAtTime(6, ctx.currentTime);
    this.limiter.ratio.setValueAtTime(12, ctx.currentTime);
    this.limiter.attack.setValueAtTime(0.003, ctx.currentTime);
    this.limiter.release.setValueAtTime(0.15, ctx.currentTime);

    this.songsAnalyser = ctx.createAnalyser();
    this.sfxAnalyser = ctx.createAnalyser();
    this.padsAnalyser = ctx.createAnalyser();
    this.masterAnalyser = ctx.createAnalyser();

    [this.songsAnalyser, this.sfxAnalyser, this.padsAnalyser, this.masterAnalyser].forEach(
      (a) => {
        a.fftSize = 256;
        a.smoothingTimeConstant = 0.75;
      },
    );

    this.songsBus.connect(this.songsAnalyser);
    this.songsAnalyser.connect(this.masterBus);

    this.sfxBus.connect(this.sfxAnalyser);
    this.sfxAnalyser.connect(this.masterBus);

    this.padsBus.connect(this.padsDuckGain);
    this.padsDuckGain.connect(this.padsAnalyser);
    this.padsAnalyser.connect(this.masterBus);

    this.masterBus.connect(this.limiter);
    this.limiter.connect(this.masterAnalyser);
    this.masterAnalyser.connect(ctx.destination);

    this.padEngine = new AmbientPadEngine(ctx, this.padsBus, this.ambientConfig);
    this.padEngine.setCustomPadPacks(this.customPadPacks);
    this.applyMixer(this.mixerConfig);

    return ctx;
  }

  private unlockedIosAudio = false;

  public async ensureResumed(): Promise<AudioContext> {
    const ctx = this.initContext();
    if (ctx.state !== 'running') {
      await ctx.resume();
    }
    if (!this.unlockedIosAudio) {
      this.unlockedIosAudio = true;
      try {
        // Play a 1-sample silent buffer to unlock iPadOS/iOS Safari hardware audio
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // ignore if already unlocked
      }
    }
    return ctx;
  }

  public getContextState(): AudioContextState | 'uninitialized' {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  public applyMixer(config: MixerConfig): void {
    this.mixerConfig = { ...config };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.songsBus.gain.setTargetAtTime(
      config.songsMuted ? 0 : config.songsVolume,
      now,
      0.02,
    );
    this.sfxBus.gain.setTargetAtTime(
      config.sfxMuted ? 0 : config.sfxVolume,
      now,
      0.02,
    );
    this.padsBus.gain.setTargetAtTime(
      config.padsMuted ? 0 : config.padsVolume,
      now,
      0.02,
    );
    this.masterBus.gain.setTargetAtTime(
      config.masterMuted ? 0 : config.masterVolume,
      now,
      0.02,
    );
    this.updateDucking();
  }

  public setCustomPadPacks(packs: CustomPadPack[]): void {
    this.customPadPacks = packs;
    this.padEngine?.setCustomPadPacks(packs);
  }

  public async prefetchStudioPads(
    onProgress?: (loaded: number, total: number) => void,
  ): Promise<number> {
    const urls = getAllStudioPadUrls();
    let loaded = 0;
    onProgress?.(0, urls.length);
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          await res.arrayBuffer();
        }
      } catch {
        // ignore individual network error
      }
      loaded += 1;
      onProgress?.(loaded, urls.length);
    }
    return loaded;
  }

  public applyAmbient(config: AmbientConfig): void {
    this.ambientConfig = { ...config };
    if (!this.ctx && config.activeKey === null) return;
    if (!this.ctx && config.activeKey !== null) {
      this.initContext();
    }
    this.padEngine?.updateConfig(config);
  }

  private updateDucking(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const songPlaying = Array.from(this.instances.values()).some(
      (inst) => inst.info.bus === 'songs' && !inst.info.fadingOut,
    );

    const targetDuck =
      this.mixerConfig.autoDuckPads && songPlaying
        ? Math.max(0.05, 1 - this.mixerConfig.duckDepth)
        : 1.0;

    this.padsDuckGain.gain.setTargetAtTime(targetDuck, now, 0.25);
  }

  private async loadBuffer(fileId: string): Promise<AudioBuffer> {
    const cached = this.bufferCache.get(fileId);
    if (cached) return cached;

    const ctx = await this.ensureResumed();
    const record = await getAudioFile(fileId);
    if (!record) {
      throw new Error('Không tìm thấy file âm thanh trong bộ nhớ trình duyệt.');
    }
    const arrayBuffer = await record.blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    this.bufferCache.set(fileId, decoded);
    return decoded;
  }

  public async decodeDuration(blob: Blob): Promise<number> {
    const ctx = await this.ensureResumed();
    const arr = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr.slice(0));
    return decoded.duration;
  }

  public stopBus(bus: 'songs' | 'sfx', fadeSec = 0.5): void {
    for (const inst of Array.from(this.instances.values())) {
      if (inst.info.bus === bus) {
        inst.fadeOut(fadeSec);
      }
    }
  }

  public stopSource(sourceId: string, fadeSec = 0.5): void {
    for (const inst of Array.from(this.instances.values())) {
      if (inst.info.sourceId === sourceId) {
        inst.fadeOut(fadeSec);
      }
    }
  }

  public async playCue(cue: Cue): Promise<void> {
    if (cue.type === 'note') return;

    await this.ensureResumed();
    const bus: 'songs' | 'sfx' = cue.type === 'song' ? 'songs' : 'sfx';

    if (cue.overlapMode === 'stop-previous') {
      this.stopBus(bus, Math.min(1.5, Math.max(0.25, cue.fadeOutSec || 0.6)));
    }

    if (cue.audioFileId) {
      const buffer = await this.loadBuffer(cue.audioFileId);
      this.startBufferInstance({
        sourceKind: 'cue',
        sourceId: cue.id,
        bus,
        name: cue.name,
        buffer,
        volume: cue.volume,
        fadeInSec: cue.fadeInSec,
        fadeOutSec: cue.fadeOutSec,
        loop: cue.loop,
      });
    } else if (cue.builtInSfxId) {
      this.startBuiltInInstance({
        sourceKind: 'cue',
        sourceId: cue.id,
        bus,
        name: cue.name,
        builtInSfxId: cue.builtInSfxId,
        volume: cue.volume,
        fadeOutSec: cue.fadeOutSec,
        loop: cue.loop,
      });
    }
  }

  public async triggerQuickPad(pad: QuickPad): Promise<'started' | 'stopped'> {
    await this.ensureResumed();
    // If this pad is already playing, toggle it off smoothly
    const existing = Array.from(this.instances.values()).filter(
      (i) => i.info.sourceKind === 'pad' && i.info.sourceId === pad.id && !i.info.fadingOut,
    );
    if (existing.length > 0 && pad.loop) {
      existing.forEach((i) => i.fadeOut(pad.fadeOutSec || 0.4));
      return 'stopped';
    }

    if (pad.audioFileId) {
      const buffer = await this.loadBuffer(pad.audioFileId);
      this.startBufferInstance({
        sourceKind: 'pad',
        sourceId: pad.id,
        bus: 'sfx',
        name: pad.label,
        buffer,
        volume: pad.volume,
        fadeInSec: pad.fadeInSec,
        fadeOutSec: pad.fadeOutSec,
        loop: pad.loop,
      });
      return 'started';
    } else if (pad.builtInSfxId) {
      this.startBuiltInInstance({
        sourceKind: 'pad',
        sourceId: pad.id,
        bus: 'sfx',
        name: pad.label,
        builtInSfxId: pad.builtInSfxId,
        volume: pad.volume,
        fadeOutSec: pad.fadeOutSec,
        loop: pad.loop,
      });
      return 'started';
    }
    return 'stopped';
  }

  private startBufferInstance(opts: {
    sourceKind: 'cue' | 'pad';
    sourceId: string;
    bus: 'songs' | 'sfx';
    name: string;
    buffer: AudioBuffer;
    volume: number;
    fadeInSec: number;
    fadeOutSec: number;
    loop: boolean;
  }): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const instanceId = `${opts.sourceId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const source = ctx.createBufferSource();
    source.buffer = opts.buffer;
    source.loop = opts.loop;

    const gainNode = ctx.createGain();
    const targetVol = Math.max(0.0001, opts.volume);
    if (opts.fadeInSec > 0.02) {
      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(targetVol, now + opts.fadeInSec);
    } else {
      gainNode.gain.setValueAtTime(targetVol, now);
    }

    const dest = opts.bus === 'songs' ? this.songsBus : this.sfxBus;
    source.connect(gainNode);
    gainNode.connect(dest);
    source.start(now);

    const info: ActivePlayback = {
      instanceId,
      sourceKind: opts.sourceKind,
      sourceId: opts.sourceId,
      bus: opts.bus,
      name: opts.name,
      startedAt: performance.now(),
      durationSec: opts.buffer.duration,
      currentTimeSec: 0,
      loop: opts.loop,
      fadingOut: false,
    };

    const cleanup = () => {
      const inst = this.instances.get(instanceId);
      if (inst?.stopTimer) window.clearTimeout(inst.stopTimer);
      this.instances.delete(instanceId);
      try {
        source.disconnect();
        gainNode.disconnect();
      } catch {
        // ignore
      }
      this.updateDucking();
    };

    source.onended = cleanup;

    const instance: ActiveInstance = {
      info,
      gainNode,
      sourceNode: source,
      fadeOut: (sec: number) => {
        if (info.fadingOut) return;
        info.fadingOut = true;
        this.updateDucking();
        const t = ctx.currentTime;
        const fade = Math.max(0.015, sec || opts.fadeOutSec || 0.4);
        gainNode.gain.cancelScheduledValues(t);
        gainNode.gain.setValueAtTime(gainNode.gain.value, t);
        gainNode.gain.linearRampToValueAtTime(0.0001, t + fade);
        instance.stopTimer = window.setTimeout(() => {
          try {
            source.stop();
          } catch {
            cleanup();
          }
        }, fade * 1000 + 25);
      },
      hardStop: () => {
        info.fadingOut = true;
        const t = ctx.currentTime;
        gainNode.gain.cancelScheduledValues(t);
        gainNode.gain.setValueAtTime(gainNode.gain.value, t);
        gainNode.gain.linearRampToValueAtTime(0.0001, t + 0.015);
        window.setTimeout(() => {
          try {
            source.stop();
          } catch {
            cleanup();
          }
        }, 22);
      },
    };

    this.instances.set(instanceId, instance);
    this.updateDucking();
  }

  private startBuiltInInstance(opts: {
    sourceKind: 'cue' | 'pad';
    sourceId: string;
    bus: 'songs' | 'sfx';
    name: string;
    builtInSfxId: string;
    volume: number;
    fadeOutSec: number;
    loop: boolean;
  }): void {
    const def = getBuiltInSfx(opts.builtInSfxId);
    if (!def || !this.ctx) return;

    const dest = opts.bus === 'songs' ? this.songsBus : this.sfxBus;
    const handle = def.play(this.ctx, dest, opts.volume, opts.loop);
    const instanceId = `${opts.sourceId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const info: ActivePlayback = {
      instanceId,
      sourceKind: opts.sourceKind,
      sourceId: opts.sourceId,
      bus: opts.bus,
      name: opts.name,
      startedAt: performance.now(),
      durationSec: def.durationSec,
      currentTimeSec: 0,
      loop: opts.loop,
      fadingOut: false,
    };

    const instance: ActiveInstance = {
      info,
      sfxHandle: handle,
      fadeOut: (sec: number) => {
        if (info.fadingOut) return;
        info.fadingOut = true;
        handle.stop(Math.max(0.015, sec || opts.fadeOutSec || 0.3));
      },
      hardStop: () => {
        info.fadingOut = true;
        handle.stop(0.015);
      },
    };

    this.instances.set(instanceId, instance);
    handle.ended.then(() => {
      this.instances.delete(instanceId);
      this.updateDucking();
    });
    this.updateDucking();
  }

  public fadeAll(durationSec = 2.0): void {
    for (const inst of Array.from(this.instances.values())) {
      inst.fadeOut(durationSec);
    }
    this.padEngine?.fadeOut(durationSec);
  }

  public hardStopAll(): void {
    for (const inst of Array.from(this.instances.values())) {
      inst.hardStop();
    }
    this.padEngine?.hardStop();
  }

  public getActivePlaybacks(): ActivePlayback[] {
    const now = performance.now();
    return Array.from(this.instances.values()).map((inst) => {
      const elapsed = (now - inst.info.startedAt) / 1000;
      const cur =
        inst.info.loop && inst.info.durationSec > 0
          ? elapsed % inst.info.durationSec
          : Math.min(inst.info.durationSec, elapsed);
      return {
        ...inst.info,
        currentTimeSec: cur,
      };
    });
  }

  private sampleRms(analyser?: AnalyserNode): number {
    if (!analyser) return 0;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / data.length);
    return Math.min(1, rms * 2.6);
  }

  public getVuLevels(): VuLevels {
    if (!this.ctx || this.ctx.state !== 'running') {
      return { songs: 0, sfx: 0, pads: 0, master: 0 };
    }
    return {
      songs: this.sampleRms(this.songsAnalyser),
      sfx: this.sampleRms(this.sfxAnalyser),
      pads: this.sampleRms(this.padsAnalyser),
      master: this.sampleRms(this.masterAnalyser),
    };
  }
}

export const audioEngine = new StageAudioEngine();
