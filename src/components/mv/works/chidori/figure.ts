// 千鳥의 아야 — 바람에 날리는 사람. 뼈대(관절·자세)는 踊의 pose.ts를 그대로 쓰고, 옷·머리는 이 곡에 맞게 다시 그린다.
// 전신 그림 고증(D:\cache\ayauke-mv\ref\aya-fullbody\fullbody-hq.jpg): 흰 오프숄더 세일러 원피스 — 노란 세일러 깃(흰 줄),
// 연보라 스카프 타이, 어깨 아래 흰 프릴 케이프(금색 테), 비치는 흰 긴소매(금색 프릴 소맷부리), 노란 허리 리본,
// 흰 주름치마(금색 줄 두 개) + 금색 프릴 밑단, 금색 통굽 샌들. 연보라 긴 생머리(끝이 푸름), 노란 더듬이 머리, 등나무 꽃 머리 장식.
//
// 이 곡 움직임의 주인공은 바람이다: 머리카락은 가닥(strand)마다 뿌리에서 끝으로 갈수록 바람 쪽으로 눕고 물결이 끝으로 흘러가며,
// 치맛자락·스카프 끝·더듬이 머리가 같은 바람을 받는다. 얼굴에 눈·입은 그리지 않는다(검수 목록).
import { TAU, clamp, lerp } from '../../engine';
import { mixHex } from '../../paint';
import { type Pose, type Pt, cap, dot, joints, shape } from '../odo/pose';
import type { Ctx } from './kit';

export interface AyaPalette {
  hair: string;
  /** 머리끝(푸른 기) */
  hairTip: string;
  skin: string;
  dress: string;
  /** 노란 깃 테·허리 리본·소맷부리·밑단 프릴·샌들·더듬이 머리 */
  accent: string;
  tie: string;
  flower: string;
  flowerCore: string;
  /** 바깥 윤곽선(쪽빛) */
  line: string;
}

/** 한낮 햇빛 아래의 아야 */
export const AYA_DAY: AyaPalette = {
  hair: '#c4aef4',
  hairTip: '#8d9ee6',
  skin: '#ffe7de',
  dress: '#fbfaf6',
  accent: '#f2c94c',
  tie: '#9b80d8',
  flower: '#f5efff',
  flowerCore: '#a98be0',
  line: '#2b4a7a',
};

export interface AyaOpts {
  t: number;
  /** 바람 — 부는 방향과 세기, 화면 기준(-1 왼쪽으로 ~ 1 오른쪽으로). 0이면 머리가 늘어진다 */
  wind: number;
  pal?: AyaPalette;
  /** 한 색 실루엣(역광) — 주면 옷·머리 색 없이 이 색 하나로 */
  silhouette?: string;
  /** 바깥 윤곽선 굵기(키 비율). 기본 0.0045, 0이면 없음 */
  outline?: number;
  flip?: boolean;
  alpha?: number;
  /** 노란 세일러 깃(흰 줄)을 목둘레에 그리고 프릴 케이프 단에 옅은 선을 넣음 — 만개화(2026-12-07 사용자: 목의 카라를 살려 달라) */
  sailor?: boolean;
  /**
   * 트윈테일 + 베레모(귀여워서 미안해 클립 2026.03.12의 머리) — 관자놀이 위에서 높이 묶은 두 갈래가 긴 머리와 비슷한 길이(허벅지께)로
   * 내려오고, 묶은 자리에 검은 리본, 정수리에 검은 베레모, 머리카락에 작은 하트·별 핀. 등나무 꽃 장식은 없다.
   */
  twin?: TwinHair;
  /**
   * 긴 생머리 + 베레모(Santa Tell Me 클립 2026.11.07의 머리) — 크게 기울여 쓴 베레모(보는 쪽 오른쪽이 내려오고 머리 밖으로 부풂),
   * 보는 쪽 오른쪽 위에 네모 배지. 꽃 머리핀은 모자 테 아래 관자놀이로 내려온다. 바보털은 모자에 가려진다(트윈테일 베레모와 같은 규칙).
   */
  hat?: Hat;
}

export interface Hat {
  color: string;
  /** 네모 배지 바탕색(없으면 배지 없음) */
  badge?: string;
  /** 배지의 'A' 글자 색 */
  mark?: string;
}

export interface TwinHair {
  ribbon: string;
  beret: string;
  pin: string;
  /** 두 갈래를 머리 쪽 묶은 자리를 축으로 흔드는 각(라디안, +는 화면 오른쪽으로) — 박마다 통통 튀게 부르는 쪽이 준다 */
  swing?: number;
  /** 베레모 생략(실루엣 비교 등) */
  noBeret?: boolean;
}

