import type { Song } from '@/types';

/** 노래책 목록(가사·좋아요 수 제외) — songbook.snapshot.ts가 만들고 songbook.store.ts가 브라우저에 둔다 */
export interface SongbookList { version: string; songs: Song[] }
/**
 * 곡 좋아요 수 — 목록 순서대로(곡에 값이 없으면 null). listVersion이 같은 목록에만 맞는다.
 * 사용자가 누를 때마다 바뀌어 목록 지문에서 뺐다(넣으면 좋아요 하나에 모두가 목록을 다시 받는다).
 */
export interface SongbookCounts { listVersion: string; likes: (number | null)[] }
/** 가사 검색용 전체 가사 {곡 id: 가사} */
export interface SongbookLyrics { version: string; lyrics: Record<string, string> }

/** HTML에 그대로 넣는 첫 화면 곡 수(검색 노출·첫 그림용) — 나머지는 브라우저 저장본이나 /api/songbook에서 */
export const SONGBOOK_FIRST = 24;
