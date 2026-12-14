import { unstable_cache } from 'next/cache';
import type { Song } from '@/types';
import { fetchRawSongsFromSheet } from './sheets.client';
import { fetchSongDetailsFromMongo } from './song.repository';
import { mergeSongsData } from './merge';

// 구글시트만 60초 캐싱
const getCachedSheetSongs = unstable_cache(
  async () => {
    const result = await fetchRawSongsFromSheet();
    console.log(`📊 구글시트 캐시 갱신: ${result.length}곡`);
    return result;
  },
  ['sheet-only-v1'],
  { revalidate: 60, tags: ['sheet-data'] },
);

/** 노래책 전체 곡(시트 + DB 상세 병합, 가사 포함) — 노래책 페이지와 가사 색인 API가 함께 쓴다 */
export async function loadSongbookSongs(): Promise<Song[]> {
  const sheetSongs = await getCachedSheetSongs();
  const { songDetails, deletedSongKeys } = await fetchSongDetailsFromMongo();
  return mergeSongsData(sheetSongs, songDetails, deletedSongKeys);
}
