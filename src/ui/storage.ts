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

async function disk<T>(
  mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("workspace", mode);
    const request = action(transaction.objectStore("workspace"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function readLocal(): Promise<unknown> {
  try {
    return await disk("readonly", store => store.get(key));
  } catch {
    const saved = localStorage.getItem(key);
    return saved === null ? undefined : JSON.parse(saved);
  }
}

export async function writeLocal(value: Workspace | null): Promise<void> {
  try {
    if (value) await disk("readwrite", store => store.put(value, key));
    else await disk("readwrite", store => store.delete(key));
  } catch {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
    return;
  }
  try { localStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
}
