// 2절(컷 18~23) — 새벽 회청 바탕 + 남색 선. 눌러 둔다 — 색이 가장 적다(주황 불씨 한 점만). 110.9초 D5 고음에서만 연다(PLAN.md 색 규칙).
// 18 위에서 본 눈길, 발자국 두 줄 → 한 줄 → 19 새해 아침 창빛, 빈 베개와 끊어진 전화선 → 20 꺼진 성냥에 불씨 하나
// → 21 불씨가 둘로 갈라졌다 하나로(여백) → 22 새벽 창가의 아야 실루엣 → 23 원본 ② 회청을 가르는 세로 띠, 고음에서 벌어지고 세 칸으로.
import { TAU, clamp, hash, lerp } from '../../engine';
import { drawCord, line, through } from './cord';
import { COL, type Ctx, H, type Kit, type Pt, type SceneFn, W, easeInOut, easeOut, edgeDots, paper, snow, span01, zoomAt } from './kit';
import { rotaryPhone } from './phone';
import { glow, windowFrame } from './props';

const BG = COL.dawn;
const INK = COL.ink;
const PALE = '#cfdae4';
const EMBER = '#f08a3c';
/** 분석의 고음(D5 "boy~", 1.9초) — 소리 자체의 시각이라 가사 탭과 무관 */
const HIGH_D5 = 110.9;

function dawnPaper(c: Ctx) {
  paper(c, BG, INK, 0.07);
  edgeDots(c, 'd1', COL.dawnDeep, 13, 0.45);
}

/** 불씨 — 주황 점 + 둥근 번짐(이 구간의 유일한 색) */
function ember(c: Ctx, x: number, y: number, r: number, k = 1) {
  glow(c, x, y, r * 9, EMBER, 0.9 * k);
  c.save();
  c.fillStyle = EMBER;
  c.globalAlpha = k;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.fillStyle = '#ffe2b8';
  c.beginPath();
  c.arc(x - r * 0.25, y - r * 0.25, r * 0.4, 0, TAU);
  c.fill();
  c.restore();
}

/** 점들을 지나는 매끈한 닫힌 선(중점 2차 곡선) — 단위 좌표 */
function smoothShape(p: Path2D, pts: Pt[]) {
  const n = pts.length;
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  p.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const m = mid(a, pts[(i + 1) % n]);
    p.quadraticCurveTo(a[0], a[1], m[0], m[1]);
  }
  p.closePath();
}

/**
 * 창가의 아야 옆모습 실루엣(오른쪽을 본다) — 이 컷 전용. 공용 인물을 크게 키우면 베레모가 버섯처럼 덮고 옆얼굴이 안 읽혔다.
 * 단위: 머리 높이 ≈ 100(정수리 −55 ~ 턱 +45), 원점은 귀 자리. 이마·코·입술·턱 윤곽, 기울여 쓴 베레모, 앞머리 한 다발,
 * 귀 앞으로 내려와 턱 밑에서 목과 틈을 두는 옆머리, 등 뒤로 곧게 떨어지는 긴 머리와 역광에 갈라진 머리카락 몇 올.
 * 역광 실루엣이라 옷·머리 색을 넣지 않는다(창 쪽 가장자리에만 빛 테).
 */
