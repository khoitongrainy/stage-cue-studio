export interface SfxHandle {
  stop: (fadeSec?: number) => void;
  ended: Promise<void>;
}

export interface BuiltInSfxDef {
  id: string;
  name: string;
  category: string;
  durationSec: number;
  loopable?: boolean;
  play: (
    ctx: AudioContext,
    destination: AudioNode,
    volume: number,
    loop?: boolean,
  ) => SfxHandle;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return buffer;
}

function makeHandle(
  ctx: AudioContext,
  masterGain: GainNode,
  durationSec: number,
  cleanup: () => void,
  loop = false,
): SfxHandle {
  let stopped = false;
  let timerId: number | undefined;
  let resolveEnded!: () => void;
  const ended = new Promise<void>((res) => {
    resolveEnded = res;
  });

  const finish = () => {
    if (stopped) return;
    stopped = true;
    if (timerId !== undefined) window.clearTimeout(timerId);
    try {
      cleanup();
    } catch {
      // ignore
    }
    try {
      masterGain.disconnect();
    } catch {
      // ignore
    }
    resolveEnded();
  };

  if (!loop) {
    timerId = window.setTimeout(finish, durationSec * 1000 + 80);
  }

  return {
    stop: (fadeSec = 0.05) => {
      if (stopped) return;
      const now = ctx.currentTime;
      const fade = Math.max(0.015, fadeSec);
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(0.0001, now + fade);
      if (timerId !== undefined) window.clearTimeout(timerId);
      timerId = window.setTimeout(finish, fade * 1000 + 30);
    },
    ended,
  };
}

