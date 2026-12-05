import { z } from 'zod';
import { withApi, ok } from '@/shared/api/handler';
import { actorFrom, getMovePreview } from '@/domains/archive/clip-edit.service';

export const dynamic = 'force-dynamic';

/** 다른 곡으로 옮기기 창 정보 — 추천 곡, 따라가는 데이터, 고른 곡의 겹치는 클립 */
const Query = z.object({ targetSongId: z.string().min(1).optional() });
export const GET = withApi({ schema: Query, auth: 'user' }, async ({ input, session, params }) =>
  ok(await getMovePreview(params.id, actorFrom(session?.user), input.targetSongId)));
