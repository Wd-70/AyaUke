import { z } from 'zod';
import { withApi, ok } from '@/shared/api/handler';
import { resolveSource } from '@/domains/archive/clip-create.service';

export const dynamic = 'force-dynamic';

/** 클립 추가: 붙여 넣은 다시보기 링크 → 방송 정보 + 링크의 시작 위치 */
const Query = z.object({ url: z.string().trim().min(1).max(500) });
export const GET = withApi({ schema: Query, auth: 'user' }, async ({ input }) => ok(await resolveSource(input.url)));
