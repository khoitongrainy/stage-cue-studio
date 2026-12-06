import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  DownloadCloud,
  Plus,
  Sparkles,
  VolumeX,
} from 'lucide-react';
import { isStudioOrCustomPreset } from '../audio/AmbientPadEngine';
import {
  ALL_NOTE_KEYS,
  AmbientConfig,
  CustomPadPack,
  NoteKey,
  PadPreset,
  PadVoicing,
} from '../types/show';

interface AmbientPadBarProps {
  config: AmbientConfig;
  customPadPacks: CustomPadPack[];
  isCollapsed: boolean;
  prefetchProgress: string | null;
  onToggleCollapse: () => void;
  onChange: (next: AmbientConfig) => void;
  onStopPad: () => void;
  onOpenCustomPadModal: () => void;
  onPrefetchOffline: () => void;
}

const STUDIO_PRESETS: { id: PadPreset; label: string }[] = [
  { id: 'studio-warm', label: 'Studio Warm Pad (12 tông)' },
  { id: 'studio-shimmer', label: 'Studio Shimmer Pad' },
  { id: 'studio-strings', label: 'Studio Strings Pad' },
  { id: 'studio-piano', label: 'Studio Piano Pad' },
];

const SYNTH_PRESETS: { id: PadPreset; label: string }[] = [
  { id: 'warm-analog', label: 'Warm Analog (Synth)' },
  { id: 'shimmer', label: 'Shimmer (Synth)' },
  { id: 'dark-strings', label: 'Dark Strings (Synth)' },
  { id: 'cathedral-organ', label: 'Cathedral Organ (Synth)' },
];

const VOICINGS: { id: PadVoicing; label: string }[] = [
  { id: 'neutral', label: '5th / Neutral' },
  { id: 'major', label: 'Major (Trưởng)' },
  { id: 'minor', label: 'Minor (Thứ)' },
];

