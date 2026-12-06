import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Sliders,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MixerConfig, VuLevels } from '../types/show';

interface MixerPanelProps {
  config: MixerConfig;
  levels: VuLevels;
  songsActive: boolean;
  sfxActive: boolean;
  padsActive: boolean;
  isCollapsed: boolean;
  faderHeight?: number;
  onToggleCollapse: () => void;
  onStopSongs: () => void;
  onStopSfx: () => void;
  onStopPads: () => void;
  onStopMaster: () => void;
  onChange: (next: MixerConfig) => void;
}

interface VerticalFaderProps {
  label: string;
  barClass: string;
  value: number;
  heightPx: number;
  onChange: (val: number) => void;
}

const VerticalFader: React.FC<VerticalFaderProps> = ({
  label,
  barClass,
  value,
  heightPx,
  onChange,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return;
    const ratio = 1 - (clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, Math.round(ratio * 100) / 100));
    onChange(clamped);
  };

  const pct = Math.round(value * 100);

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={`${label} Volume`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      style={{ height: `${heightPx}px` }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        updateFromClientY(e.clientY);
      }}
      onPointerMove={(e) => {
        if (!dragging) return;
        updateFromClientY(e.clientY);
      }}
      onPointerUp={(e) => {
        if (dragging) {
          setDragging(false);
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
      }}
      onPointerCancel={() => setDragging(false)}
      onKeyDown={(e) => {
        let delta = 0;
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') delta = 0.02;
        if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') delta = -0.02;
        if (e.key === 'PageUp') delta = 0.1;
        if (e.key === 'PageDown') delta = -0.1;
        if (delta !== 0) {
          e.preventDefault();
          onChange(Math.max(0, Math.min(1, Math.round((value + delta) * 100) / 100)));
        }
      }}
      className="relative flex w-7 cursor-ns-resize touch-none select-none items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
    >
      {/* Fader Rail */}
      <div className="relative h-full w-2 overflow-hidden rounded-full bg-slate-950 ring-1 ring-slate-700/80">
        <div
          className={`absolute bottom-0 left-0 right-0 rounded-full opacity-80 ${barClass}`}
          style={{ height: `${pct}%` }}
        />
      </div>

      {/* Subtle Center & Quarter Tick Marks */}
      <div className="pointer-events-none absolute inset-y-1 left-0.5 flex flex-col justify-between opacity-35">
        <span className="h-px w-1.5 bg-slate-400" />
        <span className="h-px w-1 bg-slate-500" />
        <span className="h-px w-1.5 bg-slate-400" />
        <span className="h-px w-1 bg-slate-500" />
        <span className="h-px w-1.5 bg-slate-400" />
      </div>

      {/* Console Fader Cap */}
      <div
        className={`pointer-events-none absolute left-0.5 right-0.5 h-3.5 rounded border shadow-md transition-transform ${
          dragging
            ? 'scale-105 border-white bg-white'
            : 'border-slate-900 bg-slate-200'
        }`}
        style={{
          bottom: `calc(${pct}% - ${(pct / 100) * 14}px)`,
        }}
      >
        <div className="mx-1 mt-[5px] h-0.5 rounded-full bg-slate-700" />
      </div>
    </div>
  );
};

interface ChannelRowProps {
  label: string;
  accentClass: string;
  barClass: string;
  volume: number;
  muted: boolean;
  active: boolean;
  level: number;
  faderHeight: number;
  onVolume: (val: number) => void;
  onToggleMute: () => void;
  onStop: () => void;
}

