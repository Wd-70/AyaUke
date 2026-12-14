import { withApi, ok } from '@/shared/api/handler';
import { loadSongbookSongs } from '@/domains/catalog/songbook.loader';
import { songbookList } from '@/domains/catalog/songbook.snapshot';

// 노래책 전체 목록(가사 제외)과 지문 — 브라우저는 지문이 바뀔 때만 이걸 받는다(songbook.store.ts).
// 누구에게나 같으니 세션을 읽지 않고 1시간 캐시(CDN에서 나감). 곡 저장·클립 통계 갱신은 revalidateSongbook()이 바로 다시 만든다
// (구글 시트를 직접 고친 것만 최대 1시간 늦다).
export const revalidate = 3600;

export const GET = withApi({ session: false }, async () => ok(songbookList(await loadSongbookSongs())));
