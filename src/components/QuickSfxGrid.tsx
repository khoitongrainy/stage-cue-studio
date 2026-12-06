import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Repeat,
  Square,
  Upload,
  Zap,
} from 'lucide-react';
import { ActivePlayback, QuickPad } from '../types/show';

interface QuickSfxGridProps {
  pads: QuickPad[];
  activePlaybacks: ActivePlayback[];
  isCollapsed: boolean;
  isMaximized: boolean;
  className?: string;
  onToggleCollapse: () => void;
  onToggleMaximize: () => void;
  onTriggerPad: (pad: QuickPad) => void;
  onStopPad?: (padId: string, fadeSec: number) => void;
  onEditPad: (pad: QuickPad) => void;
  onAddPad: () => void;
  onUploadFilesToPads: (files: File[]) => void;
  onDropAudioFileToPad: (file: File, padId: string) => void;
}

const COLOR_STYLES: Record<
  QuickPad['color'],
  { idle: string; active: string; badge: string }
> = {
  amber: {
    idle: 'border-amber-500/30 bg-[#181B24] hover:border-amber-400/70',
    active:
      'border-amber-400 bg-amber-500/25 shadow-[0_0_20px_rgba(245,158,11,0.35)]',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  rose: {
    idle: 'border-rose-500/30 bg-[#181B24] hover:border-rose-400/70',
    active:
      'border-rose-400 bg-rose-500/25 shadow-[0_0_20px_rgba(244,63,94,0.35)]',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  sky: {
    idle: 'border-sky-500/30 bg-[#181B24] hover:border-sky-400/70',
    active:
      'border-sky-400 bg-sky-500/25 shadow-[0_0_20px_rgba(14,165,233,0.35)]',
    badge: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  emerald: {
    idle: 'border-emerald-500/30 bg-[#181B24] hover:border-emerald-400/70',
    active:
      'border-emerald-400 bg-emerald-500/25 shadow-[0_0_20px_rgba(16,185,129,0.35)]',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  violet: {
    idle: 'border-violet-500/30 bg-[#181B24] hover:border-violet-400/70',
    active:
      'border-violet-400 bg-violet-500/25 shadow-[0_0_20px_rgba(139,92,246,0.35)]',
    badge: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
  },
  cyan: {
    idle: 'border-cyan-500/30 bg-[#181B24] hover:border-cyan-400/70',
    active:
      'border-cyan-400 bg-cyan-500/25 shadow-[0_0_20px_rgba(6,182,212,0.35)]',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  },
};

export const QuickSfxGrid: React.FC<QuickSfxGridProps> = ({
  pads,
  activePlaybacks,
  isCollapsed,
  isMaximized,
  className = '',
  onToggleCollapse,
  onToggleMaximize,
  onTriggerPad,
  onStopPad,
  onEditPad,
  onAddPad,
  onUploadFilesToPads,
  onDropAudioFileToPad,
}) => {
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#121722] p-3.5 shadow-lg ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-400" />
          <h2 className="text-xs font-bold tracking-wider text-slate-200 uppercase">
            Quick SFX Pads ({pads.length})
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            title="Upload một hoặc nhiều file audio để tạo ngay các nút Quick SFX"
            className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/25"
          >
            <Upload className="h-3 w-3" />
            <span>Nạp File SFX</span>
          </button>
          <input
            ref={uploadInputRef}
            type="file"
            multiple
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) {
                onUploadFilesToPads(files);
                e.target.value = '';
              }
            }}
          />

          <button
            type="button"
            onClick={onAddPad}
            title="Thêm nút Quick SFX Pad mới"
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
          >
            <Plus className="h-3 w-3" />
            <span>Thêm Pad</span>
          </button>

          {!isMaximized && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={isCollapsed ? 'Mở rộng Quick SFX Pads' : 'Thu gọn Quick SFX Pads'}
              aria-label={isCollapsed ? 'Mở rộng Quick SFX Pads' : 'Thu gọn Quick SFX Pads'}
              className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              {isCollapsed ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
              <span>{isCollapsed ? 'Mở rộng' : 'Thu gọn'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMaximize}
            title={isMaximized ? 'Thu nhỏ về 2 cột' : 'Phóng to Quick SFX Pads'}
            aria-label={isMaximized ? 'Thu nhỏ Quick SFX Pads' : 'Phóng to Quick SFX Pads'}
            className={`rounded-md border p-1 transition ${
              isMaximized
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            {isMaximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {isCollapsed && !isMaximized ? null : pads.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-[#0E131D] px-4 py-6 text-center text-xs text-slate-400">
          Chưa có nút SFX nhanh nào. Bấm <strong>+ Nạp File SFX</strong> hoặc{' '}
          <strong>+ Thêm Pad</strong> để thêm hiệu ứng riêng.
        </div>
      ) : (
        <div
          className={`grid min-h-0 flex-1 content-start gap-2 overflow-y-auto pr-0.5 ${
            isMaximized
              ? 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6'
              : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4'
          }`}
        >
          {pads.map((pad) => {
            const isPlaying = activePlaybacks.some(
              (p) => p.sourceKind === 'pad' && p.sourceId === pad.id,
            );
            const theme = COLOR_STYLES[pad.color];
            const isOver = dragOverId === pad.id;

            return (
              <div
                key={pad.id}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('Files')) {
                    e.preventDefault();
                    setDragOverId(pad.id);
                  }
                }}
                onDragLeave={() => setDragOverId(null)}
                onDrop={(e) => {
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('audio/')) {
                    e.preventDefault();
                    setDragOverId(null);
                    onDropAudioFileToPad(file, pad.id);
                  }
                }}
                className={`group relative min-h-[78px] rounded-xl border transition-all ${
                  isOver
                    ? 'border-emerald-400 bg-emerald-500/20'
                    : isPlaying
                      ? theme.active
                      : theme.idle
                }`}
              >
                <button
                  type="button"
                  onClick={() => onTriggerPad(pad)}
                  className="flex h-full w-full flex-col justify-between rounded-xl p-2.5 text-left active:scale-95"
                >
                  <div className="flex items-center gap-1 pr-10">
                    {pad.hotkey ? (
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${theme.badge}`}
                      >
                        {pad.hotkey}
                      </span>
                    ) : (
                      <span className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-400">
                        SFX
                      </span>
                    )}
                    {pad.loop && (
                      <Repeat
                        className={`h-3 w-3 ${
                          isPlaying ? 'animate-spin text-white' : 'text-slate-400'
                        }`}
                      />
                    )}
                  </div>

                  <div className="mt-1.5">
                    <div className="line-clamp-2 text-xs font-bold leading-tight text-slate-100">
                      {pad.label}
                    </div>
                    {pad.audioFileName && (
                      <div className="mt-0.5 truncate text-[10px] text-slate-400">
                        {pad.audioFileName}
                      </div>
                    )}
                  </div>
                </button>

                <div className="absolute right-1.5 top-1.5 z-10 flex items-center gap-1">
                  {isPlaying && onStopPad && (
                    <button
                      type="button"
                      onClick={() => onStopPad(pad.id, pad.fadeOutSec || 0.3)}
                      title={`Dừng "${pad.label}"`}
                      aria-label={`Stop ${pad.label}`}
                      className="flex min-h-[28px] min-w-[28px] items-center justify-center rounded border border-rose-500/70 bg-rose-500/25 p-1 text-rose-200 transition hover:bg-rose-500/45"
                    >
                      <Square className="h-3 w-3 fill-current" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditPad(pad)}
                    title="Chỉnh sửa Pad"
                    aria-label="Chỉnh sửa Pad"
                    className="flex min-h-[28px] min-w-[28px] items-center justify-center rounded p-1 text-slate-400 opacity-80 transition hover:bg-slate-800 hover:text-white group-hover:opacity-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
