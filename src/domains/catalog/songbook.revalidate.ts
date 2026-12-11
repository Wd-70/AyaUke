import { revalidatePath } from 'next/cache';

/**
 * 노래책에 보이는 값(곡 정보·부른 횟수·최근 부른 날)이 바뀐 뒤 노래책 페이지와 노래책 데이터를 바로 다시 만든다 —
 * 새 지문이 곧장 나가게. 노래책 캐시는 이 호출을 믿고 길게(목록 1시간, 가사 하루) 잡혀 있다.
 * 구글 시트를 직접 고친 것만 여기를 거치지 않아 최대 1시간 늦게 반영된다.
 * 요청 밖(스크립트·테스트)에서 불리면 Next가 throw하므로 조용히 넘긴다.
 */
export function revalidateSongbook(): void {
  try {
    revalidatePath('/songbook');
    revalidatePath('/api/songbook');
    revalidatePath('/api/songbook/counts');
    revalidatePath('/api/songs/lyrics');
  } catch {
    /* 요청 밖 */
  }
}
