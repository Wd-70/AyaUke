import { describe, expect, it } from 'vitest';
import { BAR, CUES, CUE_LIST, DURATION, LYRICS, SCENES, barAt, barTime, scenesOf } from './timeline';

describe('cues', () => {
  it('cues.json 항목과 편집기 목록이 일치', () => {
    expect(CUE_LIST.map((c) => c.id).sort()).toEqual(Object.keys(CUES).sort());
  });

  it('구간이 들어오는 당김음은 마디 첫 박보다 8분음표(약 0.25초) 앞', () => {
    for (const id of ['bandIn', 'chorus1', 'chorus2', 'chorus3'] as const) {
      const lead = Math.round(barAt(CUES[id], CUES)) - barAt(CUES[id], CUES);
      expect(lead * BAR).toBeGreaterThan(0.1);
      expect(lead * BAR).toBeLessThan(0.5);
    }
  });
});

describe('scenesOf', () => {
  it('PLAN.md 표와 같은 41장면, 빈틈없이 이어진다', () => {
    const s = scenesOf(LYRICS, CUES);
    expect(s).toHaveLength(41);
    expect(new Set(SCENES.map((d) => d.id)).size).toBe(41);
    s.slice(1).forEach((x, i) => {
      expect(x.start).toBe(s[i].end);
      expect(x.start).toBeGreaterThan(s[i].start);
    });
    expect(s[s.length - 1].end).toBeGreaterThan(DURATION);
  });

  it('가사에 붙은 장면은 그 말이 시작하는 시각에, 마디에 붙은 장면은 마디 경계에서 시작한다', () => {
    const s = scenesOf(LYRICS, CUES);
    expect(s.find((x) => x.id === 'seaCloth')!.start).toBe(LYRICS[2].t);
    expect(s.find((x) => x.id === 'iCall')!.start).toBe(LYRICS[38].t); // 私が風を — 뒤집히는 순간
    expect(barAt(s.find((x) => x.id === 'train')!.start, CUES)).toBeCloseTo(46);
    expect(barAt(s.find((x) => x.id === 'wisteria')!.start, CUES)).toBeCloseTo(91);
    expect(s.find((x) => x.id === 'windowEnd')!.start).toBeCloseTo(barTime(115, CUES));
    expect(s.find((x) => x.id === 'windCalls')!.start).toBe(CUES.chorus1);
  });

  it('원본 영상 장면은 네 곳', () => {
    expect(SCENES.filter((d) => d.tech.includes('영상')).map((d) => d.id)).toEqual(['heatHaze', 'train', 'puddle', 'youCall']);
  });

  it('가사 타이밍을 고치면 그 줄에 붙은 장면이 따라 움직이고, 박 보정은 마디에 붙은 장면만 민다', () => {
    const moved = LYRICS.map((l, i) => (i === 18 ? { ...l, t: l.t + 0.2, ja: l.ja.map((c) => ({ ...c, t: c.t + 0.2 })) } : l));
    expect(scenesOf(moved, CUES).find((x) => x.id === 'susuki')!.start).toBeCloseTo(LYRICS[18].t + 0.2);
    const s = scenesOf(LYRICS, { ...CUES, beatOffset: CUES.beatOffset + 0.08 });
    expect(s.find((x) => x.id === 'train')!.start).toBeCloseTo(barTime(46, CUES) + 0.08);
    expect(s.find((x) => x.id === 'susuki')!.start).toBe(LYRICS[18].t);
  });

  it('시각이 뒤집혀도 장면이 사라지지 않는다', () => {
    const s = scenesOf(LYRICS, { ...CUES, chorus3: 100 });
    s.forEach((x) => expect(x.end - x.start).toBeGreaterThan(0));
  });
});

describe('lyrics', () => {
  it('공식 가사 42줄, 줄 안 덩어리와 줄 순서가 시간순', () => {
    expect(LYRICS).toHaveLength(42);
    LYRICS.forEach((l, i) => {
      l.ja.slice(1).forEach((c, k) => expect(c.t).toBeGreaterThan(l.ja[k].t));
      expect(l.end).toBeGreaterThan(l.ja[l.ja.length - 1].t);
      if (i) expect(l.t).toBeGreaterThan(LYRICS[i - 1].t);
      expect(l.ko).toBeTruthy();
    });
  });

  it('후렴 첫 줄은 구간 당김음 근처', () => {
    expect(Math.abs(LYRICS[10].t - CUES.chorus1)).toBeLessThan(0.3);
    expect(Math.abs(LYRICS[26].t - CUES.chorus2)).toBeLessThan(0.3);
    expect(Math.abs(LYRICS[34].t - CUES.chorus3)).toBeLessThan(0.3);
  });
});
