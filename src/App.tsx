import { CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { audioEngine } from './audio/AudioEngine';
import { AmbientPadBar } from './components/AmbientPadBar';
import { CueEditorModal } from './components/CueEditorModal';
import { CueListPanel } from './components/CueListPanel';
import { CustomPadModal } from './components/CustomPadModal';
import { HeaderBar } from './components/HeaderBar';
import { InstallIpadModal } from './components/InstallIpadModal';
import { MixerPanel } from './components/MixerPanel';
import { NewShowModal } from './components/NewShowModal';
import { PadEditorModal } from './components/PadEditorModal';
import { QuickSfxGrid } from './components/QuickSfxGrid';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StandbyGoBanner } from './components/StandbyGoBanner';
import {
  createBlankShow,
  createDemoShow,
  normalizeCuesByScene,
  uid,
} from './data/defaultShow';
import { deleteShow, getAllShows, saveAudioFile, saveShow } from './storage/db';
import {
  exportShowBundle,
  importShowBundle,
  ShowFileHandle,
} from './storage/showBundle';
import {
  ActivePlayback,
  AmbientConfig,
  Cue,
  CustomPadPack,
  MixerConfig,
  NoteKey,
  QuickPad,
  Show,
  VuLevels,
} from './types/show';

const LAYOUT_STORAGE_KEY = 'stagecue-layout-v1';

interface LayoutState {
  leftWidthPct: number;
  mixerFaderHeight: number;
  collapsedPads: boolean;
  collapsedMixer: boolean;
  collapsedAmbient: boolean;
}

const DEFAULT_LAYOUT: LayoutState = {
  leftWidthPct: 42,
  mixerFaderHeight: 92,
  collapsedPads: false,
  collapsedMixer: false,
  collapsedAmbient: false,
};