let profileCache: Record<'face' | 'beret' | 'bangs' | 'lock' | 'body' | 'hair', Path2D> | null = null;
/** Path2D는 브라우저에서만 — 처음 그릴 때 만든다(서버 렌더에서 모듈을 읽어도 터지지 않게) */
const profilePaths = () => (profileCache ??= makeProfile());
function makeProfile() {
  const face = new Path2D();
  smoothShape(face, [
    [22, -50], [33, -36], [37, -20], [39, -8], [37.5, 1], [43, 9], [49.5, 16.5], [46, 19.5], [41, 21], [43.5, 25], [41.5, 28.5],
    [40, 29.6], [42.5, 32], [40, 35.5], [37, 37.5], [38.5, 41], [38.5, 44.5], [34, 48.5], [24, 50], [14, 52], [11, 62], [12, 74],
    [-4, 74], [-22, 60], [-40, 38], [-48, 10], [-49, -20], [-41, -42], [-22, -54], [2, -57],
  ]);
  const beret = new Path2D();
  beret.ellipse(-8, -52, 57, 16, -0.2, 0, TAU);
  beret.moveTo(-6 + 44, -60);
  beret.ellipse(-6, -60, 44, 13, -0.2, 0, TAU);
  beret.moveTo(-9 + 4, -75);
  beret.arc(-9, -75, 4, 0, TAU);
  const bangs = new Path2D();
  smoothShape(bangs, [[14, -50], [30, -47], [39, -37], [40.5, -25], [37.5, -14.5], [35, -21], [33, -15.5], [31, -24], [26, -33], [17, -40]]);
  const lock = new Path2D();
  // 옆머리는 귀 뒤로 넘겨 턱선 위에서 끝난다 — 목 앞에 늘어뜨리면 목과 머리카락 사이로 빛이 새어 목이 끊겨 보였다(사용자 2026-12-18)
  smoothShape(lock, [[4, -40], [12, -26], [15, 0], [15, 24], [13, 42], [9, 50], [5, 40], [4, 10], [1, -24]]);
  const body = new Path2D();
  smoothShape(body, [
    // 목 앞(턱 밑 → 목울대 → 쇄골 사이 오목한 곳)에서 가슴으로, 뒤는 목덜미가 뒷머리에 닿게(사이에 빈틈이 없게)
    [4, 44], [12, 50], [13, 60], [15, 72], [19, 81], [29, 89], [39, 104], [45, 130], [49, 175], [52, 270], [-80, 270], [-74, 170], [-64, 116],
    [-50, 96], [-42, 70], [-36, 46], [-20, 40],
  ]);
  const hair = new Path2D();
  smoothShape(hair, [
    [-16, -52], [-42, -40], [-53, -12], [-57, 28], [-61, 88], [-65, 160], [-70, 270], [-30, 270], [-28, 160], [-28, 100], [-22, 60],
    [-10, 24], [-2, -20], [-4, -44],
  ]);
  return { face, beret, bangs, lock, body, hair };
}

function profileSilhouette(c: Ctx, x: number, y: number, s: number, o: { nod: number; t: number; ink: string; rim: string }) {
  const PROFILE = profilePaths();
  const pivot: Pt = [6, 46];
  const breathe = Math.sin(o.t * 1.55) * 0.9;
  const draw = (color: string, dx: number, dy: number, wisps: boolean) => {
    c.save();
    c.translate(x + dx, y + dy);
    c.scale(s, s);
    c.fillStyle = color;
    // 몸·등 뒤 머리(숨에 따라 아주 조금 오르내림)
    c.save();
    c.translate(0, -breathe * 0.6);
    c.fill(PROFILE.hair);
    c.fill(PROFILE.body);
    c.restore();
    // 머리(목을 축으로 숙임) — 얼굴·베레모·앞머리·옆머리
    c.save();
    c.translate(pivot[0], pivot[1] - breathe * 0.4);
    c.rotate(o.nod);
    c.translate(-pivot[0], -pivot[1]);
    c.fill(PROFILE.face);
    c.fill(PROFILE.beret);
    c.fill(PROFILE.bangs);
    c.fill(PROFILE.lock);
    c.restore();
    // 등 뒤 머리카락 몇 올 — 덩어리에서 조금 떨어져 역광에 갈라져 보인다(빛 테는 창 쪽에만이라 여기엔 없음)
    if (!wisps) {
      c.restore();
      return;
    }
    c.strokeStyle = color;
    c.lineCap = 'round';
    c.lineWidth = 1.6 / s;
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin(o.t * 0.9 + i * 1.7) * 1.4;
      const x0 = -54 - i * 1.2;
      c.moveTo(x0, -6 + i * 6);
      c.bezierCurveTo(x0 - 6 - i, 50, x0 - 7 - i + sway, 120, x0 - 10 - i * 1.5 + sway * 1.5, 190 + i * 14);
    }
    c.stroke();
    c.restore();
  };
  // 창 쪽(오른쪽) 가장자리 빛 테 — 밝은 색을 오른쪽으로 비켜 먼저 찍고 그 위에 실루엣
  draw(o.rim, 3, -1, false);
  draw(o.ink, 0, 0, true);
}

