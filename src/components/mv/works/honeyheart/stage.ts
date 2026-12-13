import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, hash, lerp, TAU } from '../../engine';
import { seats } from './intro';
import {
  cream, dusk, fade, field, foldHeart, gold, grad, gum, light, mint, oval,
  peach, plum, poly, ribbon, sparkle, step, white, type C, type Shot, type XY,
} from './kit';
import { contact, ring, thread } from './paper';

export interface Deck {
  id: number;
  x: number;
  y: number;
  depth: number;
  scale: number;
  anchor: XY;
  top: XY[];
  foot: XY[];
  center: Vector3;
}

export function lens(r: number, h: number, target: number, yaw: number, fov = 36) {
  const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 90);
  camera.position.set(r * Math.sin(yaw), h, r * Math.cos(yaw));
  camera.lookAt(0, target, 0);
  camera.updateMatrixWorld();
  return camera;
}

function project(camera: PerspectiveCamera, v: Vector3): XY {
  const point = v.clone().project(camera);
  return [640 * (1 + point.x), 360 * (1 - point.y)];
}

export function deck(camera: PerspectiveCamera, id: number, center: Vector3, radius = 1.04, height = 0.88): Deck {
  const [x, y] = project(camera, center);
  const depth = center.distanceTo(camera.position);
  const front = Math.atan2(camera.position.z - center.z, camera.position.x - center.x);
  const edge = (r: number, drop: number) => Array.from({ length: 49 }, (_, i) => {
    // 바깥 접선에서 시작해 앞쪽 반원, 뒤쪽 반원 순서.
    const a = front + (i / 48 - 0.25) * TAU;
    return project(camera, new Vector3(center.x + r * Math.cos(a), center.y - drop, center.z + r * Math.sin(a)));
  });
  return {
    id, x, y, depth, scale: 960 / depth, center,
    top: edge(radius, 0), foot: edge(radius * 0.74, height),
    anchor: project(camera, center.clone().add(new Vector3(0, -height, 0))),
  };
}

/** 같은 여섯 장을 펼쳤다 접는다. ⑥만 짧은 솔기와 젖은 자국이 있다. */
export function orbit(camera: PerspectiveCamera) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI + i * TAU / 6;
    return deck(camera, i, new Vector3(4 * Math.cos(a), 0, 4 * Math.sin(a)));
  });
}

/** 원하는 화면상 위치를 각 줄이 서는 깊이 평면에 되쏜다. 전후가 바뀌어도 실이 발판에 붙는다. */
export function ranks(camera: PerspectiveCamera, lift: number, fold = 0) {
  const places = [[173, 559], [351, 427], [719, 427], [1087, 427], [903, 559], [540, 559]];
  return places.map(([x, y], i) => {
    const rear = i >= 1 && i <= 3;
    const dy = 588 * (1 - step(rear ? 0 : 0.37, rear ? 0.57 : 0.95, lift + 0.05 * Math.sin(i)));
    const nx = lerp(x, 490 + i * 9, fold);
    const ny = y + dy + fold * (rear ? 90 : -26);
    const ray = new Vector3(nx / 640 - 1, 1 - ny / 360, 0.4).unproject(camera).sub(camera.position);
    const z = (rear ? -1.13 : 1.02) + fold * (i - 2.5) * 0.6;
    const center = camera.position.clone().addScaledVector(ray, (z - camera.position.z) / ray.z);
    return deck(camera, i, center, 0.85, 0.58);
  });
}

function face(c: C, path: XY[], color: string, w: number) {
  poly(c, path, undefined, color, w);
}
function rim(c: C, d: Deck, accent: string, w: number) {
  face(c, d.top.slice(0, 25), accent, w);
  const p = d.top.slice(2, 11).map(([x, y]): XY => [x, y - w * 0.2]);
  face(c, p, white, w * 0.38);
}

export function podium(f: Shot, d: Deck, lit: number) {
  const { c, t } = f;
  const { x, y, scale: k, top, foot, id } = d;
  const w = clamp(k * 0.038, 1.6, 7);
  const accent = id % 2 ? '#ff8c91' : mint;
  const body = grad(c, x - k, y, x + k, y, plum, accent, cream, accent, '#9b4a76');
  // 위에서 내려다볼 때 밑면이 작은 원 안으로 숨는다.
  const wall = [...top.slice(0, 25), ...foot.slice(0, 25).reverse()];
  poly(c, wall, body, dusk, w);
  for (let j = 1; j < 24; j++) {
    face(c, [top[j], foot[j]], j % 2 ? '#591e4740' : '#fff8de9e', w * 0.62);
  }
  face(c, foot.slice(0, 25), '#391735', w * 1.24);
  face(c, foot.slice(1, 24), gold, w * 0.59);
  poly(c, top, grad(c, x - k, y - k * 0.6, x + k, y + k, white, '#ffe3bb', '#eba586'), plum, w * 1.6);
  const inset = (s: number) => top.map(([px, py]): XY => [lerp(x, px, s), lerp(y, py, s)]);
  face(c, inset(0.92), '#bd64547e', w * 0.52);
  c.save();
  c.setLineDash([w, w * 1.7]);
  face(c, inset(0.83), '#cc685ca6', w * 0.43);
  c.restore();
  if (id === 5) {
    const j = 32;
    face(c, [inset(0.75)[j], top[j]], '#cb6948', w);
    sparkle(c, ...top[j], w * (3.5 + 1.7 * Math.sin(t * 5)), white);
  }
  rim(c, d, lit > 0.45 ? gold : accent, w * 1.12);
  if (lit > 0) {
    fade(c, lit);
    sparkle(c, ...top[7], w * 4, white);
    c.restore();
  }
}

