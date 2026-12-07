// 만개화 MV 썸네일 — 분홍 기운의 한지 위, 오른쪽 가장자리로 늘어진 만개한 매화 가지 옆에 먹이 번진 자리 안의 원본 방송 아야
// (MV의 「먹 번짐 속 원본 영상」 장면들과 같은 말투), 왼쪽 아래에는 두 손에 긴 흰 천을 쥐고 춤추는 MV 속 아야, 왼쪽 위에 먹으로 번진 제목.
// 2026.08.14 방송은 아바타를 얼굴이 화면을 채울 만큼 확대해서 배경을 지워 세우는 방식이 안 된다 — 千鳥·片っぽ처럼 원본 프레임을
// 그대로 받아 번짐 안에 담는다. 프레임은 scripts/mv/thumb.mjs --portrait <grab png>로 넘긴다.
import { TAU, hash, setFont } from '../../engine';
import { PINK_PLUM, WHITE_PLUM, drawPlum, flower, growPlum } from '../../branch';
import { depthPetals } from '../../depth';
import { InkBleed } from '../../ink';
import { drawChannelTag } from '../../thumb-portrait';
import { ayaWashed, cloth, clothPoint, figure, handsAt, sleeveDanceAt } from './figure';
import { COL, type Ctx, H, type Sheets, type SheetFonts, W } from './sheets';

type Pt = [number, number];

export interface ThumbLayout {
  /** 원본 프레임(1920×1080)에서 기준이 될 자리(얼굴 — 눈과 입 사이) */
  face: { x: number; y: number };
  /** 원본 프레임 배율 */
  scale: number;
  /** 번짐 가운데(화면)와 반지름(번짐 필드 칸, 1칸 ≈ 5.3px) */
  win: { x: number; y: number; r: number };
  /** 얼굴을 번짐 가운데에서 옮긴 만큼(화면) */
  faceOff: Pt;
}

/**
 * 2026.08.14 클립 186.2초(후렴 3 첫 C6, 눈을 감고 고개를 젖혀 크게 지르는 grab_02 — 2026-12-08 사용자: 눈 감고 격하게 부르는 장면).
 * 원본의 아바타 자리(x 0.33~0.81)만 쓰므로 왼쪽 채팅창·오른쪽 위 후원 알림은 번짐 안에 들어오지 않는다(그 밖은 한지 빛).
 * 얼굴(눈과 입 사이)이 원본 x 880으로 아바타 자리 왼쪽 끝(634)에 가까워 번짐 가운데보다 왼쪽에 둔다 — 그래야 번짐 왼쪽 끝까지 영상이 찬다.
 */
const DEFAULT: ThumbLayout = { face: { x: 880, y: 500 }, scale: 0.74, win: { x: 840, y: 368, r: 48 }, faceOff: [-100, 22] };

/** 바람·천이 그리는 한 순간(정지 화면) — 두 팔을 날개처럼 펼친 동작(SLEEVE_DANCE 2번)에 다다른 때 */
const T = 3.6;
const BEAT = 0.97;
const RES = 240;
/** 번짐 앞 큰 가지의 모양(곁가지가 얼굴 쪽으로 뻗지 않는 것을 골랐다) */
const THUMB_SEED = 57;
let bleed: InkBleed | null = null;
let titleInk: InkBleed | null = null;
let plums: ReturnType<typeof growPlum>[] | null = null;

function layer(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d')!] as const;
}

