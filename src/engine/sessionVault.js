/**
 * Local IndexedDB Session Backup Vault on iPad
 * Keeps rolling last 20 captures locally so venue Wi-Fi blips never lose a guest's session.
 */

const DB_NAME = 'vas_photobooth_vault';
const STORE_NAME = 'sessions';
const MAX_LOCAL_SESSIONS = 20;

function openVault() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'sessionId' });
        store.createIndex('createdAt', 'createdAt');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveSessionToVault(record) {
  try {
    const db = await openVault();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({
        ...record,
        createdAt: Date.now()
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });

    // Prune older entries beyond MAX_LOCAL_SESSIONS so iPad Safari disk stays clean
    const txClean = db.transaction(STORE_NAME, 'readwrite');
    const store = txClean.objectStore(STORE_NAME);
    const allKeysReq = store.index('createdAt').getAllKeys();
    allKeysReq.onsuccess = () => {
      const keys = allKeysReq.result || [];
      if (keys.length > MAX_LOCAL_SESSIONS) {
        const excess = keys.length - MAX_LOCAL_SESSIONS;
        for (let i = 0; i < excess; i++) {
          store.delete(keys[i]);
        }
      }
    };
  } catch {
    // IndexedDB is best-effort backup (e.g. private browsing restrictions)
  }
}
