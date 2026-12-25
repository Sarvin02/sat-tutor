// Saves things in IndexedDB, the browser's built-in database. Nothing here is sent anywhere.
const STORES = { settings: 'key', attempts: 'id', reviews: 'id', chats: 'id' };
let connection;

function wrap(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function open() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('sat-coach', 1);
    request.onupgradeneeded = () => {
      for (const [name, keyPath] of Object.entries(STORES)) request.result.createObjectStore(name, { keyPath });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}

export async function getAll(store) {
  return wrap((await open()).transaction(store).objectStore(store).getAll());
}
export async function put(store, value) {
  return wrap((await open()).transaction(store, 'readwrite').objectStore(store).put(value));
}
export async function remove(store, key) {
  return wrap((await open()).transaction(store, 'readwrite').objectStore(store).delete(key));
}

// Swap out everything in one transaction, so a failure leaves the old data untouched.
export async function replaceAll(data) {
  const names = Object.keys(STORES);
  const tx = (await open()).transaction(names, 'readwrite');
  for (const name of names) {
    tx.objectStore(name).clear();
    for (const row of data[name] ?? []) tx.objectStore(name).put(row);
  }
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
