import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Cue } from '../types/show';

interface StandbyGoBannerProps {
  standbyCue: Cue | null;
  onGo: () => void;
  onPrevStandby: () => void;
  onNextStandby: () => void;
}

export const StandbyGoBanner: React.FC<StandbyGoBannerProps> = ({
  standbyCue,
  onGo,
  onPrevStandby,
  onNextStandby,
}) => {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#151C2A] p-3.5 shadow-lg">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
          <span>STANDBY CUE</span>
          {standbyCue && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-emerald-300">
              #{standbyCue.cueNumber}
            </span>
          )}
        </div>

        {standbyCue ? (
          <>
            <div className="truncate text-sm font-bold text-white sm:text-base">
              {standbyCue.name}
            </div>
            {standbyCue.notes && (
              <div className="mt-0.5 line-clamp-1 text-xs text-slate-300">
                {standbyCue.notes}
              </div>
            )}
          </>
        ) : (
          <div className="text-xs text-slate-400">
            Chưa có Cue nào. Thêm bài hát hoặc SFX bên phải.
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={onPrevStandby}
            title="Cue trước (↑)"
            className="flex min-h-[28px] min-w-[32px] items-center justify-center rounded-md border border-slate-700 bg-slate-800/80 p-1 text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNextStandby}
            title="Cue kế tiếp (↓)"
            className="flex min-h-[28px] min-w-[32px] items-center justify-center rounded-md border border-slate-700 bg-slate-800/80 p-1 text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          disabled={!standbyCue}
          onClick={onGo}
          className="flex h-14 min-w-[104px] flex-col items-center justify-center rounded-xl border border-emerald-400/60 bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 text-slate-950 shadow-lg shadow-emerald-600/30 transition hover:from-emerald-400 hover:to-emerald-500 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:min-w-[120px]"
        >
          <span className="text-lg font-black tracking-widest">GO</span>
          <span className="text-[10px] font-bold tracking-wider opacity-80">
            SPACEBAR
          </span>
        </button>
      </div>
    </div>
  );
};
