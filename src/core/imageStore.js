// File: src/core/imageStore.js
// 差し替えた一枚絵を、ブラウザの IndexedDB に保存する。
const DB_NAME = 'dungeonGame.images';
const STORE = 'portraits';
let dbPromise = null;

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
}

function run(mode, fn) {
  dbPromise ??= open().catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise.then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
}

export const putImage = (id, blob) => run('readwrite', (s) => s.put(blob, id));
export const getImage = (id) => run('readonly', (s) => s.get(id));
export const deleteImage = (id) => run('readwrite', (s) => s.delete(id));

/** 保存した画像を全部（書き出し用。2026-12-08）：[{ id, blob }] */
export async function listImages() {
  const [ids, blobs] = await Promise.all([run('readonly', (s) => s.getAllKeys()), run('readonly', (s) => s.getAll())]);
  return ids.map((id, i) => ({ id: String(id), blob: blobs[i] })).filter((x) => x.blob);
}

export async function requestPersistentImageStorage() {
  try {
    return navigator.storage?.persist ? await navigator.storage.persist() : false;
  } catch {
    return false;
  }
}
