// A review belongs to the exact source and time range that were checked.
export function hasCurrentAiReview(clip: {
  aiClipReview?: unknown;
  videoId?: unknown;
  startTime?: unknown;
  endTime?: unknown;
}) {
  const review = clip.aiClipReview;
  return !!review && typeof review === 'object' &&
    'videoId' in review && typeof review.videoId === 'string' && review.videoId === clip.videoId &&
    'startTime' in review && typeof review.startTime === 'number' && review.startTime === clip.startTime &&
    'endTime' in review && typeof review.endTime === 'number' && review.endTime === clip.endTime;
}
