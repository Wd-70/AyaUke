import { describe, expect, it } from 'vitest';
import { clipNoteOf, clipSourceDescription, clipSourceLabel, clipSourceOf } from './clip-source.mjs';

describe('clip source and note', () => {
  it.each([
    ['@몰랑-b3q님의 댓글로부터 생성되었습니다', { kind: 'timeline', commentAuthor: '@몰랑-b3q' }, undefined],
    ['팬님의 댓글로부터 생성되었습니다\r\n\r\n앵콜\r\n어쿠스틱', { kind: 'timeline', commentAuthor: '팬' }, '\r\n앵콜\r\n어쿠스틱'],
    ['팬님의 댓글로부터 생성되었습니다\n앵콜\n', { kind: 'timeline', commentAuthor: '팬' }, '앵콜\n'],
    ['댓글 타임라인 기반 생성', { kind: 'timeline' }, undefined],
    ['타임스탬프 파서로 자동 등록', { kind: 'legacy-parser' }, undefined],
    ['타임스탬프 파서로 자동 등록 (9:57)', { kind: 'legacy-parser' }, undefined],
    ['타임스탬프 파서로 자동 등록 (9:57)\n앵콜', undefined, '타임스탬프 파서로 자동 등록 (9:57)\n앵콜'],
    ['앵콜\n\n 어쿠스틱 ', undefined, '앵콜\n\n 어쿠스틱 '],
    ['', undefined, ''],
    [null, undefined, undefined],
    [undefined, undefined, undefined],
  ])('interprets %j', (description, source, note) => {
    expect(clipSourceOf({ description })).toEqual(source);
    expect(clipNoteOf({ description })).toBe(note);
  });

  it('leaves a note untouched when a source is stored', () => {
    const video = { source: { kind: 'songbook', commentAuthor: '팬' } as const, description: '댓글 타임라인 기반 생성' };
    expect(clipSourceOf(video)).toEqual(video.source);
    expect(clipNoteOf(video)).toBe(video.description);
  });

  it('formats short labels and detailed attribution', () => {
    const source = { kind: 'timeline', commentAuthor: '@몰랑-b3q' } as const;
    expect(clipSourceLabel(source)).toBe('타임라인 · @몰랑-b3q');
    expect(clipSourceDescription(source)).toBe('@몰랑-b3q님의 타임라인 댓글로 만든 클립');
    expect(clipSourceLabel({ kind: 'legacy-parser' })).toBe('타임스탬프 파서');
    expect(clipSourceDescription()).toBeUndefined();
  });
});
