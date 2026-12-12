import { clamp, lerp, TAU } from '../../engine';
import {
  berry, cream, fade, gold, grad, heart, mint, paint, peach, pink, place, plum, pop, sparkle,
  step, white, type Fonts, type Ink, type Shot,
} from './kit';

interface TypeStyle {
  face?: keyof Fonts;
  ink?: Ink;
  edge?: string;
  shadow?: string;
  angle?: number;
  sy?: number;
  sx?: number;
  depth?: number;
}
export function lettering(f: Shot, text: string, x: number, y: number, size: number, width: number, o: TypeStyle = {}) {
  const { c, fonts } = f;
  c.save();
  c.font = size + 'px ' + fonts[o.face ?? 'type'];
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const box = c.measureText(text);
  const mid = (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  c.translate(x, y);
  c.rotate(o.angle ?? 0);
  c.scale(Math.min(1, width / Math.max(1, box.width)) * (o.sx ?? 1), o.sy ?? 1);
  const stroke = (ink: string, w: number, dy = 0) => {
    c.strokeStyle = ink;
    c.lineWidth = w;
    c.strokeText(text, 0, mid + dy);
  };
  if (o.shadow) {
    const dy = o.depth ?? size * 0.067;
    stroke(o.shadow, size * (o.edge ? 0.14 : 0.045), dy);
    c.fillStyle = o.shadow;
    c.fillText(text, 0, mid + dy);
  }
  if (o.edge) stroke(o.edge, size * 0.124);
  c.fillStyle = o.ink ?? plum;
  c.fillText(text, 0, mid);
  c.restore();
}

interface LyricStyle extends TypeStyle {
  /** 가로 한 줄, 또는 행마다 덩어리 수. 첫 덩어리 번호는 0. */
  rows?: number[];
  from?: number;
  to?: number;
  active?: string;
  pending?: string;
  leading?: number;
  left?: boolean;
  mark?: boolean;
}

/** 앞줄과 다음 줄이 잠시 겹치는 곳은 새 줄을 우선한다. 원문 공백·인용부호도 그대로 잰다. */
export function words(f: Shot, x: number, y: number, size: number, width: number, o: LyricStyle = {}) {
  const { c, line, t, fonts } = f;
  if (!line) return;
  const first = o.from ?? 0, end = o.to ?? line.ja.length;
  const rows = o.rows ?? [end - first];
  const gap = o.leading ?? size * 1.18;
  const current = line.ja.reduce((j, ch, i) => ch.t <= t ? i : j, -1);
  const alpha = step(-0.06, 0.05, t - line.t) * (1 - step(line.end, line.end + 0.26, t));
  if (alpha <= 0) return;
  place(c, x, y, o.angle ?? 0, o.sx ?? 1, o.sy ?? 1);
  c.globalAlpha *= alpha;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.font = size + 'px ' + fonts[o.face ?? 'type'];
  const box = c.measureText('아야');
  const dy = (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  let start = first;
  rows.forEach((n, row) => {
    const parts = line.ja.slice(start, Math.min(end, start + n));
    if (!parts.length) return;
    const widths = parts.map((ch, j) => c.measureText(j === parts.length - 1 ? ch.text.trimEnd() : ch.text).width);
    const w = widths.reduce((a, b) => a + b, 0);
    const scale = Math.min(1, width / Math.max(1, w));
    let cursor = o.left ? 0 : -w / 2;
    place(c, 0, (row - (rows.length - 1) / 2) * gap, 0, scale, 1);
    parts.forEach((ch, j) => {
      const i = start + j;
      const active = current === i;
      const age = t - ch.t;
      const bounce = active ? Math.sin(Math.PI * clamp(age / 0.28)) : 0;
      const by = dy - bounce * size * 0.075;
      const ink = active ? o.active ?? berry : i > current ? o.pending ?? o.ink ?? plum : o.ink ?? plum;
      fade(c, i > current && !o.pending ? 0.66 : 1);
      if (o.shadow) {
        c.fillStyle = o.shadow;
        c.fillText(ch.text, cursor + 1, by + (o.depth ?? 4));
      }
      if (o.edge) {
        c.strokeStyle = o.edge;
        c.lineWidth = size * 0.13;
        c.strokeText(ch.text, cursor, by);
      }
      c.fillStyle = ink;
      c.fillText(ch.text, cursor, by);
      if (active && o.mark) {
        const r = size * 0.068;
        const len = c.measureText(ch.text.trimEnd()).width;
        const yy = by + size * 0.23;
        c.beginPath();
        c.moveTo(cursor + r, yy);
        c.quadraticCurveTo(cursor + len * 0.35, yy + r, cursor + len * step(-0.24, 0.26, age), yy - 1);
        paint(c, undefined, ink, 2.3);
        heart(c, cursor + len * step(-0.24, 0.26, age), yy - 1, r + 1.6, ink);
      }
      c.restore();
      cursor += widths[j];
    });
    start += n;
    c.restore();
  });
  c.restore();
}

export const darkType = { ink: cream, active: '#ffdf94', pending: '#f1bbcb', shadow: '#34193770' };
export const book = { face: 'book', mark: true } as const;

/** 첫 킥에 종이에 찍히는 표제. 밑줄이 내려앉는 위치는 매달린 아야와 공유한다. */
export function wordmark(f: Shot, swing: number) {
  const { c, age, pulse } = f;
  const k = pop(age + 0.1, 0.32);
  place(c, 640, 290, -0.074 + age * 0.022, k);
  const ink = grad(c, 0, -94, 0, 82, '#ff8b94', '#ed4869', '#c02a55');
  const title = (dy: number, color: Ink, edge?: string) => lettering(f, 'HoneyHeart', -48, dy, 183, 957, { face: 'display', ink: color, edge });
  title(17, plum, plum);
  title(9, peach, '#ffe39e');
  title(0, ink, white);
  place(c, 491, -25, 0.27 + swing * 0.22, 1 + 0.075 * pulse);
  heart(c, 0, 6, 62, plum, plum, 9);
  heart(c, 0, 0, 62, mint, white, 10);
  heart(c, 0, -1, 39, cream, plum, 4.5);
  c.restore();
  sparkle(c, -510, -87, 18 + pulse * 17, gold, 0.2);
  sparkle(c, 423, -106, 17 + 8 * Math.sin(TAU * age), pink, -0.22);
  c.restore();
  fade(c, step(0.08, 0.28, age));
  lettering(f, '허니즈  ·  아야 AyaUke cover', 640, lerp(153, 134, k), 32, 480, { ink: plum, angle: -0.056 });
  c.restore();
}