/** 아야 한 명. (x, ground)가 발 닿는 바닥, h가 키 */
export function aya(c: Ctx, x: number, ground: number, h: number, pose: Pose, o: AyaOpts) {
  const pal = o.pal ?? AYA_DAY;
  const j = joints(pose, true);
  const face = j.face;
  // 뒤집어 그리면 화면 기준 바람도 뒤집어 넣어야 같은 쪽으로 날린다
  const wind = clamp(o.flip ? -o.wind : o.wind, -1, 1);
  const aw = Math.abs(wind);
  const t = o.t;
  // 펄럭임 속도 — 가장 센 바람에서도 1초에 한 번 남짓(2026-12-06 사용자: 최고 속도가 좀 빠르다)
  const fl = (seed: number, speed = 6) => Math.sin(t * speed + seed);

  c.save();
  c.translate(x, ground);
  if (o.flip) c.scale(-1, 1);
  c.scale(h, h);
  c.globalAlpha *= o.alpha ?? 1;

  const hx = j.head[0];
  const hy = j.head[1];
  const sideK = 1 - 0.55 * face;
  const up: Pt = [Math.sin(pose.lean), -Math.cos(pose.lean)];
  const sd: Pt = [Math.cos(pose.lean), Math.sin(pose.lean)];
  const spine = Math.hypot(j.neck[0] - j.hip[0], j.neck[1] - j.hip[1]);
  const waist: Pt = [j.hip[0] + up[0] * spine * 0.4, j.hip[1] + up[1] * spine * 0.4];
  const wW = 0.04 * lerp(1, 0.8, face);
  const wl: Pt = [waist[0] - sd[0] * wW, waist[1] - sd[1] * wW];
  const wr: Pt = [waist[0] + sd[0] * wW, waist[1] + sd[1] * wW];
  const nw = 1 - 0.6 * face;
  const B = (u: number, v: number): Pt => [j.neck[0] + sd[0] * u * nw - up[0] * v, j.neck[1] + sd[1] * u * nw - up[1] * v];
  const limbs = [[j.lhip, j.lk, j.lf, j.lt], [j.rhip, j.rk, j.rf, j.rt]] as const;
  const armsOf = [[j.ls, j.le, j.lh, j.lhand], [j.rs, j.re, j.rh, j.rhand]] as const;

  // ── 머리카락 ──
  // 뒷머리는 한 덩어리(매끈한 윤곽 + 갈라진 끝)로 두고, 윤곽의 각 점을 '머리에서 얼마나 내려왔나(u)'만큼 머리 중심을 축으로
  // 돌려 바람 쪽으로 눕힌다 — 가닥을 따로 그리면 납작한 띠가 늘어선 것처럼 뻣뻣해 보였다. 끝으로 갈수록 물결이 흘러간다.
  const hairLen = Math.min(hy + 0.56, -0.06) - hy;
  const pivot: Pt = [hx - face * 0.02, hy - 0.02];
  const bend = (p0: Pt, give = 1, seed = 0): Pt => {
    const u = clamp((p0[1] - hy) / hairLen, 0, 1.3); // 긴 끝(1 넘음)은 더 눕는다
    // 바람이 셀수록 끝쪽이 가운데로 모여 가늘게 흐른다(넓은 채로 돌리면 깃발처럼 보인다)
    const p: Pt = [hx + (p0[0] - hx) * (1 - 0.45 * aw * give * Math.pow(u, 1.4)), p0[1]];
    const a =
      -(wind * give * 0.98 * Math.pow(u, 0.85)) -
      (0.04 + 0.13 * aw) * give * u * Math.sin(t * (3.4 + 1.4 * aw) + seed - u * 5.5) -
      0.03 * u * Math.sin(t * 1.3 + seed * 0.5);
    const dx = p[0] - pivot[0];
    const dy = p[1] - pivot[1];
    return [pivot[0] + dx * Math.cos(a) - dy * Math.sin(a), pivot[1] + dx * Math.sin(a) + dy * Math.cos(a)];
  };
  /** 바람 없을 때의 뒷머리 윤곽 — 관자놀이에서 어깨 바깥으로 넓어져 허리 아래 일곱 갈래 끝으로 */
  const hairRest = (): { pts: Pt[]; seeds: number[] } => {
    const bottom = hy + hairLen;
    const wB = 0.165 * sideK;
    const lag = -pose.lean * 0.2 - face * 0.07;
    const off = -face * 0.03;
    const pts: Pt[] = [
      [hx - 0.08 * sideK + off, hy - 0.04],
      [hx - 0.104 * sideK + off, hy + hairLen * 0.2],
      [hx - 0.12 * sideK + lag * 0.35 + off, hy + hairLen * 0.6],
      [hx - wB + lag + off, bottom - 0.03],
    ];
    const seeds = [0, 0, 0, 0];
    const tips = 7;
    for (let i = 0; i < tips; i++) {
      const u0 = -wB + (i / tips) * wB * 2;
      const u1 = -wB + ((i + 1) / tips) * wB * 2;
      // 끝 길이를 들쭉날쭉하게 — 바람에 누우면 이 차이가 흐름 방향의 길이 차가 된다
      const drop = 0.012 + 0.03 * [0.35, 0.8, 0.15, 1, 0.5, 0.7, 0.25][i];
      const tip: Pt = [hx + (u0 + u1) / 2 + lag * 1.1 + off, bottom + drop];
      pts.push([hx + u0 + lag + off, bottom - 0.008], tip, tip);
      seeds.push(i * 0.5, i * 0.5 + 0.25, i * 0.5 + 0.25);
    }
    pts.push(
      [hx + wB + lag + off, bottom - 0.03],
      [hx + 0.12 * sideK + lag * 0.35 + off, hy + hairLen * 0.6],
      [hx + 0.104 * sideK + off, hy + hairLen * 0.2],
      [hx + 0.08 * sideK + off, hy - 0.04],
      [hx + off, hy - 0.095],
    );
    seeds.push(0, 0, 0, 0, 0);
    return { pts, seeds };
  };
  const twin = o.twin;
  // ── 트윈테일 ──
  // 묶은 자리(관자놀이 위)에서 바깥으로 한 번 부풀었다가 아래로 늘어지는 굵은 다발. 가운데 선을 따라 폭을 주고, 끝은 두세 갈래로 갈라진다.
  // 바람은 끝으로 갈수록 크게, 흔들림(swing)은 묶은 자리를 축으로 돌린다 — 박마다 통통 튀는 2차 움직임은 부르는 쪽이 swing으로 준다.
  const tailLen = Math.max(0.3, hairLen + 0.02);
  // 묶은 자리는 머리 옆 이마 높이(방송 화면 기준). 정수리까지 올리면 과해 보이고(시안 2차),
  // 얼굴 옆에 붙어 곧게 떨어지면 긴 생머리로 읽힌다(시안 1차) — 묶은 자리 바로 아래만 살짝 바깥으로 띄운다
  const tieAt = (s: number): Pt => [hx + s * 0.09 * sideK - face * 0.02, hy - 0.035];
  const tailMid = (s: number, u: number): Pt => {
    const T = tieAt(s);
    // 묶은 자리에서 위·바깥으로 한 번 솟았다가(고리) 얼굴에서 떨어져 바깥으로 크게 부풀고, 아래에서 살짝 안으로 모인다
    const out = 0.018 + 0.05 * Math.sin(Math.min(1, u / 0.3) * (Math.PI / 2)) - 0.012 * clamp((u - 0.5) / 0.5);
    const lift = 0.016 * Math.sin(Math.PI * clamp(u / 0.2));
    const curl = 0.02 * u * Math.sin(u * 11 + s * 1.3 + t * 2.1); // 물결 진 굵은 웨이브(끝으로 갈수록 크게)
    const p: Pt = [T[0] + s * (out * sideK + curl) - pose.lean * 0.2 * u, T[1] + u * tailLen - lift];
    const a =
      -(wind * 0.95 * Math.pow(u, 0.85)) -
      (twin?.swing ?? 0) * Math.pow(u, 0.9) -
      (0.03 + 0.12 * aw) * u * Math.sin(t * (3.2 + 1.4 * aw) + s - u * 5);
    const dx = p[0] - T[0];
    const dy = p[1] - T[1];
    return [T[0] + dx * Math.cos(a) - dy * Math.sin(a), T[1] + dx * Math.sin(a) + dy * Math.cos(a)];
  };
  // 묶은 자리는 잘록하게, 바로 아래에서 통통하게 부풀고 끝으로 가늘어진다(가장자리가 물결져 웨이브가 보이게)
  const tailW = (u: number) =>
    (u < 0.18 ? lerp(0.012, 0.038, Math.sin((u / 0.18) * (Math.PI / 2))) : u < 0.7 ? lerp(0.038, 0.034, (u - 0.18) / 0.52) : lerp(0.034, 0.008, (u - 0.7) / 0.3)) *
    (1 + 0.12 * Math.sin(u * 22));
  const tail = (s: number) => {
    const N = 16;
    const L: Pt[] = [];
    const R: Pt[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const a = tailMid(s, Math.max(0, u - 0.03));
      const b = tailMid(s, Math.min(1, u + 0.03));
      const m = tailMid(s, u);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const n = Math.hypot(dx, dy) || 1;
      const w = tailW(u);
      L.push([m[0] - (dy / n) * w, m[1] + (dx / n) * w]);
      R.push([m[0] + (dy / n) * w, m[1] - (dx / n) * w]);
    }
    // 갈라진 끝 — 가운데 끝이 가장 길고 양옆이 짧다
    const end = tailMid(s, 1);
    const pre = tailMid(s, 0.93);
    const tipL: Pt = [lerp(L[N - 1][0], end[0], 0.5) - 0.004, end[1] - 0.006];
    const tipR: Pt = [lerp(R[N - 1][0], end[0], 0.5) + 0.004, end[1] - 0.01];
    const tipM: Pt = [end[0] + (end[0] - pre[0]) * 0.6, end[1] + 0.02];
    shape(c, [...L.slice(0, N), tipL, tipL, [lerp(L[N][0], end[0], 0.4), end[1] - 0.02], tipM, tipM, [lerp(R[N][0], end[0], 0.4), end[1] - 0.024], tipR, tipR, ...R.slice(0, N).reverse()]);
    dot(c, tieAt(s), 0.02);
  };
  const tailLines = () => {
    for (const s of [-1, 1]) {
      for (const k of [-0.5, 0.5]) {
        c.beginPath();
        for (let i = 2; i <= 14; i++) {
          const u = i / 16;
          const m = tailMid(s, u);
          const p: Pt = [m[0] + k * tailW(u) * 0.9, m[1]];
          if (i > 2) c.lineTo(p[0], p[1]);
          else c.moveTo(p[0], p[1]);
        }
        c.stroke();
      }
    }
  };
  /** 검은 리본 — 묶은 자리에 고리 둘과 짧은 끈 둘 */
  const ribbons = () => {
    for (const s of [-1, 1]) {
      const T = tieAt(s);
      // 고리 — 둥근 삼각 두 개(가위처럼 보이지 않게 끈보다 고리를 크게)
      const loop = (dx: number) =>
        shape(c, [T, [T[0] + dx, T[1] - 0.024], [T[0] + dx * 1.2, T[1] + 0.01], [T[0] + dx * 0.4, T[1] + 0.006]], true);
      loop(-0.03);
      loop(0.03);
      const fl2 = 0.004 * Math.sin(t * 4 + s);
      cap(c, T, [T[0] - 0.01 + wind * 0.03, T[1] + 0.05 + fl2], 0.005, 0.004);
      cap(c, T, [T[0] + 0.012 + wind * 0.03, T[1] + 0.046 - fl2], 0.005, 0.004);
      dot(c, T, 0.01);
    }
  };
  /** 검은 베레모 — 정수리에 비스듬히(보는 쪽 왼쪽이 내려옴), 꼭지 하나 */
  const beret = () => {
    const cx = hx - 0.012 * sideK + face * 0.01;
    const cy = hy - 0.078;
    const rot = -0.2;
    const pts: Pt[] = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      // 위쪽은 불룩, 아래쪽(이마 쪽)은 납작한 테
      const rx = 0.112 * sideK + 0.01;
      const ry = Math.sin(a) < 0 ? 0.06 : 0.022;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    shape(c, pts);
    dot(c, [cx + 0.012, cy - 0.066], 0.009);
  };
  /** 하트·별 핀 — 두 갈래 위에 번갈아 */
  const heart = (p: Pt, r: number) => {
    dot(c, [p[0] - r * 0.5, p[1] - r * 0.2], r * 0.55);
    dot(c, [p[0] + r * 0.5, p[1] - r * 0.2], r * 0.55);
    shape(c, [[p[0] - r * 1.02, p[1] - r * 0.05], [p[0] + r * 1.02, p[1] - r * 0.05], [p[0], p[1] + r * 1.05]], false);
  };
  const star = (p: Pt, r: number) => {
    const pts: Pt[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      pts.push([p[0] + Math.cos(a) * rr, p[1] + Math.sin(a) * rr]);
    }
    shape(c, pts, false);
  };
  const pins = () => {
    for (const s of [-1, 1]) {
      heart(tailMid(s, 0.34), 0.014);
      star(tailMid(s, 0.6), 0.015);
      heart(tailMid(s, 0.84), 0.011);
    }
  };

  const hairBack = () => {
    if (twin) {
      // 머리를 다 양갈래로 묶어 뒷머리는 없다(목덜미가 보임)
      tail(-1);
      tail(1);
      return;
    }
    const { pts, seeds } = hairRest();
    shape(c, pts.map((p, i) => bend(p, 1, seeds[i])));
    dot(c, pivot, 0.09);
  };
  /** 뒷머리 결 — 정수리에서 끝으로 흐르는 가는 선 몇 줄(같은 바람으로 휨) */
  const hairLines = () => {
    for (let k = 0; k < 6; k++) {
      const s = (k / 5) * 2 - 1;
      c.beginPath();
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        const wx = lerp(0.07, 0.15, u) * sideK * s * 0.8;
        const p = bend([hx + wx - face * 0.03 - pose.lean * 0.2 * u, hy + 0.02 + u * (hairLen - 0.02)], 1, k * 1.3);
        if (i) c.lineTo(p[0], p[1]);
        else c.moveTo(p[0], p[1]);
      }
      c.stroke();
    }
  };
  /** 흩날리는 잔머리 — 덩어리 끝에서 더 길게 빠져나온 가는 가닥 몇 올(바람이 셀수록 길다) */
  const flyaways = () => {
    for (let k = 0; k < 6; k++) {
      const s = (k / 5) * 2 - 1;
      const reach = 1.06 + (0.08 + 0.18 * aw) * (0.5 + 0.5 * Math.sin(k * 2.7 + 1));
      c.beginPath();
      for (let i = 0; i <= 8; i++) {
        const u = lerp(0.8, reach, i / 8);
        const wx = 0.13 * sideK * s * 0.75;
        const p = bend([hx + wx - face * 0.03 - pose.lean * 0.2 * u, hy + u * hairLen], 1, k * 0.5);
        if (i) c.lineTo(p[0], p[1]);
        else c.moveTo(p[0], p[1]);
      }
      c.stroke();
    }
  };
  /** 정수리 윤기 — 둥근 머리 위쪽의 밝은 띠 */
  const crownShine = () => {
    c.beginPath();
    c.arc(hx + face * 0.01, hy - 0.012, 0.072, Math.PI * 1.15, Math.PI * 1.85);
    c.stroke();
  };
  /** 옆머리 — 얼굴 바깥에서 가슴 앞으로. 몸 앞이라 바람을 조금 덜 받는다 */
  const sideLocks = () => {
    for (const s of [-1, 1]) {
      if (face > 0.6 && s < 0) continue; // 옆모습이면 앞쪽(오른쪽) 하나만
      const k = s * sideK;
      // 양갈래일 때는 턱선까지만(방송 화면) — 가슴까지 내리면 묶지 않은 생머리처럼 보인다
      const L = twin ? 0.5 : 1;
      const tip: Pt = [hx + k * 0.086, hy + 0.3 * L];
      const rest: Pt[] = [
        [hx + k * 0.07, hy - 0.01], [hx + k * 0.104, hy + 0.05 * L], [hx + k * 0.102, hy + 0.19 * L], tip, tip,
        [hx + k * 0.078, hy + 0.2 * L], [hx + k * 0.07, hy + 0.06 * L],
      ];
      shape(c, rest.map((p) => bend(p, 0.6, 20 + s)));
    }
  };
  /** 정수리~이마 앞머리 — 둥근 가닥 셋(끝을 뾰족하게 내리면 얼굴이 톱니로 잘린다). 바람에 앞머리 끝이 살짝 쏠림 */
  const fringe = () => {
    const d = wind * 0.012;
    const b = (dx: number, dy: number, k = 0): Pt => [hx + dx + d * k + face * 0.012, hy + dy];
    shape(c, [
      b(-0.086, 0.035), b(-0.092, -0.035), b(-0.06, -0.09), b(0, -0.102), b(0.06, -0.09), b(0.092, -0.035), b(0.086, 0.035),
      b(0.07, 0.012, 1), b(0.07, 0.012, 1), b(0.05, 0.022, 1), b(0.03, -0.016), b(0.03, -0.016), b(0.004, 0.024, 1), b(-0.022, -0.016), b(-0.022, -0.016),
      b(-0.046, 0.022, 1), b(-0.07, 0.012, 1), b(-0.07, 0.012, 1),
    ]);
  };
  /** 더듬이 머리 — 정수리에서 휘어 오르는 한 가닥, 바람에 흔들림 */
  const ahoge = () => {
    const sw = wind * 0.9 + 0.25 * aw * fl(3, 6);
    const a0: Pt = [hx - 0.004, hy - 0.092];
    const a1: Pt = [hx - 0.05 + sw * 0.03, hy - 0.185];
    const a2: Pt = [hx + 0.04 + sw * 0.06, hy - 0.15 + Math.abs(sw) * 0.02];
    const lft: Pt[] = [];
    const rgt: Pt[] = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const px = (1 - u) * (1 - u) * a0[0] + 2 * u * (1 - u) * a1[0] + u * u * a2[0];
      const py = (1 - u) * (1 - u) * a0[1] + 2 * u * (1 - u) * a1[1] + u * u * a2[1];
      const tx = 2 * (1 - u) * (a1[0] - a0[0]) + 2 * u * (a2[0] - a1[0]);
      const ty = 2 * (1 - u) * (a1[1] - a0[1]) + 2 * u * (a2[1] - a1[1]);
      const n = Math.hypot(tx, ty) || 1;
      const w = lerp(0.012, 0.003, u);
      lft.push([px - (ty / n) * w, py + (tx / n) * w]);
      rgt.push([px + (ty / n) * w, py - (tx / n) * w]);
    }
    shape(c, [...lft, ...rgt.reverse()], false);
  };
  // 등나무 꽃 머리 장식 — 오른쪽 위(보는 쪽에서). 베레모를 쓰면 모자 테 아래 관자놀이로
  // 옆모습이면 핀은 얼굴이 아니라 관자놀이(머리 가운데쯤)에 온다
  const flowerAt: Pt = o.hat ? [hx + lerp(0.084 * sideK, -0.004, face), hy - 0.026] : [hx + 0.074 * sideK, hy - 0.05];
  const flowerAt2: Pt = o.hat ? [hx + lerp(0.094 * sideK, 0.008, face), hy + 0.01] : [hx + 0.088 * sideK, hy - 0.012];
  /** 긴 생머리 위 베레모 — 테는 이마 위 머리선에, 위는 불룩하게 부풀어 보는 쪽 오른쪽 밖으로 넘친다. 옆모습이면 뒤로 밀린다 */
  const hatC: Pt = [hx + 0.016 * sideK - face * 0.02, hy - 0.07];
  const hatRot = 0.14 - face * 0.06;
  const hatAt = (x: number, y: number): Pt => [hatC[0] + x * Math.cos(hatRot) - y * Math.sin(hatRot), hatC[1] + x * Math.sin(hatRot) + y * Math.cos(hatRot)];
  const hatShape = () => {
    const pts: Pt[] = [];
    const rx = 0.138 * lerp(1, 0.86, face);
    for (let i = 0; i <= 20; i++) {
      // 위 반원(불룩) — 오른쪽 끝이 조금 더 길게 늘어진다
      const a = Math.PI + (i / 20) * Math.PI;
      const sag = Math.max(0, Math.cos(a)) * 0.014;
      pts.push(hatAt(Math.cos(a) * rx, Math.sin(a) * 0.084 + sag));
    }
    // 테(머리선을 따라 살짝 둥글게)
    pts.push(hatAt(rx * 0.92, 0.03), hatAt(rx * 0.4, 0.034), hatAt(-rx * 0.35, 0.03), hatAt(-rx * 0.9, 0.022));
    shape(c, pts);
  };
  const badgeShape = () => {
    const m = hatAt(0.07 * lerp(1, 0.8, face), -0.05);
    const r = 0.019;
    const q: Pt[] = [[-r, -r], [r, -r], [r, r], [-r, r]];
    const rot = hatRot + 0.12;
    shape(c, q.map(([x, y]) => [m[0] + x * Math.cos(rot) - y * Math.sin(rot), m[1] + x * Math.sin(rot) + y * Math.cos(rot)] as Pt), false);
  };
  const badgeMark = () => {
    const m = hatAt(0.07 * lerp(1, 0.8, face), -0.05);
    const rot = hatRot + 0.12;
    const p = (x: number, y: number): Pt => [m[0] + x * Math.cos(rot) - y * Math.sin(rot), m[1] + x * Math.sin(rot) + y * Math.cos(rot)];
    const a = p(-0.009, 0.011);
    const b = p(0, -0.011);
    const d = p(0.009, 0.011);
    const e = p(-0.0048, 0.0035);
    const f = p(0.0048, 0.0035);
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineTo(d[0], d[1]);
    c.moveTo(e[0], e[1]);
    c.lineTo(f[0], f[1]);
  };
  const flower = () => {
    for (const [at, r] of [[flowerAt, 0.017], [flowerAt2, 0.012]] as const) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2;
        dot(c, [at[0] + Math.cos(a) * r * 1.15, at[1] + Math.sin(a) * r * 1.15], r);
      }
    }
  };
  const flowerCore = () => {
    dot(c, flowerAt, 0.008);
    dot(c, flowerAt2, 0.006);
  };
  /** 보라 등나무 귀걸이 — 귀 아래 작은 송이, 바람에 흔들림 */
  const earrings = () => {
    for (const s of [-1, 1]) {
      if (face > 0.6 && s < 0) continue;
      const ex = hx + s * 0.064 * sideK + wind * 0.006 + face * 0.02;
      const ey = hy + 0.03;
      for (let k = 0; k < 3; k++) dot(c, [ex + wind * 0.004 * k, ey + 0.011 * k], 0.0062 - k * 0.0012);
    }
  };

  // ── 몸 ──
  // 무릎이 앞으로 나오면(pose.bend) 보는 사람에게 가까워져 조금 굵게 — 허벅지·정강이가 짧아지는 것과 함께 앞으로 굽힌 다리로 읽힌다
  const kneeZ = [j.lkz, j.rkz];
  const legs = () => {
    limbs.forEach(([hp, k, f], i) => {
      const kr = 0.028 * (1 + Math.max(0, kneeZ[i]) * 2.2);
      cap(c, hp, k, 0.038, kr);
      cap(c, k, f, kr, 0.019);
    });
  };
  /** 앞으로 굽힌 무릎 아래 그늘 — 무릎뼈 밑의 짧은 호 */
  const kneeShade = () => {
    limbs.forEach(([, k], i) => {
      const z = kneeZ[i];
      if (z < 0.02) return;
      c.save();
      c.globalAlpha *= Math.min(1, (z - 0.02) / 0.05) * 0.45;
      c.lineWidth = 0.004;
      c.lineCap = 'round';
      c.strokeStyle = pal.line;
      const r = 0.028 * (1 + z * 2.2) * 0.7;
      c.beginPath();
      c.arc(k[0], k[1] - r * 0.1, r, Math.PI * 0.2, Math.PI * 0.8);
      c.stroke();
      c.restore();
    });
  };
  const shoes = () => {
    for (const [, , f, tt] of limbs) {
      cap(c, f, tt, 0.024, 0.019);
      cap(c, [f[0], f[1] + 0.006], [tt[0], tt[1] + 0.006], 0.02, 0.017);
    }
  };
  /** 샌들 발등의 연보라 꽃 */
  const shoeFlowers = () => {
    for (const [, , f, tt] of limbs) dot(c, [lerp(f[0], tt[0], 0.55), lerp(f[1], tt[1], 0.55) - 0.006], 0.008);
  };
  const chest = () => {
    const nb: Pt = [j.neck[0] + up[0] * 0.004, j.neck[1] + up[1] * 0.004];
    cap(c, nb, j.ls, 0.017, 0.023);
    cap(c, nb, j.rs, 0.017, 0.023);
    shape(c, [nb, j.rs, B(0.07, 0.07), B(-0.07, 0.07), j.ls], false);
  };
  const bodice = () => {
    shape(c, [B(-0.075, 0.06), B(0.075, 0.06), wr, wl], false);
    cap(c, wl, wr, 0.012, 0.012);
  };
  // 치마 — 바람 쪽으로 자락이 밀리고(바람 반대쪽은 다리에 붙음), 단의 물결이 바람에 떤다
  const sw = wind * 0.055 - pose.lean * 0.09 - face * 0.02;
  const flare = (pose.dip ?? 0) * 1.4 + aw * 0.018;
  // 무릎이 앞으로 나오면 치마 앞자락이 무릎에 밀려 살짝 들린다
  const hemY = j.hip[1] + 0.115 - 0.3 * Math.max(0, (j.lkz + j.rkz) / 2);
  const skirtHalf = (side: number) => {
    const base = Math.max(0.15 * lerp(1, 0.8, face), (side < 0 ? j.hip[0] - j.lk[0] : j.rk[0] - j.hip[0]) + 0.07) + flare;
    return base + (side * wind > 0 ? aw * 0.03 : -aw * 0.035);
  };
  const skirtEdge = (side: number, k: number, widen = 0) =>
    lerp(j.hip[0] + side * (0.1 + flare * 0.5 + widen * 0.4), j.hip[0] + side * (skirtHalf(side) + widen) + sw, k);
  const skirt = (drop = 0, widen = 0, frills = 7, sagAmp = 0.022) => {
    const hem = hemY + drop;
    const x0 = skirtEdge(1, 1, widen);
    const x1 = skirtEdge(-1, 1, widen);
    // 바람 쪽 끝자락은 살짝 들린다
    const lift = (x: number) => -aw * 0.025 * clamp(((x - j.hip[0]) * Math.sign(wind || 1)) / 0.2, 0, 1);
    const pts: Pt[] = [wl, wl, wr, wr, [skirtEdge(1, 0, widen), j.hip[1] + 0.02], [x0, hem + lift(x0)], [x0, hem + lift(x0)]];
    for (let i = 0; i < frills; i++) {
      const a = lerp(x0, x1, (i + 0.5) / frills);
      const b = lerp(x0, x1, (i + 1) / frills);
      const sag = sagAmp + sagAmp * 0.45 * Math.sin(i * 1.7) + aw * 0.012 * fl(i * 1.3, 6);
      const yb = hem + 0.004 * Math.sin(i * 2.3) + lift(b);
      pts.push([a, hem + sag + lift(a)], [b, yb], [b, yb]);
    }
    pts.push([skirtEdge(-1, 0, widen), j.hip[1] + 0.02]);
    shape(c, pts);
  };
  const petticoat = () => skirt(0.026, 0.012, 12, 0.012);
  const stripes = () => {
    const top = j.hip[1] + 0.02;
    for (const off of [0.034, 0.054]) {
      const y = hemY - off;
      const k = (y - top) / (hemY - top);
      const k2 = (y + 0.008 - top) / (hemY - top);
      shape(c, [[skirtEdge(-1, k), y], [skirtEdge(1, k), y], [skirtEdge(1, k2), y + 0.008], [skirtEdge(-1, k2), y + 0.008]], false);
    }
  };
  /** 어깨 아래 프릴 케이프 — 두 겹 물결, 바람 쪽 끝이 들썩 */
  const collar = (trim = false) => {
    const tt = trim ? 0.012 : 0;
    // 세일러(만개화): 전신 그림처럼 바깥 끝이 팔 쪽으로 처져 어깨가 넓게 드러나고, 케이프가 조금 더 깊다
    const top: Pt[] = o.sailor
      ? [B(-0.11 - tt * 0.3, 0.07), B(-0.11 - tt * 0.3, 0.07), B(-0.05, 0.05), B(0.05, 0.05), B(0.11 + tt * 0.3, 0.07), B(0.11 + tt * 0.3, 0.07)]
      : [B(-0.098 - tt * 0.3, 0.045), B(-0.098 - tt * 0.3, 0.045), B(0.098 + tt * 0.3, 0.045), B(0.098 + tt * 0.3, 0.045)];
    const pts: Pt[] = [...top];
    const n = 5;
    const base = o.sailor ? 0.112 : 0.098;
    for (let i = 0; i <= n; i++) {
      const u = lerp(0.112, -0.112, i / n) * (1 + tt) * (o.sailor ? 1.06 : 1);
      const v = base + tt + (i % 2 ? 0.012 : 0) + aw * 0.006 * fl(i * 1.9, 6.5);
      const p = B(u, v);
      pts.push([p[0] + wind * 0.012 * (0.5 + 0.5 * Math.sign(u * wind)), p[1]]);
    }
    shape(c, pts);
  };
  /** 연보라 스카프 타이 — 매듭 아래 두 자락이 바람에 날린다 */
  const tie = () => {
    const tail = (s: number): Pt => {
      const base = B(s * 0.022, 0.15);
      const k = 0.06 * aw + 0.01;
      return [base[0] + wind * k * (1.4 + 0.3 * s) + aw * 0.012 * fl(s * 2, 7), base[1] - aw * 0.04 + aw * 0.01 * fl(s * 2 + 1, 7)];
    };
    const tl = tail(-1);
    const tr = tail(1);
    shape(c, [B(-0.03, 0.05), B(0.03, 0.05), B(0.006, 0.09), tr, tr, [lerp(tl[0], tr[0], 0.5), lerp(tl[1], tr[1], 0.5) - 0.012], tl, tl, B(-0.006, 0.09)]);
  };
  const sash = () => {
    const wl2: Pt = [wl[0] - sd[0] * 0.008, wl[1] - sd[1] * 0.008];
    const wr2: Pt = [wr[0] + sd[0] * 0.008, wr[1] + sd[1] * 0.008];
    cap(c, wl2, wr2, 0.015, 0.015);
    for (const s of [-1, 1]) {
      const loop: Pt = [waist[0] + sd[0] * s * 0.03, waist[1] + sd[1] * s * 0.03 - 0.004];
      dot(c, loop, 0.015);
      // 리본 끈 — 바람에 날림
      const end: Pt = [waist[0] + s * 0.014 - up[0] * 0.06 + wind * 0.05 + aw * 0.01 * fl(s * 3, 6.5), waist[1] - up[1] * 0.06 - aw * 0.025];
      cap(c, waist, end, 0.007, 0.005);
    }
    dot(c, waist, 0.01);
  };
  const arms = () => {
    for (const [s, e, w, hd] of armsOf) {
      cap(c, s, e, 0.022, 0.018);
      cap(c, e, w, 0.018, 0.015);
      dot(c, hd, 0.02);
    }
  };
  const band = (e: Pt, w: Pt, u0: number, u1: number, r0: number, r1: number) => {
    const dx = w[0] - e[0];
    const dy = w[1] - e[1];
    const n = Math.hypot(dx, dy) || 1;
    const nx = -dy / n;
    const ny = dx / n;
    const a: Pt = [e[0] + dx * u0, e[1] + dy * u0];
    const b: Pt = [e[0] + dx * u1 + wind * 0.01, e[1] + dy * u1];
    shape(c, [[a[0] + nx * r0, a[1] + ny * r0], [b[0] + nx * r1, b[1] + ny * r1], [b[0] - nx * r1, b[1] - ny * r1], [a[0] - nx * r0, a[1] - ny * r0]], false);
  };
  const SLEEVE_END = 0.9;
  // 세일러(만개화): 어깨는 드러나고 비치는 소매는 케이프 단 밑에서 시작한다(전신 그림) — 소매 윗단이 케이프 안에 숨게 위팔 중간부터
  const SLEEVE_START = o.sailor ? 0.42 : 0.12;
  const sleeves = () => {
    for (const [s, e, w] of armsOf) {
      cap(c, [lerp(s[0], e[0], SLEEVE_START), lerp(s[1], e[1], SLEEVE_START)], e, 0.027, 0.03);
      band(e, w, 0, SLEEVE_END, 0.03, 0.044);
    }
  };
  const cuffs = () => {
    for (const [, e, w] of armsOf) band(e, w, SLEEVE_END - 0.09, SLEEVE_END, 0.0405, 0.045);
  };
  const headNeck = () => {
    cap(c, j.neck, j.head, 0.015, 0.015);
    cap(c, j.head, [hx + face * 0.025, hy + 0.03], 0.066, 0.046);
  };

  /** 몸 전체(바깥 윤곽·실루엣용) */
  const all = () => {
    hairBack();
    legs();
    shoes();
    chest();
    petticoat();
    skirt();
    bodice();
    collar(true);
    tie();
    sash();
    arms();
    sleeves();
    cuffs();
    headNeck();
    sideLocks();
    fringe();
    if ((!twin || twin.noBeret) && !o.hat) ahoge();
    if (twin) {
      ribbons();
      if (!twin.noBeret) beret();
    } else {
      flower();
      if (o.hat) hatShape();
    }
  };
  const fillPart = (color: string | CanvasGradient, part: () => void) => {
    c.fillStyle = color;
    c.beginPath();
    part();
    c.fill();
  };

  // 바깥 윤곽선 — 실루엣을 둘레 여덟 방향으로 조금씩 밀어 찍고 그 위에 색을 칠한다(안쪽 경계에는 선이 생기지 않음)
  const ol = o.outline ?? 0.0045;
  if (ol > 0 && !o.silhouette) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      c.save();
      c.translate(Math.cos(a) * ol, Math.sin(a) * ol);
      fillPart(pal.line, all);
      c.restore();
    }
  }

  if (o.silhouette) {
    fillPart(o.silhouette, all);
    c.restore();
    return;
  }

  const hairGrad = c.createLinearGradient(0, hy - 0.1, 0, hy + 0.6);
  hairGrad.addColorStop(0, pal.hair);
  hairGrad.addColorStop(0.55, pal.hair);
  hairGrad.addColorStop(1, pal.hairTip);
  fillPart(hairGrad, hairBack);
  c.save();
  c.lineCap = 'round';
  c.lineWidth = 0.0035;
  c.strokeStyle = pal.hairTip;
  c.globalAlpha *= 0.45;
  if (twin) tailLines();
  else hairLines();
  c.restore();
  if (twin) fillPart(twin.pin, pins);
  else {
    c.save();
    c.lineCap = 'round';
    c.lineWidth = 0.004;
    c.strokeStyle = pal.hairTip;
    c.globalAlpha *= 0.85;
    flyaways();
    c.restore();
  }
  fillPart(pal.skin, () => {
    legs();
    chest();
  });
  kneeShade();
  fillPart(pal.accent, () => {
    shoes();
    petticoat();
  });
  fillPart(pal.tie, shoeFlowers);
  fillPart(pal.dress, () => {
    skirt();
    bodice();
  });
  fillPart(pal.accent, stripes);
  /** 프릴 케이프(노란 단 + 흰 겹) — 세일러에서는 깃·옅은 단 선까지 */
  const cape = () => {
    fillPart(pal.accent, () => collar(true));
    fillPart(pal.dress, () => collar());
    if (o.sailor) sailorCollar();
  };
  const sailorCollar = () => {
    // 케이프 단 — 흰 옷 위 흰 케이프가 묻히지 않게 옅은 선
    c.save();
    c.strokeStyle = pal.line;
    c.globalAlpha *= 0.3;
    c.lineWidth = 0.0022;
    c.lineJoin = 'round';
    c.beginPath();
    collar();
    c.stroke();
    c.restore();
    // 세일러 깃 — 목을 감싸고(목 뒤로 넘어감) 어깨 위까지 이어진 좁은 띠가 가슴 앞에서 V로 모임(전신 그림), 바깥 가장자리를 따라 흰 줄.
    // 처음엔 가슴 앞으로 넓게 펼친 판이라 깃이 아니라 턱받이처럼 보였다 — 폭을 반으로, 바깥 끝은 어깨에 닿게(2026-12-07 사용자)
    const half = (s: number): Pt[] => [
      B(s * 0.016, 0.0), // 목 앞 밑동
      B(s * 0.026, -0.012), // 목 옆 — 뒤로 넘어가는 자리
      B(s * 0.078, 0.014), // 어깨 위
      B(s * 0.07, 0.038), // 어깨 쪽 아래 끝
      B(s * 0.012, 0.078), // V 끝
      B(0, 0.072),
      B(s * 0.03, 0.036), // 안쪽 가장자리(V가 열려 가슴께가 보임)
    ];
    fillPart(pal.accent, () => {
      shape(c, half(-1), false);
      shape(c, half(1), false);
    });
    c.save();
    c.strokeStyle = pal.dress;
    c.lineWidth = 0.0036;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    for (const s of [-1, 1]) {
      const p = [B(s * 0.03, -0.004), B(s * 0.069, 0.018), B(s * 0.062, 0.034), B(s * 0.013, 0.069)];
      c.moveTo(p[0][0], p[0][1]);
      for (const q of p.slice(1)) c.lineTo(q[0], q[1]);
    }
    c.stroke();
    c.strokeStyle = pal.line;
    c.globalAlpha *= 0.35;
    c.lineWidth = 0.0022;
    c.beginPath();
    for (const s of [-1, 1]) {
      // 바깥 가장자리(목 옆 → 어깨 → V 끝)에만 옅은 선
      const p = half(s);
      c.moveTo(p[1][0], p[1][1]);
      for (const q of p.slice(2, 5)) c.lineTo(q[0], q[1]);
    }
    c.stroke();
    c.restore();
  };
  const armsAndSleeves = () => {
    fillPart(pal.skin, () => {
      arms();
      headNeck();
    });
    // 비치는 흰 소매 — 살이 살짝 비친다. 세일러(만개화)는 살빛을 섞은 불투명 — 반투명이면 소매 밑의 바깥 윤곽선이 비쳐
    // 크게 그린 장면(28)에서 팔이 회색 유령처럼 보였다
    c.save();
    if (o.sailor) fillPart(mixHex(pal.dress, pal.skin, 0.3), sleeves);
    else {
      c.globalAlpha *= 0.86;
      fillPart(pal.dress, sleeves);
    }
    c.restore();
    fillPart(pal.accent, cuffs);
  };
  if (o.sailor) {
    // 팔·소매를 케이프보다 먼저 — 드러난 어깨 위에 케이프와 깃이 얹히고, 소매는 케이프 단 밑에서 나온다
    // (팔을 나중에 그리면 어깨·소매 윗단이 깃 위로 올라왔다, 2026-12-07 사용자)
    fillPart(pal.accent, sash);
    armsAndSleeves();
    cape();
    fillPart(pal.tie, tie);
  } else {
    cape();
    fillPart(pal.tie, tie);
    fillPart(pal.accent, sash);
    armsAndSleeves();
  }
  if (!twin) fillPart(pal.tie, earrings);
  fillPart(hairGrad, () => {
    sideLocks();
    fringe();
  });
  if (twin) {
    fillPart(twin.ribbon, ribbons);
    if (!twin.noBeret) fillPart(twin.beret, beret);
    // 베레모를 쓰면 바보털은 모자에 눌려 가려진다(사용자 지적) — 모자를 벗은 때만
    else fillPart(pal.accent, ahoge);
    c.restore();
    return;
  }
  if (o.hat) {
    // 베레모 — 정수리 윤기·바보털은 모자에 가려진다. 꽃핀은 모자 테 아래에 얹는다
    fillPart(o.hat.color, hatShape);
    if (o.hat.badge) {
      fillPart(o.hat.badge, badgeShape);
      c.save();
      c.strokeStyle = o.hat.mark ?? pal.dress;
      c.lineWidth = 0.0036;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      badgeMark();
      c.stroke();
      c.restore();
    }
    fillPart(pal.flower, flower);
    fillPart(pal.flowerCore, flowerCore);
    c.restore();
    return;
  }
  c.save();
  c.lineCap = 'round';
  c.lineWidth = 0.011;
  c.strokeStyle = '#ffffff';
  c.globalAlpha *= 0.38;
  crownShine();
  c.restore();
  fillPart(pal.accent, ahoge);
  fillPart(pal.flower, flower);
  fillPart(pal.flowerCore, flowerCore);
  c.restore();
}
