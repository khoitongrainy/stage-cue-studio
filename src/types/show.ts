export type NoteKey =
  | 'C'
  | 'C#'
  | 'D'
  | 'D#'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'G#'
  | 'A'
  | 'A#'
  | 'B';

export const ALL_NOTE_KEYS: NoteKey[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export type PadVoicing = 'neutral' | 'major' | 'minor';

export type PadPreset =
  | 'studio-warm'
  | 'studio-shimmer'
  | 'studio-strings'
  | 'studio-piano'
  | 'warm-analog'
  | 'shimmer'
  | 'dark-strings'
  | 'cathedral-organ'
  | (string & {});

export interface CustomPadPack {
  id: string;
  name: string;
  /** Map of NoteKey -> audioFileId in IndexedDB (at least 1 key; missing keys pitch-shift from nearest anchor) */
  keyFiles: Partial<Record<NoteKey, string>>;
}

export type CueType = 'song' | 'sfx' | 'ambient' | 'note';

export type OverlapMode = 'overlap' | 'stop-previous';

export interface Scene {
  id: string;
  name: string;
  collapsed?: boolean;
}

export interface Cue {
  id: string;
  sceneId: string;
  cueNumber: string;
  name: string;
  type: CueType;
  /** ID of uploaded Blob in IndexedDB */
  audioFileId?: string;
  audioFileName?: string;
  /** ID of built-in Web Audio synth SFX */
  builtInSfxId?: string;
  /** Ambient cue parameters when type === 'ambient' */
  ambientAction?: 'play' | 'stop';
  ambientKey?: NoteKey;
  ambientVoicing?: PadVoicing;
  ambientPreset?: PadPreset;
  /** 0..1 */
  volume: number;
  fadeInSec: number;
  fadeOutSec: number;
  loop: boolean;
  overlapMode: OverlapMode;
  notes?: string;
  durationSec?: number;
}

export interface QuickPad {
  id: string;
  label: string;
  hotkey: string;
  color: 'amber' | 'rose' | 'sky' | 'emerald' | 'violet' | 'cyan';
  audioFileId?: string;
  audioFileName?: string;
  builtInSfxId?: string;
  volume: number;
  fadeInSec: number;
  fadeOutSec: number;
  loop: boolean;
}

export interface AmbientConfig {
  activeKey: NoteKey | null;
  voicing: PadVoicing;
  preset: PadPreset;
  octaveShift: -1 | 0 | 1;
  /** 0..1 (maps to filter cutoff) */
  brightness: number;
  /** 0..1 (wet mix) */
  reverb: number;
  /** 0.5..8.0 seconds */
  crossfadeSec: number;
}

export interface MixerConfig {
  songsVolume: number;
  sfxVolume: number;
  padsVolume: number;
  masterVolume: number;
  songsMuted: boolean;
  sfxMuted: boolean;
  padsMuted: boolean;
  masterMuted: boolean;
  autoDuckPads: boolean;
  /** 0..1 (how much pads duck when a song plays, e.g. 0.7 = duck by 70%) */
  duckDepth: number;
}

export interface Show {
  id: string;
  name: string;
  updatedAt: number;
  scenes: Scene[];
  cues: Cue[];
  quickPads: QuickPad[];
  customPadPacks?: CustomPadPack[];
  ambientConfig: AmbientConfig;
  mixerConfig: MixerConfig;
}

export interface AudioFileMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  durationSec?: number;
  createdAt: number;
}

export interface ActivePlayback {
  instanceId: string;
  sourceKind: 'cue' | 'pad';
  sourceId: string;
  bus: 'songs' | 'sfx';
  name: string;
  startedAt: number;
  durationSec: number;
  currentTimeSec: number;
  loop: boolean;
  fadingOut: boolean;
}

export interface VuLevels {
  songs: number;
  sfx: number;
  pads: number;
  master: number;
}