function loadLayoutState(): LayoutState {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<LayoutState>;
    const pct = typeof parsed.leftWidthPct === 'number' ? parsed.leftWidthPct : 42;
    const mixerH =
      typeof parsed.mixerFaderHeight === 'number' ? parsed.mixerFaderHeight : 92;
    return {
      leftWidthPct: Math.max(25, Math.min(75, pct)),
      mixerFaderHeight: Math.max(68, Math.min(260, mixerH)),
      collapsedPads: Boolean(parsed.collapsedPads),
      collapsedMixer: Boolean(parsed.collapsedMixer),
      collapsedAmbient: Boolean(parsed.collapsedAmbient),
    };
  } catch {
    return DEFAULT_LAYOUT;
  }
}

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export function App() {
  const [shows, setShows] = useState<Show[]>([]);
  const [activeShowId, setActiveShowId] = useState<string>('');
  const [standbyCueId, setStandbyCueId] = useState<string | null>(null);

  const [audioState, setAudioState] = useState<AudioContextState | 'uninitialized'>(
    'uninitialized',
  );
  const [activePlaybacks, setActivePlaybacks] = useState<ActivePlayback[]>([]);
  const [vuLevels, setVuLevels] = useState<VuLevels>({
    songs: 0,
    sfx: 0,
    pads: 0,
    master: 0,
  });

  const [editingCue, setEditingCue] = useState<{
    cue: Cue;
    isNew: boolean;
  } | null>(null);
  const [editingPad, setEditingPad] = useState<{
    pad: QuickPad;
    isNew: boolean;
  } | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showInstallIpad, setShowInstallIpad] = useState(false);
  const [showCustomPadModal, setShowCustomPadModal] = useState(false);
  const [prefetchProgress, setPrefetchProgress] = useState<string | null>(null);
  const [wakeLockDesired, setWakeLockDesired] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [linkedFileNames, setLinkedFileNames] = useState<Record<string, string>>({});
  const [layout, setLayout] = useState<LayoutState>(loadLayoutState);
  const [maximizedPanel, setMaximizedPanel] = useState<'none' | 'cues' | 'pads'>('none');
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [mixerDragStart, setMixerDragStart] = useState<{
    startY: number;
    startHeight: number;
  } | null>(null);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone));

  const mainRef = useRef<HTMLElement>(null);
  const wakeLockSentinelRef = useRef<WakeLockSentinel | null>(null);
  const showFileHandlesRef = useRef<Map<string, ShowFileHandle>>(new Map());
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!wakeLockDesired) {
      wakeLockSentinelRef.current?.release().catch(() => {});
      wakeLockSentinelRef.current = null;
      setWakeLockActive(false);
      return;
    }

    let cancelled = false;
    const acquire = async () => {
      if (!('wakeLock' in navigator)) return;
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        wakeLockSentinelRef.current = sentinel;
        setWakeLockActive(true);
        sentinel.addEventListener('release', () => {
          setWakeLockActive(false);
        });
      } catch {
        setWakeLockActive(false);
      }
    };

    acquire();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && wakeLockDesired) {
        acquire();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      wakeLockSentinelRef.current?.release().catch(() => {});
      wakeLockSentinelRef.current = null;
      setWakeLockActive(false);
    };
  }, [wakeLockDesired]);

  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // ignore storage quota errors
    }
  }, [layout]);

  useEffect(() => {
    if (!isDraggingSplit) return;

    const onPointerMove = (e: PointerEvent) => {
      const el = mainRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rawPct = ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.max(25, Math.min(75, Math.round(rawPct * 10) / 10));
      setLayout((prev) => ({ ...prev, leftWidthPct: clamped }));
    };

    const onPointerUp = () => {
      setIsDraggingSplit(false);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [isDraggingSplit]);

  useEffect(() => {
    if (!mixerDragStart) return;

    const onPointerMove = (e: PointerEvent) => {
      const deltaUp = mixerDragStart.startY - e.clientY;
      const nextHeight = Math.max(
        68,
        Math.min(260, Math.round(mixerDragStart.startHeight + deltaUp)),
      );
      setLayout((prev) => ({ ...prev, mixerFaderHeight: nextHeight }));
    };

    const onPointerUp = () => {
      setMixerDragStart(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [mixerDragStart]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Load shows from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const stored = await getAllShows();
        if (!mounted) return;
        if (stored.length > 0) {
          const SYNTH_TO_STUDIO: Record<string, string> = {
            'warm-analog': 'studio-warm',
            shimmer: 'studio-shimmer',
            'dark-strings': 'studio-strings',
            'cathedral-organ': 'studio-piano',
          };
          const alreadyMigrated =
            localStorage.getItem('stagecue-studio-pads-migrated-v1') === '1';

          const cleaned = await Promise.all(
            stored.map(async (s) => {
              const hasOpeningBell =
                s.cues.some((c) => c.builtInSfxId === 'theater-chime') ||
                s.quickPads.some((p) => p.builtInSfxId === 'theater-chime');
              const needsStudioUpgrade =
                !alreadyMigrated &&
                (s.ambientConfig.preset in SYNTH_TO_STUDIO ||
                  s.cues.some(
                    (c) =>
                      c.ambientPreset && c.ambientPreset in SYNTH_TO_STUDIO,
                  ));

              const baseCues = s.cues
                .filter((c) => c.builtInSfxId !== 'theater-chime')
                .map((c) =>
                  needsStudioUpgrade &&
                  c.ambientPreset &&
                  c.ambientPreset in SYNTH_TO_STUDIO
                    ? { ...c, ambientPreset: SYNTH_TO_STUDIO[c.ambientPreset] }
                    : c,
                );
              const normalizedCues = normalizeCuesByScene(s.scenes, baseCues);
              const needsCueOrderFix = normalizedCues !== baseCues;

              if (!hasOpeningBell && !needsStudioUpgrade && !needsCueOrderFix) {
                return s;
              }

              const nextShow: Show = {
                ...s,
                cues: normalizedCues,
                quickPads: s.quickPads.filter(
                  (p) => p.builtInSfxId !== 'theater-chime',
                ),
                ambientConfig:
                  needsStudioUpgrade &&
                  s.ambientConfig.preset in SYNTH_TO_STUDIO
                    ? {
                        ...s.ambientConfig,
                        preset: SYNTH_TO_STUDIO[s.ambientConfig.preset],
                        brightness: Math.max(0.7, s.ambientConfig.brightness),
                      }
                    : s.ambientConfig,
              };
              await saveShow(nextShow);
              return nextShow;
            }),
          );
          if (!alreadyMigrated) {
            localStorage.setItem('stagecue-studio-pads-migrated-v1', '1');
          }
          if (!mounted) return;
          setShows(cleaned);
          setActiveShowId(cleaned[0].id);
          setStandbyCueId(cleaned[0].cues[0]?.id ?? null);
        } else {
          const demo = createDemoShow();
          await saveShow(demo);
          if (!mounted) return;
          setShows([demo]);
          setActiveShowId(demo.id);
          setStandbyCueId(demo.cues[0]?.id ?? null);
        }
      } catch (err) {
        console.error('Failed to load shows:', err);
        const fallback = createDemoShow();
        if (!mounted) return;
        setShows([fallback]);
        setActiveShowId(fallback.id);
        setStandbyCueId(fallback.cues[0]?.id ?? null);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const activeShow = shows.find((s) => s.id === activeShowId) ?? shows[0] ?? null;

  // Keep AudioEngine synced with activeShow's mixer, custom pads & ambient config
  useEffect(() => {
    if (!activeShow) return;
    audioEngine.setCustomPadPacks(activeShow.customPadPacks ?? []);
    audioEngine.applyMixer(activeShow.mixerConfig);
    audioEngine.applyAmbient(activeShow.ambientConfig);
  }, [activeShow]);

  // Smooth polling for VU meters, playback progress, and AudioContext state
  useEffect(() => {
    let rafId = 0;
    let lastUiUpdate = 0;

    const tick = (now: number) => {
      if (now - lastUiUpdate >= 50) {
        lastUiUpdate = now;
        setAudioState(audioEngine.getContextState());
        setActivePlaybacks(audioEngine.getActivePlaybacks());
        setVuLevels(audioEngine.getVuLevels());
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Mutate active show + debounced save to IndexedDB
  const updateActiveShow = useCallback(
    (updater: (prev: Show) => Show) => {
      setShows((prevShows) => {
        const nextShows = prevShows.map((s) => {
          if (s.id !== activeShowId) return s;
          const rawUpdated = updater(s);
          const updated: Show = {
            ...rawUpdated,
            cues: normalizeCuesByScene(rawUpdated.scenes, rawUpdated.cues),
            updatedAt: Date.now(),
          };
          if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = window.setTimeout(() => {
            saveShow(updated).catch((err) =>
              console.error('Auto-save failed:', err),
            );
          }, 250);
          return updated;
        });
        return nextShows;
      });
    },
    [activeShowId],
  );

  const persistAudioBlob = useCallback(async (file: File) => {
    const id = uid('audio');
    let durationSec: number | undefined;
    try {
      durationSec = await audioEngine.decodeDuration(file);
    } catch {
      durationSec = undefined;
    }
    await saveAudioFile(id, file, {
      id,
      name: file.name,
      mimeType: file.type || 'audio/mpeg',
      size: file.size,
      durationSec,
      createdAt: Date.now(),
    });
    return { id, durationSec };
  }, []);

  const handleActivateAudio = useCallback(async () => {
    await audioEngine.ensureResumed();
    setAudioState(audioEngine.getContextState());
    notify('Web Audio Engine đã sẵn sàng!');
  }, [notify]);

  const handleAmbientChange = useCallback(
    async (nextAmbient: AmbientConfig) => {
      if (nextAmbient.activeKey !== null) {
        await audioEngine.ensureResumed();
      }
      audioEngine.applyAmbient(nextAmbient);
      updateActiveShow((show) => ({
        ...show,
        ambientConfig: nextAmbient,
      }));
    },
    [updateActiveShow],
  );

  const handleStopAmbientPad = useCallback(() => {
    if (!activeShow) return;
    const fadeSec = activeShow.ambientConfig.crossfadeSec || 2.0;
    audioEngine.applyAmbient({ ...activeShow.ambientConfig, activeKey: null });
    updateActiveShow((show) => ({
      ...show,
      ambientConfig: { ...show.ambientConfig, activeKey: null },
    }));
    notify(`Đang Fade Out Ambient Pad (${fadeSec}s)`);
  }, [activeShow, notify, updateActiveShow]);

  const handleMixerChange = useCallback(
    (nextMixer: MixerConfig) => {
      audioEngine.applyMixer(nextMixer);
      updateActiveShow((show) => ({
        ...show,
        mixerConfig: nextMixer,
      }));
    },
    [updateActiveShow],
  );

  const runCue = useCallback(
    async (cue: Cue) => {
      await audioEngine.ensureResumed();

      if (cue.type === 'ambient') {
        if (!activeShow) return;
        if (cue.ambientAction === 'stop') {
          const nextAmb: AmbientConfig = {
            ...activeShow.ambientConfig,
            activeKey: null,
            crossfadeSec: cue.fadeOutSec || activeShow.ambientConfig.crossfadeSec,
          };
          await handleAmbientChange(nextAmb);
          notify(`Cue #${cue.cueNumber}: Tắt Ambient Pad`);
        } else {
          const nextAmb: AmbientConfig = {
            ...activeShow.ambientConfig,
            activeKey: cue.ambientKey ?? 'C',
            voicing: cue.ambientVoicing ?? activeShow.ambientConfig.voicing,
            preset: cue.ambientPreset ?? activeShow.ambientConfig.preset,
            crossfadeSec: cue.fadeInSec || activeShow.ambientConfig.crossfadeSec,
          };
          await handleAmbientChange(nextAmb);
          notify(
            `Cue #${cue.cueNumber}: Ambient Pad -> ${nextAmb.activeKey} (${nextAmb.voicing})`,
          );
        }
        return;
      }

      if (cue.type === 'note') {
        notify(`Ghi chú #${cue.cueNumber}: ${cue.name}`);
        return;
      }

      if (!cue.audioFileId && !cue.builtInSfxId) {
        notify(`Cue "${cue.name}" chưa có file âm thanh — hãy bấm Sửa để nạp file.`);
        return;
      }

      try {
        await audioEngine.playCue(cue);
      } catch (err) {
        notify(
          err instanceof Error ? err.message : 'Không thể phát file âm thanh.',
        );
      }
    },
    [activeShow, handleAmbientChange, notify],
  );

  const selectStandbyAndExpand = useCallback(
    (cue: Cue) => {
      setStandbyCueId(cue.id);
      if (!activeShow) return;
      const ownerScene = activeShow.scenes.find((sc) => sc.id === cue.sceneId);
      if (ownerScene?.collapsed) {
        updateActiveShow((s) => ({
          ...s,
          scenes: s.scenes.map((sc) =>
            sc.id === cue.sceneId ? { ...sc, collapsed: false } : sc,
          ),
        }));
      }
    },
    [activeShow, updateActiveShow],
  );

  const handleGo = useCallback(async () => {
    if (!activeShow || activeShow.cues.length === 0) return;
    const idx = activeShow.cues.findIndex((c) => c.id === standbyCueId);
    const currentIdx = idx >= 0 ? idx : 0;
    const currentCue = activeShow.cues[currentIdx];
    await runCue(currentCue);

    const nextCue = activeShow.cues[currentIdx + 1];
    if (nextCue) {
      selectStandbyAndExpand(nextCue);
    }
  }, [activeShow, runCue, selectStandbyAndExpand, standbyCueId]);

  const handlePrevStandby = useCallback(() => {
    if (!activeShow || activeShow.cues.length === 0) return;
    const idx = activeShow.cues.findIndex((c) => c.id === standbyCueId);
    const prevIdx = idx <= 0 ? 0 : idx - 1;
    selectStandbyAndExpand(activeShow.cues[prevIdx]);
  }, [activeShow, selectStandbyAndExpand, standbyCueId]);

  const handleNextStandby = useCallback(() => {
    if (!activeShow || activeShow.cues.length === 0) return;
    const idx = activeShow.cues.findIndex((c) => c.id === standbyCueId);
    const nextIdx =
      idx < 0 ? 0 : Math.min(activeShow.cues.length - 1, idx + 1);
    selectStandbyAndExpand(activeShow.cues[nextIdx]);
  }, [activeShow, selectStandbyAndExpand, standbyCueId]);

  const handleFadeAll = useCallback(() => {
    audioEngine.fadeAll(2.0);
    if (activeShow?.ambientConfig.activeKey) {
      updateActiveShow((show) => ({
        ...show,
        ambientConfig: { ...show.ambientConfig, activeKey: null },
      }));
    }
    notify('FADE ALL (2.0s)');
  }, [activeShow, notify, updateActiveShow]);

  const handleHardStopAll = useCallback(() => {
    audioEngine.hardStopAll();
    if (activeShow?.ambientConfig.activeKey) {
      updateActiveShow((show) => ({
        ...show,
        ambientConfig: { ...show.ambientConfig, activeKey: null },
      }));
    }
    notify('PANIC — HARD STOP!');
  }, [activeShow, notify, updateActiveShow]);

  const handleTriggerPad = useCallback(
    async (pad: QuickPad) => {
      if (!pad.audioFileId && !pad.builtInSfxId) {
        setEditingPad({ pad, isNew: false });
        return;
      }
      try {
        await audioEngine.triggerQuickPad(pad);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Lỗi phát SFX Pad');
      }
    },
    [notify],
  );

  const handleSaveShowFile = useCallback(
    async (forceSaveAs = false) => {
      if (!activeShow) return;
      try {
        notify('Đang đóng gói vở kịch + audio...');
        const existingHandle = forceSaveAs
          ? null
          : (showFileHandlesRef.current.get(activeShow.id) ?? null);
        const result = await exportShowBundle(activeShow, existingHandle);
        if (result.status === 'cancelled') {
          setToast(null);
          return;
        }
        if (result.handle && result.fileName) {
          showFileHandlesRef.current.set(activeShow.id, result.handle);
          setLinkedFileNames((prev) => ({
            ...prev,
            [activeShow.id]: result.fileName!,
          }));
          notify(`Đã lưu vào file "${result.fileName}"`);
        } else {
          notify(`Đã tải xuống file "${result.fileName ?? 'show.stagecue.zip'}"`);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Lỗi lưu file vở kịch');
      }
    },
    [activeShow, notify],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveShowFile(e.shiftKey);
        return;
      }

      if (
        editingCue ||
        editingPad ||
        showShortcuts ||
        showNewModal ||
        showInstallIpad ||
        showCustomPadModal
      ) {
        if (e.key === 'Escape') {
          setEditingCue(null);
          setEditingPad(null);
          setShowShortcuts(false);
          setShowNewModal(false);
          setShowInstallIpad(false);
          setShowCustomPadModal(false);
        }
        return;
      }

      if (isTypingElement(e.target)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleGo();
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        handlePrevStandby();
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleNextStandby();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (e.shiftKey) {
          handleHardStopAll();
        } else {
          handleFadeAll();
        }
        return;
      }

      // Quick SFX Pad hotkeys (1-9, 0, Q, W, etc.)
      if (!e.metaKey && !e.ctrlKey && !e.altKey && activeShow) {
        const pressed = e.key.toUpperCase();
        const pad = activeShow.quickPads.find(
          (p) => p.hotkey.toUpperCase() === pressed,
        );
        if (pad) {
          e.preventDefault();
          handleTriggerPad(pad);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeShow,
    editingCue,
    editingPad,
    handleFadeAll,
    handleGo,
    handleHardStopAll,
    handleNextStandby,
    handlePrevStandby,
    handleSaveShowFile,
    handleTriggerPad,
    showCustomPadModal,
    showInstallIpad,
    showNewModal,
    showShortcuts,
  ]);

  // Show CRUD
  const handleCreateShow = async (name: string, mode: 'blank' | 'demo') => {
    audioEngine.hardStopAll();
    const newShow =
      mode === 'blank' ? createBlankShow(name) : createDemoShow(name);
    await saveShow(newShow);
    setShows((prev) => [newShow, ...prev]);
    setActiveShowId(newShow.id);
    setStandbyCueId(newShow.cues[0]?.id ?? null);
    setShowNewModal(false);
    notify(`Đã tạo vở kịch "${newShow.name}"`);
  };

  const handleSelectShow = (id: string) => {
    audioEngine.hardStopAll();
    setActiveShowId(id);
    const target = shows.find((s) => s.id === id);
    setStandbyCueId(target?.cues[0]?.id ?? null);
  };

  const handleDeleteShow = async (id: string) => {
    if (shows.length <= 1) return;
    audioEngine.hardStopAll();
    await deleteShow(id);
    showFileHandlesRef.current.delete(id);
    const remaining = shows.filter((s) => s.id !== id);
    setShows(remaining);
    if (activeShowId === id && remaining[0]) {
      setActiveShowId(remaining[0].id);
      setStandbyCueId(remaining[0].cues[0]?.id ?? null);
    }
    notify('Đã xóa vở kịch');
  };

  const handleOpenShowFile = async (
    file: File,
    handle?: ShowFileHandle | null,
  ) => {
    try {
      notify('Đang mở file vở kịch...');
      const imported = await importShowBundle(file);
      audioEngine.hardStopAll();
      if (handle) {
        showFileHandlesRef.current.set(imported.id, handle);
        setLinkedFileNames((prev) => ({ ...prev, [imported.id]: handle.name }));
      }
      setShows((prev) => [imported, ...prev]);
      setActiveShowId(imported.id);
      setStandbyCueId(imported.cues[0]?.id ?? null);
      notify(`Đã mở vở kịch "${imported.name}"`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'File vở kịch không hợp lệ');
    }
  };

  const handleUploadFilesToCueList = async (
    files: File[],
    forcedType: 'song' | 'sfx' | 'auto',
    sceneId: string,
  ) => {
    if (!activeShow || files.length === 0) return;
    const createdCues: Cue[] = [];
    let baseCount = activeShow.cues.length;

    for (const file of files) {
      const { id, durationSec } = await persistAudioBlob(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '');
      const resolvedType =
        forcedType === 'auto'
          ? (durationSec ?? 0) > 25
            ? 'song'
            : 'sfx'
          : forcedType;
      baseCount += 1;
      createdCues.push({
        id: uid('cue'),
        sceneId,
        cueNumber: `${baseCount}.0`,
        name: cleanName,
        type: resolvedType,
        audioFileId: id,
        audioFileName: file.name,
        durationSec,
        volume: 0.9,
        fadeInSec: resolvedType === 'song' ? 0.3 : 0,
        fadeOutSec: resolvedType === 'song' ? 1.8 : 0.6,
        loop: false,
        overlapMode: resolvedType === 'song' ? 'stop-previous' : 'overlap',
      });
    }

    updateActiveShow((s) => ({ ...s, cues: [...s.cues, ...createdCues] }));
    if (createdCues[0]) setStandbyCueId(createdCues[0].id);
    notify(
      createdCues.length === 1
        ? `Đã thêm "${createdCues[0].name}" vào Cue List`
        : `Đã thêm ${createdCues.length} file audio vào Cue List`,
    );
  };

  const getNextFreeHotkey = (existingPads: QuickPad[]): string => {
    const candidates = [
      '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
      'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P',
      'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L',
    ];
    const used = new Set(existingPads.map((p) => p.hotkey.toUpperCase()));
    return candidates.find((k) => !used.has(k)) ?? '';
  };

  const handleUploadFilesToQuickPads = async (files: File[]) => {
    if (!activeShow || files.length === 0) return;
    const palette: QuickPad['color'][] = [
      'amber', 'rose', 'sky', 'emerald', 'violet', 'cyan',
    ];
    const workingPads = [...activeShow.quickPads];
    const added: QuickPad[] = [];

    for (const file of files) {
      const { id } = await persistAudioBlob(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '');
      const hotkey = getNextFreeHotkey(workingPads);
      const pad: QuickPad = {
        id: uid('pad'),
        label: cleanName,
        hotkey,
        color: palette[workingPads.length % palette.length],
        audioFileId: id,
        audioFileName: file.name,
        volume: 0.9,
        fadeInSec: 0,
        fadeOutSec: 0.5,
        loop: false,
      };
      workingPads.push(pad);
      added.push(pad);
    }

    updateActiveShow((s) => ({
      ...s,
      quickPads: [...s.quickPads, ...added],
    }));
    notify(
      added.length === 1
        ? `Đã thêm SFX Pad "${added[0].label}"`
        : `Đã thêm ${added.length} SFX Pads mới`,
    );
  };

  if (!activeShow) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0B0E14] text-sm text-slate-400">
        Đang khởi động StageCue Studio...
      </div>
    );
  }

  const standbyCue =
    activeShow.cues.find((c) => c.id === standbyCueId) ??
    activeShow.cues[0] ??
    null;

  const songsActive = activePlaybacks.some((p) => p.bus === 'songs');
  const sfxActive = activePlaybacks.some((p) => p.bus === 'sfx');
  const padsActive = activeShow.ambientConfig.activeKey !== null;

  return (
    <div className="ipad-safe-area flex min-h-screen flex-col overflow-x-hidden bg-[#0B0E14] text-slate-100 lg:h-screen lg:overflow-hidden">
      <HeaderBar
        shows={shows}
        activeShow={activeShow}
        linkedFileName={linkedFileNames[activeShow.id] ?? null}
        audioState={audioState}
        wakeLockActive={wakeLockActive}
        isStandalone={isStandalone}
        onSelectShow={handleSelectShow}
        onOpenNewShowModal={() => setShowNewModal(true)}
        onRenameShow={(newName) =>
          updateActiveShow((s) => ({ ...s, name: newName }))
        }
        onDeleteShow={handleDeleteShow}
        onSaveShowFile={() => handleSaveShowFile(false)}
        onSaveShowFileAs={() => handleSaveShowFile(true)}
        onOpenShowFile={handleOpenShowFile}
        onFadeAll={handleFadeAll}
        onHardStopAll={handleHardStopAll}
        onOpenShortcuts={() => setShowShortcuts(true)}
        onOpenInstallIpad={() => setShowInstallIpad(true)}
        onToggleWakeLock={() => {
          if (!('wakeLock' in navigator)) {
            notify('Trình duyệt hiện tại không hỗ trợ Wake Lock.');
            return;
          }
          setWakeLockDesired((prev) => {
            const next = !prev;
            notify(
              next
                ? 'Đã bật Giữ sáng màn hình khi diễn'
                : 'Đã tắt Giữ sáng màn hình',
            );
            return next;
          });
        }}
        onActivateAudio={handleActivateAudio}
      />

      {/* Main Split Workspace */}
      <main
        ref={mainRef}
        style={{ '--left-w': `${layout.leftWidthPct}%` } as CSSProperties}
        className={`flex min-h-0 flex-1 flex-col gap-3 p-3 lg:flex-row lg:gap-0 lg:overflow-hidden ${
          isDraggingSplit || mixerDragStart ? 'select-none' : ''
        }`}
      >
        {/* Left Column: Standby/GO + Quick SFX Pads + 4-Channel Mixer */}
        {maximizedPanel !== 'cues' && (
          <div
            className={`flex w-full shrink-0 flex-col gap-3 lg:h-full lg:min-h-0 lg:overflow-y-auto ${
              maximizedPanel === 'pads' ? 'lg:flex-1' : 'lg:w-[var(--left-w)]'
            }`}
          >
            <StandbyGoBanner
              standbyCue={standbyCue}
              onGo={handleGo}
              onPrevStandby={handlePrevStandby}
              onNextStandby={handleNextStandby}
            />

            <QuickSfxGrid
              pads={activeShow.quickPads}
              activePlaybacks={activePlaybacks}
              isCollapsed={layout.collapsedPads}
              isMaximized={maximizedPanel === 'pads'}
              className={
                !layout.collapsedPads ? 'min-h-[260px] lg:flex-1' : 'shrink-0'
              }
              onToggleCollapse={() =>
                setLayout((prev) => ({
                  ...prev,
                  collapsedPads: !prev.collapsedPads,
                }))
              }
              onToggleMaximize={() =>
                setMaximizedPanel((prev) => (prev === 'pads' ? 'none' : 'pads'))
              }
              onTriggerPad={handleTriggerPad}
              onStopPad={(padId, fadeSec) => audioEngine.stopSource(padId, fadeSec)}
              onEditPad={(pad) => setEditingPad({ pad, isNew: false })}
              onAddPad={() => {
                const palette: QuickPad['color'][] = [
                  'amber', 'rose', 'sky', 'emerald', 'violet', 'cyan',
                ];
                setEditingPad({
                  isNew: true,
                  pad: {
                    id: uid('pad'),
                    label: 'SFX Mới',
                    hotkey: getNextFreeHotkey(activeShow.quickPads),
                    color: palette[activeShow.quickPads.length % palette.length],
                    volume: 0.9,
                    fadeInSec: 0,
                    fadeOutSec: 0.5,
                    loop: false,
                  },
                });
              }}
              onUploadFilesToPads={handleUploadFilesToQuickPads}
              onDropAudioFileToPad={async (file, padId) => {
                const { id } = await persistAudioBlob(file);
                const cleanName = file.name.replace(/\.[^.]+$/, '');
                updateActiveShow((s) => ({
                  ...s,
                  quickPads: s.quickPads.map((p) =>
                    p.id === padId
                      ? {
                          ...p,
                          label: cleanName,
                          audioFileId: id,
                          audioFileName: file.name,
                          builtInSfxId: undefined,
                        }
                      : p,
                  ),
                }));
                notify(`Đã gán "${file.name}" vào Quick SFX Pad`);
              }}
            />

            {maximizedPanel !== 'pads' && (
              <>
                {!layout.collapsedMixer && (
                  <div
                    role="separator"
                    aria-orientation="horizontal"
                    aria-label="Kéo lên/xuống để thay đổi chiều cao Stage Mixer (nhấp đúp để đặt lại)"
                    title="Kéo lên/xuống để chỉnh độ cao Stage Mixer • Nhấp đúp để đặt lại"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setMixerDragStart({
                        startY: e.clientY,
                        startHeight: layout.mixerFaderHeight,
                      });
                    }}
                    onDoubleClick={() =>
                      setLayout((prev) => ({ ...prev, mixerFaderHeight: 92 }))
                    }
                    className="group -my-1.5 flex h-3 shrink-0 cursor-row-resize touch-none items-center justify-center"
                  >
                    <div
                      className={`h-1 w-16 rounded-full transition-colors ${
                        mixerDragStart
                          ? 'bg-emerald-400'
                          : 'bg-slate-800 group-hover:bg-emerald-400/70'
                      }`}
                    />
                  </div>
                )}

                <MixerPanel
                  config={activeShow.mixerConfig}
                  levels={vuLevels}
                  songsActive={songsActive}
                  sfxActive={sfxActive}
                  padsActive={padsActive}
                  isCollapsed={layout.collapsedMixer}
                  faderHeight={layout.mixerFaderHeight}
                  onToggleCollapse={() =>
                    setLayout((prev) => ({
                      ...prev,
                      collapsedMixer: !prev.collapsedMixer,
                    }))
                  }
                onStopSongs={() => {
                  audioEngine.stopBus('songs', 0.6);
                  notify('Đã dừng tất cả Bài hát (SONGS)');
                }}
                onStopSfx={() => {
                  audioEngine.stopBus('sfx', 0.4);
                  notify('Đã dừng tất cả hiệu ứng (SFX)');
                }}
                onStopPads={handleStopAmbientPad}
                  onStopMaster={handleFadeAll}
                  onChange={handleMixerChange}
                />
              </>
            )}
          </div>
        )}

        {/* Draggable Vertical Splitter (Desktop) */}
        {maximizedPanel === 'none' && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Kéo để thay đổi kích thước 2 cột (nhấp đúp để đặt lại)"
            title="Kéo trái/phải để phóng to/thu nhỏ cột • Nhấp đúp để đặt lại"
            onPointerDown={(e) => {
              e.preventDefault();
              setIsDraggingSplit(true);
            }}
            onDoubleClick={() =>
              setLayout((prev) => ({ ...prev, leftWidthPct: 42 }))
            }
            className="group hidden w-3 shrink-0 cursor-col-resize items-center justify-center lg:flex"
          >
            <div
              className={`h-16 w-1 rounded-full transition-colors ${
                isDraggingSplit
                  ? 'bg-emerald-400'
                  : 'bg-slate-800 group-hover:bg-emerald-400/70'
              }`}
            />
          </div>
        )}

        {/* Right Column: Full-height Scenes & Cue List */}
        {maximizedPanel !== 'pads' && (
          <div className="min-w-0 flex-1 shrink-0 lg:h-full lg:min-h-0">
            <CueListPanel
              scenes={activeShow.scenes}
              cues={activeShow.cues}
              standbyCueId={standbyCueId}
              activePlaybacks={activePlaybacks}
              isMaximized={maximizedPanel === 'cues'}
              onToggleMaximize={() =>
                setMaximizedPanel((prev) => (prev === 'cues' ? 'none' : 'cues'))
              }
              onSelectStandby={setStandbyCueId}
            onPlayCueNow={runCue}
            onStopCue={(cueId, fadeSec) => audioEngine.stopSource(cueId, fadeSec)}
            onAddCue={(sceneId) => {
              const targetSceneId = sceneId ?? activeShow.scenes[0]?.id ?? 'default';
              const nextNum = `${activeShow.cues.length + 1}.0`;
              setEditingCue({
                isNew: true,
                cue: {
                  id: uid('cue'),
                  sceneId: targetSceneId,
                  cueNumber: nextNum,
                  name: 'Cue Mới',
                  type: 'song',
                  volume: 0.9,
                  fadeInSec: 0.3,
                  fadeOutSec: 1.5,
                  loop: false,
                  overlapMode: 'stop-previous',
                },
              });
            }}
            onEditCue={(cue) => setEditingCue({ cue, isNew: false })}
            onDeleteCue={(cueId) => {
              audioEngine.stopSource(cueId, 0.2);
              updateActiveShow((s) => ({
                ...s,
                cues: s.cues.filter((c) => c.id !== cueId),
              }));
            }}
            onMoveCue={(dragId, targetId) => {
              updateActiveShow((s) => {
                const list = [...normalizeCuesByScene(s.scenes, s.cues)];
                const fromIdx = list.findIndex((c) => c.id === dragId);
                const toIdx = list.findIndex((c) => c.id === targetId);
                if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return s;
                const targetSceneId = list[toIdx].sceneId;
                const [removed] = list.splice(fromIdx, 1);
                list.splice(toIdx, 0, { ...removed, sceneId: targetSceneId });
                return {
                  ...s,
                  scenes: s.scenes.map((sc) =>
                    sc.id === targetSceneId ? { ...sc, collapsed: false } : sc,
                  ),
                  cues: list,
                };
              });
            }}
            onMoveCueToScene={(dragId, sceneId) => {
              updateActiveShow((s) => {
                const target = s.cues.find((c) => c.id === dragId);
                if (!target || target.sceneId === sceneId) return s;
                const remaining = s.cues.filter((c) => c.id !== dragId);
                return {
                  ...s,
                  scenes: s.scenes.map((sc) =>
                    sc.id === sceneId ? { ...sc, collapsed: false } : sc,
                  ),
                  cues: [...remaining, { ...target, sceneId }],
                };
              });
            }}
            onMoveCueStep={(cueId, dir) => {
              updateActiveShow((s) => {
                const targetCue = s.cues.find((c) => c.id === cueId);
                if (!targetCue) return s;
                const sceneCues = s.cues.filter(
                  (c) => c.sceneId === targetCue.sceneId,
                );
                const localIdx = sceneCues.findIndex((c) => c.id === cueId);
                const swapIdx = localIdx + dir;
                if (localIdx < 0 || swapIdx < 0 || swapIdx >= sceneCues.length) {
                  return s;
                }
                const reorderedSceneCues = [...sceneCues];
                const [moved] = reorderedSceneCues.splice(localIdx, 1);
                reorderedSceneCues.splice(swapIdx, 0, moved);
                let cursor = 0;
                const nextCues = s.cues.map((c) =>
                  c.sceneId === targetCue.sceneId
                    ? reorderedSceneCues[cursor++]
                    : c,
                );
                return { ...s, cues: nextCues };
              });
            }}
            onMoveSceneStep={(sceneId, dir) => {
              updateActiveShow((s) => {
                const idx = s.scenes.findIndex((sc) => sc.id === sceneId);
                const target = idx + dir;
                if (idx < 0 || target < 0 || target >= s.scenes.length) {
                  return s;
                }
                const nextScenes = [...s.scenes];
                const [moved] = nextScenes.splice(idx, 1);
                nextScenes.splice(target, 0, moved);
                return { ...s, scenes: nextScenes };
              });
            }}
            onAddScene={() => {
              const name = window.prompt(
                'Tên Cảnh / Hồi mới:',
                `Cảnh ${activeShow.scenes.length + 1}`,
              );
              if (!name?.trim()) return;
              updateActiveShow((s) => ({
                ...s,
                scenes: [...s.scenes, { id: uid('scene'), name: name.trim() }],
              }));
            }}
            onRenameScene={(sceneId, name) =>
              updateActiveShow((s) => ({
                ...s,
                scenes: s.scenes.map((sc) =>
                  sc.id === sceneId ? { ...sc, name } : sc,
                ),
              }))
            }
            onToggleScene={(sceneId) =>
              updateActiveShow((s) => ({
                ...s,
                scenes: s.scenes.map((sc) =>
                  sc.id === sceneId ? { ...sc, collapsed: !sc.collapsed } : sc,
                ),
              }))
            }
            onDeleteScene={(sceneId) =>
              updateActiveShow((s) => ({
                ...s,
                scenes: s.scenes.filter((sc) => sc.id !== sceneId),
                cues: s.cues.filter((c) => c.sceneId !== sceneId),
              }))
            }
            onDropAudioFilesToCueList={(files, sceneId) =>
              handleUploadFilesToCueList(files, 'auto', sceneId)
            }
            onUploadFilesToCueList={(files, type, sceneId) =>
              handleUploadFilesToCueList(files, type, sceneId)
            }
          />
        </div>
        )}
      </main>

      {/* Bottom Persistent 12-Key Ambient Pad Bar */}
      <AmbientPadBar
        config={activeShow.ambientConfig}
        customPadPacks={activeShow.customPadPacks ?? []}
        isCollapsed={layout.collapsedAmbient}
        prefetchProgress={prefetchProgress}
        onToggleCollapse={() =>
          setLayout((prev) => ({
            ...prev,
            collapsedAmbient: !prev.collapsedAmbient,
          }))
        }
        onChange={handleAmbientChange}
        onStopPad={handleStopAmbientPad}
        onOpenCustomPadModal={() => setShowCustomPadModal(true)}
        onPrefetchOffline={async () => {
          if (prefetchProgress) return;
          notify('Đang tải 24 file Studio Pad về bộ nhớ offline...');
          const totalCount = await audioEngine.prefetchStudioPads(
            (loaded, total) => {
              setPrefetchProgress(`${loaded}/${total}`);
            },
          );
          setPrefetchProgress(null);
          notify(`Đã tải xong ${totalCount} file Studio Pad để chạy offline!`);
        }}
      />

      {/* Modals */}
      {editingCue && (
        <CueEditorModal
          cue={editingCue.cue}
          scenes={activeShow.scenes}
          customPadPacks={activeShow.customPadPacks ?? []}
          isNew={editingCue.isNew}
          onClose={() => setEditingCue(null)}
          onSave={async (savedCue, newFile) => {
            let finalCue = { ...savedCue };
            if (newFile) {
              const { id, durationSec } = await persistAudioBlob(newFile);
              finalCue = {
                ...finalCue,
                audioFileId: id,
                audioFileName: newFile.name,
                durationSec,
                builtInSfxId: undefined,
              };
            }
            updateActiveShow((s) => {
              if (editingCue.isNew) {
                return { ...s, cues: [...s.cues, finalCue] };
              }
              return {
                ...s,
                cues: s.cues.map((c) => (c.id === finalCue.id ? finalCue : c)),
              };
            });
            setStandbyCueId(finalCue.id);
            setEditingCue(null);
            notify(`Đã lưu Cue #${finalCue.cueNumber}`);
          }}
        />
      )}

      {editingPad && (
        <PadEditorModal
          pad={editingPad.pad}
          isNew={editingPad.isNew}
          onClose={() => setEditingPad(null)}
          onDelete={(padId) => {
            audioEngine.stopSource(padId, 0.2);
            updateActiveShow((s) => ({
              ...s,
              quickPads: s.quickPads.filter((p) => p.id !== padId),
            }));
            setEditingPad(null);
            notify('Đã xóa Quick SFX Pad');
          }}
          onSave={async (savedPad, newFile) => {
            let finalPad = { ...savedPad };
            if (newFile) {
              const { id } = await persistAudioBlob(newFile);
              finalPad = {
                ...finalPad,
                audioFileId: id,
                audioFileName: newFile.name,
                builtInSfxId: undefined,
              };
            }
            updateActiveShow((s) => ({
              ...s,
              quickPads: editingPad.isNew
                ? [...s.quickPads, finalPad]
                : s.quickPads.map((p) =>
                    p.id === finalPad.id ? finalPad : p,
                  ),
            }));
            setEditingPad(null);
            notify(
              editingPad.isNew
                ? `Đã thêm Pad "${finalPad.label}"`
                : `Đã cập nhật Pad "${finalPad.label}"`,
            );
          }}
        />
      )}

      {showNewModal && (
        <NewShowModal
          defaultName={`Vở Nhạc Kịch ${shows.length + 1}`}
          onCreate={handleCreateShow}
          onClose={() => setShowNewModal(false)}
        />
      )}

      {showShortcuts && (
        <ShortcutsModal onClose={() => setShowShortcuts(false)} />
      )}

      {showInstallIpad && (
        <InstallIpadModal onClose={() => setShowInstallIpad(false)} />
      )}

      {showCustomPadModal && (
        <CustomPadModal
          customPacks={activeShow.customPadPacks ?? []}
          onClose={() => setShowCustomPadModal(false)}
          onCreatePack={async (name, fileMap) => {
            const keyFiles: Partial<Record<NoteKey, string>> = {};
            for (const [k, file] of Object.entries(fileMap)) {
              if (!file) continue;
              const { id } = await persistAudioBlob(file);
              keyFiles[k as NoteKey] = id;
            }
            const newPack: CustomPadPack = {
              id: uid('padpack'),
              name,
              keyFiles,
            };
            const nextPacks = [...(activeShow.customPadPacks ?? []), newPack];
            audioEngine.setCustomPadPacks(nextPacks);
            const nextAmb: AmbientConfig = {
              ...activeShow.ambientConfig,
              preset: `custom:${newPack.id}`,
            };
            updateActiveShow((s) => ({
              ...s,
              customPadPacks: nextPacks,
              ambientConfig: nextAmb,
            }));
            notify(`Đã nạp bộ Ambient Pad "${name}"`);
          }}
          onDeletePack={(packId) => {
            const remaining = (activeShow.customPadPacks ?? []).filter(
              (p) => p.id !== packId,
            );
            audioEngine.setCustomPadPacks(remaining);
            const isUsingDeleted =
              activeShow.ambientConfig.preset === `custom:${packId}`;
            updateActiveShow((s) => ({
              ...s,
              customPadPacks: remaining,
              ambientConfig: isUsingDeleted
                ? { ...s.ambientConfig, preset: 'studio-warm', activeKey: null }
                : s.ambientConfig,
            }));
            notify('Đã xóa bộ Ambient Pad riêng');
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed bottom-24 right-4 z-50 rounded-lg border border-emerald-500/40 bg-[#121926]/95 px-4 py-2 text-xs font-semibold text-emerald-200 shadow-2xl backdrop-blur">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
