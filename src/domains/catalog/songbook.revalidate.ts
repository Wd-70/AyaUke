import { revalidatePath } from 'next/cache';

/** 곡을 저장한 뒤 노래책 페이지와 노래책 데이터(목록·가사)를 바로 다시 만든다 — 새 지문이 곧장 나가게 */
export function revalidateSongbook(): void {
  revalidatePath('/songbook');
  revalidatePath('/api/songbook');
  revalidatePath('/api/songs/lyrics');
}
