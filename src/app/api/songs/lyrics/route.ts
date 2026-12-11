import { withApi, ok } from '@/shared/api/handler';
import { loadSongbookSongs } from '@/domains/catalog/songbook.loader';
import { songbookLyrics } from '@/domains/catalog/songbook.snapshot';

// 노래책 가사 검색용 전체 가사와 지문 — "가사도 검색"을 켰고 저장본 지문이 다를 때만 받는다(songbook.store.ts).
// 누구에게나 같으니 세션을 읽지 않고 하루 캐시(CDN에서 나감) — 약 1.4MB라 다시 만들 때마다 전송량이 크다.
// 가사는 곡 저장으로만 바뀌고, 그때 revalidateSongbook()이 바로 다시 만든다.
export const revalidate = 86400;

export const GET = withApi({ session: false }, async () => ok(songbookLyrics(await loadSongbookSongs())));
