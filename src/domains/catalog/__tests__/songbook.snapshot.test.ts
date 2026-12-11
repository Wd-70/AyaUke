import { describe, expect, it } from 'vitest';
import type { Song } from '@/types';
import { songbookCounts, songbookList, songbookLyrics, SONGBOOK_FORMAT } from '../songbook.snapshot';

const song = (id: string, extra: Partial<Song> = {}): Song => ({ id, title: `t${id}`, artist: 'a', ...extra } as Song);

describe('노래책 지문', () => {
  const base = [song('1', { lyrics: '가사 하나', sungCount: 3 }), song('2', { sungCount: 1 })];

  it('목록에서 가사를 빼고, 같은 내용이면 같은 지문(형식 버전으로 시작)', () => {
    const a = songbookList(base);
    expect(a.songs.every((s) => !('lyrics' in s))).toBe(true);
    expect(a.version).toMatch(new RegExp(`^${SONGBOOK_FORMAT}\\.[0-9a-f]{16}$`));
    expect(songbookList(base.map((s) => ({ ...s }))).version).toBe(a.version);
  });

  it('내용이 바뀌면 목록 지문이 바뀐다', () => {
    const changed = [base[0], { ...base[1], sungCount: 2 }];
    expect(songbookList(changed).version).not.toBe(songbookList(base).version);
  });

  it('좋아요 수는 목록 지문에서 빠지고 목록 순서대로 따로', () => {
    const liked = [{ ...base[0], likeCount: 5 }, base[1]];
    const list = songbookList(liked);
    expect(list.songs.every((s) => !('likeCount' in s))).toBe(true);
    expect(list.version).toBe(songbookList(base).version);
    expect(songbookCounts(liked, list.version)).toEqual({ listVersion: list.version, likes: [5, null] });
  });

  it('통계만 바뀌면 가사 지문은 그대로, 가사가 바뀌면 바뀐다', () => {
    const stats = [{ ...base[0], sungCount: 99 }, base[1]];
    expect(songbookLyrics(stats).version).toBe(songbookLyrics(base).version);
    const lyr = [{ ...base[0], lyrics: '가사 둘' }, base[1]];
    expect(songbookLyrics(lyr).version).not.toBe(songbookLyrics(base).version);
    expect(songbookLyrics(base).lyrics).toEqual({ 1: '가사 하나' });
  });
});
