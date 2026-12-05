import { z } from 'zod';
import { withApi, ok } from '@/shared/api/handler';
import { getCreateContext } from '@/domains/archive/clip-create.service';

export const dynamic = 'force-dynamic';

/** 클립 추가: 이 방송에서 이 곡의 기존 클립·댓글 타임라인 추천·기본 길이 */
const Query = z.object({
  songId: z.string().min(1),
  platform: z.enum(['youtube', 'chzzk']),
  videoId: z.string().min(1).max(64),
});
export const GET = withApi({ schema: Query, auth: 'user' }, async ({ input }) =>
  ok(await getCreateContext(input.songId, input.platform, input.videoId)));
