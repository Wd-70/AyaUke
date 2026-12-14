// 片っぽ MV 썸네일 — "너는 태양의 꽃": MV 30번 장면처럼 큰 해바라기 가운데에 원본 방송의 아야.
// (2026-12-15 개편 — 처음 판은 0번 장면의 서리 유리창이라 회청색 한 톤으로 칙칙했고, 작게 보면 회색 화면이었다.
//  MV에서 금색을 아끼는 규칙은 영상 안의 흐름 얘기라 썸네일에는 가장 화려한 절정(해바라기 밭의 금빛)을 쓴다.)
// 2026.08.13 방송은 아바타를 얼굴이 화면을 채울 만큼 확대해서 배경 지우기가 얼굴과 배경을 못 가른다 —
// 원본 프레임을 그대로 받아 꽃 가운데 원에 담는다. 왼쪽 채팅창(x ≤ 610) 테두리가 원 안에 들어오지 않게 얼굴 위치를 고른다.
// 프레임은 scripts/mv/thumb.mjs --portrait <grab png>로 넘긴다.
import { TAU, hash, setFont } from '../../engine';
import { washBackdrop } from '../../paint';
import { drawChannelTag } from '../../thumb-portrait';
import { girl } from './figure';
import { snowflake, stampFlower, sunflower } from './flora';
import { type Ctx, H, W } from './kit';
import type { SceneFonts } from './scene';

export interface ThumbLayout {
  /** 원본 프레임(1920×1080)에서 꽃 가운데에 올 점(얼굴 가운데) */
  face: { x: number; y: number };
  /** 원 안에 보일 원본 프레임 반지름(px) — 작을수록 얼굴이 크다 */
  view: number;
}

/**
 * 클립 3.4초(노래 직전, 눈 뜨고 웃는 얼굴). 얼굴을 원 가운데에 두고 원본 세로 전체(머리~턱)를 담으면 원 왼쪽에
 * 채팅창이 들어오므로, 채팅창 상자만 흐려 머리카락 색으로 지운 프레임을 쓴다
 * (work/katappo-0813/thumb/open/t3_06-clean.png — 같은 폴더 위 clean-chat.py: 중앙값 31 + 가우스 14, 얼굴 쪽 26px에서 원본으로).
 * view 540 = 원본 세로 전체라 이보다 덜 확대할 수는 없다(방송 화면 자체가 얼굴을 크게 확대한 것).
 */
export const OPEN: ThumbLayout = { face: { x: 990, y: 540 }, view: 540 };
/** 클립 188초(눈 감고 부르는 얼굴 — thumb/grab_04.png, 첫 판에 쓴 프레임) */
export const CLOSED: ThumbLayout = { face: { x: 1120, y: 560 }, view: 500 };

const FLOWER = { x: 952, y: 362, r: 560 };
/** 얼굴 원 반지름 — 씨앗 판(0.36r ≈ 200)보다 크게 */
const FACE_R = 262;

