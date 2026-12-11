import { describe, expect, it } from 'vitest';
import type { PublicClipSummary } from './clip.service';
import { clipIndexSnapshot, CLIP_INDEX_FORMAT } from './clip-index.snapshot';
import { queryClipIndex } from './clip-index.query';

const clip = (id: string, extra: Partial<PublicClipSummary> = {}): PublicClipSummary => ({
  id, shareId: `s${id}`, songId: 'song', title: `t${id}`, artist: 'a', platform: 'youtube',
  sungDate: null, sungDateLabel: null, thumbnailUrl: null, isVerified: false, likeCount: 0, playCount: 0,
  ...extra,
});

describe('클립 검색 색인 지문', () => {
  const base = [
    clip('a1', { sungDate: '2025-01-01T00:00:00.000Z', likeCount: 2, playCount: 1 }),
    clip('a2', { sungDate: '2025-02-01T00:00:00.000Z', platform: 'chzzk', isVerified: true, playCount: 5 }),
  ];

  it('색인에서 숫자를 빼고, 숫자는 색인 순서대로 따로', () => {
    const { index, counts } = clipIndexSnapshot(base);
    expect(index.clips.every((c) => !('likeCount' in c) && !('playCount' in c))).toBe(true);
    expect(index.version).toMatch(new RegExp(`^${CLIP_INDEX_FORMAT}\\.[0-9a-f]{16}$`));
    expect(counts).toEqual({ indexVersion: index.version, counts: [[2, 1], [0, 5]] });
  });

  it('좋아요·재생 수만 바뀌면 색인 지문은 그대로, 제목이 바뀌면 바뀐다', () => {
    const v = clipIndexSnapshot(base).index.version;
    expect(clipIndexSnapshot([{ ...base[0], likeCount: 99, playCount: 99 }, base[1]]).index.version).toBe(v);
    expect(clipIndexSnapshot([{ ...base[0], title: '새 제목' }, base[1]]).index.version).not.toBe(v);
  });
});

describe('색인으로 갤러리 목록 만들기', () => {
  const summaries = [
    clip('a1', { sungDate: '2025-01-01T00:00:00.000Z', likeCount: 2, playCount: 1 }),
    clip('a2', { sungDate: '2025-02-01T00:00:00.000Z', platform: 'chzzk', isVerified: true, playCount: 5 }),
    clip('a3', { sungDate: null, likeCount: 2 }),
    clip('a4', { sungDate: '2025-02-01T00:00:00.000Z' }),
  ];
  const { index, counts } = clipIndexSnapshot(summaries);
  const ids = (r: PublicClipSummary[]) => r.map((c) => c.id);
  const all = { platform: 'all', verified: false } as const;

  it('인기순: 좋아요 → 날짜(없으면 뒤) → id 내림차순', () => {
    expect(ids(queryClipIndex(index.clips, counts.counts, { sort: 'popular', ...all }))).toEqual(['a1', 'a3', 'a4', 'a2']);
  });

  it('많이 본 순, 최신순', () => {
    expect(ids(queryClipIndex(index.clips, counts.counts, { sort: 'mostPlayed', ...all }))).toEqual(['a2', 'a1', 'a4', 'a3']);
    expect(ids(queryClipIndex(index.clips, counts.counts, { sort: 'recent', ...all }))).toEqual(['a4', 'a2', 'a1', 'a3']);
  });

  it('플랫폼·검증·좋아요 필터와 숫자 복원', () => {
    expect(ids(queryClipIndex(index.clips, counts.counts, { sort: 'recent', platform: 'chzzk', verified: false }))).toEqual(['a2']);
    expect(ids(queryClipIndex(index.clips, counts.counts, { sort: 'recent', platform: 'youtube', verified: false }))).toEqual(['a4', 'a1', 'a3']);
    expect(ids(queryClipIndex(index.clips, counts.counts, { sort: 'recent', ...all, verified: true }))).toEqual(['a2']);
    const liked = queryClipIndex(index.clips, counts.counts, { sort: 'popular', ...all, likedIds: new Set(['a3']) });
    expect(liked).toEqual([summaries[2]]);
  });

  it('숫자가 색인과 안 맞으면 0으로 본다', () => {
    const r = queryClipIndex(index.clips, [[9, 9]], { sort: 'popular', ...all });
    expect(r.every((c) => c.likeCount === 0 && c.playCount === 0)).toBe(true);
  });
});
