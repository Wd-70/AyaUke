import { describe, expect, it } from 'vitest';
import { BAR, BEAT_PHASE, DURATION, LYRICS, SCENES, scenesOf } from './timeline';

describe('lyrics', () => {
  it('공식 가사 35줄, 덩어리 시각이 앞에서 뒤로 늘어난다', () => {
    // 26 「Oh, baby」 · 27 「If he won't be, if he won't be here」 — DB에서 빠졌던 줄(2026-12-17 탭 검수 때 확인)
    expect(LYRICS).toHaveLength(35);
    const ts = LYRICS.flatMap((l) => l.ja.map((c) => c.t));
    ts.slice(1).forEach((t, i) => expect(t).toBeGreaterThanOrEqual(ts[i]));
    expect(ts[ts.length - 1]).toBeLessThan(DURATION);
  });
});

describe('scenesOf', () => {
  it('PLAN.md 장면 표 40컷이 빈틈없이 순서대로 이어진다', () => {
    const s = scenesOf();
    expect(s).toHaveLength(40);
    expect(SCENES).toHaveLength(40);
    expect(s[0].start).toBe(0);
    s.slice(1).forEach((x, i) => {
      expect(x.start, `${s[i].id} → ${x.id}`).toBeGreaterThan(s[i].start + 0.5);
      expect(x.start).toBe(s[i].end);
    });
    expect(s[s.length - 1].end).toBe(DURATION);
  });

  it('한 마디(2.5초)에 컷이 두 번 바뀌지 않는다(광과민)', () => {
    const bar = (t: number) => Math.floor((t - BEAT_PHASE) / BAR);
    const s = scenesOf().slice(1);
    s.slice(1).forEach((x, i) => expect(bar(x.start), `${s[i].id} → ${x.id}`).not.toBe(bar(s[i].start)));
  });
});
