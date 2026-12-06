import JSZip from 'jszip';
import { normalizeCuesByScene, uid } from '../data/defaultShow';
import { AudioFileMeta, Show } from '../types/show';
import { getAudioFile, saveAudioFile, saveShow } from './db';

export interface ShowFileHandle {
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

interface PickerWindow extends Window {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: {
      description?: string;
      accept: Record<string, string[]>;
    }[];
  }) => Promise<ShowFileHandle>;
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: {
      description?: string;
      accept: Record<string, string[]>;
    }[];
  }) => Promise<ShowFileHandle[]>;
}

interface BundleManifest {
  version: 1;
  exportedAt: number;
  show: Show;
  audioMeta: Record<string, AudioFileMeta>;
}

function getSuggestedShowFilename(showName: string): string {
  const safeName =
    showName
      .toLowerCase()
      .replace(/[^a-z0-9\u00c0-\u024f]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'stagecue-show';
  return `${safeName}.stagecue.zip`;
}

export async function buildShowBundleBlob(
  show: Show,
): Promise<{ blob: Blob; suggestedName: string }> {
  const zip = new JSZip();

  const referencedIds = new Set<string>();
  for (const cue of show.cues) {
    if (cue.audioFileId) referencedIds.add(cue.audioFileId);
  }
  for (const pad of show.quickPads) {
    if (pad.audioFileId) referencedIds.add(pad.audioFileId);
  }
  for (const pack of show.customPadPacks ?? []) {
    for (const fileId of Object.values(pack.keyFiles)) {
      if (fileId) referencedIds.add(fileId);
    }
  }

  const audioMeta: Record<string, AudioFileMeta> = {};
  const audioFolder = zip.folder('audio');

  for (const fileId of referencedIds) {
    const record = await getAudioFile(fileId);
    if (record && audioFolder) {
      audioMeta[fileId] = record.meta;
      audioFolder.file(fileId, record.blob);
    }
  }

  const manifest: BundleManifest = {
    version: 1,
    exportedAt: Date.now(),
    show,
    audioMeta,
  };

  zip.file('show.json', JSON.stringify(manifest, null, 2));

  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    blob,
    suggestedName: getSuggestedShowFilename(show.name),
  };
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface SaveBundleResult {
  status: 'saved-handle' | 'downloaded' | 'cancelled';
  handle: ShowFileHandle | null;
  fileName?: string;
}

export async function exportShowBundle(
  show: Show,
  existingHandle?: ShowFileHandle | null,
): Promise<SaveBundleResult> {
  const { blob, suggestedName } = await buildShowBundleBlob(show);

  if (existingHandle) {
    try {
      const writable = await existingHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      return {
        status: 'saved-handle',
        handle: existingHandle,
        fileName: existingHandle.name,
      };
    } catch {
      // Fall through to Save Picker / Download if permission expired
    }
  }

  const win = window as PickerWindow;
  if (win.showSaveFilePicker) {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: 'StageCue Show File (.stagecue.zip)',
            accept: { 'application/zip': ['.zip'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return {
        status: 'saved-handle',
        handle,
        fileName: handle.name,
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled', handle: existingHandle ?? null };
      }
      // SecurityError or unsupported in iframe -> fall back to download
    }
  }

  triggerDownload(blob, suggestedName);
  return {
    status: 'downloaded',
    handle: null,
    fileName: suggestedName,
  };
}

export async function pickShowFile(): Promise<{
  file: File;
  handle: ShowFileHandle | null;
} | null> {
  const win = window as PickerWindow;
  if (!win.showOpenFilePicker) return null;

  try {
    const [handle] = await win.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: 'StageCue Show File (.stagecue.zip)',
          accept: { 'application/zip': ['.zip'] },
        },
      ],
    });
    if (!handle) return null;
    const file = await handle.getFile();
    return { file, handle };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    throw err;
  }
}

export function canUseNativeOpenPicker(): boolean {
  return typeof (window as PickerWindow).showOpenFilePicker === 'function';
}

export async function importShowBundle(file: File): Promise<Show> {
  const zip = await JSZip.loadAsync(file);
  const showJsonFile = zip.file('show.json');
  if (!showJsonFile) {
    throw new Error('File vở kịch không hợp lệ: thiếu show.json');
  }

  const rawText = await showJsonFile.async('string');
  const parsed = JSON.parse(rawText) as BundleManifest | Show;

  let importedShow: Show;
  let audioMetaMap: Record<string, AudioFileMeta> = {};

  if ('version' in parsed && 'show' in parsed) {
    importedShow = parsed.show;
    audioMetaMap = parsed.audioMeta ?? {};
  } else {
    importedShow = parsed as Show;
  }

  // Remap IDs cleanly to avoid colliding with existing shows/files
  const newShowId = uid('show');
  const idMap = new Map<string, string>();

  const audioFolder = zip.folder('audio');
  if (audioFolder) {
    const entries: { oldId: string; entry: JSZip.JSZipObject }[] = [];
    audioFolder.forEach((relativePath, zipEntry) => {
      if (!zipEntry.dir) {
        entries.push({ oldId: relativePath, entry: zipEntry });
      }
    });

    for (const { oldId, entry } of entries) {
      const blob = await entry.async('blob');
      const newFileId = uid('audio');
      idMap.set(oldId, newFileId);
      const oldMeta = audioMetaMap[oldId];
      const meta: AudioFileMeta = {
        id: newFileId,
        name: oldMeta?.name ?? `${oldId}.audio`,
        mimeType: oldMeta?.mimeType ?? 'audio/mpeg',
        size: blob.size,
        durationSec: oldMeta?.durationSec,
        createdAt: Date.now(),
      };
      await saveAudioFile(newFileId, new Blob([blob], { type: meta.mimeType }), meta);
    }
  }

  const sceneIdMap = new Map<string, string>();
  const remappedScenes = importedShow.scenes.map((scene) => {
    const nextSceneId = uid('scene');
    sceneIdMap.set(scene.id, nextSceneId);
    return { ...scene, id: nextSceneId };
  });

  const remappedCues = importedShow.cues.map((cue) => ({
    ...cue,
    id: uid('cue'),
    sceneId: sceneIdMap.get(cue.sceneId) ?? remappedScenes[0]?.id ?? 'default',
    audioFileId: cue.audioFileId ? (idMap.get(cue.audioFileId) ?? cue.audioFileId) : undefined,
  }));

  const remappedPads = importedShow.quickPads.map((pad) => ({
    ...pad,
    audioFileId: pad.audioFileId ? (idMap.get(pad.audioFileId) ?? pad.audioFileId) : undefined,
  }));

  const remappedCustomPadPacks = (importedShow.customPadPacks ?? []).map(
    (pack) => {
      const nextKeyFiles: typeof pack.keyFiles = {};
      for (const [key, oldId] of Object.entries(pack.keyFiles)) {
        if (oldId) {
          nextKeyFiles[key as keyof typeof pack.keyFiles] =
            idMap.get(oldId) ?? oldId;
        }
      }
      return { ...pack, keyFiles: nextKeyFiles };
    },
  );

  const fallbackName = file.name.replace(/\.stagecue\.zip$/i, '').replace(/\.zip$/i, '');

  const finalShow: Show = {
    ...importedShow,
    id: newShowId,
    name: importedShow.name?.trim() || fallbackName || 'Vở Diễn',
    updatedAt: Date.now(),
    scenes: remappedScenes,
    cues: normalizeCuesByScene(remappedScenes, remappedCues),
    quickPads: remappedPads,
    customPadPacks: remappedCustomPadPacks,
  };

  await saveShow(finalShow);
  return finalShow;
}
