import type { Song } from '@/types';

/** 노래책 목록(가사 제외) — songbook.snapshot.ts가 만들고 songbook.store.ts가 브라우저에 둔다 */
export interface SongbookList { version: string; songs: Song[] }
/** 가사 검색용 전체 가사 {곡 id: 가사} */
export interface SongbookLyrics { version: string; lyrics: Record<string, string> }

/** HTML에 그대로 넣는 첫 화면 곡 수(검색 노출·첫 그림용) — 나머지는 브라우저 저장본이나 /api/songbook에서 */
export const SONGBOOK_FIRST = 24;
