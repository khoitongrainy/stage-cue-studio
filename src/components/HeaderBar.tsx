import React, { useRef, useState } from 'react';
import {
  AlertOctagon,
  FileDown,
  FolderOpen,
  FolderPlus,
  HelpCircle,
  Pencil,
  Save,
  Smartphone,
  Sun,
  Trash2,
  Volume2,
  Waves,
} from 'lucide-react';
import { canUseNativeOpenPicker, pickShowFile, ShowFileHandle } from '../storage/showBundle';
import { Show } from '../types/show';

interface HeaderBarProps {
  shows: Show[];
  activeShow: Show;
  linkedFileName?: string | null;
  audioState: AudioContextState | 'uninitialized';
  wakeLockActive: boolean;
  isStandalone: boolean;
  onSelectShow: (id: string) => void;
  onOpenNewShowModal: () => void;
  onRenameShow: (newName: string) => void;
  onDeleteShow: (id: string) => void;
  onSaveShowFile: () => void;
  onSaveShowFileAs: () => void;
  onOpenShowFile: (file: File, handle?: ShowFileHandle | null) => void;
  onFadeAll: () => void;
  onHardStopAll: () => void;
  onOpenShortcuts: () => void;
  onOpenInstallIpad: () => void;
  onToggleWakeLock: () => void;
  onActivateAudio: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  shows,
  activeShow,
  linkedFileName,
  audioState,
  wakeLockActive,
  isStandalone,
  onSelectShow,
  onOpenNewShowModal,
  onRenameShow,
  onDeleteShow,
  onSaveShowFile,
  onSaveShowFileAs,
  onOpenShowFile,
  onFadeAll,
  onHardStopAll,
  onOpenShortcuts,
  onOpenInstallIpad,
  onToggleWakeLock,
  onActivateAudio,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(activeShow.name);

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== activeShow.name) {
      onRenameShow(trimmed);
    }
    setEditingName(false);
  };

  const handleOpenClick = async () => {
    if (canUseNativeOpenPicker()) {
      try {
        const picked = await pickShowFile();
        if (picked) {
          onOpenShowFile(picked.file, picked.handle);
        }
        return;
      } catch {
        // Fallback to standard file input if picker blocked
      }
    }
    fileInputRef.current?.click();
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800/90 bg-[#101520] px-3 py-1.5 shadow-lg">
      {/* Brand + Show Selector */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-1.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-slate-950 shadow-md shadow-emerald-500/20">
            <Waves className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="text-xs font-bold tracking-wide text-white sm:text-sm">
              STAGECUE <span className="hidden text-emerald-400 xl:inline">STUDIO</span>
            </div>
            <div className="hidden text-[11px] text-slate-400 xl:block">
              Musical Theater Soundboard &amp; Pads
            </div>
          </div>
        </div>

        <div className="hidden h-5 w-px bg-slate-800 xl:block" />

        {/* Show Switcher */}
        <div className="flex items-center gap-1">
          {editingName ? (
            <input
              type="text"
              value={draftName}
              autoFocus
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') setEditingName(false);
              }}
              className="rounded-md border border-emerald-500 bg-slate-900 px-2 py-1 text-xs font-medium text-white outline-none sm:text-sm"
            />
          ) : (
            <select
              value={activeShow.id}
              onChange={(e) => onSelectShow(e.target.value)}
              className="max-w-[125px] rounded-md border border-slate-700 bg-[#171F2E] px-2 py-1 text-xs font-medium text-slate-100 outline-none transition hover:border-slate-500 focus:border-emerald-500 xl:max-w-[210px] xl:text-sm"
              aria-label="Chọn Vở Kịch"
            >
              {shows.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => {
              setDraftName(activeShow.name);
              setEditingName(true);
            }}
            title="Đổi tên Vở Kịch"
            className="rounded-md border border-slate-800 bg-slate-900/70 p-1.5 text-slate-400 transition hover:border-slate-700 hover:text-white"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenNewShowModal}
            title="Tạo Vở Kịch mới"
            className="flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <FolderPlus className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden xl:inline">Vở mới</span>
          </button>

          {shows.length > 1 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Xóa vở kịch "${activeShow.name}"?`)) {
                  onDeleteShow(activeShow.id);
                }
              }}
              title="Xóa Vở Kịch hiện tại"
              className="rounded-md border border-slate-800 bg-slate-900/70 p-1.5 text-slate-400 transition hover:border-rose-500/50 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Save / Open Show File (.stagecue.zip) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSaveShowFile}
            title={
              linkedFileName
                ? `Lưu đè vào file: ${linkedFileName} (Cmd/Ctrl+S)`
                : 'Lưu vở kịch + toàn bộ audio thành file .stagecue.zip (Cmd/Ctrl+S)'
            }
            className="flex items-center gap-1.5 rounded-md border border-sky-500/50 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
          >
            <Save className="h-3.5 w-3.5 text-sky-400" />
            <span>Lưu File</span>
          </button>

          {linkedFileName && (
            <button
              type="button"
              onClick={onSaveShowFileAs}
              title={`Lưu thành file khác (hiện tại: ${linkedFileName})`}
              className="flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-800/70 px-2 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              <FileDown className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden md:inline">Lưu thành...</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenClick}
            title="Mở file vở kịch (.stagecue.zip)"
            className="flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
          >
            <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
            <span>Mở File</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,.stagecue.zip"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                onOpenShowFile(f, null);
                e.target.value = '';
              }
            }}
          />
        </div>
      </div>

      {/* Right Controls: Audio Ready + Wake Lock + Install iPad + Shortcuts + PANIC */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onActivateAudio}
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide transition ${
            audioState === 'running'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
          }`}
          title="Trạng thái Web Audio Engine"
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span>{audioState === 'running' ? 'AUDIO READY' : 'BẬT AUDIO'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleWakeLock}
          title="Giữ màn hình iPad/Laptop luôn sáng khi đang diễn"
          className={`flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold transition ${
            wakeLockActive
              ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
              : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500 hover:text-white'
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Giữ sáng</span>
        </button>

        {!isStandalone && (
          <button
            type="button"
            onClick={onOpenInstallIpad}
            title="Hướng dẫn cài đặt thành App toàn màn hình trên iPad"
            className="flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Cài iPad</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Phím tắt & Hướng dẫn"
          className="rounded-md border border-slate-700 bg-slate-800/70 p-1.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          <HelpCircle className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5 pl-0.5">
          <button
            type="button"
            onClick={onFadeAll}
            title="Giảm âm lượng toàn bộ về 0 trong 2 giây (Phím Esc)"
            className="min-h-[36px] rounded-md border border-amber-500/60 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold tracking-wider text-amber-300 transition hover:bg-amber-500/30 active:scale-95"
          >
            FADE ALL <span className="ml-1 hidden opacity-70 xl:inline">[Esc]</span>
          </button>

          <button
            type="button"
            onClick={onHardStopAll}
            title="Dừng khẩn cấp ngay lập tức (Shift + Esc)"
            className="flex min-h-[36px] items-center gap-1.5 rounded-md border border-rose-500 bg-rose-600 px-3 py-1.5 text-xs font-bold tracking-wider text-white shadow-md shadow-rose-600/30 transition hover:bg-rose-500 active:scale-95"
          >
            <AlertOctagon className="h-3.5 w-3.5" />
            <span>PANIC</span>
          </button>
        </div>
      </div>
    </header>
  );
};
