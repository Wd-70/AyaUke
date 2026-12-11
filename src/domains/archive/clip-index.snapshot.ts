import { fingerprint } from '@/shared/snapshot/fingerprint';
import type { PublicClipSummary } from './clip.service';
import type { ClipCounts, ClipIndex, ClipIndexEntry } from './clip-index.types';

/**
 * 클립 검색 색인과 숫자 — 예전엔 검색할 때마다(정렬·필터 조합마다) 전체 1.4MB를 받았다(2026-12 Vercel 전송량 초과 뒤).
 * 색인은 클립이 추가·수정될 때만 바뀌어 브라우저가 지문으로 저장해 두고, 숫자만 매번 받는다.
 * 색인 모양(필드)을 바꾸면 CLIP_INDEX_FORMAT을 올린다.
 */
export const CLIP_INDEX_FORMAT = 1;

/** summaries는 _id 순(listClipIndexSummaries) — 순서가 지문에 들어간다 */
export function clipIndexSnapshot(summaries: PublicClipSummary[]): { index: ClipIndex; counts: ClipCounts } {
  const clips = summaries.map((s) => {
    const entry: Partial<PublicClipSummary> = { ...s };
    delete entry.likeCount;
    delete entry.playCount;
    return entry as ClipIndexEntry;
  });
  const version = fingerprint(CLIP_INDEX_FORMAT, clips);
  return {
    index: { version, clips },
    counts: { indexVersion: version, counts: summaries.map((s) => [s.likeCount, s.playCount]) },
  };
}
