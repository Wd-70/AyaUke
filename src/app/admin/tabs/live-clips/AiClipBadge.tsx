import { CheckCircleIcon } from "@heroicons/react/24/solid";
import { hasCurrentAiReview } from '@/shared/utils/clip-verification';
import type { ClipData } from "./clip-types";

export default function AiClipBadge({ clip, verified = clip.isVerified }: {
  clip: ClipData;
  verified?: boolean;
}) {
  if (verified || !hasCurrentAiReview(clip)) return null;

  return (
    <span title="AI로 검증됨"
      role="img" aria-label="AI로 검증됨" className="shrink-0 text-blue-500">
      <CheckCircleIcon aria-hidden="true" className="size-4" />
    </span>
  );
}
