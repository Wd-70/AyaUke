import type { ClipSourceFields } from '@/shared/utils/clip-source.mjs';
import { toKstDateString } from "@/shared/utils/stream-date";
/** 라이브 클립 관리 탭 공용 타입/유틸 */

export interface ClipData extends ClipSourceFields {
  _id: string;
  shareId?: string;
  songId: string;
  title: string;
  artist: string;
  platform?: 'youtube' | 'chzzk';
  videoUrl: string;
  videoId: string;
  sungDate: string;
  startTime?: number;
  endTime?: number;
  addedBy: string;
  addedByName: string;
  aiClipReview?: { videoId: string; startTime: number; endTime: number; reviewedAt: string; previousStart?: number; previousEnd?: number | null };
  isVerified: boolean;
  verifiedAt?: string;
  currentReviewedAt?: string | null;
  thumbnailUrl?: string;
  sourceUnavailable?: boolean;
  createdAt: string;
  updatedAt: string;
  songDetail?: {
    _id: string;
    title: string;
    artist: string;
    titleAlias?: string;
    artistAlias?: string;
    clipDuration?: number;
  } | null;
}

export interface SongWithClips {
  songId: string;
  title: string;
  artist: string;
  titleAlias?: string;
  artistAlias?: string;
  clipCount: number;
  aiVerifiedCount: number;
  verifiedCount: number;
  platforms: ('youtube' | 'chzzk')[];
  latestSungDate?: string;
  thumbnailUrl?: string;
  clipDuration?: number;
  /** 같은 영상 내 시간이 겹치는 클립이 있는지 (서버 집계) */
  hasOverlap?: boolean;
}

/** 소스 점검 대상(영상 단위) */
export interface SourceTarget {
  platform: 'youtube' | 'chzzk';
  videoId: string;
  clips: number;
}

/** 소스 점검 결과 한 줄 */
export interface SourceCheckRow extends SourceTarget {
  status: 'available' | 'dead' | 'unknown';
  reason: string;
  title?: string;
}

export interface ClipStats {
  total: number;
  verified: number;
  aiVerified: number;
  unverified: number;
  unavailable: number;
  platforms: { youtube: number; chzzk: number };
  topContributors: { name: string; count: number }[];
  topSongs: { songId: string; title: string; artist: string; count: number }[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** 클립 편집용 플레이어 추상화 (유튜브 YT.Player / ChzzkPlayerHandle 공용) */
export interface EditPlayerAdapter {
  getCurrentTime: () => number;
  seekTo: (seconds: number) => void;
  play: () => void;
  pause: () => void;
}

// ── 시간 포맷/파싱 ────────────────────────────────────────────────

/** 초 → "H:MM:SS" | "M:SS". fixedWidth이면 "HH:MM:SS.d"로 항상 표시한다. */
export function formatTime(seconds: number | null | undefined, fixedWidth = false): string {
  if (seconds == null || !Number.isFinite(seconds)) return fixedWidth ? '--:--:--.-' : '-';
  // 전체 시간을 먼저 반올림해야 .10 대신 다음 초·분·시간으로 올림된다.
  const tenths = Math.round(Math.max(0, seconds) * 10);
  const total = Math.floor(tenths / 10);
  const frac = tenths % 10;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (fixedWidth) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${frac}`;
  }
  const base =
    h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${m}:${String(s).padStart(2, '0')}`;
  return frac > 0 ? `${base}.${frac}` : base;
}

/**
 * 유연한 시간 입력 파싱: "225" | "225.5" | "3:45" | "3:45.5" | "1:02:03" → 초.
 * 잘못된 형식은 null.
 */
export function parseTimeInput(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(':');
  if (parts.some((p) => p === '' || isNaN(Number(p)))) return null;

  let seconds = 0;
  for (const part of parts) {
    seconds = seconds * 60 + Number(part);
  }
  return seconds >= 0 ? Math.round(seconds * 10) / 10 : null;
}

/** 플레이어 현재 시간 캡처 (소수 1자리) */
export const captureTime = (t: number) => Math.round(t * 10) / 10;

/** 두 클립의 시간 구간 겹침 여부 (같은 플랫폼·같은 영상·같은 곡 내에서만 호출) */
export function clipsOverlap(a: ClipData, b: ClipData): boolean {
  if ((a.platform || 'youtube') !== (b.platform || 'youtube')) return false;
  if (a.videoId !== b.videoId) return false;
  if (a._id === b._id) return false;

  const s1 = a.startTime || 0;
  const e1 = a.endTime ?? Number.MAX_SAFE_INTEGER;
  const s2 = b.startTime || 0;
  const e2 = b.endTime ?? Number.MAX_SAFE_INTEGER;

  if (e1 === s2 || e2 === s1) return false; // 정확히 이어지는 경우는 정상
  return Math.max(s1, s2) < Math.min(e1, e2);
}

export const platformBadgeClass = (platform?: string) =>
  platform === 'chzzk'
    ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
    : 'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-300';

export const platformLabel = (platform?: string) => (platform === 'chzzk' ? '치지직' : '유튜브');

export const thumbnailSrc = (clip: { thumbnailUrl?: string; platform?: string; videoId: string }) =>
  clip.thumbnailUrl ||
  ((clip.platform || 'youtube') === 'youtube'
    ? `https://img.youtube.com/vi/${clip.videoId}/mqdefault.jpg`
    : '/honeyz_pink.png');

/** 부른 날짜(YYYY-MM-DD, 한국 날짜) — 치지직 클립은 KST 자정(전날 15:00Z)으로 저장돼 UTC로 자르면 하루 이르다 */
export function kstDay(d: string | Date | null | undefined): string {
  return d ? toKstDateString(new Date(d)) : "";
}