const ChannelStrip: React.FC<ChannelRowProps> = ({
  label,
  accentClass,
  barClass,
  volume,
  muted,
  active,
  level,
  faderHeight,
  onVolume,
  onToggleMute,
  onStop,
}) => {
  const pct = Math.round(volume * 100);
  const meterPct = Math.min(100, Math.round(level * 100));

  return (
    <div className="flex flex-col items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111723] px-2 py-2">
      <div className={`text-[11px] font-bold tracking-wider ${accentClass}`}>
        {label}
      </div>

      {/* Fader + VU Meter side-by-side */}
      <div className="flex items-center gap-2 py-0.5">
        <VerticalFader
          label={label}
          barClass={barClass}
          value={volume}
          heightPx={faderHeight}
          onChange={onVolume}
        />

        {/* VU Meter Bar */}
        <div
          style={{ height: `${faderHeight}px` }}
          className="relative w-2.5 overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-800"
        >
          <div
            className={`absolute bottom-0 left-0 right-0 rounded-full transition-all duration-75 ${
              meterPct > 85 ? 'bg-rose-500' : barClass
            }`}
            style={{ height: `${meterPct}%` }}
          />
        </div>
      </div>

      <div className="font-mono text-[11px] text-slate-400">{pct}%</div>

      <button
        type="button"
        onClick={onToggleMute}
        className={`flex w-full items-center justify-center gap-1 rounded border py-1 text-[10px] font-bold tracking-wider transition ${
          muted
            ? 'border-rose-500/70 bg-rose-500/20 text-rose-300'
            : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-600'
        }`}
      >
        {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
        <span>{muted ? 'MUTED' : 'ON'}</span>
      </button>

      <button
        type="button"
        disabled={!active}
        onClick={onStop}
        title={`Dừng riêng kênh ${label}`}
        aria-label={`Stop ${label}`}
        className={`flex w-full items-center justify-center gap-1 rounded border py-1 text-[10px] font-bold tracking-wider transition ${
          active
            ? 'border-rose-500/70 bg-rose-500/20 text-rose-200 hover:bg-rose-500/35 active:scale-95'
            : 'cursor-not-allowed border-slate-800 bg-slate-900/60 text-slate-500 opacity-50'
        }`}
      >
        <Square className="h-2.5 w-2.5 fill-current" />
        <span>STOP</span>
      </button>
    </div>
  );
};

export const MixerPanel: React.FC<MixerPanelProps> = ({
  config,
  levels,
  songsActive,
  sfxActive,
  padsActive,
  isCollapsed,
  faderHeight = 108,
  onToggleCollapse,
  onStopSongs,
  onStopSfx,
  onStopPads,
  onStopMaster,
  onChange,
}) => {
  const masterActive = songsActive || sfxActive || padsActive;

  return (
    <div className="flex shrink-0 flex-col gap-2.5 rounded-xl border border-slate-800/90 bg-[#121722] p-3 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-emerald-400" />
          <h2 className="text-xs font-bold tracking-wider text-slate-200 uppercase">
            Stage Mixer (4 Kênh)
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {isCollapsed && (
            <>
              {songsActive && (
                <button
                  type="button"
                  onClick={onStopSongs}
                  className="flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/30"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  <span>Stop Song</span>
                </button>
              )}
              {sfxActive && (
                <button
                  type="button"
                  onClick={onStopSfx}
                  className="flex items-center gap-1 rounded border border-amber-500/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-amber-500/30"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  <span>Stop SFX</span>
                </button>
              )}
              {padsActive && (
                <button
                  type="button"
                  onClick={onStopPads}
                  className="flex items-center gap-1 rounded border border-violet-500/50 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-300 hover:bg-violet-500/30"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  <span>Stop Pads</span>
                </button>
              )}
            </>
          )}
          <span className="text-[11px] text-slate-400">
            {isCollapsed
              ? `Master ${Math.round(config.masterVolume * 100)}%${config.autoDuckPads ? ' • Auto-Duck' : ''}`
              : 'Limiter Active'}
          </span>
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCollapsed ? 'Mở rộng Stage Mixer' : 'Thu gọn Stage Mixer'}
            aria-label={isCollapsed ? 'Mở rộng Stage Mixer' : 'Thu gọn Stage Mixer'}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            {isCollapsed ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
            <span>{isCollapsed ? 'Mở rộng' : 'Thu gọn'}</span>
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <>
          <div className="grid grid-cols-4 gap-2">
        <ChannelStrip
          label="SONGS"
          accentClass="text-emerald-400"
          barClass="bg-emerald-400"
          volume={config.songsVolume}
          muted={config.songsMuted}
          active={songsActive}
          level={levels.songs}
          faderHeight={faderHeight}
          onVolume={(v) => onChange({ ...config, songsVolume: v })}
          onToggleMute={() => onChange({ ...config, songsMuted: !config.songsMuted })}
          onStop={onStopSongs}
        />
        <ChannelStrip
          label="SFX"
          accentClass="text-amber-400"
          barClass="bg-amber-400"
          volume={config.sfxVolume}
          muted={config.sfxMuted}
          active={sfxActive}
          level={levels.sfx}
          faderHeight={faderHeight}
          onVolume={(v) => onChange({ ...config, sfxVolume: v })}
          onToggleMute={() => onChange({ ...config, sfxMuted: !config.sfxMuted })}
          onStop={onStopSfx}
        />
        <ChannelStrip
          label="PADS"
          accentClass="text-violet-400"
          barClass="bg-violet-400"
          volume={config.padsVolume}
          muted={config.padsMuted}
          active={padsActive}
          level={levels.pads}
          faderHeight={faderHeight}
          onVolume={(v) => onChange({ ...config, padsVolume: v })}
          onToggleMute={() => onChange({ ...config, padsMuted: !config.padsMuted })}
          onStop={onStopPads}
        />
        <ChannelStrip
          label="MASTER"
          accentClass="text-sky-400"
          barClass="bg-sky-400"
          volume={config.masterVolume}
          muted={config.masterMuted}
          active={masterActive}
          level={levels.master}
          faderHeight={faderHeight}
          onVolume={(v) => onChange({ ...config, masterVolume: v })}
          onToggleMute={() =>
            onChange({ ...config, masterMuted: !config.masterMuted })
          }
          onStop={onStopMaster}
        />
      </div>

      {/* Auto-Ducking Control */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0D121B] px-3 py-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
          <input
            type="checkbox"
            checked={config.autoDuckPads}
            onChange={(e) =>
              onChange({ ...config, autoDuckPads: e.target.checked })
            }
            className="h-3.5 w-3.5 accent-violet-500"
          />
          <span>
            Auto-Duck <strong className="text-violet-300">Pads</strong> khi phát Bài
            hát
          </span>
        </label>

        {config.autoDuckPads && (
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span>Giảm</span>
            <input
              type="range"
              min={0.2}
              max={0.95}
              step={0.05}
              value={config.duckDepth}
              onChange={(e) =>
                onChange({ ...config, duckDepth: parseFloat(e.target.value) })
              }
              className="stage-slider w-20"
            />
            <span className="font-mono text-violet-300">
              -{Math.round(config.duckDepth * 100)}%
            </span>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
};