export const AmbientPadBar: React.FC<AmbientPadBarProps> = ({
  config,
  customPadPacks,
  isCollapsed,
  prefetchProgress,
  onToggleCollapse,
  onChange,
  onStopPad,
  onOpenCustomPadModal,
  onPrefetchOffline,
}) => {
  const isRealSample = isStudioOrCustomPreset(config.preset);

  const handleKeyClick = (key: NoteKey) => {
    const nextKey = config.activeKey === key ? null : key;
    onChange({ ...config, activeKey: nextKey });
  };

  if (isCollapsed) {
    return (
      <section className="flex items-center justify-between gap-3 border-t border-slate-800/90 bg-[#0F141F] px-3 py-1.5 shadow-[0_-8px_24px_rgba(0,0,0,0.45)]">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-6 w-6 items-center justify-center rounded ${
              config.activeKey
                ? 'bg-violet-500 text-white'
                : 'bg-violet-500/15 text-violet-400'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-bold tracking-wider text-violet-300">
            AMBIENT PADS
          </span>
          <span className="text-xs text-slate-400">
            {config.activeKey
              ? `• Đang giữ tông ${config.activeKey} (${config.voicing})`
              : '• Đang thu gọn'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {config.activeKey && (
            <button
              type="button"
              onClick={onStopPad}
              className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs font-semibold text-slate-200 hover:border-rose-500/60 hover:text-rose-300"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>Tắt Pad</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Mở rộng thanh Ambient Pads"
            aria-label="Mở rộng Ambient Pads"
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs font-medium text-slate-300 hover:border-violet-500/50 hover:text-white"
          >
            <ChevronUp className="h-3.5 w-3.5" />
            <span>Mở rộng</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="border-t border-slate-800/90 bg-[#0F141F] px-3 py-2 shadow-[0_-8px_24px_rgba(0,0,0,0.45)]">
      <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
        {/* Left: Title + Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 pr-1">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-md ${
                config.activeKey
                  ? 'bg-violet-500 text-white shadow-md shadow-violet-500/40'
                  : 'bg-violet-500/15 text-violet-400'
              }`}
            >
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold tracking-wider text-violet-300">
                AMBIENT PADS
              </div>
              <div className="text-[11px] text-slate-400">
                {config.activeKey
                  ? isRealSample
                    ? `Đang giữ tông ${config.activeKey} (Open 5th)`
                    : `Đang giữ tông ${config.activeKey} (${config.voicing})`
                  : 'Chọn tông C – B để lót nền'}
              </div>
            </div>
          </div>

          {/* Preset */}
          <select
            value={config.preset}
            onChange={(e) =>
              onChange({ ...config, preset: e.target.value as PadPreset })
            }
            className="rounded-md border border-slate-700 bg-[#171F2E] px-2 py-1 text-xs font-medium text-slate-200 outline-none focus:border-violet-500"
            title="Chất âm Ambient Pad"
          >
            <optgroup label="Studio Pads (Âm thanh thật)">
              {STUDIO_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </optgroup>
            {customPadPacks.length > 0 && (
              <optgroup label="Pad Của Bạn">
                {customPadPacks.map((pack) => (
                  <option key={pack.id} value={`custom:${pack.id}`}>
                    {pack.name}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Synth Nhẹ">
              {SYNTH_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </optgroup>
          </select>

          <button
            type="button"
            onClick={onOpenCustomPadModal}
            title="Nạp thêm file MP3/WAV Ambient Pad riêng"
            className="flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-1 text-[11px] font-semibold text-violet-200 transition hover:bg-violet-500/25"
          >
            <Plus className="h-3 w-3" />
            <span>Nạp Pad</span>
          </button>

          <button
            type="button"
            onClick={onPrefetchOffline}
            title="Tải sẵn toàn bộ 24 file Studio Pad về bộ nhớ iPad để diễn offline"
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <DownloadCloud className="h-3 w-3" />
            <span>{prefetchProgress ?? 'Tải Offline'}</span>
          </button>

          {/* Voicing (Synth) or Open 5th indicator (Real Studio/Custom audio) */}
          {isRealSample ? (
            <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-[11px] font-medium text-violet-300">
              Open 5th (Hợp Trưởng &amp; Thứ)
            </span>
          ) : (
            <div className="flex overflow-hidden rounded-md border border-slate-700 bg-[#171F2E]">
              {VOICINGS.map((v) => {
                const active = config.voicing === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onChange({ ...config, voicing: v.id })}
                    className={`px-2 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Octave */}
          <div className="flex items-center gap-1 rounded-md border border-slate-700 bg-[#171F2E] px-1.5 py-0.5 text-[11px]">
            <span className="text-slate-400">Oct</span>
            {([-1, 0, 1] as const).map((oct) => (
              <button
                key={oct}
                type="button"
                onClick={() => onChange({ ...config, octaveShift: oct })}
                className={`rounded px-1.5 py-0.5 font-mono font-bold transition ${
                  config.octaveShift === oct
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {oct > 0 ? `+${oct}` : oct}
              </button>
            ))}
          </div>

          {/* Tone / Filter, Reverb, Crossfade */}
          <div className="flex flex-wrap items-center gap-3 pl-1 text-[11px] text-slate-300">
            <label className="flex items-center gap-1.5">
              <span className="text-slate-400">Tone</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={config.brightness}
                onChange={(e) =>
                  onChange({ ...config, brightness: parseFloat(e.target.value) })
                }
                className="stage-slider w-16"
              />
            </label>

            <label className="flex items-center gap-1.5">
              <span className="text-slate-400">Reverb</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={config.reverb}
                onChange={(e) =>
                  onChange({ ...config, reverb: parseFloat(e.target.value) })
                }
                className="stage-slider w-16"
              />
            </label>

            <label className="flex items-center gap-1.5">
              <span className="text-slate-400">X-Fade</span>
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.5}
                value={config.crossfadeSec}
                onChange={(e) =>
                  onChange({
                    ...config,
                    crossfadeSec: parseFloat(e.target.value),
                  })
                }
                className="stage-slider w-14"
              />
              <span className="w-6 font-mono text-violet-300">
                {config.crossfadeSec}s
              </span>
            </label>
          </div>
        </div>

        {/* Right: 12 Chromatic Key Buttons + Fade Out */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="grid w-full grid-cols-6 gap-1 sm:w-auto sm:grid-cols-12">
            {ALL_NOTE_KEYS.map((key) => {
              const isSharp = key.includes('#');
              const isActive = config.activeKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeyClick(key)}
                  className={`relative flex h-10 min-w-0 items-center justify-center rounded-lg border px-1.5 font-mono text-xs font-bold transition-all active:scale-95 sm:min-w-[36px] sm:text-sm ${
                    isActive
                      ? 'border-violet-400 bg-violet-600 text-white shadow-[0_0_16px_rgba(139,92,246,0.6)] ring-2 ring-violet-400/50'
                      : isSharp
                        ? 'border-slate-700 bg-[#111723] text-slate-300 hover:border-violet-500/60 hover:text-white'
                        : 'border-slate-700/90 bg-[#1A2233] text-slate-100 hover:border-violet-500/60 hover:bg-[#212B40]'
                  }`}
                >
                  <span>{key}</span>
                  {isActive && (
                    <span className="absolute right-1 top-1 h-1.5 w-1.5 animate-ping rounded-full bg-white" />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!config.activeKey}
            onClick={onStopPad}
            title="Fade out Ambient Pad"
            className="flex h-9 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 text-xs font-semibold text-slate-300 transition hover:border-rose-500/60 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <VolumeX className="h-4 w-4" />
            <span>Tắt Pad</span>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            title="Thu gọn thanh Ambient Pads"
            aria-label="Thu gọn Ambient Pads"
            className="flex h-9 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            <ChevronDown className="h-4 w-4" />
            <span>Thu gọn</span>
          </button>
        </div>
      </div>
    </section>
  );
};
