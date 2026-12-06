// 片っぽ MV 썸네일 — MV 첫 장면의 서리 낀 유리창에 입김으로 닦아 낸 동그란 자리, 그 너머로 원본 방송의 아야.
// 2026.08.13 방송은 아바타를 얼굴이 화면을 채울 만큼 확대해서 배경을 지워 세우는 방식(odo·사무라이 하트)이 안 된다
// (배경 지우기가 얼굴과 배경을 못 가른다). 대신 원본 프레임을 그대로 받아 둥근 창에 담는다 — MV가 해바라기 가운데에
// 원본 화면을 담는 것과 같은 말투. 프레임은 scripts/mv/thumb.mjs --portrait <grab png>로 넘긴다.
import { TAU, hash, setFont } from '../../engine';
import { washBackdrop } from '../../paint';
import { drawChannelTag } from '../../thumb-portrait';
import { drawFrost, frostSegments, stampFlower } from './flora';
import { type Ctx, H, W } from './kit';
import type { SceneFonts } from './scene';

export interface ThumbLayout {
  /** 원본 프레임(1920×1080)에서 얼굴 가운데(눈과 입 사이) */
  face: { x: number; y: number };
  /** 원본 프레임 배율 */
  scale: number;
  /** 닦아 낸 창(화면 좌표) */
  win: { x: number; y: number; r: number };
}

/** 2026.08.13 클립 188초(눈 감고 부르는 장면, grab_04) */
// 방송 화면이 이미 얼굴을 크게 확대한 것이라 원본 세로 거의 전부(머리~턱)를 창 지름에 담는다 — 위아래 잘린 선이 창 안에 안 보이게
const DEFAULT: ThumbLayout = { face: { x: 1120, y: 540 }, scale: 0.56, win: { x: 850, y: 372, r: 292 } };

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

  // ── 유리 너머: MV 0번 장면의 새벽 유리창 ──
  c.drawImage(
    washBackdrop('k-frost-out', W, H, '#cdd7e2', [
      { color: '#9fb2c8', x: 300, y: 260, d: 700 },
      { color: '#eef2f6', x: 980, y: 200, d: 620 },
      { color: '#7f93ad', x: 640, y: 640, d: 900, aspect: 2.2 },
    ]),
    0,
    0,
  );
  const fog = c.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 760);
  fog.addColorStop(0, 'rgba(240,245,250,0.15)');
  fog.addColorStop(1, 'rgba(240,245,250,0.78)');
  c.fillStyle = fog;
  c.fillRect(0, 0, W, H);

  // ── 닦아 낸 창: 원본 방송 프레임, 가장자리는 김이 서려 번진다 ──
  if (frame) {
    const [cv, g] = layer(LW, LH);
    const s = lay.scale * px;
    g.drawImage(frame, win.x * px - lay.face.x * s, win.y * px - lay.face.y * s, 1920 * s, 1080 * s);
    // 창 너머 햇빛 — 해바라기의 금빛이 얼굴에 살짝
    g.globalCompositeOperation = 'soft-light';
    const sun = g.createRadialGradient((win.x + 220) * px, (win.y - 230) * px, 0, (win.x + 220) * px, (win.y - 230) * px, 520 * px);
    sun.addColorStop(0, 'rgba(255,214,120,0.6)');
    sun.addColorStop(1, 'rgba(255,214,120,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, LW, LH);
    g.globalCompositeOperation = 'destination-in';
    const m = g.createRadialGradient(win.x * px, win.y * px, win.r * 0.9 * px, win.x * px, win.y * px, win.r * px);
    m.addColorStop(0, 'rgba(0,0,0,1)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m;
    g.fillRect(0, 0, LW, LH);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cv, 0, 0);
    c.restore();
  }
  // 닦은 자리 가장자리의 김 — 하얀 고리
  const ring = c.createRadialGradient(win.x, win.y, win.r * 0.93, win.x, win.y, win.r * 1.1);
  ring.addColorStop(0, 'rgba(246,249,252,0)');
  ring.addColorStop(0.55, 'rgba(246,249,252,0.55)');
  ring.addColorStop(1, 'rgba(246,249,252,0)');
  c.fillStyle = ring;
  c.fillRect(0, 0, W, H);

  // ── 다 자란 서리 결정 — 닦아 낸 창 안은 비운다 ──
  {
    const [cv, g] = layer(LW, LH);
    g.setTransform(px, 0, 0, px, 0, 0);
    drawFrost(g, frostSegments(W, H, 7, 18), 1, 'rgba(255,255,255,0.92)');
    g.globalCompositeOperation = 'destination-out';
    const hole = g.createRadialGradient(win.x, win.y, win.r * 0.9, win.x, win.y, win.r * 1.06);
    hole.addColorStop(0, 'rgba(0,0,0,1)');
    hole.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hole;
    g.fillRect(0, 0, W, H);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cv, 0, 0);
    c.restore();
  }
  // 창을 타고 흐르는 물방울 몇 줄기(닦은 자리 아래로)
  c.save();
  c.strokeStyle = 'rgba(255,255,255,0.55)';
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = 1.2 + i * 0.22 + hash(i + 3) * 0.1;
    const x = win.x + Math.cos(a) * win.r * 0.98;
    const y = win.y + Math.sin(a) * win.r * 0.98;
    const len = 40 + hash(i + 11) * 70;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (hash(i) - 0.5) * 6, y + len);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    c.arc(x + (hash(i) - 0.5) * 6, y + len + 3, 4, 0, TAU);
    c.fill();
  }
  c.restore();

  // 창가의 해바라기 한 송이 — 금색은 여기와 햇빛에만(MV 색 규칙: 금색은 아껴 쓴다)
  stampFlower(c, 170, 610, 120, { seed: 2, sat: 0.85, rot: -0.25 });

  // 가장자리 살짝 어둡게
  const v = c.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 860);
  v.addColorStop(0, 'rgba(30,40,60,0)');
  v.addColorStop(1, 'rgba(30,40,60,0.35)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);

  // ── 제목 ──
  const tx = 300;
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.shadowColor = 'rgba(255,255,255,0.95)';
  c.shadowBlur = 26 * px;
  c.fillStyle = '#2f3b52';
  setFont(c, 168, fonts.ja, 600);
  c.fillText('片っぽ', tx, 330);
  c.shadowBlur = 14 * px;
  c.fillStyle = 'rgba(47,59,82,0.85)';
  setFont(c, 40, fonts.ja, 600);
  c.fillText('eill', tx, 400);
  c.restore();
  drawChannelTag(c, fonts.display, tx, 432, 'center');
}
