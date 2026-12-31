import { expect, it } from "vitest";
import { reviewOverview, previewRanges, reviewStatus, reviewReason, type ReviewItem } from "./review-history";

it("preserves fractional times, limits context to the source and merges overlapping excerpts", () => {
  expect(previewRanges([1.25, 41.25], "both", true)).toEqual([
    { from: 0, to: 11.25 },
    { from: 31.25, to: 46.25 },
  ]);
  expect(previewRanges([2, 15], "both", false)).toEqual([{ from: 2, to: 15 }]);
  expect(previewRanges([9, null], "start", false)).toEqual([{ from: 9, to: 19 }]);
  expect(previewRanges([100, 300], "end", true)).toEqual([{ from: 290, to: 305 }]);
});
it("distinguishes a held review from the live badge", () => {
  const item = { note: "동일 구간이 이중 등록됨", saved: null } as ReviewItem;
  expect(reviewStatus(item)).toBe("보류");
  expect(reviewReason(item)).toBe("중복 의심");
  expect(reviewStatus({ ...item, stale: true })).toBe("재검수 필요");
  expect(reviewStatus({ ...item, ai: true, human: true })).toBe("사람 검증");
  expect(reviewStatus({ ...item, ai: true })).toBe("AI 검증");
  expect(reviewStatus({ ...item, unavailable: true })).toBe("재생 불가");
});

it("keeps a broadcast together across batches and counts held clips once", () => {
  const item = {
    videoId: "a",
    date: "2025-01-11",
    title: "노래",
    original: [10, 30],
    batch: "010",
  } as ReviewItem;
  const data = reviewOverview([
    { ...item, note: "게스트가 혼자 노래", saved: null },
    { ...item, note: "단독 가창으로 재시작", saved: [12, 28] },
    { ...item, note: "사람 검증 유지", humanRange: [12, 28], saved: null },
    { ...item, batch: "011", note: null, saved: null },
  ]);
  expect(data).toMatchObject({ total: 4, done: 3, ai: 1, human: 1, held: 1 });
  expect(data.priorityCount).toBe(2);
  expect(data.videos).toHaveLength(1);
  expect(data.videos[0][1]).toMatchObject({ total: 4, held: 1, done: 3, ai: 1, human: 1 });
  expect(data.focus[0].note).toBe("게스트가 혼자 노래");
});
