import { createHash } from 'node:crypto';

/**
 * 데이터 지문 — 브라우저는 받은 데이터를 지문과 함께 저장해 두고(store.ts),
 * 서버가 알려 준 지문이 같으면 몇 달이 지나도 다시 받지 않는다.
 *
 * 지문 = 형식 버전 + 내용 해시. 내용이 한 글자라도 바뀌면 지문이 바뀐다.
 * 내려보내는 데이터의 모양(필드)을 바꾸면 format을 올린다 — 내용이 같아도 옛 형식을 버리게.
 * 데이터에 오늘 날짜처럼 저절로 바뀌는 값을 넣지 않고, 순서도 고정한다(지문이 괜히 바뀐다).
 */
export function fingerprint(format: number, data: unknown): string {
  return `${format}.${createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 16)}`;
}
