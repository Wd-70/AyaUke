import { z } from 'zod';
import { withApi, ok } from '@/shared/api/handler';
import { searchMoveTargets } from '@/domains/archive/clip-edit.service';

export const dynamic = 'force-dynamic';

/** 옮길 곡 검색 (제목·가수·별칭·태그) */
const Query = z.object({ q: z.string().trim().min(1).max(100), limit: z.coerce.number().int().min(1).max(50).default(20) });
export const GET = withApi({ schema: Query, auth: 'user' }, async ({ input }) =>
  ok({ songs: await searchMoveTargets(input.q, input.limit) }));
