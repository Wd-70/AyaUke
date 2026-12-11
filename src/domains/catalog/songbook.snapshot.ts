import { createHash } from 'node:crypto';
import type { Song } from '@/types';
import type { SongbookList, SongbookLyrics } from './songbook.types';

/**
 * 노래책 지문 — 브라우저는 받은 노래책을 지문과 함께 저장해 두고(songbook.store.ts),
 * 페이지가 알려 준 지문이 같으면 몇 달이 지나도 다시 받지 않는다.
 *
 * 지문 = 형식 버전 + 내용 해시. 내용이 한 글자라도 바뀌면 지문이 바뀐다.
 * 내려보내는 데이터의 모양(필드)을 바꾸면 SONGBOOK_FORMAT을 올린다 — 내용이 같아도 옛 형식을 버리게.
 * 데이터에 오늘 날짜처럼 저절로 바뀌는 값을 넣지 않는다(지문이 날마다 바뀐다 — merge.ts dateAdded).
 */
export const SONGBOOK_FORMAT = 1;

function fingerprint(json: string): string {
  return `${SONGBOOK_FORMAT}.${createHash('sha256').update(json).digest('hex').slice(0, 16)}`;
}

/** 노래책 목록(가사 제외)과 그 지문 */
export function songbookList(merged: Song[]): SongbookList {
  const songs = merged.map((s) => {
    const song: Song = { ...s };
    delete song.lyrics;
    return song;
  });
  return { version: fingerprint(JSON.stringify(songs)), songs };
}

/** 가사 검색용 전체 가사 {곡 id: 가사}와 그 지문 — 목록과 따로 두어 통계만 바뀔 땐 다시 받지 않게 */
export function songbookLyrics(merged: Song[]): SongbookLyrics {
  const lyrics: Record<string, string> = {};
  for (const s of merged) if (s.lyrics) lyrics[s.id] = s.lyrics;
  return { version: fingerprint(JSON.stringify(lyrics)), lyrics };
}
