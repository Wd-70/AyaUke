'use client';

import { ClipSourceDetails } from '../ClipSourceDetails';
import { clipNoteOf } from '@/shared/utils/clip-source.mjs';

import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PlayIcon,
  PauseIcon,
  ForwardIcon,
  BackwardIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  XMarkIcon,
  MusicalNoteIcon,
  ArrowsPointingInIcon,
  ArrowsPointingOutIcon,
} from '@heroicons/react/24/solid';
import { Cog6ToothIcon, QueueListIcon, InformationCircleIcon } from '@heroicons/react/24/outline';
import { motion, AnimatePresence, useReducedMotion, useDragControls, useMotionValue, animate, type PanInfo } from 'framer-motion';
import { useOverlayHistory } from '@/shared/motion/useOverlayHistory';
import Sheet from '@/shared/motion/Sheet';
import { DUR, EASE_IN, SPRING_SHEET } from '@/shared/motion/tokens';
import { useClipPlayer } from './ClipPlayerProvider';
import { clipArtwork, clipDurationSec } from './types';
import { prefetchChzzkStream } from '../chzzk-stream-cache';
import { formatClipTime } from '@/shared/utils/clip-time';
import ClipRangeButton from '../range/ClipRangeButton';
import { useSession } from 'next-auth/react';
import { useQueryClient } from '@tanstack/react-query';
import { prefetchRanges } from '../range/range-client';

// ClipPlayer(및 hls.js)는 무겁다. 레이아웃 상주 컴포넌트라 모든 페이지 공용 번들에
// 들어가지 않도록, 실제 재생이 시작될 때만 지연 로드한다.
const ClipPlayer = lazy(() => import('../range/ResolvedClipPlayer'));

const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString('ko-KR') : '');

/** 특정 출처로 미리 커넥션을 열어 다음 재생 지연을 줄인다 (중복 방지). */
function preconnect(href: string) {
  if (typeof document === 'undefined') return;
  if (document.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'preconnect';
  l.href = href;
  l.crossOrigin = '';
  document.head.appendChild(l);
}

/** 셔플 아이콘 (heroicons에 없어 인라인) */
function ShuffleIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M16 3h5v5" />
      <path d="M4 20 21 3" />
      <path d="M21 16v5h-5" />
      <path d="M15 15l6 6" />
      <path d="M4 4l5 5" />
    </svg>
  );
}

/** 반복 아이콘 (전곡). one이면 가운데 1 배지 */
function RepeatIcon({ className = '', one = false }: { className?: string; one?: boolean }) {
  return (
    <span className="relative inline-flex">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M17 2l4 4-4 4" />
        <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
        <path d="M7 22l-4-4 4-4" />
        <path d="M21 13v1a4 4 0 0 1-4 4H3" />
      </svg>
      {one && (
        <span className="absolute -right-1.5 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-current text-[9px] font-bold leading-none">
          <span className="text-light-background dark:text-dark-background">1</span>
        </span>
      )}
    </span>
  );
}

/**
 * 영속 미니플레이어. 루트 레이아웃에 상주하여 페이지 전환에도 재생을 유지한다.
 * - 플레이어 스테이지(ClipPlayer)는 단 하나만 마운트하고, 접힘/펼침은 위치·크기 클래스만 바꾼다
 *   (리마운트 없음 → 확장해도 재생이 안 끊김). 곡/재생 nonce가 바뀔 때만 key로 새로 마운트한다.
 * - 접힘: 하단 바 + 좌측 소형 영상. 펼침: 블러 아트워크 배경 + 대형 영상 + 컨트롤 + 큐.
 */
