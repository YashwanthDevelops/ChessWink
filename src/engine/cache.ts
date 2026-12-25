import type { FullGameReview } from "./reviewEngine";

export const REVIEW_CACHE_VERSION = "cw-sf19-det-d10-v1";

interface Entry {
  version: string;
  review: FullGameReview;
  created: number;
}

export async function cachedReview(id: string, write?: FullGameReview) {
  if (!("indexedDB" in globalThis)) return;
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("chesswink", 1);
    request.onupgradeneeded = () =>
      request.result
        .createObjectStore("reviews")
        .createIndex("created", "created");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<FullGameReview | undefined>((resolve, reject) => {
      const tx = db.transaction("reviews", write ? "readwrite" : "readonly");
      const store = tx.objectStore("reviews");
      if (write) {
        store.put(
          { version: REVIEW_CACHE_VERSION, review: write, created: Date.now() },
          id,
        );
        const keys = store.index("created").getAllKeys();
        keys.onsuccess = () =>
          keys.result.slice(0, -40).forEach((k) => store.delete(k));
      }
      const get = store.get(id);
      tx.oncomplete = () => {
        const entry: Entry | undefined = get.result;
        resolve(
          entry?.version === REVIEW_CACHE_VERSION ? entry.review : undefined,
        );
      };
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
