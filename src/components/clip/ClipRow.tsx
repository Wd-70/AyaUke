
'use client';

import ClipVerificationBadge from './ClipVerificationBadge';
import { ExclamationTriangleIcon, MusicalNoteIcon } from '@heroicons/react/24/outline';
import type { SongVideo } from '@/types';
import { formatPreciseTime } from '@/shared/utils/clip-time';
import type { OverlapInfo } from '@/shared/utils/clip-overlap';
import ClipLikeButton from './ClipLikeButton';
import { clipDate, clipKey, clipLength, getClipNote } from './viewer/clip-viewer-utils';

interface ClipRowProps {
  video: SongVideo;
  isSelected: boolean;
  isPlaying: boolean;
  overlapInfo?: OverlapInfo<SongVideo>;
  overlapExpanded: boolean;
  onSelect: () => void;
  onToggleOverlap: () => void;
}

export default function ClipRow({ video, isSelected, isPlaying, overlapInfo, overlapExpanded, onSelect, onToggleOverlap }: ClipRowProps) {
  const length = clipLength(video);
  const date = clipDate(video);
  const note = getClipNote(video)?.trim();
  const selectedStyle = isSelected
    ? 'border-light-accent/50 bg-light-accent/10 dark:border-dark-accent/50 dark:bg-dark-accent/10'
    : 'border-light-primary/20 hover:bg-light-primary/5 dark:border-dark-primary/20 dark:hover:bg-dark-primary/10';

  return (
    <li className={`rounded-lg border ${selectedStyle}`}>
      <div className="flex min-w-0 items-center gap-1.5 pr-2">
        <button
          type="button"
          aria-label={`${date} 클립${isPlaying ? ' · 재생 중' : ''}`}
          aria-current={isSelected ? 'true' : undefined}
          onClick={onSelect}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1.5 text-left sm:gap-3"
        >
          <span className="relative flex aspect-video w-16 shrink-0 items-center justify-center overflow-hidden rounded bg-light-primary/10 dark:bg-dark-primary/15 sm:w-20">
            {video.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={video.thumbnailUrl} alt="" loading="lazy" className="size-full object-cover" />
            ) : <MusicalNoteIcon className="size-5 text-light-accent/50 dark:text-dark-accent/50" />}
            {isPlaying && (
              <span aria-hidden="true" data-playing-indicator className="absolute inset-0 flex items-end justify-center gap-0.5 bg-black/40 pb-2 text-white">
                <span className="h-2 w-0.5 rounded-full bg-current motion-safe:animate-bounce" />
                <span className="h-3.5 w-0.5 rounded-full bg-current motion-safe:animate-bounce motion-safe:[animation-delay:180ms]" />
                <span className="h-2.5 w-0.5 rounded-full bg-current motion-safe:animate-bounce motion-safe:[animation-delay:360ms]" />
              </span>
            )}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-sm font-medium text-light-text dark:text-dark-text">
              <span className="truncate">{date}</span>
              <ClipVerificationBadge clip={video} mode="row" />
            </span>
            {length && <span className="block text-xs tabular-nums text-light-text/60 dark:text-dark-text/60">{length}</span>}
            {note && <span title={note} className="mt-0.5 line-clamp-2 whitespace-pre-line break-words text-xs text-light-text/75 dark:text-dark-text/75">{note}</span>}
          </span>
        </button>
        {overlapInfo?.hasOverlap && (
          <button type="button" onClick={onToggleOverlap} aria-expanded={overlapExpanded}
            aria-label={`시간 중복 ${overlapInfo.overlappingCount}개`} title="시간 중복"
            className="inline-flex min-h-8 shrink-0 items-center gap-0.5 px-0.5 text-xs text-amber-700 dark:text-amber-400">
            <ExclamationTriangleIcon className="size-4" aria-hidden="true" />
            {overlapInfo.overlappingCount}
          </button>
        )}
        {video._id && <ClipLikeButton clipId={video._id} initialCount={video.likeCount ?? 0} className="min-h-9 shrink-0" />}
      </div>
      {overlapExpanded && overlapInfo?.hasOverlap && (
        <div className="space-y-1 rounded-b-lg border-t border-amber-300/50 bg-amber-50 p-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="font-medium">시간 중복 상세 정보</p>
          {overlapInfo.overlappingVideos.map((overlap) => (
            <div key={clipKey(overlap)} className="rounded border border-amber-300/50 p-2 dark:border-amber-800">
              <p>{clipDate(overlap)} · {overlap.addedByName}</p>
              <p>현재 클립 {formatRange(video)}</p>
              <p>중복 클립 {formatRange(overlap)}</p>
              {getClipNote(overlap) && <p className="whitespace-pre-line break-words">{getClipNote(overlap)}</p>}
            </div>
          ))}
        </div>
      )}
    </li>
  );
}

function formatRange(video: SongVideo) {
  return `${formatPreciseTime(video.startTime ?? 0)} ~ ${video.endTime == null ? '끝' : formatPreciseTime(video.endTime)}`;
}