export default function MiniPlayer() {
  const {
    queue,
    currentIndex,
    current,
    upcomingClips,
    isExpanded,
    playing,
    hasInteracted,
    shuffle,
    repeat,
    hasNext,
    hasPrev,
    playNonce,
    startPosition,
    next,
    prev,
    playAt,
    handleEnded,
    toggle,
    toggleShuffle,
    cycleRepeat,
    close,
    setExpanded,
    currentSourceShareId,
    currentSourceOwned,
    playerRef,
    reportPlaying,
  } = useClipPlayer();

  const { data: session, status: authStatus } = useSession();
  const rangeClient = useQueryClient();
  const rangeOwner = session?.user.userId || 'guest';
  useEffect(() => {
    if (authStatus === 'loading') return;
    const controller = new AbortController();
    void prefetchRanges(rangeClient, rangeOwner, upcomingClips.map(c => c.clipId), controller.signal).catch(() => {});
    return () => controller.abort();
  }, [rangeClient, rangeOwner, authStatus, upcomingClips]);
  // 현재 재생 중인 플레이리스트 페이지로 이동 (소유=관리 / 비소유=보기). 공유ID 없으면 버튼 숨김.
  // 펼친 플레이어는 히스토리 한 칸 — 뒤로가기로 접힌다.
  const collapse = useCallback(() => setExpanded(false), [setExpanded]);
  const leaveTo = useOverlayHistory(isExpanded, collapse);
  const reduceMotion = useReducedMotion();
  // 끌어내려 접기: 상단 바를 잡고 내리면 오버레이가 손가락을 따라오고, 영상 스테이지도 같은 거리만큼 함께 내려간다.
  // (스테이지는 레이아웃 애니메이션 중이므로 오버레이와 별도의 y 값을 쓴다 — 오버레이 퇴장 애니메이션이 스테이지에 번지지 않게)
  const dragControls = useDragControls();
  const stageY = useMotionValue(0);
  const onPlayerDragEnd = (_: unknown, info: PanInfo) => {
    document.documentElement.style.userSelect = '';
    const dismiss = info.offset.y > 120 || info.velocity.y > 600;
    animate(stageY, 0, SPRING_SHEET);
    if (dismiss) collapse();
  };
  const goToPlaylistPage = () => {
    if (!currentSourceShareId) return;
    // 아래로 최소화하며 이동 (재생은 루트 레이아웃 상주라 안 끊김)
    leaveTo(`/clip-playlist/${currentSourceShareId}`);
  };

  const stageRef = useRef<HTMLDivElement>(null);
  // 이미 워밍한 클립 id 집합 (중복 프리로드 방지 — 캐시 TTL 안에서만 의미)
  const warmedRef = useRef<Set<string>>(new Set());
  // 펼침 영상 크기(뷰포트 기준 16:9) + 컴팩트(영상 높이 절반) 토글
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [videoCompact, setVideoCompact] = useState(false);
  // 라디오(오디오 전용) 활성 — ClipPlayer가 통지. 활성 시 컴팩트 무의미 → 항상 큰 크기 + 토글 숨김
  const [radioOn, setRadioOn] = useState(false);
  // 유튜브 백그라운드 재생 안내 상세 팝업
  const [ytInfoOpen, setYtInfoOpen] = useState(false);

  // 컴팩트 선호 로드/저장 (셔플·반복과 동일한 로컬 저장 패턴)
  useEffect(() => {
    try {
      if (localStorage.getItem('clipPlayer.videoCompact') === '1') setVideoCompact(true);
    } catch { /* 무시 */ }
  }, []);
  const toggleCompact = () => {
    setVideoCompact((v) => {
      const next = !v;
      try { localStorage.setItem('clipPlayer.videoCompact', next ? '1' : '0'); } catch { /* 무시 */ }
      return next;
    });
  };

  // 곡이 바뀌면 프리로드 워밍 집합을 리셋 (다음 곡군을 다시 워밍)
  useEffect(() => {
    warmedRef.current = new Set();
  }, [currentIndex]);

  // 펼침 영상 크기를 뷰포트 폭·높이 모두로 산정(16:9). 높이 예산을 두어 아래 재생목록이
  // 항상 자리를 갖도록 하고, 컴팩트면 높이 예산을 절반으로 줄인다.
  useEffect(() => {
    if (!isExpanded) return;
    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxW = Math.min(vw * 0.94, 760);
      // 라디오 모드는 세로 공간이 이미 충분히 확보되므로 컴팩트(좌우 축소)를 무시하고 큰 폭 유지
      const heightBudget = vh * (videoCompact && !radioOn ? 0.24 : 0.46);
      const w = Math.min(maxW, (heightBudget * 16) / 9);
      setStage({ w: Math.round(w), h: Math.round((w * 9) / 16) });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isExpanded, videoCompact, radioOn]);

  // 스테이지(고정 위치)는 내용에 따라 높이가 달라진다(영상 16:9 / 라디오 컴팩트 패널).
  // 아래 스페이서가 실제 렌더 높이를 예약하도록 ResizeObserver로 측정 → 라디오 전환 시 빈 공간 방지.
  const [stageH, setStageH] = useState(0);
  useEffect(() => {
    if (!isExpanded) return;
    const el = stageRef.current;
    if (!el) return;
    const update = () => setStageH(el.getBoundingClientRect().height);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isExpanded]);

  // 펼침 중 배경 페이지 스크롤 잠금 — 오버레이 위 스크롤이 뒤 페이지로 전파되어
  // 접었을 때 엉뚱한 위치로 이동하는 문제 방지. 실제 스크롤러는 html(documentElement)이라
  // body만 잠그면 소용없어 둘 다 잠근다. 스크롤바 폭만큼 패딩 보정으로 레이아웃 흔들림 억제.
  useEffect(() => {
    if (!isExpanded) return;
    const html = document.documentElement;
    const body = document.body;
    const prev = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPadRight: body.style.paddingRight,
    };
    const sbw = window.innerWidth - html.clientWidth;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    if (sbw > 0) body.style.paddingRight = `${sbw}px`;
    return () => {
      html.style.overflow = prev.htmlOverflow;
      body.style.overflow = prev.bodyOverflow;
      body.style.paddingRight = prev.bodyPadRight;
    };
  }, [isExpanded]);

  const mediaMeta = useMemo(
    () =>
      current
        ? { title: current.title, artist: current.artist, artwork: clipArtwork(current) }
        : null,
    [current],
  );

  if (!current || !mediaMeta) return null;

  const bgSupported = current.platform === 'chzzk';
  const bgArtwork = clipArtwork(current);

  // 종료 임박 시 곧 나올 클립(최대 2개) 리소스를 미리 워밍 (프리커넥트 + 썸네일 + 치지직 스트림 해석).
  // 프리로드하는 건 "가벼운 메타데이터"(스트림/MP4 URL·inKey)일 뿐 영상 바이트가 아니다.
  // 치지직 스트림 URL은 IP에 묶이고 수명이 짧아(캐시 TTL 90초) 리스트 전체를 미리 받아둬도
  // 도달 전에 만료되어 낭비 → 재생 직전(종료 임박)에 근접 윈도우만 워밍한다.
  const warmUpcoming = () => {
    for (const clip of upcomingClips) {
      if (!clip || warmedRef.current.has(clip.clipId)) continue;
      warmedRef.current.add(clip.clipId);
      try {
        const thumb =
          clip.thumbnailUrl ||
          (clip.platform === 'youtube' ? `https://i.ytimg.com/vi/${clip.videoId}/hqdefault.jpg` : undefined);
        if (thumb) {
          const img = new Image();
          img.src = thumb;
        }
        if (clip.platform === 'youtube') {
          preconnect('https://www.youtube.com');
          preconnect('https://i.ytimg.com');
          preconnect('https://googlevideo.com');
        } else {
          // 치지직: 스트림 정보(+vod면 MP4 URL)를 미리 받아 캐시에 넣어둔다.
          // 실제 플레이어 마운트 시 이 캐시를 재사용해 조회 라운드트립을 건너뛴다.
          prefetchChzzkStream(clip.videoId);
        }
      } catch {
        /* 무시 */
      }
    }
  };

  // 가운데 정렬은 transform 대신 inset-x-0 + mx-auto — 스테이지의 레이아웃 애니메이션(transform)과 충돌하지 않게.
  const stageClass = isExpanded
    ? 'player-stage mini-player-stage--expanded fixed z-[70] top-12 inset-x-0 mx-auto'
    : 'player-stage mini-player-stage--compact fixed z-[70] bottom-[7px] left-2 w-[88px]';

  const ctrlBtn =
    'flex items-center justify-center rounded-full transition-colors disabled:opacity-30';

  return (
    <>
      {/* 펼침 오버레이 (블러 아트워크 배경 + 컨트롤 + 큐) — 스테이지(z-70)보다 아래.
          루트는 스크롤하지 않고(flex 컬럼), 큐 영역만 스크롤 → 고정된 영상 위로 큐가 겹치지 않음 */}
      <AnimatePresence>
      {isExpanded && (
        <motion.div
          key="player-expanded"
          className="player-expanded fixed inset-0 z-[55] flex flex-col"
          role="dialog"
          aria-label="플레이어"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0, transition: SPRING_SHEET }}
          exit={{ opacity: 0, y: 40, transition: { duration: DUR.exit, ease: EASE_IN } }}
          drag="y"
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.9 }}
          // 마우스로 끌 때 아래 목록 글자가 선택되지 않게
          onDragStart={() => { document.documentElement.style.userSelect = 'none'; }}
          onDrag={(_, info) => stageY.set(Math.max(0, info.offset.y * 0.9))}
          onDragEnd={onPlayerDragEnd}
        >
          {/* 불투명 배경 (아래 페이지가 비치지 않도록 솔리드) + 은은한 블러 아트워크 틴트 */}
          <div className="pointer-events-none fixed inset-0 -z-10 bg-light-background dark:bg-dark-background">
            {bgArtwork && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bgArtwork} alt="" className="h-full w-full scale-125 object-cover opacity-25 blur-2xl" />
            )}
            <div className="absolute inset-0 bg-light-background/55 dark:bg-dark-background/65" />
          </div>

          {/* 상단 바: (좌) 접기 · 영상크기  —  (우) 닫기.
              영상 크기 토글은 '보기' 조작이라 접기와 묶고, 닫기와는 떨어뜨려 혼동을 줄인다. */}
          {/* 모바일 손잡이 — 상단 바와 함께 잡고 끌어내리면 접힌다 */}
          <div
            aria-hidden
            className="flex h-4 shrink-0 touch-none cursor-grab items-end justify-center pt-1 md:hidden"
            onPointerDown={(e) => dragControls.start(e)}
          >
            <span className="h-1 w-9 rounded-full bg-light-text/20 dark:bg-dark-text/25" />
          </div>
          <div
            className="player-expanded-toolbar flex h-12 shrink-0 touch-none items-center justify-between px-3 md:touch-auto"
            onPointerDown={(e) => { if (!reduceMotion) dragControls.start(e); }}
          >
            <div className="flex items-center gap-1">
              <button
                onClick={() => setExpanded(false)}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-light-text/70 hover:bg-light-primary/10 dark:text-dark-text/70 dark:hover:bg-dark-primary/10"
                aria-label="플레이어 접기"
              >
                <ChevronDownIcon className="h-5 w-5" /> 접기
              </button>
              {/* 라디오 모드는 이미 세로 공간이 확보돼 영상 크기 토글이 무의미 → 숨김 */}
              {!radioOn && (
                <button
                  onClick={toggleCompact}
                  aria-pressed={videoCompact}
                  title={videoCompact ? '영상 크게' : '영상 작게(재생목록 넓게)'}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-light-text/60 hover:bg-light-primary/10 dark:text-dark-text/60 dark:hover:bg-dark-primary/10"
                >
                  {videoCompact ? <ArrowsPointingOutIcon className="h-4 w-4" /> : <ArrowsPointingInIcon className="h-4 w-4" />}
                  <span className="hidden sm:inline">{videoCompact ? '영상 크게' : '영상 작게'}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-1">
              {currentSourceShareId && (
                <button
                  onClick={goToPlaylistPage}
                  title={currentSourceOwned ? '이 재생목록 관리' : '이 재생목록 보기'}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-light-text/60 hover:bg-light-primary/10 dark:text-dark-text/60 dark:hover:bg-dark-primary/10"
                >
                  {currentSourceOwned ? <Cog6ToothIcon className="h-4 w-4" /> : <QueueListIcon className="h-4 w-4" />}
                  <span className="hidden sm:inline">{currentSourceOwned ? '관리' : '재생목록'}</span>
                </button>
              )}
              <ClipRangeButton clipId={current.clipId} sessionId="global-player" variant="toolbar" />
              <button
                onClick={close}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-light-text/70 hover:bg-light-primary/10 dark:text-dark-text/70 dark:hover:bg-dark-primary/10"
                aria-label="플레이어 닫기"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* 대형 영상 자리 확보용 스페이서 (실제 영상은 고정 스테이지가 그림).
              라디오 모드 등으로 스테이지가 짧아지면 측정 높이로 예약해 빈 공간을 없앤다. */}
          <div className="mx-auto shrink-0 transition-[height] duration-200" style={{ width: stage.w, height: stageH || stage.h }} />

          {/* 현재 곡 정보 — 제목 · 아티스트 · 날짜를 한 줄로 통합 (작고 세련되게) */}
          <div className="mx-auto mt-3 w-[min(94vw,760px)] shrink-0 px-4 text-center">
            <div className="flex items-center justify-center gap-1.5">
              <h2 className="min-w-0 truncate text-[15px] font-bold text-light-text dark:text-dark-text">
                {current.title}
              </h2>
              {current.artist && (
                <>
                  <span className="shrink-0 text-light-text/25 dark:text-dark-text/25">·</span>
                  <span className="min-w-0 truncate text-[13px] text-light-text/55 dark:text-dark-text/55">
                    {current.artist}
                  </span>
                </>
              )}
              {current.sungDate && (
                <span className="shrink-0 text-[11px] tabular-nums text-light-text/35 dark:text-dark-text/35">
                  {fmtDate(current.sungDate)}
                </span>
              )}
            </div>
            <ClipSourceDetails clip={current} className="mt-1 max-h-24 space-y-0.5 overflow-y-auto text-xs text-light-text/65 dark:text-dark-text/65" />
            {!bgSupported && (
              <button
                onClick={() => setYtInfoOpen(true)}
                className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] text-amber-600 transition-colors hover:bg-amber-400/25 dark:text-amber-400"
              >
                유튜브 클립은 화면을 끄면 재생이 멈춰요
                <InformationCircleIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* 컨트롤 로우: 셔플 · 이전 · 재생/정지 · 다음 · 반복 */}
          <div className="mx-auto mt-4 flex w-[min(94vw,760px)] shrink-0 items-center justify-center gap-4 px-1 sm:gap-6">
            <button
              onClick={toggleShuffle}
              aria-label="셔플"
              aria-pressed={shuffle}
              className={`${ctrlBtn} h-10 w-10 ${
                shuffle
                  ? 'text-light-accent dark:text-dark-accent'
                  : 'text-light-text/50 hover:text-light-text dark:text-dark-text/50 dark:hover:text-dark-text'
              }`}
            >
              <ShuffleIcon className="h-[18px] w-[18px]" />
            </button>
            <button
              onClick={prev}
              disabled={!hasPrev}
              aria-label="이전 곡"
              className={`${ctrlBtn} h-11 w-11 text-light-text/80 hover:text-light-text dark:text-dark-text/80 dark:hover:text-dark-text`}
            >
              <BackwardIcon className="h-6 w-6" />
            </button>
            <button
              onClick={toggle}
              aria-label={playing ? '일시정지' : '재생'}
              className={`${ctrlBtn} h-14 w-14 bg-gradient-to-br from-light-accent to-light-purple text-white shadow-lg shadow-light-accent/30 hover:scale-105 dark:from-dark-accent dark:to-dark-purple dark:shadow-dark-accent/30`}
            >
              {playing ? <PauseIcon className="h-7 w-7" /> : <PlayIcon className="h-7 w-7 translate-x-0.5" />}
            </button>
            <button
              onClick={next}
              disabled={!hasNext}
              aria-label="다음 곡"
              className={`${ctrlBtn} h-11 w-11 text-light-text/80 hover:text-light-text dark:text-dark-text/80 dark:hover:text-dark-text`}
            >
              <ForwardIcon className="h-6 w-6" />
            </button>
            <button
              onClick={cycleRepeat}
              aria-label={repeat === 'one' ? '한 곡 반복' : repeat === 'all' ? '전곡 반복' : '반복 없음'}
              aria-pressed={repeat !== 'off'}
              className={`${ctrlBtn} h-10 w-10 ${
                repeat !== 'off'
                  ? 'text-light-accent dark:text-dark-accent'
                  : 'text-light-text/50 hover:text-light-text dark:text-dark-text/50 dark:hover:text-dark-text'
              }`}
            >
              <RepeatIcon className="h-[18px] w-[18px]" one={repeat === 'one'} />
            </button>
          </div>

          {/* 큐 — 이 영역만 스크롤 (overscroll-contain: 끝에서 배경으로 스크롤 체이닝 방지) */}
          <div className="player-queue mt-6 min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="mx-auto w-[min(94vw,760px)] space-y-1 px-1 pb-10">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-semibold text-light-text/45 dark:text-dark-text/45">재생목록</span>
              <span className="text-xs text-light-text/40 dark:text-dark-text/40">
                {queue.findIndex((c) => c.clipId === current.clipId) + 1} / {queue.length}
              </span>
            </div>
            {queue.map((clip, i) => {
              const active = i === currentIndex;
              const dur = clipDurationSec(clip);
              return (
                <div key={clip.clipId} className="flex items-center gap-1">
                <button
                  onClick={() => playAt(i)}
                  className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg border p-2 text-left transition-colors ${
                    active
                      ? 'border-light-accent/50 bg-light-accent/10 dark:border-dark-accent/50 dark:bg-dark-accent/10'
                      : 'border-transparent hover:bg-light-primary/5 dark:hover:bg-dark-primary/5'
                  }`}
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center text-xs text-light-text/50 dark:text-dark-text/50">
                    {active ? <PlayIcon className="h-4 w-4 text-light-accent dark:text-dark-accent" /> : i + 1}
                  </div>
                  <div className="relative aspect-video w-16 shrink-0 overflow-hidden rounded bg-light-primary/10 dark:bg-dark-primary/10">
                    {clip.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={clip.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <MusicalNoteIcon className="h-4 w-4 text-light-accent/40 dark:text-dark-accent/40" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-light-text dark:text-dark-text">{clip.title}</div>
                    <div className="truncate text-xs text-light-text/55 dark:text-dark-text/55">{clip.artist}</div>
                  </div>
                  {dur != null && (
                    <span className="shrink-0 text-[11px] tabular-nums text-light-text/45 dark:text-dark-text/45">
                      {formatClipTime(dur)}
                    </span>
                  )}
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      clip.platform === 'chzzk'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                        : 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300'
                    }`}
                  >
                    {clip.platform === 'chzzk' ? '치지직' : '유튜브'}
                  </span>
                </button>
                <ClipRangeButton clipId={clip.clipId} title={clip.title} variant="icon" />
                </div>
              );
            })}
            </div>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* 영속 플레이어 스테이지 — 한 번만 마운트, 위치/크기만 토글. 곡/재생 nonce 변경 시에만 remount.
          layout 애니메이션: 접힘 바의 작은 영상 자리 ↔ 펼침 상단 큰 자리를 끊김 없이 이어서 움직인다. */}
      <motion.div
        ref={stageRef}
        className={stageClass}
        style={isExpanded ? { width: stage.w, y: stageY } : { y: stageY }}
        layout={!reduceMotion}
        layoutDependency={`${isExpanded}|${stage.w}|${videoCompact}|${radioOn}`}
        transition={SPRING_SHEET}
      >
        <Suspense fallback={<div className="aspect-video w-full rounded-xl bg-black/80" />}>
          <ClipPlayer
            rangeSessionId="global-player"
            ref={(h) => {
              playerRef.current = h;
            }}
            key={`${current.clipId}:${playNonce}`}
            platform={current.platform}
            videoId={current.videoId}
            startTime={current.startTime}
            endTime={current.endTime}
            autoplay={hasInteracted}
            initialPlayback={startPosition == null ? null : { position: startPosition, play: true }}
            onEnded={handleEnded}
            onPlayingChange={reportPlaying}
            onNearEnd={warmUpcoming}
            onNext={hasNext ? next : undefined}
            onPrev={hasPrev ? prev : undefined}
            mediaMeta={mediaMeta}
            posterThumbnail={current.thumbnailUrl ?? undefined}
            posterDate={fmtDate(current.sungDate)}
            posterDescription={clipNoteOf(current)}
            trackPlayClipId={current.clipId}
            hideChrome={!isExpanded}
            compact={isExpanded && videoCompact && !radioOn}
            onRadioChange={setRadioOn}
            className="w-full shadow-lg"
          />
        </Suspense>
      </motion.div>

      {/* 접힘 바 chrome — 좌측 소형 영상(위 스테이지) 공간 확보 후 정보/컨트롤 */}
      <AnimatePresence initial={false}>
      {!isExpanded && (
        <motion.div
          key="mini-bar"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0, transition: { ...SPRING_SHEET, delay: 0.06 } }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          className="mini-player-bar fixed inset-x-0 bottom-0 z-[60] flex h-[64px] items-center gap-1.5 border-t border-light-primary/20 bg-white/95 pl-[104px] pr-2 backdrop-blur dark:border-dark-primary/20 dark:bg-gray-900/95" role="region" aria-label="현재 재생 중">
          <button onClick={() => setExpanded(true)} className="min-w-0 flex-1 text-left" aria-label="플레이어 펼치기">
            <div className="truncate text-sm font-semibold text-light-text dark:text-dark-text">{current.title}</div>
            <div className="truncate text-xs text-light-text/55 dark:text-dark-text/55">{current.artist}</div>
          </button>
          <button
            onClick={prev}
            disabled={!hasPrev}
            aria-label="이전 곡"
            className="hidden p-1.5 text-light-text/70 disabled:opacity-30 dark:text-dark-text/70 md:block"
          >
            <BackwardIcon className="h-5 w-5" />
          </button>
          <button
            onClick={toggle}
            aria-label={playing ? '일시정지' : '재생'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-light-cta-accent to-light-cta-purple text-white dark:from-dark-accent dark:to-dark-purple"
          >
            {playing ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5 translate-x-0.5" />}
          </button>
          <button
            onClick={next}
            disabled={!hasNext}
            aria-label="다음 곡"
            className="p-1.5 text-light-text/70 disabled:opacity-30 dark:text-dark-text/70"
          >
            <ForwardIcon className="h-5 w-5" />
          </button>
          <button onClick={() => setExpanded(true)} aria-label="펼치기" className="hidden p-1.5 text-light-text/60 dark:text-dark-text/60 md:block">
            <ChevronUpIcon className="h-5 w-5" />
          </button>
          <button onClick={close} aria-label="닫기" className="p-1.5 text-light-text/60 dark:text-dark-text/60">
            <XMarkIcon className="h-5 w-5" />
          </button>
        </motion.div>
      )}
      </AnimatePresence>

      {/* 유튜브 백그라운드 재생 상세 안내 — 공용 시트(스테이지 z-70 위) */}
      <Sheet
        open={ytInfoOpen}
        onClose={() => setYtInfoOpen(false)}
        size="sm"
        layer="z-[95]"
        title={<span className="flex items-center gap-2"><InformationCircleIcon className="h-6 w-6 shrink-0 text-amber-500" aria-hidden />유튜브 클립과 백그라운드 재생</span>}
      >
        <div className="space-y-3 px-5 py-4 text-sm leading-relaxed text-light-text/75 dark:text-dark-text/75">
          <p>
            <b className="text-light-text dark:text-dark-text">왜 멈추나요?</b>
            <br />
            유튜브 클립은 유튜브 iframe 플레이어로 재생돼요. 유튜브 정책상 화면을 끄거나 앱을 백그라운드로
            보내면 iframe 재생이 자동으로 멈춥니다. 이는 플랫폼 제약이라 우회할 수 없어요.
          </p>
          <p>
            <b className="text-light-text dark:text-dark-text">백그라운드에서는 어떻게 되나요?</b>
            <br />
            이어듣기가 끊기지 않도록, 백그라운드에서는 유튜브 클립을 <b className="text-light-text dark:text-dark-text">자동으로 건너뛰고</b> 다음
            치지직 클립부터 이어서 재생해요. 재생목록에서 삭제되는 게 아니라 그 순간만 건너뛰는 거예요.
          </p>
          <p>
            <b className="text-light-text dark:text-dark-text">치지직 클립은요?</b>
            <br />
            치지직 클립은 브라우저 기본 영상으로 재생돼서 화면을 꺼도 소리가 이어지고, 잠금화면·알림에서
            재생/정지·다음곡 컨트롤도 됩니다.
          </p>
          <p className="rounded-xl bg-amber-400/10 px-3 py-2 text-[13px] text-amber-700 dark:text-amber-300">
            유튜브 클립을 처음부터 끝까지 보려면 앱을 켠 채로 화면을 유지하세요. 앱으로 돌아오면 다시 정상 재생돼요.
          </p>
        </div>
        <div className="px-5 pb-5">
          <button
            onClick={() => setYtInfoOpen(false)}
            className="w-full rounded-xl bg-gradient-to-r from-light-accent to-light-purple py-2.5 text-sm font-semibold text-white dark:from-dark-accent dark:to-dark-purple"
          >
            확인
          </button>
        </div>
      </Sheet>
    </>
  );
}
