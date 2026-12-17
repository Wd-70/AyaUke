// Santa Tell Me 썸네일 — 드롭(30번 컷)의 「전화선 하트 안에서 활짝 웃는 진짜 아야」를 그대로 표지로.
// 체리 판(망점) 위 꼬인 크림 전화선이 하트를 그리고, 그 선은 왼쪽 아래 MV 속 아야가 귀에 댄 수화기에서 이어진다(산타 핫라인).
// 원본 방송은 아바타를 크게 확대해 배경 지우기가 어렵다 → 원본 프레임을 하트 창에 담는다(片っぽ·千鳥와 같은 방식).
// 프레임은 scripts/mv/thumb.mjs --portrait <grab png> (154초 「Oh, baby」 직전 활짝 웃는 grab_06).
import { TAU, hash } from '../../engine';
import { drawChannelTag } from '../../thumb-portrait';
import { drawAya, phoneAtEar, washPal } from './aya';
import { CORD, drawCord, heartPts, line, through } from './cord';
import { DANCE_BASE, gesture } from './dance';
import { COL, type Ctx, type Fonts, H, type Pt, W, edgeDots, paper } from './kit';
import { type PhoneLook, handset, handsetPoints } from './phone';
import { fingers, glow } from './props';

/** 원본 프레임(1920×1080)의 얼굴 가운데(눈과 입 사이)와 배율 — 위쪽 잘린 선·왼쪽 채팅창이 하트 밖에 오게 */
const FACE = { x: 1245, y: 548 };
const SCALE = 0.68;

const PRINT: PhoneLook = { mode: 'print', body: COL.cream, ink: COL.cherryDeep, light: '#ffffff' };

/** 통통한 금박 별(가시·방사선 없음) */
function star(c: Ctx, x: number, y: number, r: number, rot: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.5 : r;
    c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  const g = c.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#b8862f');
  g.addColorStop(0.42, '#e9c46a');
  g.addColorStop(0.55, '#fff3c4');
  g.addColorStop(0.68, '#e9c46a');
  g.addColorStop(1, '#9c6f22');
  c.fillStyle = g;
  c.lineJoin = 'round';
  c.fill();
  c.strokeStyle = '#7a5418';
  c.lineWidth = Math.max(1.5, r * 0.06);
  c.stroke();
  c.restore();
}

/** 왼쪽 맞춤 판 어긋남 글자 — 잉크를 오른쪽 아래로 비켜 먼저 찍고 그 위에 종이색 */
function misprint(c: Ctx, text: string, x: number, y: number, size: number, font: string, color: string, ink: string) {
  c.save();
  c.font = `${size}px ${font}`;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = ink;
  c.fillText(text, x + size * 0.05, y + size * 0.04);
  c.fillStyle = color;
  c.fillText(text, x, y);
  c.restore();
}

/** 글자 폭이 maxW를 넘지 않는 크기 */
function fit(c: Ctx, text: string, font: string, size: number, maxW: number) {
  c.save();
  c.font = `${size}px ${font}`;
  const w = c.measureText(text).width;
  c.restore();
  return w > maxW ? (size * maxW) / w : size;
}

