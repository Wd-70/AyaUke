import { withApi, ok } from '@/shared/api/handler';
import { listLikedClipIds } from '@/domains/engagement/clip-like.service';

// 내가 좋아요한 클립 id — 검색 모드의 "좋아요한 클립" 필터는 저장된 색인을 이걸로 거른다(로그인 사용자마다 달라 캐시 안 함).
export const GET = withApi({ auth: 'user' }, async ({ session }) =>
  ok({ ids: await listLikedClipIds(session!.user.channelId) }),
);
