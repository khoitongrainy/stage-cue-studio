import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FolderPlus,
  GripVertical,
  Maximize2,
  Minimize2,
  Music,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Square,
  StickyNote,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { ActivePlayback, Cue, CueType, Scene } from '../types/show';

interface CueListPanelProps {
  scenes: Scene[];
  cues: Cue[];
  standbyCueId: string | null;
  activePlaybacks: ActivePlayback[];
  isMaximized: boolean;
  onToggleMaximize: () => void;
  onSelectStandby: (cueId: string) => void;
  onPlayCueNow: (cue: Cue) => void;
  onStopCue: (cueId: string, fadeSec: number) => void;
  onAddCue: (sceneId?: string) => void;
  onEditCue: (cue: Cue) => void;
  onDeleteCue: (cueId: string) => void;
  onMoveCue: (dragCueId: string, targetCueId: string) => void;
  onMoveCueToScene: (dragCueId: string, sceneId: string) => void;
  onMoveCueStep: (cueId: string, direction: -1 | 1) => void;
  onAddScene: () => void;
  onMoveSceneStep: (sceneId: string, direction: -1 | 1) => void;
  onRenameScene: (sceneId: string, name: string) => void;
  onToggleScene: (sceneId: string) => void;
  onDeleteScene: (sceneId: string) => void;
  onDropAudioFilesToCueList: (files: File[], sceneId: string) => void;
  onUploadFilesToCueList: (
    files: File[],
    type: 'song' | 'sfx',
    sceneId: string,
  ) => void;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

const TYPE_BADGE: Record<
  CueType,
  { label: string; color: string; icon: React.ReactNode }
> = {
  song: {
    label: 'SONG',
    color: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    icon: <Music className="h-3.5 w-3.5 text-emerald-400" />,
  },
  sfx: {
    label: 'SFX',
    color: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    icon: <Zap className="h-3.5 w-3.5 text-amber-400" />,
  },
  ambient: {
    label: 'PAD',
    color: 'border-violet-500/40 bg-violet-500/15 text-violet-300',
    icon: <Sparkles className="h-3.5 w-3.5 text-violet-400" />,
  },
  note: {
    label: 'NOTE',
    color: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    icon: <StickyNote className="h-3.5 w-3.5 text-sky-400" />,
  },
};

export const CueListPanel: React.FC<CueListPanelProps> = ({
  scenes,
  cues,
  standbyCueId,
  activePlaybacks,
  isMaximized,
  onToggleMaximize,
  onSelectStandby,
  onPlayCueNow,
  onStopCue,
  onAddCue,
  onEditCue,
  onDeleteCue,
  onMoveCue,
  onMoveCueToScene,
  onMoveCueStep,
  onAddScene,
  onMoveSceneStep,
  onRenameScene,
  onToggleScene,
  onDeleteScene,
  onDropAudioFilesToCueList,
  onUploadFilesToCueList,
}) => {
  const songInputRef = useRef<HTMLInputElement>(null);
  const sfxInputRef = useRef<HTMLInputElement>(null);
  const cueRowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [dragCueId, setDragCueId] = useState<string | null>(null);
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [sceneDraft, setSceneDraft] = useState('');
  const [fileDropSceneId, setFileDropSceneId] = useState<string | null>(null);

  const standbyCue = cues.find((c) => c.id === standbyCueId) ?? cues[0] ?? null;
  const activeTargetSceneId = standbyCue?.sceneId ?? scenes[0]?.id ?? 'default';

  useEffect(() => {
    if (!standbyCueId) return;
    const el = cueRowRefs.current.get(standbyCueId);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [standbyCueId]);

  const getPlaybackForCue = (cueId: string): ActivePlayback | undefined =>
    activePlaybacks.find((p) => p.sourceKind === 'cue' && p.sourceId === cueId);

  return (
    <div className="flex min-h-[420px] flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#121722] shadow-xl lg:h-full lg:min-h-0">
      {/* Cue List Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#161D2B] px-3.5 py-2.5">
        <div className="text-xs font-bold tracking-wider text-slate-200 uppercase">
          Kịch bản Cue List &amp; Scenes ({cues.length})
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => songInputRef.current?.click()}
            title="Chọn một hoặc nhiều file bài hát (MP3/WAV/OGG/M4A)"
            className="flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Thêm Bài Hát</span>
          </button>
          <input
            ref={songInputRef}
            type="file"
            multiple
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) {
                onUploadFilesToCueList(files, 'song', activeTargetSceneId);
                e.target.value = '';
              }
            }}
          />

          <button
            type="button"
            onClick={() => sfxInputRef.current?.click()}
            title="Chọn một hoặc nhiều file SFX"
            className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Thêm SFX</span>
          </button>
          <input
            ref={sfxInputRef}
            type="file"
            multiple
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) {
                onUploadFilesToCueList(files, 'sfx', activeTargetSceneId);
                e.target.value = '';
              }
            }}
          />

          <button
            type="button"
            onClick={onAddScene}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <FolderPlus className="h-3.5 w-3.5 text-sky-400" />
            <span>Thêm Cảnh</span>
          </button>

          <button
            type="button"
            onClick={() => onAddCue(activeTargetSceneId)}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-400" />
            <span>Cue thủ công</span>
          </button>

          <button
            type="button"
            onClick={onToggleMaximize}
            title={isMaximized ? 'Thu nhỏ Cue List' : 'Phóng to Cue List'}
            aria-label={isMaximized ? 'Thu nhỏ Cue List' : 'Phóng to Cue List'}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition ${
              isMaximized
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500 hover:text-white'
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

      {/* Scrollable Scene + Cue List */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {scenes.map((scene, sceneIdx) => {
          const sceneCues = cues.filter((c) => c.sceneId === scene.id);
          const isDropTarget = fileDropSceneId === scene.id;

          return (
            <div
              key={scene.id}
              onDragOver={(e) => {
                if (
                  dragCueId ||
                  e.dataTransfer.types.includes('Files')
                ) {
                  e.preventDefault();
                  setFileDropSceneId(scene.id);
                }
              }}
              onDragLeave={() => setFileDropSceneId(null)}
              onDrop={(e) => {
                const audioFiles = Array.from(e.dataTransfer.files ?? []).filter(
                  (f) => f.type.startsWith('audio/'),
                );
                if (audioFiles.length > 0) {
                  e.preventDefault();
                  setFileDropSceneId(null);
                  onDropAudioFilesToCueList(audioFiles, scene.id);
                  return;
                }
                if (dragCueId) {
                  e.preventDefault();
                  setFileDropSceneId(null);
                  onMoveCueToScene(dragCueId, scene.id);
                  setDragCueId(null);
                }
              }}
              className={`overflow-hidden rounded-lg border transition ${
                isDropTarget
                  ? 'border-emerald-400 bg-emerald-500/10'
                  : 'border-slate-800 bg-[#0E131D]'
              }`}
            >
              {/* Scene Header */}
              <div className="flex items-center justify-between gap-2 bg-[#161E2E] px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleScene(scene.id)}
                    title={scene.collapsed ? 'Mở rộng cảnh' : 'Thu gọn cảnh'}
                    aria-label={scene.collapsed ? `Mở rộng cảnh ${scene.name}` : `Thu gọn cảnh ${scene.name}`}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    {scene.collapsed ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>

                  {editingSceneId === scene.id ? (
                    <input
                      type="text"
                      value={sceneDraft}
                      autoFocus
                      onChange={(e) => setSceneDraft(e.target.value)}
                      onBlur={() => {
                        if (sceneDraft.trim()) {
                          onRenameScene(scene.id, sceneDraft.trim());
                        }
                        setEditingSceneId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (sceneDraft.trim()) {
                            onRenameScene(scene.id, sceneDraft.trim());
                          }
                          setEditingSceneId(null);
                        }
                      }}
                      className="rounded border border-sky-500 bg-slate-900 px-2 py-0.5 text-xs font-bold text-white outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleScene(scene.id)}
                      title={scene.collapsed ? 'Bấm để mở rộng cảnh' : 'Bấm để thu gọn cảnh'}
                      className="truncate text-left text-xs font-bold tracking-wide text-slate-200 uppercase hover:text-white"
                    >
                      {scene.name}
                    </button>
                  )}
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                    {sceneCues.length}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={sceneIdx === 0}
                    onClick={() => onMoveSceneStep(scene.id, -1)}
                    title="Đưa cảnh lên"
                    aria-label={`Đưa cảnh ${scene.name} lên`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={sceneIdx === scenes.length - 1}
                    onClick={() => onMoveSceneStep(scene.id, 1)}
                    title="Đưa cảnh xuống"
                    aria-label={`Đưa cảnh ${scene.name} xuống`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddCue(scene.id)}
                    title="Thêm Cue vào cảnh này"
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSceneDraft(scene.name);
                      setEditingSceneId(scene.id);
                    }}
                    title="Đổi tên Cảnh"
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {scenes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Xóa cảnh "${scene.name}" và các cue bên trong?`,
                          )
                        ) {
                          onDeleteScene(scene.id);
                        }
                      }}
                      title="Xóa Cảnh"
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Cue Rows */}
              {!scene.collapsed && (
                <div className="divide-y divide-slate-800/70">
                  {sceneCues.length === 0 ? (
                    <div className="px-4 py-4 text-center text-xs text-slate-500">
                      Cảnh trống — Bấm + hoặc thả file audio vào đây
                    </div>
                  ) : (
                    sceneCues.map((cue, cueIdx) => {
                      const isStandby = cue.id === standbyCue?.id;
                      const playback = getPlaybackForCue(cue.id);
                      const isPlaying = Boolean(playback);
                      const badge = TYPE_BADGE[cue.type];
                      const needsAudioFile =
                        cue.type === 'song' && !cue.audioFileId && !cue.builtInSfxId;

                      const progressPct =
                        playback && playback.durationSec > 0
                          ? Math.min(
                              100,
                              (playback.currentTimeSec / playback.durationSec) * 100,
                            )
                          : 0;

                      return (
                        <div
                          key={cue.id}
                          ref={(el) => {
                            if (el) cueRowRefs.current.set(cue.id, el);
                            else cueRowRefs.current.delete(cue.id);
                          }}
                          draggable
                          onDragStart={() => setDragCueId(cue.id)}
                          onDragOver={(e) => {
                            if (dragCueId && dragCueId !== cue.id) {
                              e.preventDefault();
                            }
                          }}
                          onDrop={(e) => {
                            if (dragCueId && dragCueId !== cue.id) {
                              e.preventDefault();
                              e.stopPropagation();
                              setFileDropSceneId(null);
                              onMoveCue(dragCueId, cue.id);
                              setDragCueId(null);
                            }
                          }}
                          onDragEnd={() => {
                            setDragCueId(null);
                            setFileDropSceneId(null);
                          }}
                          onClick={() => onSelectStandby(cue.id)}
                          className={`group relative cursor-pointer px-3 py-2.5 transition ${
                            isStandby
                              ? 'bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/50'
                              : isPlaying
                                ? 'bg-sky-500/10'
                                : 'hover:bg-slate-800/40'
                          }`}
                        >
                          {/* Live progress bar at bottom of row */}
                          {playback && (
                            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-800">
                              <div
                                className="h-full bg-emerald-400 transition-all duration-100"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          )}

                          <div className="flex items-center gap-2.5">
                            <div
                              className="cursor-grab text-slate-600 hover:text-slate-400"
                              title="Kéo để đổi thứ tự"
                            >
                              <GripVertical className="h-4 w-4" />
                            </div>

                            {/* Cue Number */}
                            <div
                              className={`w-11 shrink-0 rounded px-1.5 py-0.5 text-center font-mono text-xs font-bold ${
                                isStandby
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {cue.cueNumber}
                            </div>

                            {/* Type Badge */}
                            <div
                              className={`flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${badge.color}`}
                            >
                              {badge.icon}
                              <span className="hidden sm:inline">{badge.label}</span>
                            </div>

                            {/* Name & Meta */}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-sm font-semibold text-slate-100">
                                  {cue.name}
                                </span>
                                {needsAudioFile && (
                                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                                    Chưa nạp audio
                                  </span>
                                )}
                                {cue.audioFileName && (
                                  <span className="truncate rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-400">
                                    {cue.audioFileName}
                                  </span>
                                )}
                                {cue.loop && (
                                  <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300">
                                    LOOP
                                  </span>
                                )}
                                {cue.overlapMode === 'stop-previous' &&
                                  cue.type !== 'note' && (
                                    <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400 md:inline">
                                      Ngắt bài cũ
                                    </span>
                                  )}
                              </div>

                              {cue.notes && (
                                <p className="mt-0.5 truncate text-xs text-slate-400">
                                  {cue.notes}
                                </p>
                              )}
                            </div>

                            {/* Timing / Live Clock */}
                            <div className="hidden shrink-0 text-right font-mono text-[11px] text-slate-400 sm:block">
                              {playback ? (
                                <span className="font-bold text-emerald-300">
                                  {formatSec(playback.currentTimeSec)} /{' '}
                                  {formatSec(playback.durationSec)}
                                </span>
                              ) : cue.durationSec ? (
                                <span>{formatSec(cue.durationSec)}</span>
                              ) : cue.type === 'ambient' ? (
                                <span className="text-violet-300">
                                  {cue.ambientAction === 'stop'
                                    ? 'Fade Out'
                                    : `${cue.ambientKey ?? 'C'} ${cue.ambientVoicing ?? ''}`}
                                </span>
                              ) : null}
                            </div>

                            {/* Row Actions */}
                            <div
                              className="flex shrink-0 items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {cue.type !== 'note' &&
                                (isPlaying ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onStopCue(cue.id, cue.fadeOutSec || 0.5)
                                    }
                                    title="Dừng / Fade Out Cue"
                                    className="rounded-md border border-rose-500/60 bg-rose-500/20 p-1.5 text-rose-300 hover:bg-rose-500/35"
                                  >
                                    <Square className="h-3.5 w-3.5 fill-current" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onPlayCueNow(cue)}
                                    title="Phát Cue này ngay"
                                    className="rounded-md border border-emerald-500/40 bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                                  >
                                    <Play className="h-3.5 w-3.5 fill-current" />
                                  </button>
                                ))}

                              <button
                                type="button"
                                disabled={cueIdx === 0}
                                onClick={() => onMoveCueStep(cue.id, -1)}
                                title="Đưa cue lên trong cảnh"
                                aria-label={`Đưa cue ${cue.name} lên`}
                                className="inline-flex rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
                              >
                                <ChevronUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={cueIdx === sceneCues.length - 1}
                                onClick={() => onMoveCueStep(cue.id, 1)}
                                title="Đưa cue xuống trong cảnh"
                                aria-label={`Đưa cue ${cue.name} xuống`}
                                className="inline-flex rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
                              >
                                <ChevronDown className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => onEditCue(cue)}
                                title="Chỉnh sửa Cue"
                                className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => onDeleteCue(cue.id)}
                                title="Xóa Cue"
                                className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
