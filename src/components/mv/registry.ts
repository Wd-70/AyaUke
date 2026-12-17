import type { MvFootageRegion, MvWork } from './types';
import approved from './approved-clips.json';

/**
 * 곡(SongDetail _id) → MV 작품. MV는 곡마다 손으로 연출한 코드라 레포에 커밋해 관리한다
 * (DB에 코드를 넣고 실행하지 않는다). 작품 코드는 무거우므로 동적 import.
 *
 * 적용 클립은 approved-clips.json의 허용 목록으로만 정한다.
 * `npm run mv:candidates`로 후보(같은 곡·비슷한 길이)를 뽑고, 화면·싱크 검수 후 목록에 올린다.
 * 승인 당시 범위를 함께 기록해 두어, 클립 범위가 나중에 바뀌면 재검수 전까지 MV를 끈다.
 * 제작 중인 곡은 draft: true — 로컬 dev(편집기)에서만 열리고 운영에서는 404.
 *
 * 클립마다 다를 수 있는 것:
 *   offset  — MV 시각 = 클립 시각 + offset(초). 같은 반주라도 클립 시작이 기준 클립과 조금 어긋나므로
 *             소리를 맞대어 잰 값을 적는다(이 클립에서 노래가 0.26초 빨리 나오면 +0.26).
 *   footage — 원본 방송 화면에서 잘라 쓸 영역(MvFootageRegion). 방송마다 아바타 위치·오버레이가 다르다.
 */
const WORKS: Record<string, () => Promise<MvWork>> = {
  '68610d1f042fb27d04542372': () => import('./works/santa-tell-me').then((m) => m.default),
  '686f6ce9f4cd24e5e3c69f34': () => import('./works/honeyheart').then((m) => m.default),
  '68610d4b042fb27d04542791': () => import('./works/samurai-heart').then((m) => m.default),
  '68610d51042fb27d04542823': () => import('./works/katappo').then((m) => m.default),
  '68610d4c042fb27d045427ac': () => import('./works/odo').then((m) => m.default),
  '6a3ea053f8b2d65ca2e858ec': () => import('./works/chidori').then((m) => m.default),
  '68610d2f042fb27d045424f5': () => import('./works/mangaehwa').then((m) => m.default),
  '68610d53042fb27d04542860': () => import('./works/kawaikute').then((m) => m.default),
};

interface ApprovedClip {
  shareId: string;
  startTime: number;
  endTime: number;
  offset?: number;
  footage?: MvFootageRegion;
}

interface ApprovedSong {
  duration: number;
  draft?: boolean;
  clips: ApprovedClip[];
}

const APPROVED = approved as Record<string, ApprovedSong>;

interface ClipRange {
  shareId: string;
  songId: string;
  startTime: number;
  endTime: number | null;
}

function approvedClip(clip: ClipRange): ApprovedClip | null {
  if (!WORKS[clip.songId]) return null;
  const song = APPROVED[clip.songId];
  if (song?.draft && process.env.NODE_ENV === 'production') return null;
  return (
    song?.clips.find(
      (c) => c.shareId === clip.shareId && c.startTime === clip.startTime && c.endTime === clip.endTime,
    ) ?? null
  );
}

export function hasMv(clip: ClipRange): boolean {
  return approvedClip(clip) !== null;
}

export function loadMv(clip: ClipRange): Promise<MvWork> | null {
  return hasMv(clip) ? WORKS[clip.songId]() : null;
}

/** 클립별 보정(시각 offset, 원본 화면 영역). 승인되지 않은 클립이면 기본값 */
export function mvClipSettings(clip: ClipRange): { offset: number; footage?: MvFootageRegion } {
  const c = approvedClip(clip);
  return { offset: c?.offset ?? 0, footage: c?.footage };
}
