'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { SW, composeShort } from './shorts';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowsPointingOutIcon, FilmIcon } from '@heroicons/react/24/outline';
import ClipPlayer, { type ClipPlayerHandle } from '@/components/clip/ClipPlayer';
import type { VideoPlatform } from '@/shared/utils/video-url';
import { loadMv, mvClipSettings } from './registry';
import type { MvLyricLine, MvRenderer, MvSection, MvWork } from './types';

export interface MvStageProps {
  clip: {
    id: string;
    shareId: string;
    songId: string;
    platform: VideoPlatform;
    videoId: string;
    startTime: number;
    endTime: number | null;
    title: string;
    artist: string;
    sungDateLabel: string | null;
    uploaderName: string;
    thumbnailUrl: string | null;
  };
  /** 가사 타이밍 덮어쓰기 — 로컬 타이밍 편집기의 실시간 미리보기 */
  lyrics?: MvLyricLine[];
  /** 효과 타이밍 덮어쓰기 — 같은 용도 */
  cues?: Record<string, number>;
}

/** 타이밍 편집기용 제어 핸들. 시각은 모두 MV 기준(클립 시작 = 0) */
export interface MvStageHandle {
  getTime(): number | null;
  seek(t: number): void;
  play(): void;
  pause(): void;
  isPlaying(): boolean;
}

const MAX_CANVAS_WIDTH = 1920;

/**
 * MV 무대: 원본 클립(ClipPlayer)이 소리를 내고, 캔버스는 그 재생 시각에 맞춰 그린다.
 * 클립 시작 시각이 MV의 t=0이다(클립 범위가 곡에 정확히 맞춰져 있다는 전제).
 * 기준 클립과 조금 어긋난 클립은 approved-clips.json의 offset만큼 옮긴다(MV 시각 = 클립 시각 + offset).
 * 디버그용 쿼리: ?t=40 (그 시각 정지 화면) / ?preview=38 (소리 없이 그 시각부터 재생) / ?debug=1
 * 영상 내보내기: ?export=1920 — 캔버스를 그 너비(16:9)로 고정하고 원본 플레이어 없이 window.__mvExport로 한 장씩 그린다
 * (scripts/mv/export.mjs가 쓴다). 내보내기가 넘기는 시각은 클립 시각이다(소리·원본 화면과 같은 축) — offset은 여기서 더한다.
 * ?export=1080&portrait=1 — 세로 9:16(쇼츠). 세로를 그릴 줄 아는 작품만(Santa Tell Me) 의미가 있다.
 * 같은 모드에서 window.__mvExport.thumbnail(라이브2D)로 유튜브 썸네일도 그린다(scripts/mv/thumb.mjs).
 */
