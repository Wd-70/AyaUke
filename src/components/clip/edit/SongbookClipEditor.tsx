'use client';

import { clipNoteOf } from '@/shared/utils/clip-source.mjs';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftIcon, ArrowsRightLeftIcon, ArrowTopRightOnSquareIcon, CheckBadgeIcon,
  ChevronLeftIcon, ChevronRightIcon, NoSymbolIcon, TrashIcon,
} from '@heroicons/react/24/outline';
import type { SongVideo } from '@/types';
import ClipTimeEditor from '@/app/admin/tabs/live-clips/ClipTimeEditor';
import type { EditPlayerAdapter } from '@/app/admin/tabs/live-clips/clip-types';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import { useOverlayHistory } from '@/shared/motion/useOverlayHistory';
import { toKstDateString } from '@/shared/utils/stream-date';
import { formatPreciseTime } from '@/shared/utils/clip-time';
import EditVideoPlayer from './EditVideoPlayer';
import MoveClipDialog from './MoveClipDialog';
import ClipSourceDialog from './ClipSourceDialog';
import { clipEditApi, type MoveResult } from './clip-edit-client';

interface Draft {
  startTime: number;
  endTime: number | null;
  sungDate: string;
  description: string;
  videoUrl: string;
  isVerified: boolean;
}

const draftOf = (v: SongVideo): Draft => ({
  startTime: v.startTime ?? 0,
  endTime: v.endTime ?? null,
  sungDate: v.sungDate ? toKstDateString(new Date(v.sungDate)) : '',
  description: clipNoteOf(v) ?? '',
  videoUrl: v.videoUrl,
  isVerified: !!v.isVerified,
});

const sameTime = (a: number | null, b: number | null) => (a == null || b == null ? a === b : Math.abs(a - b) < 0.05);

const sourceUrl = (v: SongVideo) =>
  v.platform === 'chzzk'
    ? `https://chzzk.naver.com/video/${v.videoId}?currentTime=${Math.floor(v.startTime ?? 0)}`
    : `https://www.youtube.com/watch?v=${v.videoId}&t=${Math.floor(v.startTime ?? 0)}s`;

/**
 * 노래책 곡 상세의 클립 편집 화면. 목록 자리를 차지하고 위에 전체 영상 플레이어,
 * 아래에 구간·곡·방송·관리 항목을 둔다. 관리자 화면과 같은 시간 편집기를 쓴다.
 * 저장 안 한 변경이 있으면 닫기·이동·뒤로가기 전에 묻는다.
 */
