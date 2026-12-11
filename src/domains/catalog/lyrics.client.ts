/**
 * 가사는 노래책 목록에서 빠져 있다 — 571곡 목록 1.7MB 중 1.4MB가 가사라서(2026-12 Vercel 전송량 초과 뒤).
 * 필요할 때만 받는다: 가사 검색을 켜면 전체 색인을, 편집을 열면 그 곡 하나를.
 */

const OBJECT_ID = /^[0-9a-f]{24}$/i;

/** 저장된 가사 한 곡(편집용, 캐시 없이 최신). DB에 상세가 없는 곡(시트에만 있는 곡)은 빈 가사. */
export async function fetchStoredLyrics(songId: string): Promise<string> {
  if (!OBJECT_ID.test(songId)) return '';
  const res = await fetch(`/api/songdetails/${songId}`, { cache: 'no-store' });
  if (res.status === 404) return '';
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error?.message || '가사를 불러오지 못했습니다.');
  return json.data?.song?.lyrics ?? '';
}

/** 가사 검색용 전체 가사 {곡 id: 가사} — CDN에 5분 캐시된 응답 */
export async function fetchLyricsIndex(): Promise<Record<string, string>> {
  const res = await fetch('/api/songs/lyrics');
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error?.message || '가사를 불러오지 못했습니다.');
  return json.data?.lyrics ?? {};
}
