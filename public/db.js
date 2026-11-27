const db = new Promise((resolve, reject) => {
  const r = indexedDB.open('xiangli-lab', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('sessions', {keyPath: 'id'});
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
export async function loadSessions() {
  const d = await db;
  return new Promise((ok, fail) => {
    const r = d.transaction('sessions').objectStore('sessions').getAll();
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
export async function saveSession(s) {
  const d = await db;
  return new Promise((ok, fail) => {
    const tx = d.transaction('sessions', 'readwrite');
    tx.objectStore('sessions').put(s);
    tx.oncomplete = ok;
    tx.onerror = () => fail(tx.error);
    tx.onabort = () => fail(tx.error);
  });
}
