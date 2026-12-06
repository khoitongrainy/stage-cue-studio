import { AudioFileMeta, Show } from '../types/show';

const DB_NAME = 'stagecue-db';
const DB_VERSION = 1;
const SHOWS_STORE = 'shows';
const AUDIO_STORE = 'audioFiles';

export interface StoredAudioRecord {
  id: string;
  blob: Blob;
  meta: AudioFileMeta;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SHOWS_STORE)) {
        db.createObjectStore(SHOWS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllShows(): Promise<Show[]> {
  const db = await openDb();
  const tx = db.transaction(SHOWS_STORE, 'readonly');
  const store = tx.objectStore(SHOWS_STORE);
  const shows = await txPromise(store.getAll());
  return (shows as Show[]).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveShow(show: Show): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(SHOWS_STORE, 'readwrite');
  const store = tx.objectStore(SHOWS_STORE);
  await txPromise(store.put({ ...show, updatedAt: Date.now() }));
}

export async function deleteShow(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(SHOWS_STORE, 'readwrite');
  const store = tx.objectStore(SHOWS_STORE);
  await txPromise(store.delete(id));
}

export async function saveAudioFile(
  id: string,
  blob: Blob,
  meta: AudioFileMeta,
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(AUDIO_STORE, 'readwrite');
  const store = tx.objectStore(AUDIO_STORE);
  const record: StoredAudioRecord = { id, blob, meta };
  await txPromise(store.put(record));
}

export async function getAudioFile(
  id: string,
): Promise<StoredAudioRecord | undefined> {
  const db = await openDb();
  const tx = db.transaction(AUDIO_STORE, 'readonly');
  const store = tx.objectStore(AUDIO_STORE);
  return (await txPromise(store.get(id))) as StoredAudioRecord | undefined;
}

export async function deleteAudioFile(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(AUDIO_STORE, 'readwrite');
  const store = tx.objectStore(AUDIO_STORE);
  await txPromise(store.delete(id));
}

export async function getAllAudioMeta(): Promise<AudioFileMeta[]> {
  const db = await openDb();
  const tx = db.transaction(AUDIO_STORE, 'readonly');
  const store = tx.objectStore(AUDIO_STORE);
  const all = (await txPromise(store.getAll())) as StoredAudioRecord[];
  return all.map((r) => r.meta).sort((a, b) => b.createdAt - a.createdAt);
}
