'use client';

import { useEffect, useState } from 'react';
import type { Song } from '@/types';
import type { SongbookList, SongbookLyrics } from './songbook.types';

/**
 * 노래책 브라우저 저장본 — 지문(songbook.snapshot.ts)이 같으면 기간 제한 없이 이것만 쓴다.
 * 저장소: IndexedDB(가사까지 1.7MB라 localStorage 한도에 가깝다) + 탭 안 메모리(앞·뒤로 가기에서 바로 그리기).
 * 저장이 막힌 브라우저(시크릿 창 등)에서는 저장 없이 매번 받는다. 깨진 저장본은 버리고 다시 받는다.
 */

type Key = 'list' | 'lyrics';
interface Entry<T> { version: string; data: T }

const DB_NAME = 'ayauke-songbook';
const STORE = 'snapshots';
const memory = new Map<Key, Entry<unknown>>();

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

async function readStored<T>(key: Key, valid: (data: unknown) => data is T): Promise<Entry<T> | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      req.onsuccess = () => {
        const v = req.result as Partial<Entry<unknown>> | undefined;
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

async function writeStored(key: Key, entry: Entry<unknown>): Promise<void> {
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

const isSongs = (d: unknown): d is Song[] =>
  Array.isArray(d) && d.every((s) => !!s && typeof s === 'object' && typeof (s as Song).id === 'string' && typeof (s as Song).title === 'string');
const isLyrics = (d: unknown): d is Record<string, string> =>
  !!d && typeof d === 'object' && !Array.isArray(d) && Object.values(d).every((v) => typeof v === 'string');

/**
 * version과 같은 저장본이 있으면 그걸, 없으면 옛 저장본을 먼저 보여 주고(있다면) 서버에서 새로 받는다.
 * 받은 데이터의 지문은 응답에 적힌 것을 믿는다(페이지와 데이터 캐시가 잠깐 어긋날 수 있다).
 */
async function sync<T>(
  key: Key,
  version: string,
  valid: (d: unknown) => d is T,
  fetchFresh: () => Promise<Entry<T>>,
  show: (data: T, current: boolean) => void,
): Promise<void> {
  const mem = memory.get(key) as Entry<T> | undefined;
  if (mem?.version === version) return show(mem.data, true);
  const local = mem ?? (await readStored(key, valid));
  if (local) {
    memory.set(key, local);
    show(local.data, local.version === version);
    if (local.version === version) return;
  }
  const fresh = await fetchFresh();
  if (!valid(fresh.data)) throw new Error('노래책 데이터 형식이 맞지 않습니다.');
  memory.set(key, fresh);
  void writeStored(key, fresh);
  show(fresh.data, true);
}

async function fetchEnvelope<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error?.message || '노래책을 불러오지 못했습니다.');
  return json.data as T;
}

/**
 * 노래책 전체 목록. 처음엔 HTML에 실린 첫 곡들(first)로 그리고, 저장본이나 서버 응답으로 바꾼다.
 * 앞·뒤로 가기로 다시 열면 탭 메모리에서 바로 전체를 그린다.
 */
export function useSongbookList(first: Song[], version: string): { songs: Song[]; complete: boolean } {
  const [state, setState] = useState(() => {
    const mem = memory.get('list') as Entry<Song[]> | undefined;
    return mem ? { songs: mem.data, complete: mem.version === version } : { songs: first, complete: false };
  });
  useEffect(() => {
    let alive = true;
    sync('list', version, isSongs,
      async () => {
        const d = await fetchEnvelope<SongbookList>(`/api/songbook?v=${encodeURIComponent(version)}`);
        return { version: d.version, data: d.songs };
      },
      (songs, complete) => { if (alive) setState({ songs, complete }); },
    ).catch(() => { /* 가지고 있는 것(첫 곡들이나 옛 저장본)으로 계속 */ });
    return () => { alive = false; };
  }, [version]);
  return state;
}

/** 가사 검색용 전체 가사 — enabled(“가사도 검색”)일 때만 저장본이나 서버에서 */
export function useSongbookLyrics(enabled: boolean, version: string): Record<string, string> | null {
  const [lyrics, setLyrics] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    sync('lyrics', version, isLyrics,
      async () => {
        const d = await fetchEnvelope<SongbookLyrics>(`/api/songs/lyrics?v=${encodeURIComponent(version)}`);
        return { version: d.version, data: d.lyrics };
      },
      (data) => { if (alive) setLyrics(data); },
    ).catch(() => { /* 가사 없이 제목·가수로만 검색 */ });
    return () => { alive = false; };
  }, [enabled, version]);
  return lyrics;
}
