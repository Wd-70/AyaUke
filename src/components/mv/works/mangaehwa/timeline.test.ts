import { describe, expect, it } from 'vitest';
import { BAR, CUES, CUE_LIST, DURATION, LYRICS, SCENES, barAt, barTime, scenesOf } from './timeline';

describe('cues', () => {
  it('cues.json 항목과 편집기 목록이 일치', () => {
    expect(CUE_LIST.map((c) => c.id).sort()).toEqual(Object.keys(CUES).sort());
  });

  it('후렴2 드럼·후렴3 터짐은 마디 첫 박(킥으로 확인한 자리)', () => {
    // 킥 시각은 따로 맞추므로 박 보정과 반 박(0.125마디) 안쪽이면 된다
    expect(Math.abs(barAt(CUES.drums, CUES) - 32)).toBeLessThan(0.125);
    expect(Math.abs(barAt(CUES.burst, CUES) - 47)).toBeLessThan(0.125);
    expect(BAR).toBeCloseTo(3.8707, 4);
  });
});

describe('scenesOf', () => {
  it('PLAN.md 표와 같은 32장면, 빈틈없이 이어진다', () => {
    const s = scenesOf(LYRICS, CUES);
    expect(s).toHaveLength(32);
    expect(new Set(SCENES.map((d) => d.id)).size).toBe(32);
    s.slice(1).forEach((x, i) => {
      expect(x.start).toBe(s[i].end);
      expect(x.start).toBeGreaterThan(s[i].start);
    });
    expect(s[s.length - 1].end).toBeGreaterThan(DURATION);
  });

  it('가사에 붙은 장면은 그 말이 시작하는 시각에, 마디·효과에 붙은 장면은 그 시각에 시작한다', () => {
    const s = scenesOf(LYRICS, CUES);
    const at = (id: string) => s.find((x) => x.id === id)!.start;
    expect(at('firstStroke')).toBeCloseTo(barTime(0, CUES));
    expect(at('verticalVerse')).toBe(LYRICS[0].t);
    expect(at('newSheet')).toBe(LYRICS[4].t);
    expect(at('beatBranch')).toBe(CUES.drums);
    expect(at('fullBloom')).toBe(CUES.burst);
    expect(at('stars')).toBe(LYRICS[24].ja[1].t);
    expect(at('seal')).toBe(CUES.songEnd);
    expect(barAt(at('fireflies'), CUES)).toBeCloseTo(21.5);
    expect(at('slowPetal')).toBe(LYRICS[16].t);
    expect(at('inkPond')).toBe(CUES.stop);
  });

  it('원본 영상 장면은 네 곳', () => {
    expect(SCENES.filter((d) => d.tech.includes('영상')).map((d) => d.id)).toEqual(['bleedFootage', 'scroll', 'joinStroke', 'footageBig']);
  });

  it('그린 장면: 전주~후렴1(0~10), 간주1·2절 밤(11~15), 후렴2 첫 장면', () => {
    expect(SCENES.map((d, i) => (d.drawn ? i : -1)).filter((i) => i >= 0)).toEqual(SCENES.map((_, i) => i).filter((i) => i <= 23));
    expect(SCENES.slice(11, 16).every((d) => d.drawn === 'night')).toBe(true);
  });

  it('가사 타이밍을 고치면 그 줄에 붙은 장면이 따라 움직이고, 박 보정은 마디에 붙은 장면만 민다', () => {
    const moved = LYRICS.map((l, i) => (i === 8 ? { ...l, t: l.t + 0.2, ja: l.ja.map((c) => ({ ...c, t: c.t + 0.2 })) } : l));
    expect(scenesOf(moved, CUES).find((x) => x.id === 'fadingGrove')!.start).toBeCloseTo(LYRICS[8].t + 0.2);
    const s = scenesOf(LYRICS, { ...CUES, beatOffset: CUES.beatOffset + 0.08 });
    expect(s.find((x) => x.id === 'fireflies')!.start).toBeCloseTo(barTime(21.5, CUES) + 0.08);
    expect(s.find((x) => x.id === 'fadingGrove')!.start).toBe(LYRICS[8].t);
  });

  it('시각이 뒤집혀도 장면이 사라지지 않는다', () => {
    const s = scenesOf(LYRICS, { ...CUES, burst: 100 });
    s.forEach((x) => expect(x.end - x.start).toBeGreaterThan(0));
  });
});

describe('lyrics', () => {
  it('공식 가사 25줄(끝의 「하늘 위로 날리네」 반복은 아야가 안 불러서 뺌), 줄 안 덩어리와 줄 순서가 시간순', () => {
    expect(LYRICS).toHaveLength(25);
    expect(LYRICS[24].ja.map((c) => c.text).join(' ')).toBe('하늘 위로 날리네');
    LYRICS.forEach((l, i) => {
      l.ja.slice(1).forEach((c, k) => expect(c.t).toBeGreaterThan(l.ja[k].t));
      expect(l.end).toBeGreaterThan(l.ja[l.ja.length - 1].t);
      if (i) expect(l.t).toBeGreaterThan(LYRICS[i - 1].t);
    });
  });
});
