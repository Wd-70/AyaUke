// 千鳥 MV 썸네일 — 후렴 1(8번)의 수채 하늘 언덕: 바람에 머리가 날리는 MV 속 아야, 쪽빛 지그재그(千鳥足) 선과 물떼새 떼,
// 그리고 하늘에 둥글게 열린 창 안의 원본 방송 아야. 2026.09.08 방송은 아바타를 얼굴이 화면을 채울 만큼 확대해서
// 배경을 지워 세우는 방식이 안 된다 — 片っぽ처럼 원본 프레임을 그대로 받아 둥근 창에 담는다(MV 웅덩이·아지랑이 장면과 같은 말투).
// 프레임은 scripts/mv/thumb.mjs --portrait <grab png>로 넘긴다.
import { TAU, hash, setFont } from '../../engine';
import { pencil } from '../../paint';
import { drawChannelTag } from '../../thumb-portrait';
import type { Pose } from '../odo/pose';
import { aya } from './figure';
import { backdrop, plover, windStreaks } from './fx';
import { COL, type Ctx, H, W } from './kit';
import type { SceneFonts } from './scene';

type Pt = [number, number];

export interface ThumbLayout {
  /** 원본 프레임(1920×1080)에서 창 가운데에 올 자리(얼굴 — 눈과 입 사이) */
  face: { x: number; y: number };
  /** 원본 프레임 배율 */
  scale: number;
  /** 창(화면 좌표) */
  win: { x: number; y: number; r: number };
}

/**
 * 2026.09.08 클립 146초(후렴 2 「風が私を」, 눈 뜨고 웃으며 부르는 grab_04).
 * 원본 위쪽 잘린 선(y=0)이 창 안에 안 들어오게(560×0.66 > r), 왼쪽 채팅창은 창 가장자리 밖으로 밀리게 얼굴을 조금 왼쪽에 둔다.
 */
const DEFAULT: ThumbLayout = { face: { x: 990, y: 560 }, scale: 0.66, win: { x: 880, y: 352, r: 300 } };

const T = 1.3; // 바람·날갯짓을 그릴 시각(정지 화면이라 한 순간만)

const FACE_WIND: Pose = { lean: -0.05, air: 0, la: [-0.2, -0.1], ra: [0.3, 0.5], ll: [-0.08, -0.05], rl: [0.09, 0.06], head: -0.28, fold: 0 };

function layer(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d')!] as const;
}

export function drawThumb(c: Ctx, fonts: SceneFonts, frame: CanvasImageSource | null, lay: ThumbLayout = DEFAULT) {
  const px = c.getTransform().a;
  const LW = Math.ceil(W * px);
  const LH = Math.ceil(H * px);
  const { win } = lay;

  // ── 한낮 수채 하늘 + 바람 줄기 ──
  backdrop(c, 'skyNoon', COL.sky, 1.12, -0.6, -0.3);
  windStreaks(c, T, { count: 14, dir: 1, speed: 600, color: '#ffffff', alpha: 0.45, y0: 60, y1: 560, seed: 8, len: 300 });

  // ── 하늘에 열린 둥근 창: 원본 방송 프레임, 가장자리는 하늘빛으로 번진다 ──
  if (frame) {
    const [cv, g] = layer(LW, LH);
    const s = lay.scale * px;
    g.drawImage(frame, win.x * px - lay.face.x * s, win.y * px - lay.face.y * s, 1920 * s, 1080 * s);
    g.globalCompositeOperation = 'destination-in';
    const m = g.createRadialGradient(win.x * px, win.y * px, win.r * 0.86 * px, win.x * px, win.y * px, win.r * px);
    m.addColorStop(0, 'rgba(0,0,0,1)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m;
    g.fillRect(0, 0, LW, LH);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cv, 0, 0);
    c.restore();
  }
  // 창 둘레의 흰 빛 고리
  const ring = c.createRadialGradient(win.x, win.y, win.r * 0.9, win.x, win.y, win.r * 1.1);
  ring.addColorStop(0, 'rgba(255,255,255,0)');
  ring.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  ring.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = ring;
  c.fillRect(0, 0, W, H);

  // ── 언덕 마루(크림 종이) + 바람에 눕는 풀 ──
  const crest = (x: number) => 652 - 34 * Math.exp(-(((x - 210) / 300) ** 2)) + 4 * Math.sin(x * 0.03);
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
  for (let i = 0; i < 80; i++) {
    const x = (i / 80) * W + ((i * 37) % 11);
    const y = crest(x) + 2;
    const lean = 14 + 4 * Math.sin(i * 1.7);
    c.moveTo(x, y);
    c.quadraticCurveTo(x + lean * 0.4, y - 9, x + lean, y - 14 - (i % 3) * 3);
  }
  c.stroke();

  // ── 쪽빛 지그재그(千鳥足) 선 — 아야 발치에서 언덕을 따라 비틀비틀 창 쪽으로 가고, 그 끝에서 물떼새 떼가 창 둘레를 돌아 날아오른다 ──
  const zig: Pt[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const x = 230 + u * 340;
    zig.push([x, crest(x) - 22 - u * 40 + (i % 2 ? -9 : 9)]);
  }
  pencil(c, zig, 1, { width: 3.4, color: COL.ink, seed: 5 });
  // 새는 원본 얼굴을 가리지 않게 창 바깥 둘레(왼쪽 아래 → 위)를 따라, 위로 갈수록 작게(멀어짐)
  const R = win.r * 1.2;
  // 모두 바람 쪽(오른쪽 위)을 보고 난다 — 진행 방향대로 세우면 떨어지는 잎처럼 읽힌다
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const a = Math.PI * (0.97 + 0.5 * u);
    const x = win.x + Math.cos(a) * R + (i % 2 ? 26 : -26);
    const y = win.y + Math.sin(a) * R * 0.92 + (hash(i * 3) - 0.5) * 20;
    plover(c, x, y, 50 - 18 * u, -0.32 + (hash(i * 7) - 0.5) * 0.2, Math.sin(i * 1.9 + T * 6), COL.ink);
  }

  // ── MV 속 아야 — 언덕 마루에 서서 바람을 맞는다(머리가 창 쪽으로 날림) ──
  aya(c, 160, crest(160) + 6, 300, FACE_WIND, { t: T, wind: 0.85 });

  // 가장자리 살짝 어둡게(가운데로 눈이 가게)
  const v = c.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 860);
  v.addColorStop(0, 'rgba(20,40,80,0)');
  v.addColorStop(1, 'rgba(20,40,80,0.28)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);

  // ── 제목 ──
  const tx = 330;
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.shadowColor = 'rgba(255,255,255,0.95)';
  c.shadowBlur = 28 * px;
  c.fillStyle = COL.ink;
  setFont(c, 176, fonts.ja, 600);
  c.fillText('千鳥', tx, 236);
  c.shadowBlur = 14 * px;
  setFont(c, 40, fonts.ja, 600);
  c.fillText('ヨルシカ', tx, 302);
  c.restore();
  drawChannelTag(c, fonts.display, tx, 346, 'center');
  // 선 끝의 쪽빛 점(MV 지도 장면의 걷는 점)
  c.fillStyle = COL.ink;
  c.beginPath();
  c.arc(zig[16][0], zig[16][1], 7, 0, TAU);
  c.fill();
}
