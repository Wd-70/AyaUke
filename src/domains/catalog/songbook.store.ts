'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Song } from '@/types';
import { fetchEnvelope, peekSnapshot, syncSnapshot } from '@/shared/snapshot/store';
import type { SongbookCounts, SongbookList, SongbookLyrics } from './songbook.types';

/**
 * 노래책 브라우저 저장본 — 지문(songbook.snapshot.ts)이 같으면 기간 제한 없이 이것만 쓴다.
 * 저장 방식은 shared/snapshot/store.ts.
 */

const LIST = 'songbook:list';
const LYRICS = 'songbook:lyrics';

const isSongs = (d: unknown): d is Song[] =>
  Array.isArray(d) && d.every((s) => !!s && typeof s === 'object' && typeof (s as Song).id === 'string' && typeof (s as Song).title === 'string');
const isLyrics = (d: unknown): d is Record<string, string> =>
  !!d && typeof d === 'object' && !Array.isArray(d) && Object.values(d).every((v) => typeof v === 'string');

// 좋아요 수는 탭 안 메모리에만(앞·뒤로 가기에서 바로) — 열 때마다 새로 받는다
let lastCounts: SongbookCounts | null = null;

/**
 * 노래책 전체 목록. 처음엔 HTML에 실린 첫 곡들(first, 좋아요 수 포함)로 그리고, 저장본이나 서버 응답으로 바꾼다.
 * 좋아요 수는 목록 지문에 넣지 않아 따로 받아 붙인다(/api/songbook/counts — 목록과 동시에 시작).
 * 앞·뒤로 가기로 다시 열면 탭 메모리에서 바로 전체를 그린다.
 */
export function useSongbookList(first: Song[], version: string): { songs: Song[]; complete: boolean } {
  // listVersion: 그려 둔 목록의 지문(첫 곡들은 null — 이미 좋아요 수가 들어 있다)
  const [state, setState] = useState<{ songs: Song[]; listVersion: string | null }>(() => {
    const mem = peekSnapshot<Song[]>(LIST);
    return mem ? { songs: mem.data, listVersion: mem.version } : { songs: first, listVersion: null };
  });
  const [counts, setCounts] = useState<SongbookCounts | null>(lastCounts);

  useEffect(() => {
    let alive = true;
    syncSnapshot(LIST, version, isSongs,
      async () => {
        const d = await fetchEnvelope<SongbookList>(`/api/songbook?v=${encodeURIComponent(version)}`, '노래책을 불러오지 못했습니다.');
        return { version: d.version, data: d.songs };
      },
      (songs, _current, listVersion) => { if (alive) setState({ songs, listVersion }); },
    ).catch(() => { /* 가지고 있는 것(첫 곡들이나 옛 저장본)으로 계속 */ });
    fetchEnvelope<SongbookCounts>('/api/songbook/counts', '좋아요 수를 불러오지 못했습니다.')
      .then((c) => { lastCounts = c; if (alive) setCounts(c); })
      .catch(() => { /* 좋아요 수 없이 */ });
    return () => { alive = false; };
  }, [version]);

  const songs = useMemo(() => {
    const { songs: list, listVersion } = state;
    // 좋아요 수는 지문이 같은 목록에만 순서대로 붙는다(옛 저장본엔 붙이지 않는다)
    if (!listVersion || counts?.listVersion !== listVersion || counts.likes.length !== list.length) return list;
    return list.map((s, i) => (counts.likes[i] == null ? s : { ...s, likeCount: counts.likes[i]! }));
  }, [state, counts]);

  return { songs, complete: state.listVersion === version };
}

/** 가사 검색용 전체 가사 — enabled(“가사도 검색”)일 때만 저장본이나 서버에서 */
export function useSongbookLyrics(enabled: boolean, version: string): Record<string, string> | null {
  const [lyrics, setLyrics] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    syncSnapshot(LYRICS, version, isLyrics,
      async () => {
        const d = await fetchEnvelope<SongbookLyrics>(`/api/songs/lyrics?v=${encodeURIComponent(version)}`, '가사를 불러오지 못했습니다.');
        return { version: d.version, data: d.lyrics };
      },
      (data) => { if (alive) setLyrics(data); },
    ).catch(() => { /* 가사 없이 제목·가수로만 검색 */ });
    return () => { alive = false; };
  }, [enabled, version]);
  return lyrics;
}