export function drawThumb(c: Ctx, fonts: Fonts, frame: CanvasImageSource | null) {
  // ── 체리 판 + 망점 ──
  paper(c, COL.cherry, COL.cherryDeep, 0.08);
  edgeDots(c, 'thumb', COL.cherryDeep, 13, 0.55);

  // ── 전화선 하트 창 — 안에 원본 방송의 아야(얼굴이 하트 가운데) ──
  const C: Pt = [884, 336];
  const s = 294;
  const hp = heartPts(C[0], C[1], s, 260);
  glow(c, C[0], C[1] + 40, 560, '#ffd9c9', 0.45);
  c.save();
  c.beginPath();
  hp.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.clip();
  c.fillStyle = COL.cream;
  c.fillRect(C[0] - s * 1.1, C[1] - s, s * 2.2, s * 2.2);
  if (frame) c.drawImage(frame, C[0] - FACE.x * SCALE, C[1] - 6 - FACE.y * SCALE, 1920 * SCALE, 1080 * SCALE);
  else {
    const g = c.createLinearGradient(0, C[1] - s, 0, C[1] + s);
    g.addColorStop(0, '#c9b6f2');
    g.addColorStop(1, '#f3e9ff');
    c.fillStyle = g;
    c.fillRect(C[0] - s * 1.1, C[1] - s, s * 2.2, s * 2.2);
  }
  // 하트 가장자리 안쪽으로 옅은 그늘 — 창이 판에 뚫린 것처럼
  const ig = c.createRadialGradient(C[0], C[1] + 30, s * 0.55, C[0], C[1] + 30, s * 1.15);
  ig.addColorStop(0, 'rgba(152,37,48,0)');
  ig.addColorStop(1, 'rgba(152,37,48,0.32)');
  c.fillStyle = ig;
  c.fillRect(C[0] - s * 1.1, C[1] - s, s * 2.2, s * 2.2);
  c.restore();

  // ── MV 속 아야 — 왼쪽 아래에서 수화기를 귀에 대고 왼손으로 하늘(산타)을 가리킨다 ──
  const AX = 318;
  const AG = 806;
  const AH = 388;
  const base = gesture('up', DANCE_BASE, { hand: 'l', phone: true });
  const P0 = phoneAtEar(AX, AG, AH, { ...base, head: base.head - 0.04 }, 0.15);
  const hs = handsetPoints(P0.cx, P0.cy, P0.hs, P0.rot, P0.ys);
  const pal = washPal(COL.cherry, 0.06, COL.cherryDeep);
  drawAya(c, AX, AG, AH, P0.pose, 1.3, { pal, offset: 4 });

  // ── 전화선 — 수화기에서 내려와 하트 아래 끝으로 들어가 하트를 한 바퀴 그린다 ──
  // 하트 위·아래 뾰족한 곳은 살짝 둥글게(꼬인 선이 그 자리에서 매듭처럼 엉키지 않게)
  const soft = hp.map((_, i) => {
    let x = 0;
    let y = 0;
    for (let k = -3; k <= 3; k++) {
      const q = hp[Math.min(hp.length - 1, Math.max(0, i + k))];
      x += q[0];
      y += q[1];
    }
    return [x / 7, y / 7] as Pt;
  });
  const tip = soft[0];
  const lead = through([hs.plug, [hs.plug[0] + 90, hs.plug[1] + 70], [500, 640], [720, 702], [tip[0] - 40, tip[1] + 30], tip], 14);
  const L = line([...lead, ...soft.slice(1)]);
  drawCord(c, L, { ...CORD.cream, ink: COL.cherryDeep, width: 6, radius: 10, pitch: 13, tilt: 0.45, spin: 0.4 });
  handset(c, P0.cx, P0.cy, P0.hs, P0.rot, PRINT, P0.ys);
  fingers(c, P0.grip, P0.rot, P0.hs, pal.skin, COL.cherryDeep, 1.8);

  // ── 금박 별·색종이·눈 ──
  star(c, 1188, 118, 42, 0.18);
  star(c, 612, 96, 22, -0.25);
  c.save();
  for (let i = 0; i < 46; i++) {
    const x = hash(i * 7 + 1) * W;
    const y = hash(i * 13 + 5) * H;
    // 하트 창·제목·인물 위는 비운다
    if (Math.hypot(x - C[0], y - C[1]) < s * 1.05) continue;
    if (x < 600 && y < 380) continue;
    if (x > 1080 && y > 600) continue;
    c.save();
    c.translate(x, y);
    c.rotate(hash(i * 3) * TAU);
    c.fillStyle = [COL.cream, '#e9c46a', COL.mint][i % 3];
    if (i % 3) c.fillRect(-7, -3, 14, 6);
    else {
      c.beginPath();
      c.arc(0, 0, 4.5, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  c.fillStyle = COL.cream;
  c.globalAlpha = 0.85;
  for (let i = 0; i < 60; i++) {
    const x = hash(i * 17 + 3) * W;
    const y = hash(i * 23 + 9) * H;
    if (Math.hypot(x - C[0], y - C[1]) < s * 0.95) continue;
    c.beginPath();
    c.arc(x, y, 1.6 + 2.2 * hash(i * 29), 0, TAU);
    c.fill();
  }
  c.restore();

  // ── 제목 · 원곡자 · 꼬리표(오른쪽 아래는 영상 길이 표시가 덮으니 비운다) ──
  const tSize = fit(c, 'Tell Me', fonts.display, 132, 540);
  const sSize = Math.min(150, tSize * 1.12);
  misprint(c, 'Santa', 58, 166, sSize, fonts.display, COL.cream, COL.ink);
  misprint(c, 'Tell Me', 74, 292, tSize, fonts.display, COL.cream, COL.ink);
  c.save();
  c.font = `600 36px ${fonts.cap}`;
  c.fillStyle = COL.cream;
  c.textBaseline = 'alphabetic';
  c.fillText('Ariana Grande', 82, 352);
  const aw = c.measureText('Ariana Grande').width;
  c.restore();
  drawChannelTag(c, fonts.tag ?? fonts.display, 82 + aw + 22, 318);
}
