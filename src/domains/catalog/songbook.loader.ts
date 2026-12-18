import { unstable_cache } from 'next/cache';
import type { Song } from '@/types';
import { fetchRawSongsFromSheet } from './sheets.client';
import { fetchSongDetailsFromMongo } from './song.repository';
import { mergeSongsData } from './merge';

// 구글시트만 1시간 캐싱 — 이 값이 노래책 페이지·API의 revalidate보다 짧으면 Next가 짧은 쪽을 따라
// 노래책 전체가 그 간격으로 다시 만들어진다(60초였을 때 빌드 표시가 1m). 시트 직접 수정만 최대 1시간 늦다.
const getCachedSheetSongs = unstable_cache(
  async () => {
    const result = await fetchRawSongsFromSheet();
    console.log(`📊 구글시트 캐시 갱신: ${result.length}곡`);
    return result;
  },
  ['sheet-only-v1'],
  { revalidate: 3600, tags: ['sheet-data'] },
);

/** 노래책 전체 곡(시트 + DB 상세 병합, 가사 포함) — 노래책 페이지와 가사 색인 API가 함께 쓴다 */
export async function loadSongbookSongs(): Promise<Song[]> {
  const sheetSongs = await getCachedSheetSongs();
  const { songDetails, deletedSongKeys } = await fetchSongDetailsFromMongo();
  return mergeSongsData(sheetSongs, songDetails, deletedSongKeys);
}
