// SPDX-License-Identifier: MIT

import type { Workspace } from "../core/workspace.ts";

const key = "good-design-reasons-v1";
let connection: Promise<IDBDatabase> | undefined;

function openDatabase() {
  return connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(key, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("workspace");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function availableDatabase(): Promise<IDBDatabase | undefined> {
  if (!("indexedDB" in globalThis)) return undefined;
  return openDatabase().catch(() => undefined);
}

function disk<T>(
  db: IDBDatabase, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("workspace", mode);
    const request = action(transaction.objectStore("workspace"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function readLocal(): Promise<unknown> {
  const db = await availableDatabase();
  if (db) return disk(db, "readonly", store => store.get(key));
  const saved = localStorage.getItem(key);
  return saved === null ? undefined : JSON.parse(saved);
}

export async function writeLocal(value: Workspace | null): Promise<void> {
  const db = await availableDatabase();
  if (value) {
    if (db) await disk(db, "readwrite", store => store.put(value, key));
    else localStorage.setItem(key, JSON.stringify(value));
  } else {
    if (db) await disk(db, "readwrite", store => store.delete(key));
    localStorage.removeItem(key);
  }
}
