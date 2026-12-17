// 손 클로즈업 — 손가락마다 세 마디(뿌리·가운데·끝)를 3D로 굽혀 화면에 투영한다.
// 예전 손(손가락을 한 덩어리로 칠하고 선만 그음, 엄지가 새끼 쪽, 모든 손가락이 같은 각도로 굽음)은
// 덩어리에 선을 그은 장갑처럼 보였다(사용자: 다이얼 돌리는 손가락이 너무 단순하다 — 2026-12-18).
// 손가락마다 따로 윤곽을 두고(새끼 → 검지 순으로 겹침), 마디마다 굽는 정도를 다르게, 엄지는 검지 쪽, 손톱·마디 주름·손등 마디.
//
// 손 좌표(단위 = s): 손목 가운데가 원점, 손가락이 +x, 검지·엄지 쪽이 +y. z는 손바닥 쪽(손등을 보는 눈에서 멀어짐).
// tilt = 0이면 손등을 바로 위에서(굽힌 손가락은 화면 안쪽으로 짧아진다), 클수록 옆에서(굽힌 손가락이 화면 아래로 내려간다).
import { clamp } from '../../engine';
import { AYA_CARD } from './aya';
import { COL, type Ctx, type Pt } from './kit';

type V3 = [number, number, number];

export interface HandLook {
  /** 모든 손가락의 굽힘 0(편 손) ~ 1(주먹) — 새끼 쪽이 조금 더 굽는다 */
  curl?: number;
  /** 손가락마다 굽힘 [검지, 중지, 약지, 새끼] — 있으면 curl 대신 */
  curls?: [number, number, number, number];
  /** 엄지 굽힘(기본 curl × 0.8) — 굽힐수록 손바닥 쪽으로 넘어온다 */
  thumb?: number;
  /** 보는 각 — 0 위에서, 0.6(기본) 비스듬히 옆에서 */
  tilt?: number;
  /** 좌우 손 바꾸기(엄지가 화면 −y 쪽으로) */
  mirror?: boolean;
  /** 손가락 벌림(기본 1) */
  spread?: number;
  skin?: string;
  ink?: string;
  /** 비치는 흰 소매 */
  sleeve?: string;
  /** 금색 프릴 소맷부리 */
  cuff?: string;
  lw?: number;
  /** 소매를 그리지 않음 */
  bare?: boolean;
  /** 한 색으로만(그림자) */
  silhouette?: string;
  /** 손바닥 쪽 빗금 그늘의 진하기(기본 0.2) */
  shade?: number;
}

/** 검지·중지·약지·새끼 — 뿌리 자리(손등 위), 길이, 뿌리 굵기(반지름), 벌림 각 */
const FINGERS: { base: [number, number]; len: number; r: number; yaw: number }[] = [
  { base: [0.552, 0.152], len: 0.43, r: 0.052, yaw: 0.09 },
  { base: [0.585, 0.05], len: 0.48, r: 0.054, yaw: 0.02 },
  { base: [0.565, -0.054], len: 0.45, r: 0.051, yaw: -0.05 },
  { base: [0.505, -0.152], len: 0.35, r: 0.045, yaw: -0.12 },
];
/** 마디 길이 비율(뿌리·가운데·끝)과 굽힘 비율 — 가운데 마디가 가장 많이 굽는다 */
const PHALANX = [0.46, 0.3, 0.24];
const BEND = [1.25, 1.75, 1.0];
/** 손등(위에서 본 윤곽, z = 0) — 손목 새끼 쪽 → 새끼 마디 → 손가락 뿌리를 지나 → 검지 바깥 → 엄지 쪽 → 손목 */
const PALM: [number, number][] = [
  [-0.04, -0.185],
  [0.2, -0.205],
  [0.42, -0.2],
  [0.5, -0.185],
  [0.545, -0.11],
  [0.582, -0.01],
  [0.588, 0.08],
  [0.565, 0.175],
  [0.52, 0.205],
  [0.36, 0.215],
  [0.2, 0.218],
  [-0.04, 0.195],
];
const PALM_THICK = 0.11;

interface Seg {
  a: Pt;
  b: Pt;
  ra: number;
  rb: number;
  /** 이 마디가 시작할 때까지 굽은 각 */
  bent: number;
}

/**
 * 손 — (x, y) 손목 가운데, s 손 크기(px, 손목~가운뎃손가락 끝 ≈ 1.07s), rot 회전(손가락이 가리키는 방향).
 * 소매는 손목에서 −x 쪽으로 화면 밖까지. 손목 위·아래 가장자리와 검지 끝(화면 좌표)을 돌려준다.
 */