export function scenesVerse2(K: Kit): Record<string, SceneFn> {
  const nb = (t: number) => K.beat().pos(t);

  // ── 18 위에서 본 눈길 — 발자국 두 줄이 나란히 가다 한 줄만 남는다 ─────────
  const s18: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, PALE, INK, 0.06);
    const b = nb(t) - nb(f.span.start);
    const STEP = 74;
    // 카메라는 고르게 앞으로(위로) — 가장 새 발자국이 화면 가운데쯤
    const cam = b * STEP;
    // 길 가장자리(눈 둔덕) — 두 줄의 물결선
    c.save();
    c.strokeStyle = INK;
    c.globalAlpha = 0.35;
    c.lineWidth = 2;
    for (const ex of [380, 900]) {
      c.beginPath();
      for (let y = -40; y <= H + 40; y += 20) {
        const wy = y - cam;
        const x = ex + 18 * Math.sin(wy * 0.012) + 8 * Math.sin(wy * 0.031);
        if (y === -40) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.restore();
    // 발자국: 한 박에 한 걸음(왼발·오른발 번갈아). B(그 사람)는 「Christmas night」 뒤에 끊긴다
    const stopB = nb(K.chunk(14, 1) + 1.6) - nb(f.span.start);
    const shoe = (x: number, y: number, rot: number, a: number) => {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.globalAlpha = a;
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(0, -6, 8.5, 13, 0, 0, TAU);
      c.ellipse(0, 13, 6.5, 7, 0, 0, TAU);
      c.fill();
      c.restore();
    };
    const head = Math.floor(b + 4);
    for (let k = Math.max(-12, head - 22); k <= head; k++) {
      const age = b + 4 - k;
      if (age < 0) continue;
      const a = clamp(age * 4) * clamp(1 - (age - 7) / 9) * 0.8;
      if (a <= 0) continue;
      const yW = -k * STEP + 480;
      const y = yW + cam;
      const side = k % 2 ? 1 : -1;
      shoe(560 + side * 17, y, side * 0.08, a);
      if (k < stopB) {
        // 마지막 두 걸음은 옆으로 비켜 난다(떠나는 쪽)
        const off = k > stopB - 3 ? (k - (stopB - 3)) * 26 : 0;
        shoe(720 + side * 19 + off, y + 30, side * 0.1 + off * 0.004, a * 0.95);
      }
    }
    snow(c, t, { n: 70, color: INK, speed: 22, size: 1.8, alpha: 0.35, seed: 61 });
  };

  // ── 19 새해 아침 — 창빛, 빈 베개, 끊어진 전화선 ───────────────────
  const s19: SceneFn = (c, f) => {
    const t = f.t;
    dawnPaper(c);
    const focus = span01(t, K.chunk(15, 1) - 0.3, K.chunk(15, 1) + 1.4);
    const z = 1 + 0.03 * f.age + 0.12 * easeOut(focus);
    zoomAt(c, z, lerp(640, 300, focus), 470, () => {
      // 창빛 — 비스듬한 밝은 판 두 장
      c.save();
      c.fillStyle = PALE;
      c.globalAlpha = 0.85;
      c.beginPath();
      c.moveTo(260, 0);
      c.lineTo(470, 0);
      c.lineTo(780, 720);
      c.lineTo(520, 720);
      c.closePath();
      c.moveTo(520, 0);
      c.lineTo(640, 0);
      c.lineTo(960, 720);
      c.lineTo(820, 720);
      c.closePath();
      c.fill();
      c.restore();
      // 벽 달력 「1」
      c.save();
      c.strokeStyle = INK;
      c.lineWidth = 2.5;
      c.fillStyle = '#e8eef3';
      c.beginPath();
      c.rect(1000, 120, 120, 140);
      c.fill();
      c.stroke();
      c.fillStyle = INK;
      c.fillRect(1000, 120, 120, 30);
      c.font = `24px ${K.fonts.cap}`;
      c.textAlign = 'center';
      c.fillStyle = '#e8eef3';
      c.fillText('JAN', 1060, 144);
      c.fillStyle = INK;
      c.font = `86px ${K.fonts.display}`;
      c.fillText('1', 1060, 238);
      c.restore();
      // 창빛 속 먼지 — 아주 천천히 떠다니는 점(새해 아침의 고요)
      c.save();
      c.beginPath();
      c.moveTo(260, 0);
      c.lineTo(470, 0);
      c.lineTo(780, 720);
      c.lineTo(520, 720);
      c.closePath();
      c.moveTo(520, 0);
      c.lineTo(640, 0);
      c.lineTo(960, 720);
      c.lineTo(820, 720);
      c.closePath();
      c.clip();
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 34; i++) {
        const yy = (hash(i * 5 + 1) * 760 - t * (6 + 6 * hash(i * 3 + 2))) % 760;
        const y = yy < 0 ? yy + 760 : yy;
        const x = 260 + hash(i * 11 + 4) * 700 + 10 * Math.sin(t * 0.5 + i);
        c.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.3 + i * 2.1) ** 2;
        c.beginPath();
        c.arc(x, y, 1.4 + 1.2 * hash(i * 7 + 3), 0, TAU);
        c.fill();
      }
      c.restore();
      // 침대(옆에서) — 머리판·틀·다리·매트리스, 반쯤 젖혀진 이불(접힌 단·주름), 베개 두 개(하나엔 머리 눌린 자국 — 누가 자고 간 자리)
      c.save();
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      // 다리·틀
      c.fillStyle = '#c9d4de';
      c.beginPath();
      c.rect(318, 606, 20, 30);
      c.rect(1030, 606, 20, 30);
      c.fill();
      c.stroke();
      c.beginPath();
      c.rect(300, 588, 768, 24);
      c.fill();
      c.stroke();
      // 머리판 — 위가 둥근 판, 가운데 홈
      c.fillStyle = '#dfe7ee';
      c.beginPath();
      c.roundRect(256, 368, 66, 270, [30, 30, 6, 6]);
      c.fill();
      c.stroke();
      c.save();
      c.globalAlpha = 0.35;
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(271, 390, 36, 150, 16);
      c.stroke();
      c.restore();
      // 매트리스
      c.fillStyle = '#eef3f7';
      c.beginPath();
      c.roundRect(318, 524, 744, 66, 16);
      c.fill();
      c.stroke();
      // 베개 — 네 귀가 살짝 뾰족하고 가운데가 볼록
      const pillow = (cx: number, cy: number, w: number, h: number, dent: boolean) => {
        c.beginPath();
        c.moveTo(cx - w / 2, cy - h * 0.3);
        c.quadraticCurveTo(cx - w * 0.25, cy - h * 0.66, cx, cy - h * 0.56);
        c.quadraticCurveTo(cx + w * 0.25, cy - h * 0.66, cx + w / 2, cy - h * 0.3);
        c.quadraticCurveTo(cx + w * 0.57, cy, cx + w / 2, cy + h * 0.34);
        c.quadraticCurveTo(cx + w * 0.25, cy + h * 0.62, cx, cy + h * 0.55);
        c.quadraticCurveTo(cx - w * 0.25, cy + h * 0.62, cx - w / 2, cy + h * 0.34);
        c.quadraticCurveTo(cx - w * 0.57, cy, cx - w / 2, cy - h * 0.3);
        c.fillStyle = '#f4f7fa';
        c.fill();
        c.stroke();
        c.save();
        c.globalAlpha = 0.3;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(cx - w * 0.36, cy + h * 0.2);
        c.quadraticCurveTo(cx, cy + h * 0.34, cx + w * 0.36, cy + h * 0.2);
        c.stroke();
        if (dent) {
          // 머리 눌린 자국 — 오목한 그늘(빗금)과 주름 두 줄
          c.globalAlpha = 0.45;
          c.beginPath();
          c.ellipse(cx + 6, cy - h * 0.12, w * 0.24, h * 0.2, -0.05, 0, TAU);
          c.save();
          c.clip();
          c.beginPath();
          for (let k = -w * 0.3; k < w * 0.3; k += 7) {
            c.moveTo(cx + k, cy - h * 0.4);
            c.lineTo(cx + k + 12, cy + h * 0.1);
          }
          c.stroke();
          c.restore();
          c.beginPath();
          c.moveTo(cx - w * 0.28, cy - h * 0.18);
          c.quadraticCurveTo(cx - w * 0.2, cy - h * 0.02, cx - w * 0.1, cy + h * 0.02);
          c.moveTo(cx + w * 0.3, cy - h * 0.2);
          c.quadraticCurveTo(cx + w * 0.24, cy - h * 0.02, cx + w * 0.14, cy + h * 0.04);
          c.stroke();
        }
        c.restore();
      };
      pillow(404, 500, 150, 58, false);
      pillow(546, 494, 152, 60, true);
      // 이불 — 반쯤 젖혀져 접힌 단(안감이 보인다), 매트리스 옆으로 늘어진 자락, 주름
      c.beginPath();
      c.moveTo(640, 516);
      c.bezierCurveTo(720, 470, 840, 468, 1074, 492);
      c.bezierCurveTo(1086, 540, 1082, 590, 1074, 632);
      c.quadraticCurveTo(1010, 640, 960, 630);
      c.quadraticCurveTo(900, 644, 840, 632);
      c.quadraticCurveTo(770, 642, 700, 628);
      c.lineTo(690, 560);
      c.closePath();
      c.fillStyle = PALE;
      c.fill();
      c.stroke();
      // 접힌 단(안감)
      c.beginPath();
      c.moveTo(640, 516);
      c.quadraticCurveTo(690, 500, 724, 508);
      c.quadraticCurveTo(716, 552, 690, 560);
      c.quadraticCurveTo(660, 548, 640, 516);
      c.fillStyle = '#f1f5f8';
      c.fill();
      c.stroke();
      // 주름
      c.save();
      c.globalAlpha = 0.35;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(760, 500);
      c.quadraticCurveTo(800, 540, 790, 600);
      c.moveTo(880, 494);
      c.quadraticCurveTo(900, 520, 930, 530);
      c.moveTo(960, 560);
      c.quadraticCurveTo(1000, 580, 1010, 620);
      c.moveTo(1040, 500);
      c.quadraticCurveTo(1050, 540, 1046, 580);
      c.stroke();
      c.restore();
      c.restore();
      // 머리맡 탁자 위 전화기 — 선이 끊겨 바닥 쪽으로 늘어져 있다
      c.save();
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.beginPath();
      c.rect(120, 470, 120, 150);
      c.stroke();
      c.restore();
      rotaryPhone(c, 180, 470, 120, { mode: 'line', body: BG, ink: INK, light: PALE }, { onHook: true });
      const sway = 6 * Math.sin(t * 1.2);
      const L = line(through([[126, 460], [104, 500], [96 + sway * 0.3, 560], [110 + sway, 610], [96 + sway, 650]], 12));
      drawCord(c, L, { color: '#e8eef3', shade: '#8a9cad', ink: INK, width: 3.2, radius: 7, pitch: 10, tilt: 0.45, spin: -t * 0.4 });
      // 끊긴 끝 — 갈라진 가는 선
      const end: Pt = [96 + sway, 652];
      c.save();
      c.strokeStyle = INK;
      c.lineWidth = 1.6;
      c.beginPath();
      for (const a of [-0.5, -0.1, 0.35]) {
        c.moveTo(end[0], end[1]);
        c.lineTo(end[0] + Math.sin(a) * 14, end[1] + Math.cos(a) * 14);
      }
      c.stroke();
      c.restore();
    });
  };

  // ── 20 꺼진 성냥 → 작은 불씨 하나(주황 한 점) ───────────────────
  const s20: SceneFn = (c, f) => {
    const t = f.t;
    dawnPaper(c);
    const fire = span01(t, K.chunk(16, 1) - 0.1, K.chunk(16, 1) + 0.7);
    const tip: Pt = [760, 300];
    zoomAt(c, 1 + 0.05 * f.age, tip[0], tip[1], () => {
      // 성냥갑(비스듬히 위에서) — 뚜껑 무늬, 옆면 긁는 띠(사포 점·긁힌 자국), 왼쪽으로 조금 빼낸 서랍 속 성냥 머리들
      c.save();
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.lineJoin = 'round';
      const quad = (pts: Pt[], fill: string) => {
        c.beginPath();
        pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        c.closePath();
        c.fillStyle = fill;
        c.fill();
        c.stroke();
      };
      // 서랍(왼쪽으로 빠져나옴) — 안쪽 바닥, 성냥 머리, 앞면
      quad([[118, 566], [164, 524], [232, 524], [186, 566]], '#c3cfda');
      c.fillStyle = '#3a3f4f';
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.5) / 6;
        c.beginPath();
        c.ellipse(lerp(130, 172, u) + 6, lerp(560, 530, u), 7, 5.5, -0.5, 0, TAU);
        c.fill();
      }
      quad([[118, 566], [186, 566], [186, 636], [118, 636]], '#dfe7ee');
      // 상자 — 옆면(긁는 띠) · 앞면 · 뚜껑
      quad([[470, 566], [516, 524], [516, 608], [470, 650]], '#5a6273');
      c.save();
      c.beginPath();
      c.moveTo(470, 566);
      c.lineTo(516, 524);
      c.lineTo(516, 608);
      c.lineTo(470, 650);
      c.closePath();
      c.clip();
      c.fillStyle = '#8f97a6';
      for (let i = 0; i < 70; i++) {
        c.beginPath();
        c.arc(468 + hash(i * 3 + 1) * 50, 520 + hash(i * 5 + 2) * 132, 1.1, 0, TAU);
        c.fill();
      }
      c.strokeStyle = '#c3cfda';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(478, 585);
      c.lineTo(508, 572);
      c.moveTo(480, 604);
      c.lineTo(504, 596);
      c.stroke();
      c.restore();
      quad([[186, 566], [470, 566], [470, 650], [186, 650]], PALE);
      quad([[186, 566], [232, 524], [516, 524], [470, 566]], '#e8eef3');
      // 뚜껑 무늬 — 안쪽 테두리와 작은 별 하나
      c.save();
      c.lineWidth = 2;
      c.globalAlpha = 0.6;
      quad([[214, 560], [244, 532], [494, 532], [464, 560]], 'rgba(0,0,0,0)');
      c.globalAlpha = 1;
      c.fillStyle = INK;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? 4.5 : 10;
        c.lineTo(355 + Math.cos(a) * rr * 1.3, 546 + Math.sin(a) * rr * 0.75);
      }
      c.closePath();
      c.fill();
      c.restore();
      // 앞면 띠
      c.globalAlpha = 0.3;
      c.fillStyle = INK;
      c.fillRect(186, 566, 284, 16);
      c.fillRect(186, 634, 284, 16);
      c.restore();
      // 성냥개비(비스듬히) — 탄 머리
      c.save();
      c.translate(tip[0], tip[1]);
      c.rotate(-0.62);
      c.strokeStyle = INK;
      c.lineWidth = 3;
      // 머리 쪽이 그을린 나뭇개비(나뭇결 두 줄) + 숯이 된 머리(울퉁불퉁)
      const stick = c.createLinearGradient(-430, 0, 0, 0);
      stick.addColorStop(0, '#e6dccb');
      stick.addColorStop(0.78, '#e2d6c2');
      stick.addColorStop(0.92, '#8d8578');
      stick.addColorStop(1, '#4a4a52');
      c.fillStyle = stick;
      c.beginPath();
      c.roundRect(-430, -9, 420, 18, 4);
      c.fill();
      c.stroke();
      c.save();
      c.globalAlpha = 0.25;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-410, -3);
      c.lineTo(-120, -2);
      c.moveTo(-380, 3);
      c.lineTo(-180, 4);
      c.stroke();
      c.restore();
      c.fillStyle = '#3a3f4f';
      c.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * TAU;
        const rr = 1 + 0.12 * Math.sin(i * 2.7 + 1);
        c.lineTo(4 + Math.cos(a) * 22 * rr, Math.sin(a) * 16 * rr);
      }
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
      // 연기 한 가닥(꺼진 뒤 남은)
      c.save();
      c.strokeStyle = INK;
      c.globalAlpha = 0.35 * (1 - fire);
      c.lineWidth = 2;
      c.beginPath();
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        const x = tip[0] + 14 * Math.sin(u * 7 + t * 1.6) * u;
        const y = tip[1] - 20 - u * 220;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
      c.restore();
      if (fire > 0) ember(c, tip[0] + 2, tip[1] - 4, 7 + 2 * Math.sin(t * 6), easeOut(fire));
    });
  };

  // ── 21 불씨가 둘로 갈라졌다 하나로 — 여백을 크게 ─────────────────────
  const s21: SceneFn = (c, f) => {
    const t = f.t;
    dawnPaper(c);
    // 여백은 두되 얼어붙지 않게 — 천천히 다가가고, 불씨는 처음부터 숨 쉬듯 떠다닌다
    c.save();
    const zz = 1 + 0.02 * f.age;
    c.translate(W / 2, H / 2);
    c.scale(zz, zz);
    c.translate(-W / 2, -H / 2);
    const split = span01(t, f.span.start + 0.4, f.span.start + 1.4);
    const merge = span01(t, K.chunk(17, 1) - 0.2, K.chunk(17, 1) + 1.4);
    const apart = split * (1 - merge);
    // 하나로 합쳐진 뒤엔 천천히 떠오른다(끝에서 멈추지 않게)
    const rise = Math.max(0, t - (K.chunk(17, 1) + 1.4));
    const C: Pt = [640 + 46 * Math.sin(t * 0.9) + 18 * rise + 10 * f.age, 330 + 26 * Math.sin(t * 1.3) - 34 * rise];
    const a = t * 1.3;
    const r = 150 * apart;
    const p1: Pt = [C[0] + Math.cos(a) * r, C[1] + Math.sin(a * 1.4) * r * 0.45];
    const p2: Pt = [C[0] - Math.cos(a) * r, C[1] - Math.sin(a * 1.4) * r * 0.45];
    // 지나온 자리(옅은 남색 점 꼬리)
    c.save();
    c.fillStyle = INK;
    for (let i = 1; i <= 10; i++) {
      const tt = t - i * 0.06;
      const aa = tt * 1.3;
      for (const sgn of [1, -1]) {
        c.globalAlpha = 0.12 * (1 - i / 10) * apart;
        c.beginPath();
        c.arc(C[0] + sgn * Math.cos(aa) * r, C[1] + sgn * Math.sin(aa * 1.4) * r * 0.45, 2.2, 0, TAU);
        c.fill();
      }
    }
    c.restore();
    if (apart > 0.02) {
      ember(c, p1[0], p1[1], 9, 0.95);
      ember(c, p2[0], p2[1], 9, 0.95);
    } else ember(c, C[0], C[1], 10 + 3 * merge + 1.5 * Math.sin(t * 5), 1);
    c.restore();
    snow(c, t, { n: 60, color: INK, speed: 18, size: 1.8, alpha: 0.4, seed: 67 });
  };

  // ── 22 새벽 창가의 아야 — 역광 실루엣 ───────────────────────────
  const s22: SceneFn = (c, f) => {
    const t = f.t;
    dawnPaper(c);
    // 천천히 다가간다(창턱 높이를 축으로 — 창턱과 그 위 자막은 제자리)
    const zz = 1 + 0.012 * f.age;
    c.save();
    c.translate(520, 604);
    c.scale(zz, zz);
    c.translate(-520, -604);
    // 큰 창 — 밖은 더 밝은 새벽, 눈
    const WX = 600;
    const WY = 70;
    const WW = 600;
    const WH = 560;
    c.save();
    c.beginPath();
    c.rect(WX, WY, WW, WH);
    c.clip();
    const g = c.createLinearGradient(0, WY, 0, WY + WH);
    g.addColorStop(0, '#e9eff4');
    g.addColorStop(1, PALE);
    c.fillStyle = g;
    c.fillRect(WX, WY, WW, WH);
    // 먼 지붕들
    c.fillStyle = '#b4c3d1';
    c.beginPath();
    c.moveTo(WX, WY + WH);
    for (let i = 0; i <= 6; i++) {
      const x = WX + (i / 6) * WW;
      c.lineTo(x, WY + WH - 90 - 40 * hash(i + 3));
      c.lineTo(x + WW / 12, WY + WH - 140 - 30 * hash(i + 9));
    }
    c.lineTo(WX + WW, WY + WH);
    c.fill();
    snow(c, t, { n: 70, color: '#ffffff', speed: 30, size: 2.2, seed: 71 });
    c.restore();
    windowFrame(c, WX, WY, WW, WH, INK, 6);
    // 창 빛이 왼쪽 벽으로 번진다
    glow(c, WX + 20, WY + WH * 0.45, 520, '#ffffff', 0.35);
    // 아야 옆모습 실루엣(창을 본다) — 숨 쉬듯 조금, 「So next Christmas」에서 고개를 숙인다
    const down = easeInOut(span01(t, K.chunk(18, 0) - 0.2, K.chunk(18, 0) + 1));
    const HX = 410;
    const HY = 300;
    const HS = 2.6;
    profileSilhouette(c, HX, HY, HS, { nod: lerp(-0.03, 0.13, down) + 0.012 * Math.sin(t * 1.3), t, ink: INK, rim: '#eef3f7' });
    // 유리에 맺히는 입김 — 숨을 내쉴 때마다 희게 번졌다 사라진다(고개를 숙이면 조금 아래)
    const mouth: Pt = [WX + 22, HY + 30 * HS + 40 * down];
    const breath = Math.max(0, Math.sin(((t - f.span.start) / 3.1) * TAU - 0.6)) ** 2;
    if (breath > 0.01) {
      c.save();
      c.beginPath();
      c.rect(WX + 6, WY, WW, WH);
      c.clip();
      const g2 = c.createRadialGradient(mouth[0], mouth[1], 0, mouth[0], mouth[1], 46);
      g2.addColorStop(0, `rgba(255,255,255,${0.55 * breath})`);
      g2.addColorStop(0.6, `rgba(255,255,255,${0.22 * breath})`);
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g2;
      c.fillRect(mouth[0] - 50, mouth[1] - 50, 100, 100);
      c.restore();
    }
    c.restore();
    // 앞쪽 창턱 — 실루엣 아랫부분을 가리고 자막이 그 위에 놓인다(남색 자막이 남색 실루엣에 묻히지 않게)
    c.save();
    c.fillStyle = PALE;
    c.fillRect(0, 604, W, H - 604);
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 604);
    c.lineTo(W, 604);
    c.stroke();
    c.globalAlpha = 0.25;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 618);
    c.lineTo(W, 618);
    c.stroke();
    c.restore();
  };

  // ── 23 원본 ② — 회청을 가르는 세로 띠, D5 고음에서 벌어지고 끝에 세 칸으로 ─────
  const s23: SceneFn = (c, f) => {
    const t = f.t;
    dawnPaper(c);
    const open0 = easeOut(clamp(f.age / 0.5));
    const high = span01(t, HIGH_D5 - 0.3, HIGH_D5 + 1.2);
    const w = 70 + 250 * open0 + 380 * easeOut(high) + 8 * f.age;
    const x = W / 2 - w / 2;
    // 끝 반 박 전부터 두 줄 틈이 생겨 세 칸으로 나뉜다(다음 후렴 3분할로)
    const split = span01(t, f.span.end - 0.45, f.span.end);
    const gap = 14 * split;
    const panels: [number, number][] = split > 0
      ? [[x, w / 3 - gap], [x + w / 3 + gap / 2, w / 3 - gap], [x + (2 * w) / 3 + gap, w / 3 - gap]]
      : [[x, w]];
    c.save();
    c.beginPath();
    for (const [px, pw] of panels) c.rect(px, 0, pw, H);
    c.clip();
    K.footage(c, f.video, x, 0, w, H, 1.0);
    c.restore();
    c.save();
    c.strokeStyle = INK;
    c.lineWidth = 3;
    for (const [px, pw] of panels) c.strokeRect(px, -4, pw, H + 8);
    c.restore();
    snow(c, t, { n: 50, color: '#ffffff', speed: 24, size: 2, alpha: 0.7, seed: 73 });
  };

  return { '18': s18, '19': s19, '20': s20, '21': s21, '22': s22, '23': s23 };
}
