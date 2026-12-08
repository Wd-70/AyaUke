// 귀여워서 미안해 MV 렌더러 — 지금은 시안 모드: 4초 칸마다 (장면, 색 조합)을 하나씩 그린다(samples.ts).
// 방향이 정해지면 장면 표(PLAN.md)대로 장면을 그리고 시안 모드는 없앤다.
import type { MvClipContext, MvRenderer } from '../../types';
import { type Fonts, H, W, drawSample } from './samples';

export function createKawaikuteRenderer(_clip: MvClipContext, fonts: Fonts): MvRenderer {
  return {
    render(ctx, frame) {
      const cw = ctx.canvas.width;
      const ch = ctx.canvas.height;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(cw / W, ch / H);
      drawSample(ctx, frame.t ?? 0, fonts, frame.footage);
      ctx.restore();
    },
  };
}
