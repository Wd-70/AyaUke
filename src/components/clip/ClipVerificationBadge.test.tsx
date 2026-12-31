import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { hasCurrentAiReview } from '@/shared/utils/clip-verification';
import ClipVerificationBadge from './ClipVerificationBadge';

it.each(['row', 'card', 'label', 'chip'] as const)('shows only the applicable verification in %s', mode => {
  const render = (isVerified: boolean, isAiVerified?: boolean) =>
    renderToStaticMarkup(<ClipVerificationBadge mode={mode} clip={{ isVerified, isAiVerified }} />);
  expect(render(false)).toBe('');
  const ai = render(false, true);
  expect(ai).toContain('title="AI로 검증됨"');
  expect(ai).toContain('text-blue-');
  if (mode === 'label' || mode === 'chip') expect(ai).toContain('AI 검증');
  const human = render(true, true);
  expect(human).toContain('title="검증됨"');
  expect(human).toContain('text-emerald-');
  expect(human).not.toContain('AI');
  expect(ai.match(/<svg.*?<\/svg>/)?.[0]).toEqual(human.match(/<svg.*?<\/svg>/)?.[0]);
});

it('requires the reviewed video and both boundaries to match', () => {
  const range = { videoId: 'video', startTime: 1143, endTime: 1418 };
  const clip = { ...range, aiClipReview: range };
  expect(hasCurrentAiReview(clip)).toBe(true);
  expect(hasCurrentAiReview(range)).toBe(false);
  expect(hasCurrentAiReview({ ...clip, videoId: 'other' })).toBe(false);
  expect(hasCurrentAiReview({ ...clip, startTime: 1144 })).toBe(false);
  expect(hasCurrentAiReview({ ...clip, endTime: 1419 })).toBe(false);
});
