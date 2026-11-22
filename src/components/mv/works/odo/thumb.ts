// 踊 MV 썸네일 — MV 속 공연장(트러스·스포트라이트·응원봉 객석) 무대 위에 원본 방송의 라이브2D 아야,
// 왼쪽엔 MV를 여닫는 분홍 네온 「踊」. 라이브2D는 scripts/mv/thumb.mjs가 원본 프레임에서 배경을 지워 넘긴다.
import { hash, setFont } from '../../engine';
import { rgba } from '../../paint';
import { BG, type Ctx, H, NEON, PARTY, W, cone, glow } from './kit';
import { AYA_LIT, POSE, fan, figure } from './pose';
import type { SceneFonts } from './scene';

/** 라이브2D 원본 프레임(1920×1080, 배경 투명)에서 얼굴 가운데 */
const FACE = { x: 1000, y: 470 };

export interface ThumbLayout {
  /** 라이브2D 배율(원본 프레임 기준)과 얼굴이 놓일 자리(화면 좌표) */
  scale: number;
  faceX: number;
  faceY: number;
}

const DEFAULT: ThumbLayout = { scale: 0.8, faceX: 935, faceY: 330 };

function layer(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d')!] as const;
}

export function drawThumb(c: Ctx, fonts: SceneFonts, portrait: CanvasImageSource | null, lay: ThumbLayout = DEFAULT) {
  const px = c.getTransform().a; // 논리 1px당 실제 픽셀
  c.fillStyle = BG;
  c.fillRect(0, 0, W, H);

  // ── 무대: 안개빛 + 트러스 + 스포트라이트 ──
  glow(c, 820, 230, 900, NEON.violet, 0.42, 300);
  glow(c, 260, 360, 520, NEON.pink, 0.22, 360);
  c.strokeStyle = 'rgba(246,244,255,0.2)';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-10, 40);
  c.lineTo(W + 10, 40);
  c.moveTo(-10, 60);
  c.lineTo(W + 10, 60);
  for (let x = -10; x < W + 10; x += 40) {
    c.moveTo(x, 40);
    c.lineTo(x + 20, 60);
    c.lineTo(x + 40, 40);
  }
  c.stroke();
  const beams: [number, number, string][] = [
    [80, -120, NEON.violet],
    [330, 760, NEON.violet],
    [520, 200, NEON.cyan],
    [740, 1100, NEON.pink],
    [960, 640, NEON.cyan],
    [1180, 860, NEON.violet],
  ];
  beams.forEach(([x, tx, col]) => {
    c.fillStyle = '#15121f';
    c.fillRect(x - 15, 60, 30, 26);
    cone(c, x, 86, tx, 760, 150, col, 0.62, 10);
    glow(c, x, 88, 44, NEON.white, 0.95);
  });

  // ── 라이브2D 아야: 뒤쪽 빛 테두리 → 본체 → 조명 물들이기 ──
  if (portrait) {
    const iw = 1920;
    const ih = 1080;
    const s = lay.scale;
    const dx = lay.faceX - FACE.x * s;
    const dy = Math.min(0, lay.faceY - FACE.y * s);
    const w = iw * s;
    const h = ih * s;
    // 실제 픽셀 크기의 보조 캔버스(흐림 반경이 해상도를 따라가게)
    const LW = Math.ceil(W * px);
    const LH = Math.ceil(H * px);
    const place = (g: CanvasRenderingContext2D) => g.drawImage(portrait, dx * px, dy * px, w * px, h * px);

    // 실루엣을 빛 색으로 — 왼쪽은 분홍, 오른쪽은 하늘색 역광
    const [rimCv, rim] = layer(LW, LH);
    place(rim);
    rim.globalCompositeOperation = 'source-in';
    const rg = rim.createLinearGradient(dx * px, 0, (dx + w) * px, 0);
    rg.addColorStop(0.25, NEON.pink);
    rg.addColorStop(0.5, NEON.violet);
    rg.addColorStop(0.72, NEON.cyan);
    rim.fillStyle = rg;
    rim.fillRect(0, 0, LW, LH);

    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'lighter';
    c.filter = `blur(${Math.round(26 * px)}px)`;
    c.globalAlpha = 0.9;
    c.drawImage(rimCv, 0, 0);
    c.filter = `blur(${Math.round(6 * px)}px)`;
    c.globalAlpha = 0.85;
    c.drawImage(rimCv, 0, 0);
    c.restore();

    // 본체
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    place(c);
    c.restore();

    // 조명이 옷·머리에 물듦: 위에서 오는 보라, 가장자리 분홍/하늘색 — 얼굴 가운데는 거의 그대로
    const [washCv, wash] = layer(LW, LH);
    const fx = lay.faceX * px;
    const fy = lay.faceY * px;
    const wg = wash.createRadialGradient(fx, fy, 120 * px, fx, fy + 80 * px, 560 * px);
    wg.addColorStop(0, rgba(NEON.violet, 0));
    wg.addColorStop(0.55, rgba(NEON.violet, 0.35));
    wg.addColorStop(1, rgba('#2a1150', 0.85));
    wash.fillStyle = wg;
    wash.fillRect(0, 0, LW, LH);
    wash.globalCompositeOperation = 'destination-in';
    place(wash);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'multiply';
    c.drawImage(washCv, 0, 0);
    c.restore();
  }

  // ── 앞쪽 객석: 응원봉을 든 뒷모습 ──
  const rows: { y: number; s: number; n: number; off: number }[] = [
    { y: 640, s: 1.1, n: 12, off: 0 },
    { y: 745, s: 1.55, n: 9, off: 55 },
  ];
  rows.forEach((r, ri) => {
    for (let q = 0; q < r.n; q++) {
      const x = W / 2 + (q - (r.n - 1) / 2) * 112 * r.s + r.off + (hash(q * 13 + ri) - 0.5) * 20;
      const raise = hash(q * 5 + ri * 17) < 0.7 ? 0.85 + hash(q) * 0.15 : 0.15;
      const col = PARTY[(q + ri * 2) % 4];
      fan(c, x, r.y, r.s, {
        color: '#06050a',
        rim: rgba(NEON.violet, 0.55),
        raise,
        sway: (hash(q * 3 + ri) - 0.5) * 1.4,
        light: raise > 0.5 ? col : null,
        kind: Math.floor(hash(q * 7 + ri * 3) * 4),
      });
    }
  });

  // ── 가장자리 어둡게 ──
  const vg = c.createRadialGradient(W * 0.55, H * 0.45, H * 0.35, W * 0.55, H * 0.45, W * 0.75);
  vg.addColorStop(0, 'rgba(5,4,8,0)');
  vg.addColorStop(1, 'rgba(5,4,8,0.7)');
  c.fillStyle = vg;
  c.fillRect(0, 0, W, H);

  // ── MV 속 아야(코드로 그린 캐릭터) — 분홍 핀 조명 아래에서 춤 ──
  const fx0 = 566;
  const fg = 598;
  cone(c, fx0 + 40, -20, fx0, fg, 70, NEON.pink, 0.8, 6);
  glow(c, fx0, fg, 90, NEON.pink, 0.7, 20);
  figure(c, fx0, fg, 172, POSE.disco, { skin: 'aya', color: NEON.white, lit: AYA_LIT, rim: NEON.pink, rimBlur: 16, swing: 0.6 });

  // ── 글자: 「踊」 네온 간판 + 곡·커버·MV 표시 ──
  const tx = 262;
  const ty = 292;
  glow(c, tx, ty, 300, NEON.pink, 0.38, 260);
  setFont(c, 300, fonts.display, 400);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.save();
  c.shadowColor = NEON.pink;
  for (const [blur, a] of [[60, 0.9], [26, 1], [8, 1]] as const) {
    c.shadowBlur = blur * px;
    c.globalAlpha = a;
    c.fillStyle = NEON.pink;
    c.fillText('踊', tx, ty);
  }
  c.shadowBlur = 0;
  c.globalAlpha = 1;
  // 관 속 흰 심지 — 글자를 조금 줄여 가운데에만
  const core = c.createLinearGradient(0, ty - 150, 0, ty + 150);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(1, '#ffd9ea');
  c.fillStyle = core;
  c.globalAlpha = 0.92;
  c.lineJoin = 'round';
  c.strokeStyle = NEON.pink;
  c.lineWidth = 10;
  c.strokeText('踊', tx, ty);
  c.fillText('踊', tx, ty);
  c.restore();

  setFont(c, 50, fonts.display, 400);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  c.shadowColor = rgba(NEON.pink, 0.9);
  c.shadowBlur = 18 * px;
  c.fillText('Ado', tx, 492);
  c.shadowBlur = 0;

  // 꼬리표
  setFont(c, 25, fonts.display, 400);
  const tag = 'AyaUke CLIP MV';
  const tw = c.measureText(tag).width + 40;
  c.save();
  c.translate(tx - tw / 2, 532);
  c.fillStyle = NEON.yellow;
  c.shadowColor = rgba(NEON.yellow, 0.6);
  c.shadowBlur = 16 * px;
  c.beginPath();
  c.roundRect(0, 0, tw, 44, 8);
  c.fill();
  c.shadowBlur = 0;
  c.fillStyle = '#0b0910';
  c.textAlign = 'left';
  c.fillText(tag, 20, 23);
  c.restore();
}
