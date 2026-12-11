import type { Song } from '@/types';
import { fingerprint } from '@/shared/snapshot/fingerprint';
import type { SongbookCounts, SongbookList, SongbookLyrics } from './songbook.types';

/**
 * 노래책 지문 — 브라우저는 받은 노래책을 지문과 함께 저장해 두고(songbook.store.ts),
 * 페이지가 알려 준 지문이 같으면 몇 달이 지나도 다시 받지 않는다.
 * 내려보내는 데이터의 모양(필드)을 바꾸면 SONGBOOK_FORMAT을 올린다.
 * 오늘 날짜처럼 저절로 바뀌는 값을 넣지 않는다(지문이 날마다 바뀐다 — merge.ts dateAdded).
 */
export const SONGBOOK_FORMAT = 1;

/**
 * 노래책 목록과 그 지문 — 가사(따로 받음)와 좋아요 수(songbookCounts)는 뺀다.
 * 지문에는 관리자가 고치는 곡 정보와 방송 뒤 통계(부른 횟수·날짜)만 들어가 자주 바뀌지 않는다.
 */
export function songbookList(merged: Song[]): SongbookList {
  const songs = merged.map((s) => {
    const song: Song = { ...s };
    delete song.lyrics;
    delete song.likeCount;
    return song;
  });
  return { version: fingerprint(SONGBOOK_FORMAT, songs), songs };
}

/** 곡 좋아요 수(목록 순서) — 매번 받는 작은 묶음(약 1KB 미만) */
export function songbookCounts(merged: Song[], listVersion: string): SongbookCounts {
  return { listVersion, likes: merged.map((s) => s.likeCount ?? null) };
}

/** 가사 검색용 전체 가사 {곡 id: 가사}와 그 지문 — 목록과 따로 두어 통계만 바뀔 땐 다시 받지 않게 */
export function songbookLyrics(merged: Song[]): SongbookLyrics {
  const lyrics: Record<string, string> = {};
  for (const s of merged) if (s.lyrics) lyrics[s.id] = s.lyrics;
  return { version: fingerprint(SONGBOOK_FORMAT, lyrics), lyrics };
}
