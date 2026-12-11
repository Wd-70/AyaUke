'use client';

/**
 * 브라우저 저장본 — 지문(fingerprint.ts)이 같으면 기간 제한 없이 이것만 쓴다(노래책, 클립 검색 색인).
 * 저장소: IndexedDB(수백 KB~MB라 localStorage 한도에 가깝다) + 탭 안 메모리(앞·뒤로 가기에서 바로 그리기).
 * 저장이 막힌 브라우저(시크릿 창 등)에서는 저장 없이 매번 받는다. 깨진 저장본은 버리고 다시 받는다.
 */

export interface Snapshot<T> { version: string; data: T }

const DB_NAME = 'ayauke-snapshots';
const STORE = 'snapshots';
const memory = new Map<string, Snapshot<unknown>>();

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readStored<T>(key: string, valid: (data: unknown) => data is T): Promise<Snapshot<T> | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      req.onsuccess = () => {
        const v = req.result as Partial<Snapshot<unknown>> | undefined;
        resolve(v && typeof v.version === 'string' && valid(v.data) ? { version: v.version, data: v.data } : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      db.close();
    }
  });
}

async function writeStored(key: string, entry: Snapshot<unknown>): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    // 같은 키에 덮어써서 옛 버전이 쌓이지 않는다
    db.transaction(STORE, 'readwrite').objectStore(STORE).put(entry, key);
  } catch {
    /* 저장 실패 — 다음 방문에 다시 받는다 */
  } finally {
    db.close();
  }
}

/** 이 탭에서 이미 가진 저장본(있으면) — 첫 렌더를 바로 그릴 때 */
export function peekSnapshot<T>(key: string): Snapshot<T> | undefined {
  return memory.get(key) as Snapshot<T> | undefined;
}

/**
 * version과 같은 저장본이 있으면 그걸, 없으면 옛 저장본을 먼저 보여 주고(있다면, current=false) 서버에서 새로 받는다.
 * 받은 데이터의 지문은 응답에 적힌 것을 믿는다(지문을 알려 준 쪽과 데이터 캐시가 잠깐 어긋날 수 있다).
 */
export async function syncSnapshot<T>(
  key: string,
  version: string,
  valid: (d: unknown) => d is T,
  fetchFresh: () => Promise<Snapshot<T>>,
  show: (data: T, current: boolean, version: string) => void,
): Promise<void> {
  const mem = memory.get(key) as Snapshot<T> | undefined;
  if (mem?.version === version) return show(mem.data, true, mem.version);
  const local = mem ?? (await readStored(key, valid));
  if (local) {
    memory.set(key, local);
    show(local.data, local.version === version, local.version);
    if (local.version === version) return;
  }
  const fresh = await fetchFresh();
  if (!valid(fresh.data)) throw new Error('저장할 데이터 형식이 맞지 않습니다.');
  memory.set(key, fresh);
  void writeStored(key, fresh);
  show(fresh.data, fresh.version === version, fresh.version);
}

/** withApi 봉투({success, data})를 풀어 data만 */
export async function fetchEnvelope<T>(url: string, fallbackMessage: string): Promise<T> {
  const res = await fetch(url);
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error?.message || fallbackMessage);
  return json.data as T;
}
