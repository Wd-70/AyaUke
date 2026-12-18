import { withApi, ok } from '@/shared/api/handler';
import { listClipIndexSummaries } from '@/domains/archive/clip.service';
import { clipIndexSnapshot } from '@/domains/archive/clip-index.snapshot';

// 클립 검색용 좋아요·재생 수(색인 순서) + 지금 색인 지문 — 검색할 때 이것만 받고(약 0.8KB 압축),
// 색인은 지문이 바뀌었을 때만 /api/clips/index/[지문]에서 받는다(useAllClips).
// 누구에게나 같으니 세션을 읽지 않고 5분 캐시(CDN에서 나감) — 새 클립은 5분 안에 검색에 잡힌다.
// 사용자가 늘면 숫자가 커져 4천 클립 기준 압축 약 16KB(1만 클립 약 39KB)라, 다시 만드는 횟수를 5분에 한 번으로 묶는다.
export const revalidate = 300;

export const GET = withApi({ session: false }, async () => {
  const { clips, songKeys } = await listClipIndexSummaries();
  return ok(clipIndexSnapshot(clips, songKeys).counts);
});
