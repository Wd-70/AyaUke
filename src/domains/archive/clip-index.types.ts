import type { PublicClipSummary } from './clip.service';

/**
 * 클립 검색 색인 — 잘 안 바뀌는 부분(제목·가수·날짜·썸네일·검증)만. 브라우저가 지문으로 저장해 둔다.
 * 좋아요·재생 수는 재생할 때마다 바뀌어 색인과 따로 받는다(ClipCounts).
 */
export type ClipIndexEntry = Omit<PublicClipSummary, 'likeCount' | 'playCount'>;

export interface ClipIndex {
  version: string;
  clips: ClipIndexEntry[];
}

/** 색인 순서대로 [좋아요, 재생] — indexVersion이 같은 색인에만 맞는다(약 0.8KB 압축) */
export interface ClipCounts {
  indexVersion: string;
  counts: [number, number][];
}
