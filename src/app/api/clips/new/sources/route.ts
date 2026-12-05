import { z } from 'zod';
import { withApi, ok } from '@/shared/api/handler';
import { listRecentSources } from '@/domains/archive/clip-create.service';

export const dynamic = 'force-dynamic';

/** 클립 추가: 최근 방송 목록 (날짜·제목으로 찾기) */
const Query = z.object({ q: z.string().max(100).default(''), limit: z.coerce.number().int().min(1).max(60).default(24) });
export const GET = withApi({ schema: Query, auth: 'user' }, async ({ input }) =>
  ok({ sources: await listRecentSources(input.q, input.limit) }));
