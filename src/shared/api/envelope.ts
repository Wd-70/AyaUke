import { NextResponse } from 'next/server';

/**
 * 모든 API 응답의 표준 봉투(envelope).
 * 성공: { success: true, data }
 * 실패: { success: false, error: { code, message } }
 */
export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string } };

export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ success: true, data } satisfies ApiResponse<T>, init);
}

/**
 * 누구에게나 같은 공개 응답을 Vercel CDN에 `seconds`초 캐시한다(브라우저는 캐시하지 않음).
 * CDN에서 나가는 응답은 함수 전송량(Fast Origin Transfer, Hobby 월 10GB)에 잡히지 않는다.
 * 로그인 사용자마다 달라지는 응답에는 쓰지 않는다 — CDN은 쿠키를 구분하지 않는다.
 */
export function cdnCache(seconds: number): ResponseInit {
  return { headers: { 'Vercel-CDN-Cache-Control': `max-age=${seconds}, stale-while-revalidate=${seconds * 10}` } };
}

export function fail(code: string, message: string, status = 400): NextResponse {
  return NextResponse.json(
    { success: false, error: { code, message } } satisfies ApiResponse<never>,
    { status },
  );
}
