import { hasCurrentAiReview } from '@/shared/utils/clip-verification';
import type { ClipData } from "./clip-types";

export default function AiClipBadge({ clip, verified = clip.isVerified }: {
  clip: ClipData;
  verified?: boolean;
}) {
  if (verified || !hasCurrentAiReview(clip)) return null;

  return (
    <span title="AI로 검증됨"
      className="shrink-0 rounded bg-blue-100 px-1.5 py-0.5 text-xs text-blue-800 dark:bg-blue-900 dark:text-blue-100">
      AI 검증
    </span>
  );
}
