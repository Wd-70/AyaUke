import { withApi, ok } from '@/shared/api/handler';
import { loadSongbookSongs } from '@/domains/catalog/songbook.loader';
import { songbookCounts, songbookList } from '@/domains/catalog/songbook.snapshot';

// 곡 좋아요 수(목록 순서) — 목록 지문에서 빼 둔 자주 바뀌는 숫자. 노래책을 열 때마다 이것만 받는다(1KB 미만).
// 누구에게나 같으니 세션을 읽지 않고 5분 캐시(CDN에서 나감) — 사용자가 늘어도 다시 만드는 횟수는 5분에 한 번.
export const revalidate = 300;

export const GET = withApi({ session: false }, async () => {
  const merged = await loadSongbookSongs();
  return ok(songbookCounts(merged, songbookList(merged).version));
});
