import React, { useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import { BUILTIN_SFX } from '../audio/BuiltInSfx';
import { QuickPad } from '../types/show';

interface PadEditorModalProps {
  pad: QuickPad;
  isNew?: boolean;
  onSave: (pad: QuickPad, newAudioFile?: File) => void;
  onDelete?: (padId: string) => void;
  onClose: () => void;
}

const COLORS: QuickPad['color'][] = [
  'amber',
  'rose',
  'sky',
  'emerald',
  'violet',
  'cyan',
];

export const PadEditorModal: React.FC<PadEditorModalProps> = ({
  pad,
  isNew = false,
  onSave,
  onDelete,
  onClose,
}) => {
  const [draft, setDraft] = useState<QuickPad>({ ...pad });
  const [pendingFile, setPendingFile] = useState<File | undefined>(undefined);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      {
        ...draft,
        label: draft.label.trim() || 'SFX Pad',
        hotkey: draft.hotkey.trim().toUpperCase().slice(0, 1),
      },
      pendingFile,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-slate-700 bg-[#121826] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h3 className="text-base font-bold text-white">
            {isNew
              ? 'Thêm Quick SFX Pad Mới'
              : `Cấu Hình Quick SFX Pad ${pad.hotkey ? `[${pad.hotkey}]` : ''}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          <div className="grid grid-cols-3 gap-3">
            <label className="col-span-2 block">
              <span className="mb-1 block text-xs font-semibold text-slate-400">
                Tên nút bấm
              </span>
              <input
                type="text"
                value={draft.label}
                onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none focus:border-amber-500"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-400">
                Phím tắt
              </span>
              <input
                type="text"
                maxLength={1}
                value={draft.hotkey}
                onChange={(e) =>
                  setDraft({ ...draft, hotkey: e.target.value.toUpperCase() })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-center font-mono font-bold text-amber-300 outline-none focus:border-amber-500"
              />
            </label>
          </div>

          {/* Color picker */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-400">
              Màu nút
            </span>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDraft({ ...draft, color: c })}
                  className={`h-7 flex-1 rounded-md border text-[11px] font-bold capitalize transition ${
                    draft.color === c
                      ? 'border-white ring-2 ring-white/40'
                      : 'border-slate-700 opacity-70 hover:opacity-100'
                  } ${
                    c === 'amber'
                      ? 'bg-amber-500/40 text-amber-200'
                      : c === 'rose'
                        ? 'bg-rose-500/40 text-rose-200'
                        : c === 'sky'
                          ? 'bg-sky-500/40 text-sky-200'
                          : c === 'emerald'
                            ? 'bg-emerald-500/40 text-emerald-200'
                            : c === 'violet'
                              ? 'bg-violet-500/40 text-violet-200'
                              : 'bg-cyan-500/40 text-cyan-200'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Audio source */}
          <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-600 bg-slate-950/60 px-3 py-2.5 text-xs font-medium text-slate-300 hover:border-amber-400 hover:text-amber-300">
              <Upload className="h-4 w-4" />
              <span>
                {pendingFile
                  ? `Đã chọn: ${pendingFile.name}`
                  : draft.audioFileName
                    ? `File: ${draft.audioFileName} (Đổi file)`
                    : 'Upload file SFX riêng (MP3/WAV/OGG)'}
              </span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setPendingFile(f);
                    setDraft({
                      ...draft,
                      audioFileName: f.name,
                      builtInSfxId: undefined,
                    });
                  }
                }}
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">
                Hoặc chọn SFX có sẵn:
              </span>
              <select
                value={draft.builtInSfxId ?? ''}
                onChange={(e) => {
                  const val = e.target.value || undefined;
                  setPendingFile(undefined);
                  setDraft({
                    ...draft,
                    builtInSfxId: val,
                    audioFileId: val ? undefined : draft.audioFileId,
                    audioFileName: val ? undefined : draft.audioFileName,
                  });
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="">-- Không chọn --</option>
                {BUILTIN_SFX.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.durationSec}s)
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">
                Volume ({Math.round(draft.volume * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={draft.volume}
                onChange={(e) =>
                  setDraft({ ...draft, volume: parseFloat(e.target.value) })
                }
                className="stage-slider w-full"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">
                Fade Out (giây)
              </span>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={draft.fadeOutSec}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    fadeOutSec: Math.max(0, parseFloat(e.target.value) || 0),
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={draft.loop}
              onChange={(e) => setDraft({ ...draft, loop: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
            <span>Loop (Bấm lần 1 để phát, bấm lại để tắt mượt)</span>
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-800 px-5 py-3.5">
          {!isNew && onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(pad.id)}
              className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa Pad</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={draft.label.trim().length === 0}
              className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Lưu Pad
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
