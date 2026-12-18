import type { PublicClipSummary } from './clip.service';
import type { ClipIndexEntry } from './clip-index.types';

export interface ClipIndexFilters {
  sort: 'popular' | 'mostPlayed' | 'recent';
  platform: 'all' | 'youtube' | 'chzzk';
  verified: boolean;
  /** 좋아요한 클립만 — 그 id 집합 */
  likedIds?: Set<string> | null;
}

/** 날짜 내림차순, 날짜 없는 클립은 뒤로(서버 정렬에서 null이 가장 작은 것과 같게) */
function byDateDesc(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a < b ? 1 : -1;
}

/**
 * 색인 + 숫자 → 갤러리 목록. 서버의 PUBLIC_SORTS(clip.service.ts)와 같은 순서로:
 * 인기순 좋아요→날짜→id, 많이 본 재생→날짜→id, 최신순 날짜→id(ObjectId라 만든 순).
 * counts가 없거나 색인과 길이가 다르면(지문이 잠깐 어긋날 때) 숫자를 0으로 본다.
 */
export function queryClipIndex(
  clips: ClipIndexEntry[],
  counts: [number, number][] | null,
  f: ClipIndexFilters,
): PublicClipSummary[] {
  const aligned = counts && counts.length === clips.length ? counts : null;
  const out: PublicClipSummary[] = [];
  clips.forEach((c, i) => {
    if (f.platform === 'chzzk' && c.platform !== 'chzzk') return;
    if (f.platform === 'youtube' && c.platform === 'chzzk') return;
    if (f.verified && !c.isVerified) return;
    if (f.likedIds && !f.likedIds.has(c.id)) return;
    const [likeCount, playCount] = aligned?.[i] ?? [0, 0];
    out.push({ ...c, likeCount, playCount });
  });
  const byId = (a: PublicClipSummary, b: PublicClipSummary) => (a.id === b.id ? 0 : a.id < b.id ? 1 : -1);
  const key = f.sort === 'popular' ? 'likeCount' : f.sort === 'mostPlayed' ? 'playCount' : null;
  return out.sort((a, b) => (key ? b[key] - a[key] : 0) || byDateDesc(a.sungDate, b.sungDate) || byId(a, b));
}
