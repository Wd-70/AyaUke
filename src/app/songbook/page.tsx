import SongbookClient from './SongbookClient';
import { Song } from '@/types';
import { Metadata } from 'next';
import { getErrorMessage } from '@/domains/catalog/sheets.client';
import { loadSongbookSongs } from '@/domains/catalog/songbook.loader';

export const metadata: Metadata = {
  title: "아야 AyaUke - 노래책",
  description: "아야가 부르는 노래들을 모아둔 특별한 공간입니다. J-pop부터 K-pop까지 다양한 장르의 노래를 확인해보세요.",
};

async function getSongs(): Promise<{ songs: Song[]; error: string | null }> {
  try {
    const merged = await loadSongbookSongs();
    // 가사는 목록에서 뺀다 — 1.7MB 중 1.4MB가 가사였다. 가사 검색·편집 때 따로 받는다(lyrics.client.ts).
    // lyrics가 undefined면 "아직 안 받음"(빈 문자열은 "가사 없음")이다.
    const songs = merged.map((s) => {
      const song: Song = { ...s };
      delete song.lyrics;
      return song;
    });
    return { songs, error: null };
  } catch (e) {
    const errorInfo = getErrorMessage(e as Error);
    return { songs: [], error: errorInfo.message };
  }
}

export default async function SongbookPage() {
  const { songs, error } = await getSongs();
  return <SongbookClient songs={songs} error={error} />;
}

// 5분 캐시(CDN에서 나감). 관리자가 곡을 고치면 저장 API가 revalidatePath('/songbook')로 바로 다시 만든다.
// 예전엔 0(요청마다 새로 렌더)이라 방문마다 1.7MB짜리 페이지를 함수가 직접 보냈다.
export const revalidate = 300;
