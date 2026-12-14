import SongbookClient from './SongbookClient';
import { Metadata } from 'next';
import { getErrorMessage } from '@/domains/catalog/sheets.client';
import { loadSongbookSongs } from '@/domains/catalog/songbook.loader';
import { songbookList, songbookLyrics } from '@/domains/catalog/songbook.snapshot';
import { SONGBOOK_FIRST } from '@/domains/catalog/songbook.types';

export const metadata: Metadata = {
  title: "아야 AyaUke - 노래책",
  description: "아야가 부르는 노래들을 모아둔 특별한 공간입니다. J-pop부터 K-pop까지 다양한 장르의 노래를 확인해보세요.",
};

/**
 * HTML에는 첫 화면 곡(SONGBOOK_FIRST)과 노래책 지문만 싣는다. 나머지는 브라우저가 지문을 보고
 * 저장본을 쓰거나 바뀌었을 때만 /api/songbook에서 받는다(songbook.store.ts).
 * 예전엔 방문마다 가사까지 1.7MB를 함수가 직접 보냈다(2026-12 Vercel 전송량 초과).
 */
export default async function SongbookPage() {
  try {
    const merged = await loadSongbookSongs();
    const list = songbookList(merged);
    return (
      <SongbookClient
        /* 첫 곡들은 좋아요 수까지 실어 바로 그린다(목록 지문에서는 빠져 있다) */
        firstSongs={list.songs.slice(0, SONGBOOK_FIRST).map((s, i) => ({ ...s, likeCount: merged[i].likeCount }))}
        total={list.songs.length}
        listVersion={list.version}
        lyricsVersion={songbookLyrics(merged).version}
      />
    );
  } catch (e) {
    return <SongbookClient firstSongs={[]} total={0} listVersion="" lyricsVersion="" error={getErrorMessage(e as Error).message} />;
  }
}

// 1시간 캐시(CDN에서 나감). 곡 저장·클립 통계 갱신은 revalidateSongbook()이 바로 다시 만들고,
// 이 시간은 구글 시트를 직접 고친 것이 늦게 반영되는 최대치다.
export const revalidate = 3600;
