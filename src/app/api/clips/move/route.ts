import { z } from 'zod';
import { withApi, ok } from '@/shared/api/handler';
import { actorFrom, moveClips } from '@/domains/archive/clip-edit.service';

/** 클립을 다른 곡으로 옮긴다. 등록자는 자기 클립 하나, 관리자는 여러 개 */
const Body = z.object({
  clipIds: z.array(z.string().min(1)).min(1).max(200),
  targetSongId: z.string().min(1),
  reportId: z.string().min(1).optional(),
});
export const POST = withApi({ schema: Body, auth: 'user' }, async ({ input, session }) =>
  ok(await moveClips(input.clipIds, input.targetSongId, actorFrom(session?.user), { reportId: input.reportId })));