export function drawHand(c: Ctx, x: number, y: number, s: number, rot: number, o: HandLook = {}) {
  const base = clamp(o.curl ?? 0.1);
  const curls = o.curls ?? ([base * 0.94, base, base * 1.06, base * 1.12] as [number, number, number, number]);
  const kt = clamp(o.thumb ?? base * 0.8);
  const tilt = o.tilt ?? 0.6;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const spread = o.spread ?? 1;
  const skin = o.silhouette ?? o.skin ?? AYA_CARD.skin;
  const ink = o.ink ?? COL.ink;
  const lw = (o.lw ?? Math.max(2, s * 0.012)) / s;
  const proj = (p: V3): Pt => [p[0], p[1] * ct + p[2] * st];
  const depth = (p: V3) => -p[1] * st + p[2] * ct;

  // ── 손가락 마디(3D → 화면) ──
  const fingers = FINGERS.map((F, i) => {
    const k = clamp(curls[i]);
    const yaw = F.yaw * spread;
    let p: V3 = [F.base[0], F.base[1], 0];
    let phi = 0;
    let r = F.r;
    const segs: Seg[] = [];
    let tipDir: V3 = [1, 0, 0];
    for (let j = 0; j < 3; j++) {
      const bent = phi;
      phi += BEND[j] * k;
      const L = F.len * PHALANX[j];
      const d: V3 = [Math.cos(phi) * Math.cos(yaw), Math.cos(phi) * Math.sin(yaw), Math.sin(phi)];
      const q: V3 = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L];
      const r2 = F.r * (1 - 0.1 * (j + 1));
      segs.push({ a: proj(p), b: proj(q), ra: r, rb: r2, bent });
      p = q;
      r = r2;
      tipDir = d;
    }
    // 손톱이 보이는 정도 — 끝 마디 손등 쪽이 눈을 향하는 만큼
    const n: V3 = [Math.sin(phi) * Math.cos(yaw), Math.sin(phi) * Math.sin(yaw), -Math.cos(phi)];
    const facing = n[1] * st - n[2] * ct;
    return { segs, tip: proj(p), tipDir, phi, facing, depth: depth([F.base[0], F.base[1], 0]), k };
  });

  // ── 엄지(검지 쪽 손목에서) — 굽힐수록 손바닥 쪽·안쪽으로 ──
  const thumb = (() => {
    const yaw0 = 0.36 - 0.75 * kt;
    let p: V3 = [0.14, 0.145, 0.03];
    let pitch = 0.1 + 0.55 * kt;
    const lens = [0.18, 0.145, 0.12];
    const rads = [0.066, 0.058, 0.05, 0.044];
    const segs: Seg[] = [];
    let yaw = yaw0;
    for (let j = 0; j < 3; j++) {
      const bent = pitch;
      if (j > 0) {
        pitch += (0.18 + 0.5 * kt) * (j === 1 ? 0.8 : 1);
        yaw -= 0.25 * kt;
      }
      const d: V3 = [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)];
      const q: V3 = [p[0] + d[0] * lens[j], p[1] + d[1] * lens[j], p[2] + d[2] * lens[j]];
      segs.push({ a: proj(p), b: proj(q), ra: rads[j], rb: rads[j + 1], bent });
      p = q;
    }
    const n: V3 = [Math.sin(pitch) * Math.cos(yaw), Math.sin(pitch) * Math.sin(yaw), -Math.cos(pitch)];
    return { segs, tip: proj(p), facing: n[1] * st - n[2] * ct, front: tilt > 0.3 };
  })();

  // ── 경로 ──
  const capsule = (sg: { a: Pt; b: Pt; ra: number; rb: number }) => {
    const th = Math.atan2(sg.b[1] - sg.a[1], sg.b[0] - sg.a[0]);
    c.moveTo(sg.a[0] + Math.cos(th + Math.PI / 2) * sg.ra, sg.a[1] + Math.sin(th + Math.PI / 2) * sg.ra);
    c.arc(sg.a[0], sg.a[1], sg.ra, th + Math.PI / 2, th + Math.PI * 1.5);
    c.arc(sg.b[0], sg.b[1], sg.rb, th - Math.PI / 2, th + Math.PI / 2);
    c.closePath();
  };
  const palmPoly = (dz: number) => {
    PALM.forEach(([px, py], i) => {
      const q = proj([px, py, dz]);
      if (i === 0) c.moveTo(q[0], q[1]);
      else c.lineTo(q[0], q[1]);
    });
    c.closePath();
  };
  // 손등은 위 면과 손바닥 쪽 두께를 함께(옆에서 보면 아래로 두께가 보인다)
  const palmPath = () => {
    for (let i = 0; i <= 3; i++) palmPoly((PALM_THICK * i) / 3);
  };
  /** 한 조각 — 윤곽(굵게 그은 선) 위에 살색. clipOut이면 손등 안쪽에서는 윤곽을 지운다(손가락 뿌리가 손등에 이어지게) */
  const piece = (draw: () => void, clipOut = false) => {
    // 실루엣(그림자)은 조각을 한 path에 모아 끝에 한 번 칠한다 — 반투명 그림자에서 겹친 자리가 진해지지 않게(조각은 모두 시계 방향)
    if (o.silhouette) {
      draw();
      return;
    }
    c.save();
    if (clipOut) {
      c.beginPath();
      c.rect(-4, -4, 8, 8);
      palmPoly(0);
      c.clip('evenodd');
    }
    c.strokeStyle = ink;
    c.lineWidth = lw * 2;
    c.lineJoin = 'round';
    c.beginPath();
    draw();
    c.stroke();
    c.restore();
    c.fillStyle = skin;
    c.beginPath();
    draw();
    c.fill();
  };
  const UNDER = 1.45;

  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, o.mirror ? -s : s);
  if (o.silhouette) c.beginPath();

  // 1) 손바닥 밑으로 말려 들어간 마디(주먹 쥔 손가락 끝)
  for (const F of [...fingers].reverse()) {
    const under = F.segs.filter((sg) => sg.bent > UNDER);
    if (under.length) piece(() => under.forEach(capsule));
  }
  if (!thumb.front) piece(() => thumb.segs.forEach(capsule));
  // 2) 손등
  piece(palmPath);
  // 3) 손가락 — 뒤(새끼)에서 앞(검지)으로 하나씩 윤곽째. 손등 안쪽의 윤곽은 지워 뿌리가 손등에 이어진다
  const order = [...fingers].sort((a, b) => b.depth - a.depth);
  for (const F of order) {
    const vis = F.segs.filter((sg) => sg.bent <= UNDER);
    if (vis.length) piece(() => vis.forEach(capsule), true);
  }
  if (thumb.front) piece(() => thumb.segs.forEach(capsule), true);

  if (!o.silhouette) {
    const thin = lw * 0.75;
    // 4) 손바닥 쪽 그늘(판화 빗금) — 손 전체 모양 안, 아래쪽만
    const shade = o.shade ?? 0.2;
    if (shade > 0) {
      c.save();
      c.beginPath();
      palmPath();
      for (const F of fingers) F.segs.forEach(capsule);
      thumb.segs.forEach(capsule);
      c.clip();
      c.strokeStyle = ink;
      c.globalAlpha *= shade;
      c.lineWidth = thin * 0.9;
      c.beginPath();
      const from = 0.06 * ct + 0.05 * st;
      for (let k = -0.4; k < 1.4; k += 0.042) {
        c.moveTo(k, from);
        c.lineTo(k + 0.16, from + 0.36);
      }
      c.stroke();
      c.restore();
    }
    // 5) 손등 마디(굽힐수록 도드라진다)와 가운데 마디 주름, 손톱
    c.save();
    c.strokeStyle = ink;
    c.lineCap = 'round';
    c.lineWidth = thin;
    for (const F of fingers) {
      const s0 = F.segs[0];
      if (F.k > 0.25) {
        const th = Math.atan2(s0.b[1] - s0.a[1], s0.b[0] - s0.a[0]);
        c.globalAlpha = 0.35 * clamp((F.k - 0.25) * 2);
        c.beginPath();
        c.arc(s0.a[0], s0.a[1], s0.ra * 0.85, th - 1.1, th + 1.1);
        c.stroke();
      }
      const s1 = F.segs[1];
      if (s1.bent <= UNDER && F.facing > 0.2) {
        const th = Math.atan2(s1.b[1] - s1.a[1], s1.b[0] - s1.a[0]);
        const nx = Math.cos(th + Math.PI / 2);
        const ny = Math.sin(th + Math.PI / 2);
        c.globalAlpha = 0.4;
        c.beginPath();
        for (const dd of [-0.012, 0.01]) {
          const cx = s1.a[0] + Math.cos(th) * dd;
          const cy = s1.a[1] + Math.sin(th) * dd;
          c.moveTo(cx - nx * s1.ra * 0.45, cy - ny * s1.ra * 0.45);
          c.quadraticCurveTo(cx + Math.cos(th) * 0.008, cy + Math.sin(th) * 0.008, cx + nx * s1.ra * 0.45, cy + ny * s1.ra * 0.45);
        }
        c.stroke();
      }
    }
    c.globalAlpha = 1;
    const nail = (sg: Seg, facing: number) => {
      if (sg.bent > UNDER || facing < 0.25) return;
      const th = Math.atan2(sg.b[1] - sg.a[1], sg.b[0] - sg.a[0]);
      const len = Math.hypot(sg.b[0] - sg.a[0], sg.b[1] - sg.a[1]);
      const nl = Math.max(sg.rb * 1.1, len * 0.48);
      const nw = sg.rb * 1.25 * clamp(facing * 1.3);
      c.save();
      c.translate(sg.b[0] - Math.cos(th) * (nl * 0.5 + sg.rb * 0.15), sg.b[1] - Math.sin(th) * (nl * 0.5 + sg.rb * 0.15));
      c.rotate(th);
      c.fillStyle = '#fff3ee';
      c.beginPath();
      c.roundRect(-nl / 2, -nw / 2, nl, nw, [nw * 0.2, nw * 0.5, nw * 0.5, nw * 0.2]);
      c.fill();
      c.lineWidth = thin * 0.8;
      c.stroke();
      c.restore();
    };
    for (const F of fingers) nail(F.segs[2], F.facing);
    if (thumb.front) nail(thumb.segs[2], thumb.facing * 0.8);
    c.restore();
  }

  // 6) 소매 — 손목에서 화면 밖으로 넓어지는 비치는 흰 소매 + 금색 프릴 소맷부리
  if (!o.bare) {
    const sleeve = () => {
      c.moveTo(0.02, -0.27);
      c.lineTo(0.02, 0.27);
      c.lineTo(-3, 0.42);
      c.lineTo(-3, -0.42);
      c.closePath();
    };
    const cuffPath = () => {
      c.moveTo(-0.16, -0.3);
      for (let i = 0; i <= 6; i++) {
        const yy = -0.3 + (0.6 * i) / 6;
        c.quadraticCurveTo(0.06, yy + 0.05, -0.02, yy + 0.1);
      }
      c.lineTo(-0.16, 0.3);
      c.closePath();
    };
    if (o.silhouette) {
      sleeve();
      cuffPath();
    } else {
      const fillWith = (draw: () => void, color: string) => {
        c.strokeStyle = ink;
        c.lineWidth = lw * 2;
        c.lineJoin = 'round';
        c.beginPath();
        draw();
        c.stroke();
        c.fillStyle = color;
        c.beginPath();
        draw();
        c.fill();
      };
      fillWith(sleeve, o.sleeve ?? AYA_CARD.dress);
      fillWith(cuffPath, o.cuff ?? AYA_CARD.accent);
    }
  }
  if (o.silhouette) {
    c.fillStyle = o.silhouette;
    c.fill();
  }
  c.restore();

  const my = o.mirror ? -1 : 1;
  const to = (lx: number, ly: number): Pt => [x + s * (lx * Math.cos(rot) - ly * my * Math.sin(rot)), y + s * (lx * Math.sin(rot) + ly * my * Math.cos(rot))];
  return { top: to(0.08, -0.24), bottom: to(0.08, 0.24), wrist: to(0.08, 0), tip: to(fingers[0].tip[0], fingers[0].tip[1]) };
}

/** 검지 끝의 손 좌표(펴진 검지) — 손목 자리를 거꾸로 잡을 때 */
export function indexTipLocal(o: Pick<HandLook, 'curls' | 'tilt'> = {}): Pt {
  const k = clamp(o.curls?.[0] ?? 0);
  const tilt = o.tilt ?? 0.75;
  const F = FINGERS[0];
  let p: V3 = [F.base[0], F.base[1], 0];
  let phi = 0;
  for (let j = 0; j < 3; j++) {
    phi += BEND[j] * k;
    const L = F.len * PHALANX[j];
    p = [p[0] + Math.cos(phi) * Math.cos(F.yaw) * L, p[1] + Math.cos(phi) * Math.sin(F.yaw) * L, p[2] + Math.sin(phi) * L];
  }
  return [p[0], p[1] * Math.cos(tilt) + p[2] * Math.sin(tilt)];
}
