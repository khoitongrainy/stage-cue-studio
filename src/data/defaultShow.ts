import { Cue, QuickPad, Scene, Show } from '../types/show';

export function uid(prefix = 'id'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`;
}

/**
 * Group cues strictly in `scenes` order while preserving relative order
 * within each scene. Any cue pointing to a missing sceneId is reassigned to
 * the first scene so it is never hidden/orphaned.
 */
export function normalizeCuesByScene(scenes: Scene[], cues: Cue[]): Cue[] {
  if (scenes.length === 0 || cues.length === 0) return cues;

  const validSceneIds = new Set(scenes.map((sc) => sc.id));
  const fallbackSceneId = scenes[0].id;
  const buckets = new Map<string, Cue[]>();
  for (const sc of scenes) {
    buckets.set(sc.id, []);
  }

  for (const cue of cues) {
    const targetSceneId = validSceneIds.has(cue.sceneId)
      ? cue.sceneId
      : fallbackSceneId;
    const normalizedCue =
      cue.sceneId === targetSceneId ? cue : { ...cue, sceneId: targetSceneId };
    buckets.get(targetSceneId)!.push(normalizedCue);
  }

  const ordered: Cue[] = [];
  for (const sc of scenes) {
    ordered.push(...(buckets.get(sc.id) ?? []));
  }

  if (
    ordered.length === cues.length &&
    ordered.every((c, i) => c === cues[i])
  ) {
    return cues;
  }
  return ordered;
}

export function createDefaultQuickPads(): QuickPad[] {
  return [
    {
      id: 'pad-1',
      label: 'Cú Đánh Kịch Tính',
      hotkey: '1',
      color: 'rose',
      builtInSfxId: 'dramatic-hit',
      volume: 0.9,
      fadeInSec: 0,
      fadeOutSec: 0.4,
      loop: false,
    },
    {
      id: 'pad-2',
      label: 'Sấm Rền',
      hotkey: '2',
      color: 'violet',
      builtInSfxId: 'thunder',
      volume: 0.85,
      fadeInSec: 0.1,
      fadeOutSec: 1.0,
      loop: false,
    },
    {
      id: 'pad-3',
      label: 'Nhịp Tim Hồi Hộp',
      hotkey: '3',
      color: 'rose',
      builtInSfxId: 'heartbeat',
      volume: 0.85,
      fadeInSec: 0.1,
      fadeOutSec: 0.6,
      loop: true,
    },
    {
      id: 'pad-4',
      label: 'Tăng Kịch Tính',
      hotkey: '4',
      color: 'amber',
      builtInSfxId: 'riser-tension',
      volume: 0.85,
      fadeInSec: 0.1,
      fadeOutSec: 0.4,
      loop: false,
    },
    {
      id: 'pad-5',
      label: 'Phép Màu Lấp Lánh',
      hotkey: '5',
      color: 'cyan',
      builtInSfxId: 'magic-sparkle',
      volume: 0.8,
      fadeInSec: 0.05,
      fadeOutSec: 0.8,
      loop: false,
    },
    {
      id: 'pad-6',
      label: 'Tiếng Gõ Cửa',
      hotkey: '6',
      color: 'amber',
      builtInSfxId: 'door-knock',
      volume: 0.9,
      fadeInSec: 0,
      fadeOutSec: 0.2,
      loop: false,
    },
    {
      id: 'pad-7',
      label: 'Chuông Reng',
      hotkey: '7',
      color: 'sky',
      builtInSfxId: 'bell-school',
      volume: 0.8,
      fadeInSec: 0,
      fadeOutSec: 0.5,
      loop: false,
    },
    {
      id: 'pad-8',
      label: 'Đồng Hồ Tích Tắc',
      hotkey: '8',
      color: 'sky',
      builtInSfxId: 'clock-tick',
      volume: 0.75,
      fadeInSec: 0.1,
      fadeOutSec: 0.5,
      loop: true,
    },
    {
      id: 'pad-9',
      label: 'Gió Rít Lạnh Lẽo',
      hotkey: '9',
      color: 'cyan',
      builtInSfxId: 'wind-howl',
      volume: 0.8,
      fadeInSec: 0.5,
      fadeOutSec: 1.5,
      loop: true,
    },
    {
      id: 'pad-10',
      label: 'Tiếng Vỗ Tay',
      hotkey: '0',
      color: 'emerald',
      builtInSfxId: 'applause-swell',
      volume: 0.85,
      fadeInSec: 0.4,
      fadeOutSec: 1.5,
      loop: false,
    },
    {
      id: 'pad-11',
      label: 'Chiêng Trầm',
      hotkey: 'Q',
      color: 'violet',
      builtInSfxId: 'gong-deep',
      volume: 0.9,
      fadeInSec: 0,
      fadeOutSec: 1.5,
      loop: false,
    },
  ];
}

export function createDemoShow(name = 'Vở Nhạc Kịch Mẫu (Demo)'): Show {
  const scene1Id = 'scene-act-1';
  const scene2Id = 'scene-act-2';

  return {
    id: uid('show'),
    name,
    updatedAt: Date.now(),
    scenes: [
      { id: scene1Id, name: 'Hồi 1: Mở Màn & Dẫn Chuyện', collapsed: false },
      { id: scene2Id, name: 'Hồi 2: Cao Trào & Kết Màn', collapsed: false },
    ],
    cues: [
      {
        id: uid('cue'),
        sceneId: scene1Id,
        cueNumber: '1.0',
        name: 'Ambient Pad: Nền Đọc Dẫn Chuyện (C Warm Pad)',
        type: 'ambient',
        ambientAction: 'play',
        ambientKey: 'C',
        ambientVoicing: 'neutral',
        ambientPreset: 'studio-warm',
        volume: 0.75,
        fadeInSec: 2.5,
        fadeOutSec: 2.5,
        loop: true,
        overlapMode: 'stop-previous',
        notes: 'Giữ pad êm dịu trong khi MC / người dẫn chuyện bước ra.',
      },
      {
        id: uid('cue'),
        sceneId: scene1Id,
        cueNumber: '2.0',
        name: 'Bài Hát 1: Overture / Khúc Mở Đầu (Chưa nạp file)',
        type: 'song',
        volume: 0.9,
        fadeInSec: 0.5,
        fadeOutSec: 2.0,
        loop: false,
        overlapMode: 'stop-previous',
        notes: 'Bấm nút Sửa hoặc kéo thả file MP3/WAV vào đây để nạp nhạc nền bài hát. Khi bài hát chạy, Ambient Pad sẽ tự động Auto-Duck nhỏ xuống.',
      },
      {
        id: uid('cue'),
        sceneId: scene1Id,
        cueNumber: '2.5',
        name: 'Ghi Chú Đạo Diễn: Chuyển Cảnh Rừng Đêm',
        type: 'note',
        volume: 1,
        fadeInSec: 0,
        fadeOutSec: 0,
        loop: false,
        overlapMode: 'overlap',
        notes: 'Chờ diễn viên A đóng cửa xong mới bấm Space sang Cue 3.0.',
      },
      {
        id: uid('cue'),
        sceneId: scene2Id,
        cueNumber: '3.0',
        name: 'Chuyển Tông Ambient Pad -> A (Studio Strings)',
        type: 'ambient',
        ambientAction: 'play',
        ambientKey: 'A',
        ambientVoicing: 'neutral',
        ambientPreset: 'studio-strings',
        volume: 0.8,
        fadeInSec: 3.0,
        fadeOutSec: 3.0,
        loop: true,
        overlapMode: 'stop-previous',
        notes: 'Crossfade sang La Thứ tạo không khí u tối trước cảnh đối đầu.',
      },
      {
        id: uid('cue'),
        sceneId: scene2Id,
        cueNumber: '3.5',
        name: 'SFX: Sấm Sét Cao Trào',
        type: 'sfx',
        builtInSfxId: 'thunder',
        volume: 0.92,
        fadeInSec: 0.05,
        fadeOutSec: 1.5,
        loop: false,
        overlapMode: 'overlap',
        notes: 'Kích hoạt ngay câu thoại cuối của nhân vật phản diện!',
        durationSec: 4.5,
      },
      {
        id: uid('cue'),
        sceneId: scene2Id,
        cueNumber: '4.0',
        name: 'Chuyển Tông Phép Màu -> F# (Studio Shimmer)',
        type: 'ambient',
        ambientAction: 'play',
        ambientKey: 'F#',
        ambientVoicing: 'neutral',
        ambientPreset: 'studio-shimmer',
        volume: 0.85,
        fadeInSec: 2.5,
        fadeOutSec: 2.5,
        loop: true,
        overlapMode: 'stop-previous',
        notes: 'Ánh sáng sân khấu chuyển vàng ấm.',
      },
      {
        id: uid('cue'),
        sceneId: scene2Id,
        cueNumber: '4.5',
        name: 'Vỗ Tay Kết Màn (Curtain Call)',
        type: 'sfx',
        builtInSfxId: 'applause-swell',
        volume: 0.9,
        fadeInSec: 0.5,
        fadeOutSec: 2.0,
        loop: false,
        overlapMode: 'overlap',
        notes: 'Bấm khi màn nhung hạ xuống.',
        durationSec: 5.0,
      },
      {
        id: uid('cue'),
        sceneId: scene2Id,
        cueNumber: '5.0',
        name: 'Tắt Ambient Pad (Fade Out)',
        type: 'ambient',
        ambientAction: 'stop',
        volume: 0,
        fadeInSec: 0,
        fadeOutSec: 3.0,
        loop: false,
        overlapMode: 'stop-previous',
        notes: 'Kết thúc hoàn toàn âm thanh vở diễn.',
      },
    ],
    quickPads: createDefaultQuickPads(),
    ambientConfig: {
      activeKey: null,
      voicing: 'neutral',
      preset: 'studio-warm',
      octaveShift: 0,
      brightness: 0.72,
      reverb: 0.45,
      crossfadeSec: 2.5,
    },
    mixerConfig: {
      songsVolume: 0.9,
      sfxVolume: 0.88,
      padsVolume: 0.72,
      masterVolume: 0.92,
      songsMuted: false,
      sfxMuted: false,
      padsMuted: false,
      masterMuted: false,
      autoDuckPads: true,
      duckDepth: 0.68,
    },
  };
}

export function createBlankShow(name = 'Vở Nhạc Kịch Mới'): Show {
  return {
    id: uid('show'),
    name,
    updatedAt: Date.now(),
    scenes: [{ id: uid('scene'), name: 'Hồi 1: Mở Màn', collapsed: false }],
    cues: [],
    quickPads: [],
    ambientConfig: {
      activeKey: null,
      voicing: 'neutral',
      preset: 'studio-warm',
      octaveShift: 0,
      brightness: 0.72,
      reverb: 0.45,
      crossfadeSec: 2.5,
    },
    mixerConfig: {
      songsVolume: 0.9,
      sfxVolume: 0.88,
      padsVolume: 0.72,
      masterVolume: 0.92,
      songsMuted: false,
      sfxMuted: false,
      padsMuted: false,
      masterMuted: false,
      autoDuckPads: true,
      duckDepth: 0.68,
    },
  };
}
