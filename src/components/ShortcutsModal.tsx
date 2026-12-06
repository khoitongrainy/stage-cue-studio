import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'Space', desc: 'GO — Kích hoạt Cue đang Standby và tự động chuyển sang Cue kế tiếp' },
  { keys: '↑ / ↓', desc: 'Di chuyển thanh Standby lên / xuống trong Cue List' },
  { keys: 'Esc', desc: 'FADE ALL — Giảm mượt toàn bộ nhạc, SFX và Ambient Pad trong 2 giây' },
  { keys: 'Shift + Esc', desc: 'PANIC (Hard Stop) — Cắt toàn bộ âm thanh ngay lập tức' },
  { keys: 'Cmd / Ctrl + S', desc: 'Lưu vở kịch hiện tại thành file .stagecue.zip (kèm toàn bộ audio)' },
  { keys: '1 – 9, 0, Q, W', desc: 'Trigger nhanh các nút Quick SFX Pads (bấm lại để tắt nếu đang Loop)' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#121826] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <Keyboard className="h-5 w-5 text-emerald-400" />
            <span>Phím Tắt &amp; Vận Hành Nhanh</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          {SHORTCUTS.map((s) => (
            <div
              key={s.keys}
              className="flex items-start justify-between gap-4 rounded-lg border border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5"
            >
              <kbd className="shrink-0 rounded border border-slate-600 bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
                {s.keys}
              </kbd>
              <span className="text-right text-xs leading-relaxed text-slate-300">
                {s.desc}
              </span>
            </div>
          ))}

          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs leading-relaxed text-sky-200">
            <strong>Mẹo diễn Live:</strong> Bạn có thể kéo thả trực tiếp file MP3/WAV/OGG/M4A
            từ máy tính vào <strong>Cue List</strong> để tạo Cue mới, hoặc thả thẳng lên một ô{' '}
            <strong>Quick SFX Pad</strong>. Toàn bộ dữ liệu được lưu offline trong trình duyệt.
          </div>
        </div>
      </div>
    </div>
  );
};
