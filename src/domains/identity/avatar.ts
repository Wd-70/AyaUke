import { createHash } from 'node:crypto';

/**
 * 프로필 사진 주소 — 사진이 이미지 데이터(data:image…)로 저장돼 있으면 그대로 내보내지 않고
 * `/api/user/<id>/avatar?v=<해시>`로 바꾼다. 해시는 사진이 바뀔 때만 바뀌므로 브라우저·CDN이 오래 캐시해도 된다.
 *
 * 왜(2026-12-09): 세션 응답에 116KB짜리 data URL이 두 번 실려(image·channelImageUrl) 세션 확인 한 번에 약 88KB,
 * 탭마다 5분에 한 번씩 나가 Vercel Hobby의 Fast Origin Transfer 한도를 넘었다(사이트 정지).
 */
export function avatarUrl(user: { _id?: unknown; profileImageUrl?: string | null }, fallback?: string | null) {
  const v = user.profileImageUrl;
  if (!v) return fallback ?? null;
  if (v.startsWith('data:')) {
    const hash = createHash('sha1').update(v).digest('hex').slice(0, 12);
    return `/api/user/${String(user._id)}/avatar?v=${hash}`;
  }
  return v;
}

/** data URL → 바이트. 이미지가 아니거나 형식이 틀리면 null */
export function decodeImageDataUrl(v: string): { type: string; bytes: Buffer } | null {
  const m = /^data:(image\/[a-z0-9.+-]+)(;base64)?,([\s\S]*)$/i.exec(v);
  if (!m) return null;
  const bytes = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]), 'utf8');
  return { type: m[1].toLowerCase(), bytes };
}
