// 귀여워서 미안해 썸네일 — MV의 사진 부스(프리쿠라) 사진 한 장에 원본 방송의 아야를 담고, 스티커 낙서·만화풍 3D 하트를 붙인다.
// 2026.03.12 방송은 채팅창(왼쪽)이 머리카락에 겹쳐 배경 지우기가 어렵다 → 원본 프레임을 사진처럼 세로로 잘라 틀에 넣는다(片っぽ와 같은 방식).
// 프레임은 scripts/mv/thumb.mjs --portrait <grab png> (62초, 눈 뜨고 웃으며 부르는 grab_07).
import { drawChannelTag } from '../../thumb-portrait';
import { TAU, setFont } from '../../engine';
import { COL, type Ctx, type Fonts, H, W, bow, dots, grain, heart, heart3, misText, sparkle, star, stickerText } from './kit';

/** 원본 프레임(1920×1080)에서 잘라 쓸 자리 — 채팅창(~0.34)·후원 알림(0.80~)을 피하고 얼굴(≈1000, 480)이 위쪽 가운데에 오게 */
const SRC = { x: 660, y: 30, w: 800, h: 1000 };

export function drawThumb(c: Ctx, fonts: Fonts & { display: string }, frame: CanvasImageSource | null) {
  // 바탕 — 진분홍 리소 판 + 망점
  c.fillStyle = COL.pink;
  c.fillRect(0, 0, W, H);
  dots(c, 'thumb', 16, COL.hot, (x, y) => 0.12 + 0.5 * (1 - x / W) * (y / H));
  grain(c, COL.ink, 0.07, 7);
  // 사선 흰 띠 — 사진 뒤
  c.fillStyle = COL.soft;
  c.beginPath();
  c.moveTo(700, 0);
  c.lineTo(1060, 0);
  c.lineTo(860, H);
  c.lineTo(500, H);
  c.closePath();
  c.fill();

  // ── 사진 부스 사진(살짝 기울임) ──
  const px = 905;
  const py = 352;
  const fw = 452;
  const fh = 565;
  c.save();
  c.translate(px, py);
  c.rotate(0.05);
  c.fillStyle = COL.ink;
  c.beginPath();
  c.roundRect(-fw / 2 - 22 + 12, -fh / 2 - 22 + 14, fw + 44, fh + 44, 22);
  c.fill();
  c.fillStyle = COL.white;
  c.beginPath();
  c.roundRect(-fw / 2 - 22, -fh / 2 - 22, fw + 44, fh + 44, 22);
  c.fill();
  c.save();
  c.beginPath();
  c.roundRect(-fw / 2, -fh / 2, fw, fh, 12);
  c.clip();
  if (frame) c.drawImage(frame, SRC.x, SRC.y, SRC.w, SRC.h, -fw / 2, -fh / 2, fw, fh);
  else {
    c.fillStyle = '#cdb8f5';
    c.fillRect(-fw / 2, -fh / 2, fw, fh);
  }
  c.restore();
  // 사진 위 스티커 낙서(얼굴은 비운다)
  heart(c, -fw / 2 + 52, -fh / 2 + 56, 34, COL.pink, -0.3, COL.white, 6);
  sparkle(c, fw / 2 - 50, -fh / 2 + 60, 28, COL.white);
  sparkle(c, fw / 2 - 86, -fh / 2 + 104, 14, COL.white);
  star(c, -fw / 2 + 40, fh / 2 - 150, 22, COL.yellow, 0.2);
  bow(c, fw / 2 - 52, fh / 2 - 64, 34, COL.ink, 0.2);
  c.save();
  c.translate(-40, fh / 2 - 36);
  c.rotate(-0.07);
  stickerText(c, 'かわいい♡', -110, 0, 50, fonts.hand, COL.hot, COL.white);
  c.restore();
  c.restore();

  // 만화풍 3D 하트 — 사진 왼쪽 아래 모서리에 걸침
  heart3(c, 'toon', 640, 520, 250, COL.hot, { rotY: 0.45, rotX: 0.12, rotZ: -0.18 });
  heart(c, 1210, 640, 22, COL.white, 0.3, COL.ink, 3);
  sparkle(c, 560, 380, 18, COL.white);

  // ── 제목 ──
  c.save();
  c.textBaseline = 'alphabetic';
  c.save();
  c.translate(54, 250);
  c.rotate(-0.04);
  misText(c, '可愛くて', 0, 0, 132, fonts.pop, COL.ink, COL.white, 8);
  c.restore();
  c.save();
  c.translate(70, 410);
  c.rotate(-0.04);
  misText(c, 'ごめん', 0, 0, 150, fonts.pop, COL.ink, COL.white, 9);
  c.restore();
  setFont(c, 34, fonts.dot);
  c.fillStyle = COL.ink;
  c.fillText('HoneyWorks', 84, 478);
  c.restore();
  drawChannelTag(c, fonts.display, 84, 508);
  // 작은 「Chu!」 입술 하트
  heart(c, 470, 110, 44, COL.white, -0.2, COL.ink, 4);
  c.save();
  setFont(c, 26, fonts.pop);
  c.fillStyle = COL.hot;
  c.textAlign = 'center';
  c.fillText('Chu!', 470, 120);
  c.restore();
  for (let i = 0; i < 3; i++) {
    c.fillStyle = COL.white;
    c.beginPath();
    c.arc(60 + i * 26, 640, 7, 0, TAU);
    c.fill();
  }
}
