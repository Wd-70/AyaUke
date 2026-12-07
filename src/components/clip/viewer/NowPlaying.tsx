
import { ArrowTopRightOnSquareIcon, CheckBadgeIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import type { SongVideo } from '@/types';
import AddClipToPlaylistButton from '../AddClipToPlaylistButton';
import ClipLikeButton from '../ClipLikeButton';
import ClipReportButton from '../ClipReportButton';
import ClipShareButton from '../ClipShareButton';
import ClipRangeButton from '../range/ClipRangeButton';
import { clipDate, clipLength, getClipNote, getClipSourceText } from './clip-viewer-utils';

const chip = 'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs hover:bg-light-primary/15 dark:hover:bg-dark-primary/20';

export default function NowPlaying({ video, streamTitle, rangeSessionId, onEdit, onDelete, deleting, slim = false }: {
  video: SongVideo;
  streamTitle: string | null;
  rangeSessionId: string;
  onEdit?: () => void;
  onDelete?: () => void;
  deleting: boolean;
  /** 크게 보기: 글자 정보는 빼고 도구 줄만 — 영상에 높이를 더 준다 */
  slim?: boolean;
}) {
  const length = clipLength(video);
  const note = getClipNote(video);
  const sourceText = getClipSourceText(video);

  return (
    <section aria-label="지금 재생" className="flex min-h-0 min-w-0 flex-col text-light-text dark:text-dark-text">
      {!slim && <div className="min-h-0 overflow-y-auto" tabIndex={0}>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
          <span className="font-semibold">지금 재생</span>
          <span>{clipDate(video)}</span>
          {length && <span className="tabular-nums">{length}</span>}
          {video.isVerified && (
            <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400">
              <CheckBadgeIcon className="size-4" aria-hidden="true" /> 검증됨
            </span>
          )}
          {video.addedByName && <span className="break-all text-light-text/60 dark:text-dark-text/60">등록 {video.addedByName}</span>}
        </div>
        {streamTitle && <p className="mt-1 break-words text-sm font-medium">{streamTitle}</p>}
        {note && <p className="mt-1 whitespace-pre-line break-words text-xs text-light-text/70 dark:text-dark-text/70">{note}</p>}
        {sourceText && <p className="mt-0.5 break-words text-[11px] text-light-text/50 dark:text-dark-text/50">{sourceText}</p>}
      </div>}
      <div role="group" aria-label="클립 도구" className={`${slim ? '' : 'mt-1'} flex max-w-full shrink-0 gap-0.5 overflow-x-auto md:flex-wrap`}>
        {video._id && (
          <>
            {/* 좋아요는 목록 행에 있다 — 목록을 숨기는 크게 보기에서만 여기 둔다 */}
            {slim && <ClipLikeButton clipId={video._id} initialCount={video.likeCount ?? 0}
              className={`${chip} after:content-['좋아요']`} />}
            <AddClipToPlaylistButton clipId={video._id} className={`${chip} after:content-['담기']`} />
            <ClipShareButton clipId={video._id} shareId={video.shareId} title={video.title} size="label" className={chip} />
          </>
        )}
        {/* 클립 페이지(원본 영상 링크·공유·설명이 모두 있다). 새 탭이라 지금 재생은 그대로 */}
        {video._id && <a href={`/clip/${video.shareId || video._id}`} target="_blank" rel="noopener noreferrer"
          data-transition="off" className={chip}>
          <ArrowTopRightOnSquareIcon className="size-4" aria-hidden="true" /> 클립 페이지
        </a>}
        {video._id && (
          <>
            <ClipRangeButton clipId={video._id} sessionId={rangeSessionId} variant="compact" />
            <ClipReportButton clipId={video._id} size="label" className={chip} />
          </>
        )}
        {onEdit && <button type="button" onClick={onEdit} aria-label="클립 수정" className={chip}>
          <PencilIcon className="size-4" aria-hidden="true" /> 수정
        </button>}
        {onDelete && <button type="button" onClick={onDelete} disabled={deleting} aria-label="클립 삭제"
          className={`${chip} text-red-600 disabled:opacity-50 dark:text-red-400`}>
          <TrashIcon className="size-4" aria-hidden="true" /> {deleting ? '삭제 중' : '삭제'}
        </button>}
      </div>
    </section>
  );
}
