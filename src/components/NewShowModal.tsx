import React, { useState } from 'react';
import { FilePlus2, Sparkles, X } from 'lucide-react';

interface NewShowModalProps {
  defaultName: string;
  onCreate: (name: string, mode: 'blank' | 'demo') => void;
  onClose: () => void;
}

export const NewShowModal: React.FC<NewShowModalProps> = ({
  defaultName,
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState(defaultName);
  const [mode, setMode] = useState<'blank' | 'demo'>('blank');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(name.trim() || defaultName, mode);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-slate-700 bg-[#121826] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h3 className="text-base font-bold text-white">Tạo Vở Kịch Mới</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-400">
              Tên vở kịch / chương trình
            </span>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Đêm Nhạc Kịch Mùa Thu"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none focus:border-emerald-500"
            />
          </label>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-400">
              Khởi tạo từ
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMode('blank')}
                className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition ${
                  mode === 'blank'
                    ? 'border-emerald-500 bg-emerald-500/15 text-white'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <FilePlus2 className="h-4 w-4 text-emerald-400" />
                  <span>Vở kịch trống</span>
                </div>
                <span className="text-[11px] text-slate-400">
                  Sạch sẽ để bạn tự nạp bài hát &amp; SFX riêng
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMode('demo')}
                className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition ${
                  mode === 'demo'
                    ? 'border-violet-500 bg-violet-500/15 text-white'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Sparkles className="h-4 w-4 text-violet-400" />
                  <span>Bản mẫu (Demo)</span>
                </div>
                <span className="text-[11px] text-slate-400">
                  Có sẵn 2 hồi, Cue mẫu &amp; 12 Quick SFX
                </span>
              </button>
            </div>
          </div>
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
            disabled={name.trim().length === 0}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Tạo Vở Kịch
          </button>
        </div>
      </form>
    </div>
  );
};