/** 뒤 발판부터 칠하고 실을 그 밑에 고정한다. 위에서 보이는 실제 고리와 탁자 자국이 일치한다. */
export function perform(
  f: Shot, decks: Deck[], actor: (d: Deck) => void,
  { reveal = 1, stains = 0, empty = -1 }: { reveal?: number; stains?: number; empty?: number } = {},
) {
  const { c, voice, t } = f;
  if (stains > 0) {
    fade(c, stains);
    seats.forEach(([x, y], i) => ring(c, x, y + 3, 93, 0.91, '#ffd587', i === 5, t));
    c.restore();
  }
  decks.forEach((d, i) => {
    if (decks.length === 1) return;
    const b = decks[(i + 1) % decks.length].anchor;
    const a = d.anchor;
    thread(c, {
      a, b, sag: 13 * (1 - stains) + 2, amp: 4 * voice, phase: t * 1.6,
      width: clamp(d.scale * 0.059, 2, 8), ink: i % 2 ? peach : '#ffd579', edge: '#481f4e',
    });
  });
  const order = [...decks].sort((a, b) => b.depth - a.depth);
  for (const d of order) {
    const { x, y, scale, id } = d;
    if (x < -600 || x > 1880 || y > 1480) continue;
    const lit = (0.5 + 0.5 * Math.cos((f.beat - id / 2) * Math.PI)) * reveal;
    contact(c, x, d.anchor[1], 1.29 * scale, scale * 0.34, 0.25);
    podium(f, d, lit);
    if (d.id !== empty) contact(c, x, y, 0.72 * scale, scale * 0.19, 0.34);
    actor(d);
  }
}

/** 부채꼴 햇살 없이 휜 종이 띠와 긴 측광을 여러 깊이에 둔다. */
export function theatre(f: Shot, shift: number, energy: number) {
  const { c, t, pulse } = f;
  field(c, '#251c39', '#6b3160', '#311e43');
  fade(c, energy);
  c.fillStyle = grad(c, 0, 130, 0, 700, '#d04e7000', '#ec6b78ba', '#4c1e49');
  c.fillRect(0, 0, 1280, 720);
  for (const side of [-1, 1]) {
    light(c, 640 + side * (569 + 134 * Math.cos(shift + t * 0.78)), 209, side * 0.31, side === 1 ? '#ffb778' : '#68e7e3');
  }
  c.restore();
  // 3단 종이 곡선. 같은 각도로 돌 때도 각 층을 다른 속도로 따라가게 한다.
  for (let j = 0; j < 3; j++) {
    const pts: XY[] = [];
    for (let i = 0; i <= 53; i++) {
      const x = i * 28 - 92;
      const a = x / (336 + j * 165) + 0.42 * shift + j * 1.9 + t * 0.31;
      pts.push([x, 536 + 104 * j + (164 + 35 * j) * Math.sin(a)]);
    }
    const col = ['#e062865c', '#28122d7a', '#15153492'][j];
    ribbon(c, pts, 100 + j * 50, col);
    poly(c, pts, undefined, j === 0 ? '#ffc2a36e' : '#ffdfbf35', 1.9);
  }
  for (let i = 0; i < 77; i++) {
    const k = hash(108 + i);
    const x = ((hash(i + 16) + 12 - shift * (0.05 + k * 0.21) + t * 0.008) % 1) * 1400 - 60;
    const y = 635 - hash(i + 91) * 681 + 24 * Math.sin(t + i);
    const r = (1.6 + k * k * 5) * (0.78 + 0.42 * Math.sin(i + t * 3.3));
    if (i % 8 === 0) sparkle(c, x, y, r * 2.3 + pulse * 4, cream, 0.15);
    else oval(c, x, y, r, r, i % 2 ? '#ffd0ab6b' : '#f382ad75');
  }
  if (energy > 0.55) {
    fade(c, step(0.55, 1, energy));
    for (let i = 0; i < 14; i++) {
      const x = hash(i + 453) * 1470 - 92 + Math.sin(t + i) * 46;
      const y = ((t * 0.18 + hash(i + 103)) % 1) * 900 - 90;
      foldHeart(c, x, y, 12 + 11 * hash(i + 29), t + i, t * 2.6 + i, i % 3 ? gum : mint, cream);
    }
    c.restore();
  }
}
