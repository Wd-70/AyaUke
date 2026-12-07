import { describe, expect, it } from 'vitest';
import { joints } from '../odo/pose';
import { sleeveDanceAt } from './figure';

// 춤 도중 무릎이 순간적으로 반대로 꺾이지 않는지(2026-12-07 사용자) — 한 바퀴(네 동작 × 두 박)를 촘촘히 훑는다
describe('sleeveDanceAt knees', () => {
  const side = (h: number[], k: number[], f: number[]) => (k[0] - h[0]) * (f[1] - h[1]) - (k[1] - h[1]) * (f[0] - h[0]);

  it('keeps each knee bending outward and moving smoothly', () => {
    let prev: ReturnType<typeof joints> | null = null;
    for (let pos = 0; pos <= 8; pos += 0.01) {
      const j = joints(sleeveDanceAt(pos), true);
      // 왼다리는 무릎이 엉덩이→발 선의 왼쪽(바깥, 외적 음수), 오른다리는 오른쪽(양수)
      expect(side(j.lhip, j.lk, j.lf)).toBeLessThan(0);
      expect(side(j.rhip, j.rk, j.rf)).toBeGreaterThan(0);
      if (prev) {
        // 0.01박은 약 0.01초(박 약 0.97초) — 60fps 한 장보다 촘촘하니 무릎이 키의 1%도 튀면 안 된다
        expect(Math.hypot(j.lk[0] - prev.lk[0], j.lk[1] - prev.lk[1])).toBeLessThan(0.01);
        expect(Math.hypot(j.rk[0] - prev.rk[0], j.rk[1] - prev.rk[1])).toBeLessThan(0.01);
      }
      prev = j;
    }
  });
});