export default function SongbookClipEditor({
  video,
  songTitle,
  songArtist,
  songClipDuration,
  canManage,
  position,
  onPrev,
  onNext,
  onClose,
  onSaved,
  onRemoved,
  onApplyDurationToSong,
  onSongClipDurationChange,
}: {
  video: SongVideo;
  songTitle: string;
  songArtist: string;
  songClipDuration?: number | null;
  canManage: boolean;
  position: { index: number; count: number };
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
  onSaved: (video: SongVideo) => void;
  /** 삭제·다른 곡으로 옮김·재생 불가 숨김으로 이 곡 목록에서 빠졌을 때 (null이면 되돌리기 등으로 목록만 새로고침) */
  onRemoved: (reason: 'deleted' | 'moved' | 'hidden' | null) => void;
  onApplyDurationToSong?: (duration: number) => void;
  /** 곡 기본 길이를 새로 정했을 때 — 목록이 기억해 다른 클립 편집에서도 쓴다 */
  onSongClipDurationChange?: (duration: number) => void;
}) {
  const { showSuccess, showError } = useToast();
  const confirm = useConfirm();
  const [draft, setDraft] = useState<Draft>(() => draftOf(video));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [adapter, setAdapter] = useState<EditPlayerAdapter | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [savingDefault, setSavingDefault] = useState(false);
  const [defaultDuration, setDefaultDuration] = useState(songClipDuration ?? null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  const clipId = video._id!;

  // 다른 클립으로 넘어가면 새 값으로
  useEffect(() => { setDraft(draftOf(video)); }, [clipId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [clipId]);
  useEffect(() => { setDefaultDuration(songClipDuration ?? null); }, [songClipDuration]);

  const original = useMemo(() => draftOf(video), [video]);
  const changes = useMemo(() => {
    const patch: Record<string, unknown> = {};
    if (!sameTime(draft.startTime, original.startTime)) patch.startTime = Math.round(draft.startTime * 10) / 10;
    if (!sameTime(draft.endTime, original.endTime)) patch.endTime = draft.endTime == null ? null : Math.round(draft.endTime * 10) / 10;
    if (draft.sungDate !== original.sungDate) patch.sungDate = draft.sungDate;
    if (draft.description.trim() !== original.description.trim()) patch.description = draft.description.trim();
    if (canManage && draft.videoUrl.trim() !== original.videoUrl) patch.videoUrl = draft.videoUrl.trim();
    if (canManage && draft.isVerified !== original.isVerified) patch.isVerified = draft.isVerified;
    return patch;
  }, [draft, original, canManage]);
  const dirty = Object.keys(changes).length > 0;
  const timeChanged = 'startTime' in changes || 'endTime' in changes;
  const invalidRange = draft.endTime != null && draft.endTime <= draft.startTime;

  /** 저장 안 한 변경이 있으면 물어본다. 계속해도 되면 true */
  const confirmLeave = async () => {
    if (!dirty) return true;
    return confirm.confirm({
      title: '저장하지 않은 변경이 있어요',
      message: '이대로 나가면 바꾼 내용이 사라져요.',
      confirmText: '버리고 나가기',
      cancelText: '계속 편집',
      type: 'warning',
    });
  };
  const leave = async (go: () => void) => { if (await confirmLeave()) go(); };

  // 브라우저·안드로이드 뒤로가기 = 목록으로(변경이 있으면 확인)
  const requestClose = () => { void leave(onClose); };
  useOverlayHistory(true, requestClose, { guarded: true });

  const save = async (then?: () => void) => {
    if (invalidRange) { showError('구간을 확인해 주세요', '끝나는 시간이 시작 시간보다 뒤여야 해요.'); return; }
    if (!dirty) { then?.(); return; }
    setSaving(true);
    try {
      // 관리자가 검증 표시를 켠 채 구간을 고치면 검증을 유지한다(안 보내면 서버가 검증을 푼다)
      const patch = canManage && timeChanged && draft.isVerified ? { ...changes, isVerified: true } : changes;
      const updated = await clipEditApi.update<SongVideo>(clipId, patch);
      onSaved({ ...video, ...updated, _id: clipId });
      showSuccess('저장했어요');
      then?.();
    } catch (e) {
      showError('저장하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirm.confirm({
      title: '이 클립을 지울까요?',
      message: `${draft.sungDate} · ${formatPreciseTime(original.startTime)}${original.endTime != null ? ` ~ ${formatPreciseTime(original.endTime)}` : ''}\n좋아요와 플레이리스트 항목도 함께 사라지고 되돌릴 수 없어요.\n다른 곡의 클립이라면 지우지 말고 ‘다른 곡으로 옮기기’를 쓰세요.`,
      confirmText: '지우기',
      cancelText: '취소',
      type: 'danger',
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await clipEditApi.remove(clipId);
      showSuccess('클립을 지웠어요');
      onRemoved('deleted');
    } catch (e) {
      showError('지우지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  const saveDefaultDuration = async (duration: number) => {
    setSavingDefault(true);
    try {
      await clipEditApi.setSongClipDuration(video.songId, duration);
      setDefaultDuration(duration);
      onSongClipDurationChange?.(duration);
      showSuccess('곡 기본 길이로 정했어요', `이제 이 곡에 새로 매칭되는 클립은 ${formatPreciseTime(duration)} 길이로 시작해요.`);
    } catch (e) {
      showError('저장하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSavingDefault(false);
    }
  };

  const duration = draft.endTime != null && draft.endTime > draft.startTime ? draft.endTime - draft.startTime : null;
  const busy = saving || deleting;
  const field = 'w-full rounded-xl border border-light-primary/25 bg-white px-3 py-2.5 text-base text-light-text outline-none focus:border-light-accent dark:border-dark-primary/25 dark:bg-gray-800 dark:text-dark-text dark:focus:border-dark-accent sm:text-sm';
  const label = 'mb-1 block text-xs font-medium text-light-text/60 dark:text-dark-text/60';
  const section = 'rounded-2xl border border-light-primary/15 bg-white/70 p-3 dark:border-dark-primary/15 dark:bg-gray-900/40 sm:p-4';
  const ghost = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-light-primary/25 px-3 text-sm text-light-text/80 transition-colors hover:bg-light-primary/10 disabled:opacity-40 dark:border-dark-primary/25 dark:text-dark-text/80 dark:hover:bg-dark-primary/15';

  // 곡 — 모바일은 플레이어 바로 아래, 넓은 화면은 오른쪽 칼럼 맨 위
  const songSection = (
    <div className={`${section} flex items-center gap-3`}>
      <div className="min-w-0 flex-1">
        <p className={label}>곡</p>
        <p className="truncate text-sm font-semibold text-light-text dark:text-dark-text">{songTitle}</p>
        <p className="truncate text-xs text-light-text/55 dark:text-dark-text/55">{songArtist}</p>
      </div>
      <button type="button" onClick={() => { void leave(() => setMoveOpen(true)); }} disabled={busy} className={ghost}>
        <ArrowsRightLeftIcon className="h-4 w-4" aria-hidden />
        다른 곡으로 옮기기
      </button>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* 머리글: 목록으로 / 위치 / 이전·다음 */}
        <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-light-primary/10 bg-white/95 px-2 py-1.5 backdrop-blur dark:border-dark-primary/10 dark:bg-gray-900/95">
          <button type="button" onClick={requestClose} disabled={busy} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2.5 text-sm font-medium text-light-text/80 hover:bg-light-primary/10 dark:text-dark-text/80 dark:hover:bg-dark-primary/15">
            <ArrowLeftIcon className="h-4 w-4" aria-hidden />
            클립 목록
          </button>
          <h3 ref={headingRef} tabIndex={-1} className="min-w-0 flex-1 truncate text-center text-sm font-semibold tabular-nums text-light-text outline-none dark:text-dark-text">
            클립 수정 <span className="font-normal text-light-text/50 dark:text-dark-text/50">{position.index + 1} / {position.count}</span>
            {dirty && <span className="ml-1.5 align-middle text-[11px] font-medium text-amber-600 dark:text-amber-400">· 저장 안 됨</span>}
          </h3>
          <div className="flex">
            <button type="button" aria-label="이전 클립" disabled={!onPrev || busy} onClick={() => onPrev && void leave(onPrev)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-light-text/70 hover:bg-light-primary/10 disabled:opacity-30 dark:text-dark-text/70 dark:hover:bg-dark-primary/15">
              <ChevronLeftIcon className="h-5 w-5" />
            </button>
            <button type="button" aria-label="다음 클립" disabled={!onNext || busy} onClick={() => onNext && void leave(onNext)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-light-text/70 hover:bg-light-primary/10 disabled:opacity-30 dark:text-dark-text/70 dark:hover:bg-dark-primary/15">
              <ChevronRightIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 넓은 화면: 왼쪽 플레이어+구간, 오른쪽 곡·방송·관리 */}
        <div className="space-y-3 p-2 pb-4 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-3 lg:space-y-0">
          <div className="space-y-3">
          <EditVideoPlayer
            key={clipId}
            platform={video.platform === 'chzzk' ? 'chzzk' : 'youtube'}
            videoId={video.videoId}
            videoUrl={video.videoUrl}
            startTime={original.startTime}
            onAdapter={setAdapter}
            onTime={setCurrentTime}
            onPlaying={setIsPlaying}
            className="w-full"
          />
          <div className="lg:hidden">{songSection}</div>

          {/* 구간 */}
          <div className={section}>
            <p className={`${label} mb-2`}>구간 <span className="font-normal">— 영상을 움직여 ‘현재 위치’로 시작·끝을 찍거나 직접 입력하세요</span></p>
            <ClipTimeEditor
              previewId={clipId}
              startTime={draft.startTime}
              endTime={draft.endTime}
              onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
              adapter={adapter}
              currentTime={currentTime}
              isPlaying={isPlaying}
              songClipDuration={defaultDuration}
              onSetDefaultDuration={canManage ? (d) => { void saveDefaultDuration(d); } : undefined}
              savingDefault={savingDefault}
              mobileControls={narrow}
            />
            {invalidRange && <p className="mt-2 text-xs text-red-600 dark:text-red-400" role="alert">끝나는 시간이 시작 시간보다 뒤여야 해요.</p>}
            {timeChanged && original.isVerified && !canManage && (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">구간을 바꾸면 관리자 검증 표시가 풀려요.</p>
            )}
          </div>

          </div>

          <div className="space-y-3">
          <div className="hidden lg:block">{songSection}</div>

          {/* 방송 정보 */}
          <div className={`${section} grid gap-3 sm:grid-cols-2 lg:grid-cols-1`}>
            <label className="block">
              <span className={label}>부른 날짜</span>
              <input type="date" value={draft.sungDate} onChange={(e) => setDraft((d) => ({ ...d, sungDate: e.target.value }))} className={field} />
            </label>
            <div>
              <span className={label}>원본 영상</span>
              {canManage ? (
                <input type="url" value={draft.videoUrl} onChange={(e) => setDraft((d) => ({ ...d, videoUrl: e.target.value }))} className={field} placeholder="유튜브 또는 치지직 다시보기 주소" aria-label="원본 영상 주소" />
              ) : (
                <a href={sourceUrl(video)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-light-accent underline dark:text-dark-accent">
                  {video.platform === 'chzzk' ? '치지직' : '유튜브'}에서 열기
                  <ArrowTopRightOnSquareIcon className="h-4 w-4" aria-hidden />
                </a>
              )}
            </div>
            <label className="block sm:col-span-2 lg:col-span-1">
              <span className={label}>메모</span>
              <textarea value={draft.description} maxLength={500} rows={3} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} className={`${field} min-h-[5.5rem] resize-y leading-relaxed`} placeholder="예: 앵콜, 어쿠스틱 버전 — 여러 줄로 적어도 돼요" />
            </label>
          </div>

          {/* 관리 */}
          {canManage && (
            <div className={`${section} space-y-3`}>
              <p className={label}>관리</p>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input type="checkbox" checked={draft.isVerified} onChange={(e) => setDraft((d) => ({ ...d, isVerified: e.target.checked }))} className="h-4 w-4" />
                <span className="text-sm text-light-text dark:text-dark-text">
                  <CheckBadgeIcon className="mr-1 inline h-4 w-4 text-blue-500" aria-hidden />
                  구간 검증됨
                  <span className="block text-xs text-light-text/55 dark:text-dark-text/55">시작·끝을 직접 확인했다는 표시예요. 저장할 때 반영돼요.</span>
                </span>
              </label>
              <div className="flex flex-wrap gap-2">
                {onApplyDurationToSong && (
                  <button type="button" disabled={duration == null || busy} onClick={() => duration != null && onApplyDurationToSong(duration)} className={ghost}
                    title="검증되지 않은 같은 곡의 다른 클립 끝 시간을 시작+이 길이로 맞춰요">
                    이 길이를 같은 곡 클립에 적용
                  </button>
                )}
                <button type="button" onClick={() => { void leave(() => setSourceOpen(true)); }} disabled={busy} className={`${ghost} text-rose-700 dark:text-rose-300`}>
                  <NoSymbolIcon className="h-4 w-4" aria-hidden />
                  재생할 수 없는 클립으로 표시
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* 하단 고정: 지우기 / 저장 */}
      <div className="flex shrink-0 items-center gap-2 border-t border-light-primary/15 bg-white/95 px-2 py-2 dark:border-dark-primary/15 dark:bg-gray-900/95">
        <button type="button" onClick={() => { void remove(); }} disabled={busy} aria-label="클립 지우기" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-900/20">
          <TrashIcon className="h-5 w-5" />
        </button>
        <span className="flex-1" />
        {onNext && (
          <button type="button" onClick={() => { void save(onNext); }} disabled={busy || invalidRange} className={ghost}>
            {dirty ? '저장하고 다음' : '다음'}
            <ChevronRightIcon className="h-4 w-4" aria-hidden />
          </button>
        )}
        <button type="button" onClick={() => { void save(onClose); }} disabled={busy || invalidRange || !dirty} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-light-accent px-5 text-sm font-semibold text-white hover:brightness-105 disabled:opacity-50 dark:bg-dark-accent">
          {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
          {saving ? '저장 중…' : '저장'}
        </button>
      </div>

      <MoveClipDialog
        open={moveOpen}
        clipIds={[clipId]}
        currentSong={{ title: songTitle, artist: songArtist }}
        onClose={() => setMoveOpen(false)}
        onMoved={(result: MoveResult | null) => onRemoved(result ? 'moved' : null)}
      />
      {canManage && (
        <ClipSourceDialog
          open={sourceOpen}
          clipId={clipId}
          unavailable={false}
          onClose={() => setSourceOpen(false)}
          onChanged={(next) => onRemoved(next.unavailable ? 'hidden' : null)}
        />
      )}
    </div>
  );
}
