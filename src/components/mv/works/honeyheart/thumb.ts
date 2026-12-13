import { drawChannelTag, drawPortrait } from '../../thumb-portrait';
import { drawHeart3d } from '../kawaikute/heart3d';
import {
  berry, cream, field, foldHeart, gold, grad, gum, heart, mint, paper, pink,
  place, plum, poly, print, sparkle, white, type C, type Fonts,
} from './kit';
import { cup, cupBase, knot, thread } from './paper';

/** 본편 로고의 종이 단면을 유지하고 작은 화면에서는 두 줄의 활자로 읽힌다. */
function sticker(c: C, family: string, text: string, x: number, y: number, w: number) {
  place(c, x, y, 0, 1);
  c.font = '400 182px ' + family;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const size = c.measureText(text);
  const base = (size.actualBoundingBoxAscent - size.actualBoundingBoxDescent) / 2;
  c.scale(w / size.width, 1);
  const face = grad(c, 0, -82, 0, 85, '#ff9e8c', '#ff526f', '#cf215a', '#a71758');
  for (const [dy, edge, weight] of [[16, plum, 31], [10, gold, 24], [0, plum, 29], [0, white, 21]] as const) {
    c.lineWidth = weight;
    c.strokeStyle = edge;
    c.strokeText(text, 0, base + dy);
    c.fillStyle = edge;
    c.fillText(text, 0, base + dy);
  }
  c.fillStyle = face;
  c.fillText(text, 0, base);
  c.restore();
}

export function drawThumb(c: C, img: CanvasImageSource | null, fonts: Fonts, tagFont: string) {
  c.save();
  const scale = c.canvas.width / 1280;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.lineJoin = c.lineCap = 'round';
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.filter = 'none';
  field(c, '#ffe798', '#fff4d9', '#ffa988');
  print(c, '#ea63682e', 15);
  // 한 장의 크림색 종이가 배경의 민트 인쇄면 위로 들린다.
  c.beginPath();
  c.moveTo(536, -5);
  c.bezierCurveTo(883, 256, 483, 552, 747, 730);
  c.lineTo(1290, 730);
  c.lineTo(1290, -5);
  c.closePath();
  c.fillStyle = grad(c, 570, 60, 1280, 606, '#3fa8ab', '#90e3cd', '#51bab9');
  c.fill();
  c.strokeStyle = white;
  c.lineWidth = 18;
  c.stroke();
  c.save();
  c.clip();
  print(c, '#16646630', 16, 0.23);
  c.setLineDash([12, 12]);
  c.translate(30, 0);
  c.beginPath();
  c.moveTo(536, -5);
  c.bezierCurveTo(883, 256, 483, 552, 747, 730);
  c.strokeStyle = cream;
  c.lineWidth = 3;
  c.stroke();
  c.restore();
  paper(c);

  if (img) {
    // 49.9초. 눈을 뜨고 첫 후렴을 부르는 순간, 마이크와 턱을 함께 둔다.
    drawPortrait(c, img, { face: { x: 1160, y: 481 }, scale: 0.82, faceX: 970, faceY: 350 }, {
      rim: [[0.24, '#ffb794'], [0.48, '#fff4c5'], [0.82, '#a8fff2']],
      rimBlur: [[22, 0.56], [4, 0.85]],
      wash: [[0, '#ffffff00'], [0.52, '#ffedf818'], [1, '#c262ba60']],
    }, 1280, 720);
  }

  const cupPose = [568, 546, 84, -0.38] as const;
  const base = cupBase(...cupPose);
  thread(c, { a: [-40, 578], b: base, sag: 42, amp: 11, cycles: 2, width: 9, ink: berry });
  knot(c, 310, 673, 0.87, 0.15, berry);
  cup(c, ...cupPose, mint, 8.9, 0.36);

  place(c, 311, 299, -0.112, 1);
  sticker(c, fonts.display, 'Honey', -2, -76, 531);
  sticker(c, fonts.display, 'Heart', -16, 97, 496);
  c.restore();

  // 제목 끝의 빈 하트와 종이컵 사이에서 광택 하트가 튀어나온다.
  place(c, 648, 332, 0.23, 1);
  heart(c, 0, 6, 66, plum, plum, 11);
  heart(c, 0, 0, 64, mint, white, 10);
  heart(c, 0, 0, 40, cream, plum, 5);
  c.restore();
  if (!drawHeart3d(c, 544, 515, 115, { style: 'gloss', color: '#fc3265', rotZ: 0.22, rotY: 0.32, iridescence: 0.8 })) {
    foldHeart(c, 544, 515, 57, -0.2);
  }
  foldHeart(c, 488, 59, 41, 0.41, 0.4, pink, gum);
  foldHeart(c, 641, 145, 31, -0.41, 0.29, berry, pink);
  foldHeart(c, 28, 558, 42, 0.42, 0.38, mint, white);
  sparkle(c, 96, 144, 39, white, 0.19);
  sparkle(c, 634, 434, 35, white, 0.12);
  sparkle(c, 505, 485, 19, white);
  sparkle(c, 1204, 147, 24, cream);
  place(c, 281, 555, -0.087, 1);
  c.font = '400 72px ' + fonts.type;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = plum;
  c.fillText('허니즈', 0, 0);
  for (const side of [-1, 1]) {
    poly(c, [[side * 114, 0], [side * 153, 0]], undefined, berry, 4);
    heart(c, 166 * side, 0, 11, berry);
  }
  c.restore();
  drawChannelTag(c, tagFont, 44, 37);
  c.restore();
}
