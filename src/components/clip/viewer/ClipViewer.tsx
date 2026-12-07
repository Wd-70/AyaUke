
'use client';

import { useEffect, useImperativeHandle, useRef, useState, type Ref, type UIEvent } from 'react';
import {
  ArrowsPointingOutIcon, ChevronLeftIcon, ChevronRightIcon, ListBulletIcon,
  PauseIcon, PlayIcon, PlusIcon,
} from '@heroicons/react/24/outline';
import type { SongVideo } from '@/types';
import { hasOverlayAbove } from '@/shared/motion/overlay-stack';
import { getOverlapInfo } from '@/shared/utils/clip-overlap';
import ClipRow from '../ClipRow';
import ResolvedClipPlayer from '../range/ResolvedClipPlayer';
import type { ClipPlayerHandle } from '../ClipPlayer';
import NowPlaying from './NowPlaying';
import ClipListMenu from './ClipListMenu';
import { useClipPlayer } from '../player/ClipPlayerProvider';
import { toPlayerClip, type PlayerClip } from '../player/types';
import { useToast } from '@/components/Toast';
import { clipDate, clipKey, clipLength, clipShortDate, getClipNote, readClipViewerPreference, writeClipViewerPreference } from './clip-viewer-utils';

const autoplayKey = 'songbookClipAutoplay';
const sorts = [
  ['recent', '최신'],
  ['oldest', '오래된순'],
  ['popular', '인기'],
  ['verified', '검증'],
] as const;

export type ClipSort = typeof sorts[number][0];

interface ClipViewerProps {
  videos: SongVideo[];
  songTitle: string;
  songArtist: string;
  continueClipRef?: Ref<() => void>;
  selectedIndex: number;
  sort: ClipSort;
  rangeSessionId: string;
  large: boolean;
  onLargeChange: (large: boolean) => void;
  onSelect: (index: number) => void;
  onSort: (sort: ClipSort) => void;
  canEdit: (video: SongVideo) => boolean;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
  onAdd?: () => void;
}

const control = 'inline-flex min-h-9 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium hover:bg-light-primary/15 disabled:opacity-35 dark:hover:bg-dark-primary/20';