export function drawThumb(c: Ctx, fonts: SceneFonts, frame: CanvasImageSource | null, lay: ThumbLayout = OPEN) {
  // ── 하늘: MV 31·33번 장면의 크림 → 금빛 수채 ──
  c.drawImage(
    washBackdrop('k-thumb-sun', W, H, '#ffe9ad', [
      { color: '#fff8e2', x: 260, y: 220, d: 760 },
      { color: '#ffd36e', x: 980, y: 120, d: 700 },
      { color: '#f4a83e', x: 640, y: 700, d: 900, aspect: 2.4 },
      { color: '#ffe3a0', x: 120, y: 620, d: 520 },
    ]),
    0,
    0,
  );
  // 제목 뒤는 밝게(글자가 읽히게), 아래는 해 질 녘처럼 진하게
  const sky = c.createRadialGradient(240, 300, 40, 240, 300, 520);
  sky.addColorStop(0, 'rgba(255,253,240,0.85)');
  sky.addColorStop(1, 'rgba(255,253,240,0)');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);

  // ── 꽃 뒤의 햇빛 ──
  const halo = c.createRadialGradient(FLOWER.x, FLOWER.y, 120, FLOWER.x, FLOWER.y, 720);
  halo.addColorStop(0, 'rgba(255,250,225,0.9)');
  halo.addColorStop(1, 'rgba(255,250,225,0)');
  c.fillStyle = halo;
  c.fillRect(0, 0, W, H);

  // ── 밭: 왼쪽 아래에 작은 해바라기들, 그 사이 두 팔 벌린 아야 실루엣(MV 31번) ──
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 78 + hash(i + 71) * 24;
    stampFlower(c, x, 690 + hash(i + 5) * 26, 46 + hash(i + 9) * 18, { seed: i + 60, sat: 1, rot: (hash(i + 2) - 0.5) * 0.5, squash: 0.82 });
  }
  girl(c, 92, 712, 150, { t: 1.2, color: '#3a2a24', arms: 'open', wind: 0.6, rim: 'rgba(255,246,220,0.95)', rimBlur: 14 });
  for (let i = 0; i < 4; i++) {
    const x = 40 + i * 96 + hash(i + 31) * 30;
    stampFlower(c, x, 738, 54 + hash(i + 13) * 14, { seed: i + 80, sat: 1, rot: (hash(i + 4) - 0.5) * 0.5, squash: 0.8 });
  }

  // ── 큰 해바라기, 가운데에 원본 방송의 아야 ──
  // 꽃의 씨앗 판(반지름 0.36r)보다 얼굴 원을 크게 덮는다 — 작게 줄여 봐도 얼굴이 먼저 읽히게(꽃잎은 그 바깥 띠만 보인다)
  sunflower(c, FLOWER.x, FLOWER.y, FLOWER.r, { sat: 1, seed: 9, t: 0.6, rot: 0.08 });
  const R = FACE_R;
  c.save();
  c.translate(FLOWER.x, FLOWER.y);
  // 씨앗 판 테두리 — 갈색 띠에 황금각 점
  c.fillStyle = '#5a3818';
  c.beginPath();
  c.arc(0, 0, R + 16, 0, TAU);
  c.fill();
  c.fillStyle = '#2e1b0c';
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 150; i++) {
    const a = i * golden;
    const d = R + 3 + (i % 3) * 4.5;
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, 2.1, 0, TAU);
    c.fill();
  }
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.clip();
  if (frame) {
    const s = R / lay.view;
    c.drawImage(frame, -lay.face.x * s, -lay.face.y * s, 1920 * s, 1080 * s);
    // 햇빛이 얼굴에 살짝 — 금빛 쪽으로 색을 묶는다
    c.globalCompositeOperation = 'soft-light';
    const sun = c.createRadialGradient(R * 0.5, -R * 0.7, 0, R * 0.5, -R * 0.7, R * 1.8);
    sun.addColorStop(0, 'rgba(255,214,120,0.55)');
    sun.addColorStop(1, 'rgba(255,214,120,0)');
    c.fillStyle = sun;
    c.fillRect(-R, -R, R * 2, R * 2);
    c.globalCompositeOperation = 'source-over';
  } else {
    c.fillStyle = '#c4b0e6';
    c.fillRect(-R, -R, R * 2, R * 2);
  }
  // 원 가장자리 안쪽 그림자 — 얼굴을 감싼다
  const rim = c.createRadialGradient(0, 0, R * 0.88, 0, 0, R);
  rim.addColorStop(0, 'rgba(90,50,20,0)');
  rim.addColorStop(1, 'rgba(90,50,20,0.3)');
  c.fillStyle = rim;
  c.fillRect(-R, -R, R * 2, R * 2);
  c.restore();

  // ── 겨울의 나: 하늘에서 눈송이 몇 개만(콘셉트의 반쪽) ──
  c.save();
  c.strokeStyle = 'rgba(255,255,255,0.95)';
  c.lineCap = 'round';
  c.shadowColor = 'rgba(150,170,200,0.6)';
  c.shadowBlur = 4;
  const flakes: [number, number, number][] = [
    [70, 70, 11], [205, 40, 8], [330, 95, 13], [455, 52, 9], [560, 120, 7], [40, 205, 8],
    [500, 230, 10], [150, 520, 7], [395, 560, 9], [600, 610, 8], [610, 30, 10],
  ];
  flakes.forEach(([x, y, r], i) => {
    c.lineWidth = r > 9 ? 2.2 : 1.7;
    snowflake(c, x, y, r, hash(i + 90) * TAU);
  });
  c.restore();

  // 가장자리 살짝 진하게(금빛 쪽으로)
  const v = c.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 900);
  v.addColorStop(0, 'rgba(160,80,10,0)');
  v.addColorStop(1, 'rgba(160,80,10,0.28)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);

  // ── 제목: 굵게(획을 같은 색 선으로 덧그어), 흰 테두리로 금색 위에서도 또렷하게 ──
  const tx = 238;
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  setFont(c, 136, fonts.ja, 600);
  c.shadowColor = 'rgba(120,60,0,0.35)';
  c.shadowBlur = 18;
  c.strokeStyle = '#fffaf0';
  c.lineWidth = 22;
  c.strokeText('片っぽ', tx, 292);
  c.shadowBlur = 0;
  c.fillStyle = '#3b2412';
  c.strokeStyle = '#3b2412';
  c.lineWidth = 5;
  c.strokeText('片っぽ', tx, 292);
  c.fillText('片っぽ', tx, 292);
  setFont(c, 44, fonts.ja, 600);
  c.strokeStyle = '#fffaf0';
  c.lineWidth = 10;
  c.strokeText('eill', tx, 368);
  c.fillStyle = '#5a3518';
  c.fillText('eill', tx, 368);
  c.restore();
  drawChannelTag(c, fonts.display, tx, 398, 'center');
}
