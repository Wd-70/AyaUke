'use client';

import { useCallback, useEffect, useRef } from 'react';
import { loadYouTubeApi } from '@/components/clip/ClipPlayer';
import ChzzkPlayer, { type ChzzkPlayerHandle } from '@/components/video/ChzzkPlayer';
import type { EditPlayerAdapter } from '@/app/admin/tabs/live-clips/clip-types';

/**
 * 구간 편집용 전체 영상 플레이어(유튜브/치지직). 구간 밖으로도 자유롭게 움직일 수 있고,
 * 시간 편집기가 쓰는 어댑터(현재 위치·이동·재생·정지)를 넘겨준다.
 */
export default function EditVideoPlayer({
  platform,
  videoId,
  videoUrl,
  startTime,
  onAdapter,
  onTime,
  onPlaying,
  className = '',
}: {
  platform: 'youtube' | 'chzzk';
  videoId: string;
  videoUrl: string;
  /** 처음 열 때 위치 */
  startTime: number;
  onAdapter: (adapter: EditPlayerAdapter | null) => void;
  onTime: (seconds: number) => void;
  onPlaying: (playing: boolean) => void;
  className?: string;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  // 콜백이 바뀌어도 플레이어를 다시 만들지 않는다
  const callbacks = useRef({ onAdapter, onTime, onPlaying });
  callbacks.current = { onAdapter, onTime, onPlaying };
  const initialStart = useRef(startTime);

  useEffect(() => {
    if (platform === 'chzzk') return;
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | null = null;
    let player: { destroy?: () => void } | null = null;
    // YT가 바꿔치기할 자리는 React가 모르는 자식으로 만든다
    const mount = mountRef.current;
    const host = document.createElement('div');
    mount?.appendChild(host);

    loadYouTubeApi().then(() => {
      if (cancelled) return;
      new window.YT.Player(host, {
        videoId,
        playerVars: { controls: 1, rel: 0, modestbranding: 1, playsinline: 1, start: Math.floor(initialStart.current) },
        events: {
          onReady: (e: { target: Record<string, (...args: never[]) => unknown> }) => {
            if (cancelled) return;
            const t = e.target;
            player = t as { destroy?: () => void };
            callbacks.current.onAdapter({
              getCurrentTime: () => (t.getCurrentTime as () => number)?.() ?? 0,
              seekTo: (s) => (t.seekTo as (s: number, b: boolean) => void)(s, true),
              play: () => (t.playVideo as () => void)(),
              pause: () => (t.pauseVideo as () => void)(),
            });
            interval = setInterval(() => {
              callbacks.current.onTime((t.getCurrentTime as () => number)?.() ?? 0);
              callbacks.current.onPlaying((t.getPlayerState as () => number)?.() === 1);
            }, 200);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
      try { player?.destroy?.(); } catch { /* iframe 이미 제거됨 */ }
      mount?.replaceChildren();
      callbacks.current.onAdapter(null);
    };
  }, [platform, videoId]);

  const chzzkRef = useCallback((handle: ChzzkPlayerHandle | null) => {
    callbacks.current.onAdapter(handle ? {
      getCurrentTime: handle.getCurrentTime,
      seekTo: handle.seekTo,
      play: handle.play,
      pause: handle.pause,
    } : null);
  }, []);

  if (platform === 'chzzk') {
    return (
      <ChzzkPlayer
        key={`edit-chzzk-${videoId}`}
        ref={chzzkRef}
        videoUrl={videoUrl}
        videoNo={parseInt(videoId, 10)}
        startTime={initialStart.current}
        onTimeUpdate={(t) => callbacks.current.onTime(t)}
        onPlayStateChange={(p) => callbacks.current.onPlaying(p)}
        className={className}
      />
    );
  }
  return (
    <div className={`aspect-video overflow-hidden rounded-xl bg-black [&>div]:h-full [&>div]:w-full [&_iframe]:h-full [&_iframe]:w-full ${className}`}>
      <div ref={mountRef} className="h-full w-full" />
    </div>
  );
}
