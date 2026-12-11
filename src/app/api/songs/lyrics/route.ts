import { withApi, ok } from '@/shared/api/handler';
import { loadSongbookSongs } from '@/domains/catalog/songbook.loader';

// 노래책 가사 검색용 전체 가사 — 목록에서 뺀 가사를 검색을 켰을 때만 받는다(lyrics.client.ts).
// 누구에게나 같으니 세션을 읽지 않고 5분 캐시(CDN에서 나감).
export const revalidate = 300;

export const GET = withApi({ session: false }, async () => {
  const songs = await loadSongbookSongs();
  const lyrics: Record<string, string> = {};
  for (const s of songs) if (s.lyrics) lyrics[s.id] = s.lyrics;
  return ok({ lyrics });
});