export function drawThumb(c: Ctx, sheets: Sheets, fonts: SheetFonts, frame: CanvasImageSource | null, lay: ThumbLayout = DEFAULT) {
  const px = c.getTransform().a;
  const LW = Math.ceil(W * px);
  const LH = Math.ceil(H * px);
  const { win } = lay;

  // ── 한지(분홍 기운) + 결 ──
  sheets.paper(c, '#f3e6e2');
  sheets.grain(c, 0.5);
  const glow = c.createRadialGradient(win.x, win.y, 60, win.x, win.y, 520);
  glow.addColorStop(0, 'rgba(246,196,210,0.55)');
  glow.addColorStop(1, 'rgba(246,196,210,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
  depthPetals(c, T, { seed: 81, count: 34, color: '#f4c0cf', heart: COL.pink, layer: 'far', w: W, h: H, wind: 40, fall: 20, near: 100, far: 9, focus: 0.35 });

  // ── 매화 가지 셋 — 화면 가장자리에서 번짐 쪽으로 뻗어 번짐 뒤로 들어간다(번짐 밖으로 보이는 구간이 길게). 번짐 뒤라 얼굴은 가리지 않는다.
  //    꽃은 곁가지에만 드문드문 — 꽃을 가지마다 빽빽이 얹으면 가지가 다 가려져 꽃만 늘어놓은 것처럼 보였다(2026-12-08 사용자).
  //    오른쪽 아래는 영상 길이 표시 자리지만 글자가 아니라 괜찮다 ──
  if (!plums)
    plums = [
      // 번짐 뒤: 위 가장자리에서 제목과 번짐 사이로 늘어진 가는 가지
      growPlum({ seed: 44, root: [700, -30], dir: Math.PI / 2 - 0.3, length: 280, width: 18, depth: 3, flowers: 0.25, flowerSize: 30, shoots: 0.4 }),
      // 번짐 앞: 오른쪽 아래에서 번짐 오른쪽 가장자리(머리카락 위)를 타고 왼쪽 위로 올라가는 큰 가지 — 얼굴(번짐 왼쪽)은 비켜 간다
      growPlum({ seed: THUMB_SEED, root: [1340, 650], dir: -Math.PI + 0.95, length: 700, width: 36, depth: 3, flowers: 0.15, flowerSize: 34, shoots: 0.4 }),
    ];
  const branch = (p: ReturnType<typeof growPlum>, pi: number, bloom = 1) => {
    drawPlum(c, p, 1, bloom, { ink: COL.ink, flowers: PINK_PLUM, budFlowers: WHITE_PLUM, bloomSoft: 0.06 });
    // 곁가지(줄기 말고)를 따라 약 40px마다 셋에 하나꼴로 꽃을 더함 — 가지 먹선이 꽃 사이로 이어져 보이게
    p.twigs.forEach((tw, ti) => {
      if (tw.trunk) return;
      for (let i = 1; i < tw.pts.length; i++) {
        const a = tw.pts[i - 1];
        const b = tw.pts[i];
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let s = 10; s < d; s += 40) {
          const k = pi * 7919 + ti * 131 + i * 17 + s;
          if (hash(k * 1.9) > 0.28) continue;
          const side = hash(k) > 0.5 ? 1 : -1;
          const x = a[0] + ((b[0] - a[0]) * s) / d + side * 7 * hash(k * 1.3);
          const y = a[1] + ((b[1] - a[1]) * s) / d - 5 * hash(k * 2.1);
          // 얼굴 둘레에는 얹지 않는다(가지 먹선만 지나감)
          if (Math.hypot(x - (win.x + lay.faceOff[0]), y - (win.y + lay.faceOff[1])) < 240) continue;
          flower(c, hash(k * 9.9) < 0.24 ? WHITE_PLUM : PINK_PLUM, x, y, 20 + 10 * hash(k * 3.7), 0.75 + 0.25 * hash(k * 4.4), hash(k * 5.1) * TAU, 0.2);
        }
      }
    });
  };
  branch(plums[0], 0);

  // ── 먹 번짐 안의 원본 방송 아야 ──
  if (!bleed)
    bleed = new InkBleed({ seed: 12, res: RES, rough: 9, fiber: 7 }, (g, w, h) => {
      g.beginPath();
      g.arc((win.x / W) * w, (win.y / H) * h, 3, 0, TAU);
      g.fill();
    });
  if (frame) {
    const [cv, g] = layer(LW, LH);
    const s = lay.scale * px;
    const fx = (win.x + lay.faceOff[0]) * px - lay.face.x * s;
    const fy = (win.y + lay.faceOff[1]) * px - lay.face.y * s;
    g.fillStyle = '#e9dbe3';
    g.fillRect(0, 0, LW, LH);
    const sx = 0.33 * 1920;
    const sw = 0.48 * 1920;
    g.drawImage(frame, sx, 0, sw, 1080, fx + sx * s, fy, sw * s, 1080 * s);
    bleed.clip(g, 0, 0, LW, LH, win.r);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cv, 0, 0);
    c.restore();
  }
  bleed.draw(c, 0, 0, W, H, win.r, { color: COL.ink, core: 0, edge: 0.75, edgeWidth: 1.8 });
  // 앞 가지는 가지 자체의 꽃을 조금만(밑동 쪽부터 피는 꽃이 뭉쳐 뺨 옆을 덮었다) — 꽃은 곁가지에 더한 것이 주로
  branch(plums[1], 1, 0.12);

  // ── MV 속 아야 — 두 손의 긴 흰 천이 휘돌고, 천 끝이 지나간 자리에 꽃(MV 장면 9와 같은 방식) ──
  const ax = 280;
  const ag = 700;
  const ah = 290;
  const poseAt = (tt: number) => ({ ...sleeveDanceAt(tt / BEAT), face: 0.15 });
  const hand = (side: 0 | 1) => (tt: number) => handsAt(ax, ag, ah, poseAt(tt))[side];
  const co = { span: 2.1, width: 26, drift: [-70, 34] as Pt, edge: 'rgba(28,26,26,0.5)', color: '#fdfbf6' };
  for (let k = 1; k <= 10; k++) {
    const tq = T - k * 0.2;
    for (const side of [0, 1] as const) {
      const p = clothPoint(hand(side), tq, 1, co);
      const open = Math.min(1, (k * 0.2) / 0.7);
      flower(c, hash(k * 3 + side) < 0.3 ? WHITE_PLUM : PINK_PLUM, p[0], p[1] + k * 2, 26 * (0.55 + 0.45 * open), open, hash(k * 7 + side) * TAU, 0.2);
    }
  }
  cloth(c, hand(0), T, { ...co, seed: 1 });
  figure(c, ax, ag, ah, poseAt(T), { t: T, wind: -0.35, style: { kind: 'color', pal: ayaWashed(0.3) } });
  cloth(c, hand(1), T, { ...co, seed: 2 });
  depthPetals(c, T, { seed: 82, count: 9, color: '#f7cbd8', heart: COL.pink, layer: 'near', w: W, h: H, wind: 50, fall: 24, near: 150, far: 9, focus: 0.35 });

  // ── 제목 — 붓 한자 「滿開花」를 MV 첫 장면처럼 먹으로 번지게, 아래에 한글 제목·원곡자, 채널 꼬리표 ──
  const tx = 270;
  const TW = 480;
  const TH = 170;
  if (!titleInk)
    titleInk = new InkBleed({ seed: 4, res: 150, aspect: TH / TW, rough: 2.5, fiber: 2.5, fiberDensity: 30 }, (g, w) => {
      const k = w / TW;
      g.font = `${Math.round(146 * k)}px ${fonts.brush}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('滿開花', w / 2, (TH / 2 + 6) * k);
    });
  // 한지 빛 후광(가지·꽃잎 위에서도 읽히게)
  c.save();
  const halo = c.createRadialGradient(tx, 150, 60, tx, 150, 330);
  halo.addColorStop(0, 'rgba(250,243,239,0.85)');
  halo.addColorStop(1, 'rgba(250,243,239,0)');
  c.fillStyle = halo;
  c.fillRect(0, 0, W, H);
  c.restore();
  titleInk.draw(c, tx - TW / 2, 34, TW, TH, 2.2, { color: COL.ink, core: 0.92, edge: 0.08 });
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = COL.ink;
  setFont(c, 40, fonts.lyric, 700);
  c.fillText('만개화 · 안예은', tx, 254);
  c.restore();
  drawChannelTag(c, fonts.display ?? fonts.ui, tx, 282, 'center');

  // 가장자리를 살짝 눌러 가운데(얼굴)로 눈이 가게
  const v = c.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 850);
  v.addColorStop(0, 'rgba(60,30,40,0)');
  v.addColorStop(1, 'rgba(60,30,40,0.16)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
}
