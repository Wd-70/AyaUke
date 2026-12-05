/** 클립 편집 API 클라이언트 — 노래책·관리자 화면 공용 */
import type { MovePreview, MoveResult, MoveTarget, SourcePreview, ClipPatch } from '@/domains/archive/clip-edit.service';
import type { ClipSource, CreateContext, CreateClipInput } from '@/domains/archive/clip-create.service';

export type { MovePreview, MoveResult, MoveTarget, SourcePreview, ClipPatch, ClipSource, CreateContext, CreateClipInput };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null) as { success?: boolean; data?: T; error?: { message?: string } | string } | null;
  if (!res.ok || !body?.success) {
    const error = body?.error;
    throw new Error((typeof error === 'string' ? error : error?.message) || '요청을 처리하지 못했어요.');
  }
  return body.data as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

export const clipEditApi = {
  movePreview: (clipId: string, targetSongId?: string) =>
    request<MovePreview>(`/api/clips/${clipId}/move${targetSongId ? `?targetSongId=${encodeURIComponent(targetSongId)}` : ''}`),
  searchTargets: (q: string) =>
    request<{ songs: MoveTarget[] }>(`/api/clips/move-targets?q=${encodeURIComponent(q)}`).then((r) => r.songs),
  move: (clipIds: string[], targetSongId: string, reportId?: string) =>
    request<MoveResult>('/api/clips/move', json('POST', { clipIds, targetSongId, ...(reportId ? { reportId } : {}) })),
  sourcePreview: (clipId: string) => request<SourcePreview>(`/api/clips/${clipId}/source`),
  setSource: (clipId: string, unavailable: boolean, scope: 'clip' | 'video') =>
    request<{ modified: number }>(`/api/clips/${clipId}/source`, json('POST', { unavailable, scope })),
  update: <T = Record<string, unknown>>(clipId: string, patch: ClipPatch) =>
    request<{ video: T }>(`/api/videos/${clipId}`, json('PUT', patch)).then((r) => r.video),
  remove: (clipId: string) => request<{ songId: string }>(`/api/videos/${clipId}`, { method: 'DELETE' }),
  songClipDuration: (songId: string) =>
    request<{ clipDuration: number | null }>(`/api/songdetails/${songId}/clip-duration`).then((r) => r.clipDuration),
  setSongClipDuration: (songId: string, clipDuration: number | null) =>
    request<unknown>(`/api/songdetails/${songId}/clip-duration`, json('PUT', { clipDuration })),
  // ── 새 클립 ──
  recentSources: (q = '') =>
    request<{ sources: ClipSource[] }>(`/api/clips/new/sources?q=${encodeURIComponent(q)}`).then((r) => r.sources),
  resolveSource: (url: string) =>
    request<{ source: ClipSource; startAt: number }>(`/api/clips/new/resolve?url=${encodeURIComponent(url)}`),
  createContext: (songId: string, source: Pick<ClipSource, 'platform' | 'videoId'>) =>
    request<CreateContext>(`/api/clips/new/context?songId=${encodeURIComponent(songId)}&platform=${source.platform}&videoId=${encodeURIComponent(source.videoId)}`),
  create: <T = Record<string, unknown>>(songId: string, input: CreateClipInput) =>
    request<{ video: T }>(`/api/songs/${songId}/videos`, json('POST', input)).then((r) => r.video),
};

/** 최근에 옮긴 곡 — 같은 실수를 여러 개 고칠 때 바로 고를 수 있게 이 브라우저에 기억 */
const RECENT_KEY = 'clipMoveRecentTargets';

export function readRecentTargets(): MoveTarget[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((t) => t && typeof t.id === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function rememberTarget(target: MoveTarget) {
  try {
    const next = [target, ...readRecentTargets().filter((t) => t.id !== target.id)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch { /* 기억만 못 할 뿐 */ }
}

export const songLabel = (s: { title: string; titleAlias?: string }) => s.titleAlias || s.title;