export default function ClipViewer({
  videos, songTitle, songArtist, continueClipRef, selectedIndex, sort, rangeSessionId, large, onLargeChange, onSelect, onSort,
  canEdit, onEdit, onDelete, deleting, onAdd,
}: ClipViewerProps) {
  const { playQueue } = useClipPlayer();
  const { showError } = useToast();
  const video = videos[selectedIndex];
  const next = videos[selectedIndex + 1];
  const key = clipKey(video);
  const playbackKey = `${key}:${video.startTime ?? 0}:${video.endTime ?? 'end'}`;
  const player = useRef<ClipPlayerHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [autoplayTarget, setAutoplayTarget] = useState<string | null>(null);
  const [stream, setStream] = useState<{ key: string; title: string | null }>();
  const [nearEnd, setNearEnd] = useState<string | null>(null);
  const cancelled = useRef<string | null>(null);
  const [autoplay, setAutoplay] = useState(() => readClipViewerPreference(autoplayKey) !== 'off');
  const [compact, setCompact] = useState(false);
  const [overlapKey, setOverlapKey] = useState<string | null>(null);
  const playing = playingKey === playbackKey;
  const editable = Boolean(video._id) && canEdit(video);
  const byYear = videos.length >= 10 && (sort === 'recent' || sort === 'oldest');

  function toQueueClip(item: SongVideo) {
    return toPlayerClip({ ...item, platform: item.platform ?? 'youtube', title: songTitle, artist: songArtist });
  }

  useImperativeHandle(continueClipRef, () => () => {
    const handle = player.current;
    if (!handle?.isPlaying()) return;
    const clip = toQueueClip(video);
    const position = handle.getCurrentTime?.();
    if (!clip || position == null || !Number.isFinite(position)) return;
    handle.pause();
    playQueue([clip], 0, { startPosition: position });
  });

  function playAll() {
    const clips = videos.map(toQueueClip).filter((clip): clip is PlayerClip => clip !== null);
    if (clips.length === 0) {
      showError('재생할 수 없어요', '재생 가능한 클립이 없습니다.');
      return;
    }
    player.current?.pause();
    playQueue(clips, 0, { shuffle: false });
  }

  function select(index: number, play = playing) {
    const target = videos[index];
    if (!target || index === selectedIndex) return;
    setPlayingKey(null);
    setNearEnd(null);
    cancelled.current = null;
    setAutoplayTarget(play ? clipKey(target) : null);
    onSelect(index);
  }

  function finish() {
    const advance = autoplay && cancelled.current !== playbackKey && next;
    cancelled.current = null;
    setNearEnd(null);
    setPlayingKey(null);
    if (advance) select(selectedIndex + 1, true);
  }

  useEffect(() => {
    if (large) return;
    const scroll = list.current;
    const current = scroll?.querySelector('[aria-current="true"]');
    if (!scroll || !current) return;
    const bounds = scroll.getBoundingClientRect();
    const row = current.getBoundingClientRect();
    if (row.top < bounds.top) scroll.scrollTop += row.top - bounds.top;
    else if (row.bottom > bounds.bottom) scroll.scrollTop += row.bottom - bounds.bottom;
  }, [selectedIndex, large, sort]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const onKey = (event: KeyboardEvent) => {
      if (!desktop.matches || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!['ArrowUp', 'ArrowDown', ' '].includes(event.key)) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.isContentEditable || target?.closest('input, textarea, select, [role="textbox"]')) return;
      // 목록 밖 버튼·링크에 포커스가 있으면 Space는 그 버튼을 누르는 키다(키보드 사용자).
      // 목록 행에서는 Space가 재생/정지다.
      if (event.key === ' ' && !list.current?.contains(target)
        && target?.closest('button, a[href], summary, [role="button"], [role="switch"], [role="tab"], [role="menuitem"]')) return;
      const base = root.current?.closest('[data-song-sheet]') ?? root.current;
      if (document.fullscreenElement || hasOverlayAbove(base)) return;
      event.preventDefault();
      if (event.key === ' ') {
        if (!event.repeat) player.current?.toggle();
      } else select(selectedIndex + (event.key === 'ArrowUp' ? -1 : 1));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const expandWhenWide = () => { if (media.matches) setCompact(false); };
    media.addEventListener('change', expandWhenWide);
    return () => media.removeEventListener('change', expandWhenWide);
  }, []);

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    if (window.matchMedia('(min-width: 768px)').matches) return;
    const top = event.currentTarget.scrollTop;
    if (top <= 0) setCompact(false);
    else if (top >= 32) setCompact(true);
  }

  function toggleAutoplay() {
    const enabled = !autoplay;
    setAutoplay(enabled);
    writeClipViewerPreference(autoplayKey, enabled ? 'on' : 'off');
  }

  return (
    <div ref={root} className={`flex size-full min-h-0 min-w-0 flex-col gap-2 [container-type:size] ${large ? '' : 'lg:flex-row lg:gap-4'}`}>
      <div className={`relative z-10 flex min-h-0 min-w-0 flex-col gap-1.5 ${large ? 'flex-1' : 'shrink-0 md:max-lg:max-h-[62cqh] lg:flex-[3]'}`}>
        <div className={`flex min-h-0 min-w-0 items-center gap-2 ${large
          ? 'flex-1 justify-center [container-type:size]'
          : 'md:flex-1 md:justify-center md:max-lg:min-h-[24cqh] md:[container-type:size]'}`}>
          <div data-clip-video className={`aspect-video shrink-0 overflow-hidden rounded-lg bg-black
            md:w-[min(100%,calc(100cqh*16/9))] ${compact ? 'w-24' : 'w-full'}`}>
            <ResolvedClipPlayer
              key={playbackKey}
              ref={player}
              rangeSessionId={rangeSessionId}
              songbookPlayback
              platform={video.platform ?? 'youtube'}
              videoId={video.videoId}
              startTime={video.startTime ?? 0}
              endTime={video.endTime}
              autoplay={autoplayTarget === key}
              posterDate={clipDate(video)}
              posterAddedBy={video.addedByName}
              posterThumbnail={video.thumbnailUrl}
              posterDescription={getClipNote(video)}
              trackPlayClipId={video._id}
              hideChrome={compact}
              onPlayingChange={(active) => setPlayingKey(active ? playbackKey : null)}
              onVideoTitleChange={(title) => setStream({ key: playbackKey, title })}
              onNearEnd={() => { if (cancelled.current !== playbackKey) setNearEnd(playbackKey); }}
              onEnded={finish}
              className="size-full"
            />
          </div>
          {compact && (
            <div className="flex min-w-0 flex-1 items-center justify-between gap-1 md:hidden">
              <span className="truncate text-sm font-medium">{clipDate(video)}</span>
              <button type="button" onClick={() => player.current?.toggle()} aria-label={playing ? '일시정지' : '재생'}
                className={`${control} min-h-11 min-w-11`}>
                {playing ? <PauseIcon className="size-5" /> : <PlayIcon className="size-5" />}
              </button>
            </div>
          )}
          {!large && (
            <button type="button" onClick={() => onLargeChange(true)}
              className={`${control} absolute right-1 top-1 hidden bg-white/95 shadow-sm dark:bg-gray-800/95 md:inline-flex`}>
              <ArrowsPointingOutIcon className="size-4" aria-hidden="true" /> 크게 보기
            </button>
          )}
        </div>

        <div className={`flex shrink-0 flex-wrap items-center justify-between gap-x-1 rounded-lg bg-light-primary/10 px-1 dark:bg-dark-primary/15
          ${compact ? 'hidden md:flex' : ''}`}>
          <div className="flex items-center">
            <button type="button" className={control} disabled={selectedIndex === 0} onClick={() => select(selectedIndex - 1)} aria-label="이전 클립">
              <ChevronLeftIcon className="size-4" />
            </button>
            <span className="px-1 text-xs tabular-nums">{selectedIndex + 1} / {videos.length}</span>
            <button type="button" className={control} disabled={!next} onClick={() => select(selectedIndex + 1)} aria-label="다음 클립">
              <ChevronRightIcon className="size-4" />
            </button>
            {large && <span className="px-1 text-xs tabular-nums text-light-text/70 dark:text-dark-text/70">{clipShortDate(video)}{clipLength(video) ? ` · ${clipLength(video)}` : ''}</span>}
          </div>
          {/* 크게 보기: 도구를 이 줄에 붙여 영상에 높이를 더 준다 */}
          {large && (
            <div className="min-w-0 flex-1">
              <NowPlaying slim key={key} video={video} streamTitle={null}
                rangeSessionId={rangeSessionId} onEdit={editable ? onEdit : undefined} onDelete={editable ? onDelete : undefined} deleting={deleting} />
            </div>
          )}
          <div className="flex items-center gap-0.5">
            <button type="button" role="switch" aria-checked={autoplay} onClick={toggleAutoplay} className={control}>
              <span aria-hidden="true" className={`flex w-7 rounded-full p-0.5 ${autoplay
                ? 'justify-end bg-light-accent-deep dark:bg-dark-accent' : 'bg-gray-400 dark:bg-gray-600'}`}>
                <span className="size-3 rounded-full bg-white" />
              </span>
              연속 재생
            </button>
            {large && <button type="button" onClick={() => onLargeChange(false)} className={control}>
              <ListBulletIcon className="size-4" aria-hidden="true" /> 목록 보기
            </button>}
          </div>
        </div>

        {autoplay && next && nearEnd === playbackKey && (
          <div className="flex shrink-0 items-center justify-between gap-2 rounded-lg bg-light-accent/10 px-2 text-xs dark:bg-dark-accent/10">
            <span role="status">다음 · {clipShortDate(next)}</span>
            <button type="button" className={control} onClick={() => {
              cancelled.current = playbackKey;
              setNearEnd(null);
            }}>취소</button>
          </div>
        )}

        <div className={`flex min-h-0 flex-col px-0.5 md:max-h-[16cqh] lg:max-h-[26cqh] ${compact ? 'hidden md:flex' : 'max-h-[16dvh]'} ${large ? '!hidden' : ''}`}>
          <NowPlaying key={key} video={video} streamTitle={stream?.key === playbackKey ? stream.title : null}
            rangeSessionId={rangeSessionId} onEdit={editable ? onEdit : undefined} onDelete={editable ? onDelete : undefined} deleting={deleting} />
        </div>
      </div>

      <div ref={list} onScroll={handleScroll} aria-label="클립 목록" role="region" tabIndex={large ? -1 : 0}
        className={`min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none] lg:flex-[2] ${large ? 'hidden' : ''}`}>
        <div className={compact ? 'max-md:min-h-[calc(100%+1px)]' : undefined}>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2">
            {videos.length > 1 && (
              <div role="group" aria-label="클립 정렬" className="flex rounded-lg bg-light-primary/10 p-0.5 dark:bg-dark-primary/15">
                {sorts.map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={sort === value} onClick={() => {
                    if (sort === value) return;
                    if (list.current) list.current.scrollTop = 0;
                    setAutoplayTarget(null);
                    setNearEnd(null);
                    cancelled.current = null;
                    onSort(value);
                  }} className={`${control} ${sort === value ? 'bg-white text-light-accent-deep shadow-sm dark:bg-gray-700 dark:text-dark-accent' : ''}`}>
                    {label}
                  </button>
                ))}
              </div>
            )}
            <div className="ml-auto flex items-center gap-0.5">
              {onAdd ? (
                <button type="button" onClick={onAdd} className={control}>
                  <PlusIcon className="size-4" aria-hidden="true" /> 클립 추가
                </button>
              ) : (
                <a href="/auth/signin" className={control}>
                  <PlusIcon className="size-4" aria-hidden="true" /> 로그인하고 추가
                </a>
              )}
              <ClipListMenu onPlayAll={playAll} className={control} />
            </div>
          </div>
          <ul className="space-y-1.5">
            {videos.map((item, index) => {
              const itemKey = clipKey(item);
              const year = byYear ? new Date(item.sungDate).getFullYear() : null;
              const lastYear = index > 0 && byYear ? new Date(videos[index - 1].sungDate).getFullYear() : null;
              return <ClipListEntry key={itemKey} year={year !== lastYear ? year : null}>
                <ClipRow video={item} isSelected={index === selectedIndex} isPlaying={index === selectedIndex && playing}
                  overlapInfo={canEdit(item) ? getOverlapInfo(item, videos) : undefined}
                  overlapExpanded={overlapKey === itemKey} onToggleOverlap={() => setOverlapKey(overlapKey === itemKey ? null : itemKey)}
                  onSelect={() => select(index)} />
              </ClipListEntry>;
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

function ClipListEntry({ year, children }: { year: number | null; children: React.ReactNode }) {
  return (
    <>
      {year != null && Number.isFinite(year) && (
        <li className="flex items-center gap-2 py-1 text-xs font-semibold text-light-text/60 dark:text-dark-text/60">
          {year + '년'}<span aria-hidden="true" className="h-px flex-1 bg-light-primary/30 dark:bg-dark-primary/30" />
        </li>
      )}
      {children}
    </>
  );
}
