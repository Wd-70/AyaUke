import { z } from 'zod';
import { withApi, ok } from '@/shared/api/handler';
import { actorFrom, getSourcePreview, setClipSourceUnavailable } from '@/domains/archive/clip-edit.service';

export const dynamic = 'force-dynamic';

/** 같은 영상에서 만든 클립 수 — 재생 불가 처리 범위를 고르기 전에 보여 준다 */
export const GET = withApi({ auth: 'user' }, async ({ session, params }) =>
  ok(await getSourcePreview(params.id, actorFrom(session?.user))));

/** 원본 재생 불가 표시/해제 (클립 관리자) */
const Body = z.object({ unavailable: z.boolean(), scope: z.enum(['clip', 'video']) });
export const POST = withApi({ schema: Body, auth: 'user' }, async ({ input, session, params }) =>
  ok(await setClipSourceUnavailable(params.id, input.unavailable, input.scope, actorFrom(session?.user))));
