import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { BUILTIN_SFX } from '../audio/BuiltInSfx';
import {
  ALL_NOTE_KEYS,
  Cue,
  CueType,
  CustomPadPack,
  NoteKey,
  OverlapMode,
  PadPreset,
  PadVoicing,
  Scene,
} from '../types/show';

interface CueEditorModalProps {
  cue: Cue;
  scenes: Scene[];
  customPadPacks?: CustomPadPack[];
  isNew: boolean;
  onSave: (cue: Cue, newAudioFile?: File) => void;
  onClose: () => void;
}

export const CueEditorModal: React.FC<CueEditorModalProps> = ({
  cue,
  scenes,
  customPadPacks = [],
  isNew,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<Cue>({ ...cue });
  const [pendingFile, setPendingFile] = useState<File | undefined>(undefined);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      {
        ...draft,
        name: draft.name.trim() || 'Cue Mới',
        cueNumber: draft.cueNumber.trim() || '1.0',
      },
      pendingFile,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-700 bg-[#121826] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h3 className="text-base font-bold text-white">
            {isNew ? 'Thêm Cue Mới' : `Chỉnh Sửa Cue #${cue.cueNumber}`}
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
          {/* Row 1: Number, Type, Scene */}
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-400">
                Số Cue
              </span>
              <input
                type="text"
                value={draft.cueNumber}
                onChange={(e) =>
                  setDraft({ ...draft, cueNumber: e.target.value })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white outline-none focus:border-emerald-500"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-400">
                Loại Cue
              </span>
              <select
                value={draft.type}
                onChange={(e) =>
                  setDraft({ ...draft, type: e.target.value as CueType })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none focus:border-emerald-500"
              >
                <option value="song">Bài hát (Song)</option>
                <option value="sfx">Hiệu ứng (SFX)</option>
                <option value="ambient">Ambient Pad</option>
                <option value="note">Ghi chú (Note)</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-400">
                Cảnh / Hồi
              </span>
              <select
                value={draft.sceneId}
                onChange={(e) => setDraft({ ...draft, sceneId: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none focus:border-emerald-500"
              >
                {scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Cue Name */}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-400">
              Tên Cue
            </span>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Ví dụ: Bài 2 - Khúc Ca Mùa Đông"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none focus:border-emerald-500"
            />
          </label>

          {/* Audio Source for Song or SFX */}
          {(draft.type === 'song' || draft.type === 'sfx') && (
            <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3.5">
              <div className="text-xs font-bold tracking-wider text-slate-300 uppercase">
                Nguồn Âm Thanh
              </div>

              {/* Upload audio */}
              <div>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-600 bg-slate-950/60 px-4 py-3 text-xs font-medium text-slate-300 transition hover:border-emerald-500 hover:text-emerald-300">
                  <Upload className="h-4 w-4" />
                  <span>
                    {pendingFile
                      ? `Đã chọn: ${pendingFile.name}`
                      : draft.audioFileName
                        ? `File hiện tại: ${draft.audioFileName} (Bấm để đổi)`
                        : 'Chọn file MP3 / WAV / OGG / M4A từ máy tính'}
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
              </div>

              {draft.type === 'sfx' && (
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">
                    Hoặc dùng bộ SFX tạo sẵn (Web Audio):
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
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="">-- Không chọn SFX tạo sẵn --</option>
                    {BUILTIN_SFX.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.category} • {s.durationSec}s)
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          {/* Ambient Pad Cue Config */}
          {draft.type === 'ambient' && (
            <div className="space-y-3 rounded-lg border border-violet-500/30 bg-violet-500/5 p-3.5">
              <div className="text-xs font-bold tracking-wider text-violet-300 uppercase">
                Điều Khiển Ambient Pad Khi Chạy Cue
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">
                    Hành động
                  </span>
                  <select
                    value={draft.ambientAction ?? 'play'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        ambientAction: e.target.value as 'play' | 'stop',
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="play">Chuyển tông / Bật</option>
                    <option value="stop">Tắt Pad (Fade Out)</option>
                  </select>
                </label>

                {draft.ambientAction !== 'stop' && (
                  <>
                    <label className="block">
                      <span className="mb-1 block text-xs text-slate-400">
                        Tông (Key)
                      </span>
                      <select
                        value={draft.ambientKey ?? 'C'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            ambientKey: e.target.value as NoteKey,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white"
                      >
                        {ALL_NOTE_KEYS.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-xs text-slate-400">
                        Voicing
                      </span>
                      <select
                        value={draft.ambientVoicing ?? 'neutral'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            ambientVoicing: e.target.value as PadVoicing,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="neutral">5th / Neutral</option>
                        <option value="major">Major</option>
                        <option value="minor">Minor</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-xs text-slate-400">
                        Chất âm
                      </span>
                      <select
                        value={draft.ambientPreset ?? 'studio-warm'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            ambientPreset: e.target.value as PadPreset,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                      >
                        <optgroup label="Studio Pads (Âm thanh thật)">
                          <option value="studio-warm">Studio Warm Pad</option>
                          <option value="studio-shimmer">Studio Shimmer Pad</option>
                          <option value="studio-strings">Studio Strings Pad</option>
                          <option value="studio-piano">Studio Piano Pad</option>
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
                          <option value="warm-analog">Warm Analog</option>
                          <option value="shimmer">Shimmer</option>
                          <option value="dark-strings">Dark Strings</option>
                          <option value="cathedral-organ">Cathedral Organ</option>
                        </optgroup>
                      </select>
                    </label>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Playback Params */}
          {draft.type !== 'note' && draft.type !== 'ambient' && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                  Fade In (giây)
                </span>
                <input
                  type="number"
                  min={0}
                  max={15}
                  step={0.1}
                  value={draft.fadeInSec}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      fadeInSec: Math.max(0, parseFloat(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-slate-400">
                  Fade Out (giây)
                </span>
                <input
                  type="number"
                  min={0}
                  max={15}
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

              <label className="block">
                <span className="mb-1 block text-xs text-slate-400">
                  Chế độ phát
                </span>
                <select
                  value={draft.overlapMode}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      overlapMode: e.target.value as OverlapMode,
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="stop-previous">Ngắt bài trước</option>
                  <option value="overlap">Chồng tiếng (Overlap)</option>
                </select>
              </label>
            </div>
          )}

          {draft.type !== 'note' && draft.type !== 'ambient' && (
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={draft.loop}
                onChange={(e) => setDraft({ ...draft, loop: e.target.checked })}
                className="h-4 w-4 accent-emerald-500"
              />
              <span>Lặp lại liên tục (Loop) cho tới khi bấm Stop / Fade</span>
            </label>
          )}

          {/* Script Notes */}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-400">
              Ghi chú kịch bản (lời thoại kích hoạt, ánh sáng...)
            </span>
            <textarea
              rows={2}
              value={draft.notes ?? ''}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Ví dụ: Bấm ngay sau câu thoại cuối của nhân vật chính..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-800 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Lưu Cue
          </button>
        </div>
      </form>
    </div>
  );
};
