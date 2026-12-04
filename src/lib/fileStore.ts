/* The draft's report file, kept in IndexedDB so a reload can honestly bring it back (localStorage only holds text).
   If the browser won't keep it, every function here fails quietly: the draft then says the file wasn't kept and asks
   for it again, and never claims a file is attached that isn't. */
const DB_NAME = 'serova';
const STORE = 'files';
const KEY = 'draft-report';

type Kept = { name: string; type: string; lastModified: number; bytes: ArrayBuffer };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = act(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

/** Keeps the file's bytes; true if they were kept. */
export async function keepFile(file: File): Promise<boolean> {
  try {
    const kept: Kept = { name: file.name, type: file.type, lastModified: file.lastModified, bytes: await file.arrayBuffer() };
    await run('readwrite', (store) => store.put(kept, KEY));
    return true;
  } catch {
    return false;
  }
}

/** The kept file, rebuilt from its bytes, or null. */
export async function takeBackFile(): Promise<File | null> {
  try {
    const kept = await run<Kept | undefined>('readonly', (store) => store.get(KEY));
    return kept ? new File([kept.bytes], kept.name, { type: kept.type, lastModified: kept.lastModified }) : null;
  } catch {
    return null;
  }
}

export async function forgetFile(): Promise<void> {
  try {
    await run('readwrite', (store) => store.delete(KEY));
  } catch {
    // nothing was kept
  }
}