const MvStage = forwardRef<MvStageHandle, MvStageProps>(function MvStage({ clip, lyrics, cues }, ref) {
  const params = useSearchParams();
  const freezeT = params.get('t');
  const previewT = params.get('preview');
  const debug = params.get('debug') === '1';
  const exportWidth = Number(params.get('export')) || null;
  const exportTall = params.get('portrait') === '1';
  const { offset, footage: footageRegion } = mvClipSettings(clip);

  const [work, setWork] = useState<MvWork | null>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerBoxRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<ClipPlayerHandle>(null);
  const rendererRef = useRef<MvRenderer | null>(null);
  const startedRef = useRef(false);
  const debugRef = useRef<HTMLDivElement>(null);

  // 작품 코드 + 캔버스 폰트 로드
  useEffect(() => {
    let cancelled = false;
    const pending = loadMv(clip);
    if (!pending) return;
    pending
      .then(async (w) => {
        await Promise.all([
          ...w.fonts.map((f) => document.fonts.load(`40px ${f.family}`, f.text).catch(() => [])),
          w.preload?.().catch(() => undefined),
        ]);
        if (cancelled) return;
        rendererRef.current = w.createRenderer({ sungDateLabel: clip.sungDateLabel, footage: footageRegion });
        setWork(w);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
    // 클립 정체성(곡·범위)이 바뀔 때만 다시 로드
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip.shareId, clip.songId, clip.startTime, clip.endTime, clip.sungDateLabel]);

  // 편집기에서 바뀐 타이밍을 즉시 반영
  useEffect(() => {
    if (ready && lyrics) rendererRef.current?.setLyrics?.(lyrics);
  }, [ready, lyrics]);

  useEffect(() => {
    if (ready && cues) rendererRef.current?.setCues?.(cues);
  }, [ready, cues]);

  useImperativeHandle(ref, () => ({
    getTime: () => {
      const abs = playerRef.current?.getCurrentTime?.();
      return typeof abs === 'number' && Number.isFinite(abs) ? abs - clip.startTime + offset : null;
    },
    seek: (t) => {
      startedRef.current = true;
      playerRef.current?.seekTo?.(clip.startTime + Math.max(0, t - offset));
    },
    play: () => playerRef.current?.play(),
    pause: () => playerRef.current?.pause(),
    isPlaying: () => playerRef.current?.isPlaying() ?? false,
  }), [clip.startTime, offset]);

  // 캔버스 해상도 = 표시 크기 × DPR (상한 1920px). 내보내기는 지정한 크기로 고정
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (exportWidth) {
      canvas.width = exportWidth;
      canvas.height = Math.round(exportTall ? (exportWidth * 16) / 9 : (exportWidth * 9) / 16);
      return;
    }
    const resize = () => {
      const cssW = canvas.clientWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.min(MAX_CANVAS_WIDTH, Math.round(cssW * dpr));
      const h = Math.round((w * 9) / 16);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [exportWidth, exportTall]);

  // 영상 내보내기: 렌더 루프 없이, 부르는 쪽이 시각과 원본 화면(그 순간의 프레임)을 넘겨 한 장씩 그린다
  useEffect(() => {
    if (!exportWidth || !ready || !work) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const hook = window as unknown as {
      __mvExport?: {
        duration: number;
        render: (t: number, footage: HTMLVideoElement | null) => void;
        thumbnail: ((portrait: CanvasImageSource | null) => void) | null;
        /** 소리를 끌 구간(클립 시각) — export.mjs가 오디오에 적용 */
        mute: [number, number][];
      };
    };
    const r = rendererRef.current;
    // 쇼츠: 작품이 shorts를 가지면 16:9 판을 크게(2560) 따로 그려 잘라 놓는다(shorts.ts) — 없으면 세로 캔버스에 직접
    let off: HTMLCanvasElement | null = null;
    const renderTall = (t: number, footage: HTMLVideoElement | null) => {
      const rr = rendererRef.current;
      if (!rr?.shorts) return rr?.render(ctx, { t, footage });
      if (!off) {
        off = document.createElement('canvas');
        off.width = 2560;
        off.height = 1440;
      }
      const oc = off.getContext('2d')!;
      oc.setTransform(1, 0, 0, 1, 0, 0);
      oc.clearRect(0, 0, off.width, off.height);
      rr.render(oc, { t, footage, bare: true });
      const k = ctx.canvas.width / SW;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.filter = 'none';
      composeShort(ctx, off, rr.shorts.camera(t));
      ctx.setTransform(k, 0, 0, k, 0, 0);
      rr.shorts.overlay(ctx, t);
    };
    hook.__mvExport = {
      // 내보내기 길이는 클립 시각 기준 — offset이 음수면(MV 0초보다 앞에서 시작) 그만큼 길어진다. MV 끝은 넘지 않는다.
      duration: Math.min((clip.endTime ?? Infinity) - clip.startTime, work.duration - offset),
      // offset이 음수면(클립이 MV 0초보다 앞에서 시작) 그 앞 구간도 음수 시각으로 그린다 — 작품이 전주를 채운다
      render: (t, footage) => {
        const tt = Math.max(Math.min(0, offset), t + offset);
        if (exportTall) renderTall(tt, footage);
        else rendererRef.current?.render(ctx, { t: tt, footage });
      },
      thumbnail: r?.thumbnail ? (portrait) => r.thumbnail?.(ctx, portrait) : null,
      mute: (work.mute ?? []).map(([a, b]) => [a - offset, b - offset] as [number, number]),
    };
    return () => {
      delete hook.__mvExport;
    };
  }, [exportWidth, exportTall, ready, work, offset, clip.startTime, clip.endTime]);

  // 렌더 루프
  useEffect(() => {
    if (!ready || !work || exportWidth) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let fixed = freezeT !== null ? Number(freezeT) : null;
    const previewFrom = previewT !== null ? Number(previewT) : null;
    const perf0 = performance.now();
    let raf = 0;
    // 작품이 지정한 구간(노래 앞 말소리 등)에서는 원본 소리를 잠깐 끈다 — 실제 재생 중일 때만
    let ducked = false;
    const duck = (on: boolean) => {
      if (on === ducked) return;
      ducked = on;
      playerRef.current?.setDucked?.(on);
    };
    // 정지 화면 모드에서는 검수 도구(scripts/mv/sheet.mjs)가 새로고침 없이 시각을 바꿀 수 있다
    const hook = window as unknown as {
      __mvSeek?: (t: number) => void;
      __mvDuration?: number;
      __mvScenes?: () => MvSection[] | undefined;
    };
    if (fixed !== null) {
      hook.__mvSeek = (t) => (fixed = t);
      hook.__mvDuration = work.duration;
      hook.__mvScenes = () => rendererRef.current?.scenes?.();
    }

    const frame = () => {
      let t: number | null = null;
      if (fixed !== null && Number.isFinite(fixed)) t = fixed;
      else if (previewFrom !== null && Number.isFinite(previewFrom)) {
        t = previewFrom + (performance.now() - perf0) / 1000;
        if (t > work.duration) t = null;
      } else if (startedRef.current) {
        const abs = playerRef.current?.getCurrentTime?.();
        if (typeof abs === 'number' && Number.isFinite(abs)) t = Math.max(Math.min(0, offset), abs - clip.startTime + offset);
      }
      const live = fixed === null && previewFrom === null;
      duck(live && t !== null && !!work.mute?.some(([a, b]) => t >= a && t < b));
      const footage = playerBoxRef.current?.querySelector('video') ?? null;
      rendererRef.current?.render(ctx, { t, footage });
      if (debugRef.current) {
        const now = t;
        debugRef.current.textContent =
          now === null ? 'poster' : `t=${now.toFixed(2)}  ${work.cues?.filter((c) => c.t <= now).at(-1)?.id ?? 'start'}`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      duck(false);
      delete hook.__mvSeek;
      delete hook.__mvDuration;
      delete hook.__mvScenes;
    };
  }, [ready, work, freezeT, previewT, clip.startTime, exportWidth, offset]);

  const onPlayingChange = useCallback((playing: boolean) => {
    if (playing) startedRef.current = true;
  }, []);

  const goFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => {});
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div
        ref={stageRef}
        className="group relative w-full overflow-hidden rounded-xl bg-black shadow-2xl ring-1 ring-white/10 [&:fullscreen]:grid [&:fullscreen]:place-items-center [&:fullscreen]:rounded-none [&:fullscreen>canvas]:max-w-[177.777778dvh]"
      >
        <canvas ref={canvasRef} className="block aspect-video w-full" />
        {!ready && !loadError && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-white/60">
            MV 불러오는 중…
          </div>
        )}
        {loadError && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">
            MV를 불러오지 못했습니다. 새로고침해 주세요.
          </div>
        )}
        <button
          type="button"
          onClick={goFullscreen}
          aria-label="전체 화면"
          className="absolute right-3 top-3 rounded-lg bg-black/50 p-2 text-white/80 opacity-0 transition-opacity hover:text-white focus:opacity-100 group-hover:opacity-100"
        >
          <ArrowsPointingOutIcon className="h-5 w-5" />
        </button>
        {debug && (
          <div
            ref={debugRef}
            className="pointer-events-none absolute left-3 top-3 rounded bg-black/70 px-2 py-1 font-mono text-xs text-lime-300"
          />
        )}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,26rem)_1fr] md:items-start">
        <div ref={playerBoxRef} className="overflow-hidden rounded-lg bg-black">
          {work && !exportWidth && (
            <ClipPlayer
              ref={playerRef}
              platform={clip.platform}
              videoId={clip.videoId}
              startTime={clip.startTime}
              endTime={clip.endTime}
              posterDate={clip.sungDateLabel ?? undefined}
              posterAddedBy={clip.uploaderName}
              posterThumbnail={clip.thumbnailUrl ?? undefined}
              trackPlayClipId={clip.id}
              onPlayingChange={onPlayingChange}
              className="aspect-video w-full"
            />
          )}
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-light-accent dark:text-dark-primary">
            Clip MV
          </p>
          <h1 className="text-xl font-bold">{work?.title ?? clip.title}</h1>
          <p className="text-sm opacity-70">{work?.subtitle ?? clip.artist}</p>
          <p className="pt-2 text-sm opacity-60">
            소리는 원본 방송 클립에서 나오고, 화면은 재생 시각에 맞춰 실시간으로 그려집니다.
            {clip.sungDateLabel && ` · ${clip.sungDateLabel} 노래방송`}
          </p>
          <div className="pt-3">
            <Link
              href={`/clip/${clip.shareId}`}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-black/10 transition-colors hover:bg-black/5 dark:ring-white/15 dark:hover:bg-white/10"
            >
              <FilmIcon className="h-4 w-4" />
              원본 클립 보기
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
});

export default MvStage;