export const BUILTIN_SFX: BuiltInSfxDef[] = [
  {
    id: 'dramatic-hit',
    name: 'Cú Đánh Kịch Tính',
    category: 'Kịch tính',
    durationSec: 2.2,
    play: (ctx, dest, volume) => {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, now);
      master.connect(dest);

      // Sub boom
      const osc = ctx.createOscillator();
      const subGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.55);
      subGain.gain.setValueAtTime(0.95, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
      osc.connect(subGain);
      subGain.connect(master);
      osc.start(now);
      osc.stop(now + 2.0);

      // Noise impact
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 1.5);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3600, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 1.2);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.75, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(master);
      noise.start(now);
      noise.stop(now + 1.5);

      return makeHandle(ctx, master, 2.2, () => {
        try {
          osc.stop();
          noise.stop();
        } catch {
          // ignore
        }
      });
    },
  },
  {
    id: 'thunder',
    name: 'Tiếng Sấm Rền',
    category: 'Thiên nhiên',
    durationSec: 4.5,
    play: (ctx, dest, volume) => {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, now);
      master.connect(dest);

      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 4.5);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(95, now + 2.8);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.95, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.42, now + 0.5);
      env.gain.linearRampToValueAtTime(0.65, now + 1.0);
      env.gain.exponentialRampToValueAtTime(0.001, now + 4.4);

      noise.connect(filter);
      filter.connect(env);
      env.connect(master);
      noise.start(now);
      noise.stop(now + 4.5);

      return makeHandle(ctx, master, 4.5, () => {
        try {
          noise.stop();
        } catch {
          // ignore
        }
      });
    },
  },
  {
    id: 'heartbeat',
    name: 'Nhịp Tim Hồi Hộp',
    category: 'Kịch tính',
    durationSec: 2.0,
    loopable: true,
    play: (ctx, dest, volume, loop = false) => {
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, ctx.currentTime);
      master.connect(dest);

      let active = true;
      const thump = (t: number, freq: number, amp: number) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(28, t + 0.18);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(amp, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 0.26);
      };

      const scheduleCycle = () => {
        if (!active) return;
        const now = ctx.currentTime;
        thump(now, 78, 0.9);
        thump(now + 0.24, 66, 0.65);
      };

      scheduleCycle();
      const interval = loop ? window.setInterval(scheduleCycle, 950) : undefined;
      if (!loop) {
        window.setTimeout(() => {
          if (active) {
            const now = ctx.currentTime;
            thump(now, 78, 0.9);
            thump(now + 0.24, 66, 0.65);
          }
        }, 950);
      }

      return makeHandle(
        ctx,
        master,
        2.0,
        () => {
          active = false;
          if (interval !== undefined) window.clearInterval(interval);
        },
        loop,
      );
    },
  },
  {
    id: 'riser-tension',
    name: 'Âm Tăng Kịch Tính',
    category: 'Chuyển cảnh',
    durationSec: 3.2,
    play: (ctx, dest, volume) => {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, now);
      master.connect(dest);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(90, now);
      osc1.frequency.exponentialRampToValueAtTime(720, now + 3.0);
      osc2.frequency.setValueAtTime(90.9, now);
      osc2.frequency.exponentialRampToValueAtTime(726, now + 3.0);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(5, now);
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(5200, now + 3.0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.exponentialRampToValueAtTime(0.55, now + 2.9);
      env.gain.linearRampToValueAtTime(0.0001, now + 3.18);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(master);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 3.2);
      osc2.stop(now + 3.2);

      return makeHandle(ctx, master, 3.2, () => {
        try {
          osc1.stop();
          osc2.stop();
        } catch {
          // ignore
        }
      });
    },
  },
  {
    id: 'magic-sparkle',
    name: 'Phép Màu Lấp Lánh',
    category: 'Kỳ ảo',
    durationSec: 2.6,
    play: (ctx, dest, volume) => {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, now);
      master.connect(dest);

      const freqs = [1046.5, 1318.5, 1567.98, 1975.53, 2093.0, 2637.02, 3135.96];
      const oscs: OscillatorNode[] = [];
      freqs.forEach((f, i) => {
        const t = now + i * 0.085;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.24, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 1.4);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 1.5);
        oscs.push(osc);
      });

      return makeHandle(ctx, master, 2.6, () => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
      });
    },
  },
  {
    id: 'door-knock',
    name: 'Tiếng Gõ Cửa (3 Nhịp)',
    category: 'Đời thường',
    durationSec: 1.4,
    play: (ctx, dest, volume) => {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, now);
      master.connect(dest);

      const knock = (t: number) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(195, t);
        osc.frequency.exponentialRampToValueAtTime(75, t + 0.08);
        g.gain.setValueAtTime(0.8, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 0.15);

        const noise = ctx.createBufferSource();
        noise.buffer = createNoiseBuffer(ctx, 0.08);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900, t);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.5, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        noise.connect(bp);
        bp.connect(ng);
        ng.connect(master);
        noise.start(t);
        noise.stop(t + 0.07);
      };

      knock(now);
      knock(now + 0.25);
      knock(now + 0.5);

      return makeHandle(ctx, master, 1.4, () => {});
    },
  },
  {
    id: 'bell-school',
    name: 'Chuông Reng',
    category: 'Sân khấu',
    durationSec: 2.0,
    play: (ctx, dest, volume) => {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, now);
      master.connect(dest);

      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const env = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1480, now);

      lfo.type = 'square';
      lfo.frequency.setValueAtTime(22, now);
      lfoGain.gain.setValueAtTime(0.45, now);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.45, now + 0.02);
      env.gain.setValueAtTime(0.45, now + 1.5);
      env.gain.exponentialRampToValueAtTime(0.001, now + 1.95);

      lfo.connect(lfoGain);
      lfoGain.connect(env.gain);
      osc.connect(env);
      env.connect(master);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 2.0);
      lfo.stop(now + 2.0);

      return makeHandle(ctx, master, 2.0, () => {
        try {
          osc.stop();
          lfo.stop();
        } catch {
          // ignore
        }
      });
    },
  },
  {
    id: 'clock-tick',
    name: 'Đồng Hồ Tích Tắc',
    category: 'Đời thường',
    durationSec: 2.0,
    loopable: true,
    play: (ctx, dest, volume, loop = false) => {
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, ctx.currentTime);
      master.connect(dest);

      let active = true;
      let isTick = true;

      const tick = (t: number, high: boolean) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(high ? 2100 : 1650, t);
        g.gain.setValueAtTime(0.55, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 0.04);
      };

      tick(ctx.currentTime, true);
      isTick = false;

      const interval = window.setInterval(() => {
        if (!active) return;
        tick(ctx.currentTime, isTick);
        isTick = !isTick;
      }, 500);

      return makeHandle(
        ctx,
        master,
        2.0,
        () => {
          active = false;
          window.clearInterval(interval);
        },
        loop,
      );
    },
  },
  {
    id: 'wind-howl',
    name: 'Gió Rít Lạnh Lẽo',
    category: 'Thiên nhiên',
    durationSec: 4.0,
    loopable: true,
    play: (ctx, dest, volume, loop = false) => {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, now);
      master.connect(dest);

      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 4.0);
      noise.loop = loop;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(6.5, now);
      filter.frequency.setValueAtTime(340, now);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(0.28, now);
      lfoGain.gain.setValueAtTime(220, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.65, now + 0.8);
      if (!loop) {
        env.gain.setValueAtTime(0.65, now + 2.4);
        env.gain.exponentialRampToValueAtTime(0.001, now + 3.95);
      }

      noise.connect(filter);
      filter.connect(env);
      env.connect(master);

      noise.start(now);
      lfo.start(now);
      if (!loop) {
        noise.stop(now + 4.0);
        lfo.stop(now + 4.0);
      }

      return makeHandle(
        ctx,
        master,
        4.0,
        () => {
          try {
            noise.stop();
            lfo.stop();
          } catch {
            // ignore
          }
        },
        loop,
      );
    },
  },
  {
    id: 'applause-swell',
    name: 'Tiếng Vỗ Tay',
    category: 'Sân khấu',
    durationSec: 5.0,
    play: (ctx, dest, volume) => {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, now);
      master.connect(dest);

      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 5.0);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.Q.setValueAtTime(0.7, now);

      // Modulate density slightly like crowd claps
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(9.5, now);
      lfoGain.gain.setValueAtTime(0.15, now);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.6, now + 0.9);
      env.gain.setValueAtTime(0.6, now + 3.2);
      env.gain.exponentialRampToValueAtTime(0.001, now + 4.95);

      lfo.connect(lfoGain);
      lfoGain.connect(env.gain);

      noise.connect(bp);
      bp.connect(env);
      env.connect(master);

      noise.start(now);
      lfo.start(now);
      noise.stop(now + 5.0);
      lfo.stop(now + 5.0);

      return makeHandle(ctx, master, 5.0, () => {
        try {
          noise.stop();
          lfo.stop();
        } catch {
          // ignore
        }
      });
    },
  },
  {
    id: 'gong-deep',
    name: 'Tiếng Chiêng Trầm',
    category: 'Kịch tính',
    durationSec: 5.2,
    play: (ctx, dest, volume) => {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, now);
      master.connect(dest);

      const partials = [
        { freq: 98, amp: 0.7 },
        { freq: 147, amp: 0.45 },
        { freq: 203, amp: 0.3 },
        { freq: 294, amp: 0.2 },
        { freq: 412, amp: 0.12 },
      ];
      const oscs: OscillatorNode[] = [];
      partials.forEach((p, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(p.freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(p.amp, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 5.0 - idx * 0.4);
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + 5.1);
        oscs.push(osc);
      });

      return makeHandle(ctx, master, 5.2, () => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
      });
    },
  },
];

export function getBuiltInSfx(id?: string): BuiltInSfxDef | undefined {
  if (!id) return undefined;
  return BUILTIN_SFX.find((s) => s.id === id);
}
