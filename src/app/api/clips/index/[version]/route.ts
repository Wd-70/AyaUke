import { withApi, ok } from '@/shared/api/handler';
import { listClipIndexSummaries } from '@/domains/archive/clip.service';
import { clipIndexSnapshot } from '@/domains/archive/clip-index.snapshot';

/**
 * 클립 검색 색인(압축 약 97KB) — 주소에 지문이 들어가 지문마다 한 번만 만들고 CDN·브라우저에 오래 둔다.
 * 요청한 지문이 지금 것과 다르면(그새 클립이 바뀜) 지금 색인을 캐시 없이 보낸다 — 응답의 version을 믿는다.
 */
const IMMUTABLE = {
  headers: {
    'Vercel-CDN-Cache-Control': 'max-age=31536000',
    'Cache-Control': 'public, max-age=31536000, immutable',
  },
};

export const GET = withApi({ session: false }, async ({ params }) => {
  const { clips, songKeys } = await listClipIndexSummaries();
  const { index } = clipIndexSnapshot(clips, songKeys);
  return ok(index, index.version === params.version ? IMMUTABLE : { headers: { 'Cache-Control': 'no-store' } });
});
