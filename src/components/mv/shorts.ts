// 쇼츠(세로 9:16) 합성 — 16:9로 그린 MV 한 장을 장면마다 정한 카메라로 잘라 세로 판에 놓고,
// 위아래 빈 곳은 같은 그림을 크게 흐려 채운다(판 바탕이 이어져 보이게). 제목·자막은 세로 판에 따로 그린다.
// 작품 렌더러는 그대로 두고 shorts.camera·overlay만 더하면 된다(Santa Tell Me는 장면을 세로로 직접 다시 짰다 — kit.setFrame).
// 세로 판 좌표: 720×1280. 쇼츠 UI가 덮는 곳 — 위 ~130(버튼 줄), 아래 ~1000부터(제목·설명), 오른쪽 ~640부터(좋아요 등).
import { chunksShown, clamp } from './engine';
import type { MvLyricLine, MvShortsCam } from './types';

type Ctx = CanvasRenderingContext2D;

export const SW = 720;
export const SH = 1280;
/** 16:9 판 크기(작품 공통) */
const LW = 1280;
const LH = 720;
/** 카메라가 비추는 점이 놓이는 세로 판 높이 */
export const CAM_Y = 560;
/** 자막 기준선(주 언어 마지막 줄) — 그 아래 번역 */
export const CAP_Y = 878;

/** 카메라 기본값 — 판 가운데를 폭 960만큼(위아래 띠가 생긴다) */
export const CAM_DEFAULT: MvShortsCam = { x: 640, y: 360, zoom: 0.75 };

let band: HTMLCanvasElement | null = null;

/**
 * off(16:9로 그린 한 장)를 cam대로 세로 판 main에 놓는다. main의 변환은 세로 판 좌표(720×1280)로 맞춰 둔 상태로 부른다.
 * zoom: 16:9 판 1px이 세로 판 몇 px인가(0.5625 = 폭 전체, 1.78 = 높이 전체가 세로 판을 덮음).
 */
