// 후렴 1 (장면 8~15) — 처음으로 색이 터진다. 한낮 하늘 파랑 + 흰색, 금색은 아야 옷에만.
import { clamp, easeOutCubic, smooth } from '../../engine';
import { aya } from './figure';
import { backdrop, windStreaks } from './fx';
import { COL, type Ctx, H, type Kit, type SceneFn, W } from './kit';
import type { Pose } from '../odo/pose';

/** 바람을 맞으며 서서 고개를 든 자세 — 팔은 몸에서 살짝 떨어져 바람을 받는다 */
const FACE_WIND: Pose = {
  lean: -0.05,
  air: 0,
  la: [-0.2, -0.1],
  ra: [0.3, 0.5],
  ll: [-0.08, -0.05],
  rl: [0.09, 0.06],
  head: -0.28,
  fold: 0,
};

export function scenes2(kit: Kit): Record<string, SceneFn> {
  return {
    /** 8 「風が私を呼んでいる」 — 파란 하늘을 올려다보는 구도, 바람에 머리카락·스카프·치마가 한쪽으로 */
    windCalls(c: Ctx, f) {
      const { t, age } = f;
      const e = kit.env('rms', t);
      // 하늘은 바람 쪽(오른쪽)으로 천천히 흐르고, 카메라는 아주 조금씩 다가간다(멈추지 않게)
      backdrop(c, 'skyNoon', COL.sky, 1.14 + (0.02 * age) / 4, -0.9 + age * 0.06, -0.3);
      const gust = 0.72 + 0.28 * Math.sin(t * 1.7) * Math.sin(t * 0.6 + 1);
      windStreaks(c, t, { count: 16, dir: 1, speed: 520 + 380 * e, color: '#ffffff', alpha: 0.5, y0: 40, y1: 560, seed: 8, len: 300 });
      // 언덕 마루 — 아래에서 올려다본 낮은 지평선(종이처럼 흰 크림, 바람에 풀끝이 눕는다)
      const crest = (x: number) => 618 - 40 * Math.exp(-(((x - 430) / 420) ** 2)) + 4 * Math.sin(x * 0.03);
      c.fillStyle = COL.paper;
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 16) c.lineTo(x, crest(x));
      c.lineTo(W, H);
      c.closePath();
      c.fill();
      c.strokeStyle = COL.reedDeep;
      c.lineWidth = 1.6;
      c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = (i / 90) * W + ((i * 37) % 11);
        const y = crest(x) + 2;
        const lean = 10 + 8 * gust + 4 * Math.sin(t * 6 + i);
        c.moveTo(x, y);
        c.quadraticCurveTo(x + lean * 0.4, y - 9, x + lean, y - 14 - (i % 3) * 3);
      }
      c.stroke();
      // 지난 장면의 쪽빛 지그재그 선 — 펴지며 바람에 실려 오른쪽으로 날아간다(처음 1초)
      const fly = clamp(age / 1.0);
      if (fly < 1) {
        const straighten = easeOutCubic(fly);
        c.save();
        c.strokeStyle = COL.ink;
        c.lineWidth = 3;
        c.lineJoin = 'round';
        c.globalAlpha = 0.9 * (1 - smooth(fly));
        c.beginPath();
        for (let i = 0; i <= 12; i++) {
          const x = 140 + i * 42 + straighten * 900;
          const y = 430 + (i % 2 ? -18 : 18) * (1 - straighten);
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.stroke();
        c.restore();
      }
      // 아야 — 언덕 마루에 선 전신, 화면 왼쪽. 머리카락이 빈 하늘(오른쪽)로 흐른다
      // 바람이 셀 때 몸이 살짝 밀렸다 돌아온다(멈춰 서 있지 않게)
      const pose = { ...FACE_WIND, lean: FACE_WIND.lean + 0.035 * (gust - 0.72), head: FACE_WIND.head + 0.05 * Math.sin(t * 0.9) };
      aya(c, 430, crest(430) + 8, 500, pose, { t, wind: gust });
      windStreaks(c, t + 3, { count: 6, dir: 1, speed: 760, color: '#ffffff', alpha: 0.65, y0: 160, y1: 600, seed: 41, len: 380, width: 3 });
    },
  };
}
