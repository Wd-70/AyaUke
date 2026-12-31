import { formatTime, kstDay, type ClipData } from "./clip-types";

export function clipDurationSeconds({ startTime, endTime }: Pick<ClipData, "startTime" | "endTime">) {
  const start = startTime ?? 0;
  if (endTime == null || !Number.isFinite(endTime) || !Number.isFinite(start) || endTime <= start) {
    return null;
  }
  return endTime - start;
}

export default function ClipMetadata({
  clip,
  warnDuration = false,
}: {
  clip: Pick<ClipData, "startTime" | "endTime" | "sungDate" | "createdAt" | "addedByName">;
  warnDuration?: boolean;
}) {
  const duration = clipDurationSeconds(clip);
  const broadcastDate = kstDay(clip.sungDate);
  const createdDate = kstDay(clip.createdAt);
  return (
    <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-light-text/65 dark:text-dark-text/65">
      <span className={warnDuration ? "font-medium text-amber-700 dark:text-amber-400" : "font-medium"}>
        길이 <span className="tabular-nums">{duration == null ? "미확정" : formatTime(duration)}</span>
      </span>
      <span>방송일 {broadcastDate ? <time dateTime={broadcastDate}>{broadcastDate}</time> : "미상"}</span>
      <span>클립 생성일 {createdDate ? <time dateTime={createdDate}>{createdDate}</time> : "미상"}</span>
      {clip.addedByName && <span>등록자 {clip.addedByName}</span>}
    </div>
  );
}
