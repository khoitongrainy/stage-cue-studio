import React, { useState } from 'react';
import { Music, Plus, Trash2, Upload, X } from 'lucide-react';
import { ALL_NOTE_KEYS, CustomPadPack, NoteKey } from '../types/show';

interface CustomPadModalProps {
  customPacks: CustomPadPack[];
  onCreatePack: (
    name: string,
    keyFiles: Partial<Record<NoteKey, File>>,
  ) => Promise<void>;
  onDeletePack: (packId: string) => void;
  onClose: () => void;
}

const KEY_PATTERNS: { key: NoteKey; regex: RegExp }[] = [
  { key: 'C#', regex: /(?:^|[^a-z])(c#|cs|db)(?:$|[^a-z])/i },
  { key: 'D#', regex: /(?:^|[^a-z])(d#|ds|eb)(?:$|[^a-z])/i },
  { key: 'F#', regex: /(?:^|[^a-z])(f#|fs|gb)(?:$|[^a-z])/i },
  { key: 'G#', regex: /(?:^|[^a-z])(g#|gs|ab)(?:$|[^a-z])/i },
  { key: 'A#', regex: /(?:^|[^a-z])(a#|as|bb)(?:$|[^a-z])/i },
  { key: 'C', regex: /(?:^|[^a-z#])c(?:$|[^a-z#])/i },
  { key: 'D', regex: /(?:^|[^a-z#])d(?:$|[^a-z#])/i },
  { key: 'E', regex: /(?:^|[^a-z#])e(?:$|[^a-z#])/i },
  { key: 'F', regex: /(?:^|[^a-z#])f(?:$|[^a-z#])/i },
  { key: 'G', regex: /(?:^|[^a-z#])g(?:$|[^a-z#])/i },
  { key: 'A', regex: /(?:^|[^a-z#])a(?:$|[^a-z#])/i },
  { key: 'B', regex: /(?:^|[^a-z#])b(?:$|[^a-z#])/i },
];

function detectKeyFromFilename(filename: string): NoteKey | null {
  const base = filename.replace(/\.[^.]+$/, '');
  for (const { key, regex } of KEY_PATTERNS) {
    if (regex.test(base)) return key;
  }
  return null;
}

export const CustomPadModal: React.FC<CustomPadModalProps> = ({
  customPacks,
  onCreatePack,
  onDeletePack,
  onClose,
}) => {
  const [packName, setPackName] = useState('Ambient Pad Riêng');
  const [singleRootKey, setSingleRootKey] = useState<NoteKey>('C');
  const [stagedFiles, setStagedFiles] = useState<Partial<Record<NoteKey, File>>>(
    {},
  );
  const [saving, setSaving] = useState(false);

  const handleMultiFiles = (files: File[]) => {
    if (files.length === 1) {
      const detected = detectKeyFromFilename(files[0].name) ?? singleRootKey;
      setSingleRootKey(detected);
      setStagedFiles({ [detected]: files[0] });
      return;
    }

    const next: Partial<Record<NoteKey, File>> = { ...stagedFiles };
    files.forEach((f, idx) => {
      const detected =
        detectKeyFromFilename(f.name) ??
        ALL_NOTE_KEYS[idx % ALL_NOTE_KEYS.length];
      next[detected] = f;
    });
    setStagedFiles(next);
  };

  const stagedCount = Object.values(stagedFiles).filter(Boolean).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stagedCount === 0 || saving) return;
    setSaving(true);
    try {
      await onCreatePack(
        packName.trim() || 'Ambient Pad Riêng',
        stagedFiles,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-700 bg-[#121826] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <Music className="h-5 w-5 text-violet-400" />
            <span>Nạp Bộ Ambient Pad Riêng</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-300">
              Tên bộ Ambient Pad
            </span>
            <input
              type="text"
              value={packName}
              onChange={(e) => setPackName(e.target.value)}
              placeholder="Ví dụ: Worship Shimmer Pad, Cello Pad..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
            />
          </label>

          {/* Upload 1 or multiple audio files */}
          <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-900/60 p-3.5">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-violet-500/50 bg-slate-950/60 px-4 py-4 text-center transition hover:border-violet-400 hover:bg-violet-500/5">
              <Upload className="h-5 w-5 text-violet-400" />
              <span className="font-semibold text-slate-200">
                Chọn 1 file gốc (tự chia 12 tông) hoặc tối đa 12 file MP3/WAV/M4A
              </span>
              <span className="text-[11px] text-slate-400">
                Tên file chứa C, C#, D, Eb, F#, G, Bb... sẽ tự động khớp đúng phím!
              </span>
              <input
                type="file"
                multiple
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length > 0) handleMultiFiles(files);
                }}
              />
            </label>

            {stagedCount === 1 && (
              <div className="flex items-center justify-between gap-2 rounded bg-slate-800/70 px-3 py-2">
                <span className="text-slate-300">
                  Tông gốc của file (các tông khác tự dịch cao độ):
                </span>
                <select
                  value={singleRootKey}
                  onChange={(e) => {
                    const nextKey = e.target.value as NoteKey;
                    const singleFile = Object.values(stagedFiles).find(Boolean);
                    setSingleRootKey(nextKey);
                    if (singleFile) setStagedFiles({ [nextKey]: singleFile });
                  }}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1 font-mono font-bold text-violet-300"
                >
                  {ALL_NOTE_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {stagedCount > 0 && (
              <div className="grid grid-cols-4 gap-1.5 pt-1 sm:grid-cols-6">
                {ALL_NOTE_KEYS.map((k) => {
                  const file = stagedFiles[k];
                  return (
                    <div
                      key={k}
                      className={`rounded border px-2 py-1.5 text-center ${
                        file
                          ? 'border-violet-500/60 bg-violet-500/15 text-violet-200'
                          : 'border-slate-800 bg-slate-950/60 text-slate-500'
                      }`}
                    >
                      <div className="font-mono font-bold">{k}</div>
                      <div className="truncate text-[10px]">
                        {file ? file.name : 'Auto'}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Existing Custom Packs */}
          {customPacks.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-400">
                Các bộ Pad đã nạp trong vở này:
              </div>
              <div className="space-y-1.5">
                {customPacks.map((pack) => (
                  <div
                    key={pack.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2"
                  >
                    <div>
                      <span className="font-semibold text-slate-200">
                        {pack.name}
                      </span>
                      <span className="ml-2 text-[11px] text-slate-400">
                        ({Object.keys(pack.keyFiles).length} file gốc)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeletePack(pack.id)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                      title="Xóa bộ Pad này"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-800 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={stagedCount === 0 || saving}
            className="flex items-center gap-1 rounded-lg bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{saving ? 'Đang lưu...' : 'Tạo & Dùng Ngay'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
