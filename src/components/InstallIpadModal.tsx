import React from 'react';
import { Share, Smartphone, SquarePlus, Volume2, X } from 'lucide-react';

interface InstallIpadModalProps {
  onClose: () => void;
}

export const InstallIpadModal: React.FC<InstallIpadModalProps> = ({
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#121826] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <Smartphone className="h-5 w-5 text-emerald-400" />
            <span>Cài StageCue Studio Thành App Trên iPad</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3.5 p-5 text-xs leading-relaxed text-slate-300">
          <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-bold text-emerald-300">
              1
            </span>
            <div>
              <strong className="text-white">Mở bằng Safari trên iPad</strong>
              <p className="mt-0.5 text-slate-400">
                Mở URL của StageCue Studio trong trình duyệt{' '}
                <strong className="text-slate-200">Safari</strong> (bắt buộc dùng
                Safari trên iPadOS để cài app toàn màn hình).
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-500/20 font-bold text-sky-300">
              2
            </span>
            <div>
              <strong className="flex items-center gap-1.5 text-white">
                <span>Bấm nút Chia sẻ (Share)</span>
                <Share className="h-3.5 w-3.5 text-sky-400" />
              </strong>
              <p className="mt-0.5 text-slate-400">
                Chạm biểu tượng hình vuông có mũi tên hướng lên ở thanh công cụ
                trên cùng của Safari.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500/20 font-bold text-violet-300">
              3
            </span>
            <div>
              <strong className="flex items-center gap-1.5 text-white">
                <span>Chọn &ldquo;Thêm vào MH chính&rdquo; (Add to Home Screen)</span>
                <SquarePlus className="h-3.5 w-3.5 text-violet-400" />
              </strong>
              <p className="mt-0.5 text-slate-400">
                Bấm <strong>Add / Thêm</strong> để tạo icon <strong>StageCue</strong>{' '}
                ngay trên màn hình chính iPad — mở lên chạy toàn màn hình không
                thanh địa chỉ.
              </p>
            </div>
          </div>

          <div className="space-y-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-100">
            <div className="flex items-center gap-1.5 font-bold text-amber-300">
              <Volume2 className="h-4 w-4" />
              <span>Lưu ý quan trọng khi diễn Live bằng iPad</span>
            </div>
            <ul className="list-disc space-y-1 pl-4 text-[11px] text-amber-100/90">
              <li>
                <strong>Chạy 100% offline:</strong> Deploy app lên HTTPS (Vercel /
                Netlify / Cloudflare Pages) rồi mở 1 lần trên iPad để Service Worker
                cache toàn bộ app. Sau đó tắt Wi-Fi vẫn chạy bình thường.
              </li>
              <li>
                <strong>Tắt chế độ im lặng (Silent Mode):</strong> Trong Control
                Center iPad hãy đảm bảo nút Chuông không bị tắt để Web Audio phát ra
                loa/mixer ngoài.
              </li>
              <li>
                <strong>Nút Giữ sáng:</strong> Bật nút <strong>Giữ sáng</strong> trên
                thanh công cụ để iPad không tự khóa màn hình giữa vở diễn.
              </li>
            </ul>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
};