export function composeShort(main: Ctx, off: HTMLCanvasElement, cam: MvShortsCam) {
  const z = Math.max(SW / LW, cam.zoom);
  // 폭이 판 밖으로 넘치지 않게
  const half = SW / 2 / z;
  const x = clamp(cam.x, half, LW - half);
  const sx = off.width / LW;
  // 1) 바탕 — 같은 그림을 세로 판을 덮도록 크게, 흐리게
  const zc = SH / LH;
  const halfC = SW / 2 / zc;
  const xc = clamp(x, halfC, LW - halfC);
  main.save();
  main.filter = 'blur(26px) saturate(1.1)';
  main.drawImage(off, (xc - halfC) * sx, 0, 2 * halfC * sx, LH * sx, -40, -40, SW + 80, SH + 80);
  main.filter = 'none';
  main.fillStyle = 'rgba(0,0,0,0.12)';
  main.fillRect(0, 0, SW, SH);
  main.restore();
  // 2) 그림 — 위아래 가장자리를 부드럽게 녹인다
  const top = CAM_Y - cam.y * z;
  const h = LH * z;
  if (z >= zc - 1e-3 && top <= 0 && top + h >= SH) {
    main.drawImage(off, (x - half) * sx, 0, 2 * half * sx, LH * sx, 0, top, SW, h);
    return;
  }
  const k = main.getTransform().a;
  const bw = Math.round(SW * k);
  const bh = Math.round(SH * k);
  if (!band || band.width !== bw || band.height !== bh) {
    band = document.createElement('canvas');
    band.width = bw;
    band.height = bh;
  }
  const b = band.getContext('2d')!;
  b.setTransform(k, 0, 0, k, 0, 0);
  b.globalCompositeOperation = 'source-over';
  b.clearRect(0, 0, SW, SH);
  b.drawImage(off, (x - half) * sx, 0, 2 * half * sx, LH * sx, 0, top, SW, h);
  const feather = Math.min(70, h * 0.12);
  const g = b.createLinearGradient(0, top, 0, top + h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(feather / h, 'rgba(0,0,0,1)');
  g.addColorStop(1 - feather / h, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  b.globalCompositeOperation = 'destination-in';
  b.fillStyle = g;
  b.fillRect(0, top, SW, h);
  b.globalCompositeOperation = 'source-over';
  main.save();
  main.setTransform(1, 0, 0, 1, 0, 0);
  main.drawImage(band, 0, 0);
  main.restore();
}

/** 장면 id → 카메라(장면 안 진행 k 0→1로 움직일 수 있다). 없는 장면은 기본값 */
export type CamTable = Record<string, MvShortsCam | ((k: number, t: number) => MvShortsCam)>;
export function camAt(table: CamTable, span: { id: string; start: number; end: number } | undefined, t: number, def = CAM_DEFAULT): MvShortsCam {
  if (!span) return def;
  const e = table[span.id];
  if (!e) return def;
  if (typeof e === 'function') return e(clamp((t - span.start) / Math.max(0.01, span.end - span.start)), t);
  return e;
}

export interface ShortsTextStyle {
  /** 주 언어(일본어·영어·한국어 곡이면 한국어) 글꼴 */
  font: string;
  weight?: number;
  size?: number;
  /** 번역 줄 글꼴(없으면 번역을 그리지 않음) */
  koFont?: string;
  color: string;
  halo: string;
  /** 주 언어 줄을 그리지 않고 번역만(장면이 가사를 직접 크게 그릴 때) */
  koOnly?: boolean;
  /** 덩어리 사이를 띄운다(한국어 가사 — 덩어리가 낱말 단위로 끊겨 있다) */
  spaced?: boolean;
}

/**
 * 세로 판 자막 — 덩어리가 부르는 대로 하나씩 놓이고(본편과 같은 시각), 폭이 넘치면 두 줄까지 접는다.
 * 덩어리 안에 띄어쓰기가 있으면 낱말 단위로 접는다. 번역은 쉼표에서 접는다.
 */
export function shortsCaption(c: Ctx, t: number, line: MvLyricLine, st: ShortsTextStyle) {
  const out = clamp((line.end + 0.3 - t) / 0.3);
  const MAXW = 590;
  const shown = chunksShown(line, t);
  c.save();
  c.lineJoin = 'round';
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  if (!st.koOnly) {
    const toks: { text: string; i: number }[] = [];
    line.ja.forEach((j, i) => {
      const text = st.spaced && i < line.ja.length - 1 && !/s$/.test(j.text) ? `${j.text} ` : j.text;
      const parts = text.replace(/　/g, ' ').split(/(?<= )/);
      for (const p of parts) if (p) toks.push({ text: p, i });
    });
    let size = st.size ?? 42;
    let rows: (typeof toks)[] = [];
    for (; size > 26; size -= 2) {
      c.font = `${st.weight ?? 700} ${size}px ${st.font}`;
      rows = [[]];
      let w = 0;
      for (const tk of toks) {
        const tw = c.measureText(tk.text).width;
        if (rows[rows.length - 1].length && w + tw > MAXW) {
          rows.push([tk]);
          w = tw;
        } else {
          rows[rows.length - 1].push(tk);
          w += tw;
        }
      }
      if (rows.length <= 2) break;
    }
    c.font = `${st.weight ?? 700} ${size}px ${st.font}`;
    // 두 줄이면 두 줄 폭이 고르게(첫 줄만 꽉 채우고 둘째 줄에 낱말 하나가 남지 않게)
    if (rows.length === 2) {
      const all = [...rows[0], ...rows[1]];
      const wOf = (r: typeof toks) => c.measureText(r.map((k) => k.text).join('').trimEnd()).width;
      let best = rows;
      let bestW = Infinity;
      for (let cut = 1; cut < all.length; cut++) {
        const r0 = all.slice(0, cut);
        const r1 = all.slice(cut);
        const m = Math.max(wOf(r0), wOf(r1));
        if (m <= MAXW && m < bestW) {
          bestW = m;
          best = [r0, r1];
        }
      }
      rows = best;
    }
    rows.forEach((row, r) => {
      const y0 = CAP_Y - (rows.length - 1 - r) * size * 1.22;
      const txt = row.map((k) => k.text);
      txt[txt.length - 1] = txt[txt.length - 1].trimEnd();
      let x = SW / 2 - c.measureText(txt.join('')).width / 2;
      row.forEach((tk, n) => {
        const w = c.measureText(txt[n]).width;
        if (tk.i < shown) {
          const k = clamp((t - line.ja[tk.i].t) / 0.12);
          c.globalAlpha = out * k;
          const y = y0 + (1 - k) * 8;
          c.lineWidth = Math.max(6, size * 0.2);
          c.strokeStyle = st.halo;
          c.strokeText(txt[n], x, y);
          c.fillStyle = st.color;
          c.fillText(txt[n], x, y);
        }
        x += w;
      });
    });
  }
  if (line.ko && st.koFont) {
    c.globalAlpha = out * clamp((t - line.t) * 6);
    c.textAlign = 'center';
    c.font = `700 25px ${st.koFont}`;
    let parts = [line.ko];
    if (c.measureText(line.ko).width > MAXW + 30) {
      const cut = line.ko.indexOf(', ');
      if (cut > 0) parts = [line.ko.slice(0, cut + 1), line.ko.slice(cut + 2)];
      else {
        const mid = line.ko.lastIndexOf(' ', Math.floor(line.ko.length / 2) + 4);
        if (mid > 0) parts = [line.ko.slice(0, mid), line.ko.slice(mid + 1)];
      }
    }
    const y0 = st.koOnly ? CAP_Y : CAP_Y + 56;
    parts.forEach((p, i) => {
      c.lineWidth = 7;
      c.strokeStyle = st.halo;
      c.strokeText(p, SW / 2, y0 + i * 33);
      c.fillStyle = st.color;
      c.fillText(p, SW / 2, y0 + i * 33);
    });
  }
  c.restore();
}

/** 세로 판 위쪽 제목(고정) — 곡 제목 + 「원곡자 · AYA UKE LIVE COVER」 */
export function shortsTitle(
  c: Ctx,
  o: { title: string; font: string; size?: number; sub: string; subFont: string; color: string; halo?: string; glow?: string },
) {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `${o.size ?? 54}px ${o.font}`;
  const w = c.measureText(o.title).width;
  const size = w > 600 ? ((o.size ?? 54) * 600) / w : o.size ?? 54;
  c.font = `${size}px ${o.font}`;
  if (o.glow) {
    c.shadowColor = o.glow;
    c.shadowBlur = 22;
  }
  if (o.halo) {
    c.lineJoin = 'round';
    c.lineWidth = 8;
    c.strokeStyle = o.halo;
    c.strokeText(o.title, SW / 2, 164);
  }
  c.fillStyle = o.color;
  c.fillText(o.title, SW / 2, 164);
  c.shadowBlur = 0;
  c.font = `700 15px ${o.subFont}`;
  (c as Ctx & { letterSpacing: string }).letterSpacing = '3px';
  if (o.halo) {
    c.lineWidth = 5;
    c.strokeText(o.sub, SW / 2, 214);
  }
  c.globalAlpha = 0.9;
  c.fillText(o.sub, SW / 2, 214);
  c.restore();
}
