import { config } from '@/shared/config';
import { withApi, ok } from '@/shared/api/handler';
import { fetchChzzkChannelInfo } from '@/domains/archive/chzzk.client';

const AYAUKE_CHANNEL_ID = config.chzzkChannelId;

// 팔로워 수만 가볍게 — 1분 캐시(공개). 랜딩도 1분마다 다시 묻는다(useFollowerCount).
export const revalidate = 60;

/** 치지직 팔로워 수 (가벼운 단건 조회). 실패해도 0으로 폴백. */
export const GET = withApi({ session: false }, async () => {
  const info = await fetchChzzkChannelInfo(AYAUKE_CHANNEL_ID);
  return ok({ followerCount: info.followerCount ?? 0 });
});
