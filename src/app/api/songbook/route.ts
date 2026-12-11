import { withApi, ok } from '@/shared/api/handler';
import { loadSongbookSongs } from '@/domains/catalog/songbook.loader';
import { songbookList } from '@/domains/catalog/songbook.snapshot';

// 노래책 전체 목록(가사 제외)과 지문 — 브라우저는 지문이 바뀔 때만 이걸 받는다(songbook.store.ts).
// 누구에게나 같으니 세션을 읽지 않고 5분 캐시(CDN에서 나감). 곡을 저장하면 revalidateSongbook()이 바로 다시 만든다.
export const revalidate = 300;

export const GET = withApi({ session: false }, async () => ok(songbookList(await loadSongbookSongs())));
