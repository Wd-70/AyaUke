import { withApi, ok } from '@/shared/api/handler';
import { loadSongbookSongs } from '@/domains/catalog/songbook.loader';
import { songbookLyrics } from '@/domains/catalog/songbook.snapshot';

// 노래책 가사 검색용 전체 가사와 지문 — "가사도 검색"을 켰고 저장본 지문이 다를 때만 받는다(songbook.store.ts).
// 누구에게나 같으니 세션을 읽지 않고 5분 캐시(CDN에서 나감).
export const revalidate = 300;

export const GET = withApi({ session: false }, async () => ok(songbookLyrics(await loadSongbookSongs())));
