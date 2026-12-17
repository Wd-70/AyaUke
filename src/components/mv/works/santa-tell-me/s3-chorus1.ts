// 후렴1(컷 14~17) — 체리 빨강 바탕 + 크림 글자. 큰 글자, 손뼉(2·4박)마다 판이 찍힌다(PLAN.md 색 규칙).
// 14 「SANTA / TELL / ME」가 부르는 음절마다 화면을 꽉 채우고 → if you're really there 손글씨와 전화선 밑줄
// 15 수화기 두 개가 서로를 향해 오다 비켜 간다(좌우 대칭) → 16 아야 전신, 수화기를 귀에 대고 왼손으로 낱말마다 손짓(후렴 훅 춤)
// 17 선물 상자 리본이 풀려 전화선이 되어 떠나고, 판이 새벽 회청으로 바랜다.
import { TAU, clamp, hash, lerp } from '../../engine';
import { mixHex } from '../../paint';
import { type Pose, drawAya, jointAt, reach, toBody, washPal } from './aya';
import { type CordStyle, drawCord, line, through } from './cord';
import { DANCE_BASE, HOOK, hookAt } from './dance';
import { COL, type Ctx, H, type Kit, type Pt, type SceneFn, W, beatFlow, easeOut, edgeDots, paper, printText, shake, snow, span01 } from './kit';
import { type PhoneLook, handset, handsetPoints } from './phone';
import { fingers } from './props';

const BG = COL.cherry;
const DEEP = COL.cherryDeep;
const CREAM = COL.cream;
const PRINT: PhoneLook = { mode: 'print', body: CREAM, ink: DEEP, light: '#ffffff' };
const AYA_C1 = washPal(BG, 0.08, DEEP);
const cordCream = (o: Partial<CordStyle> = {}): CordStyle => ({ color: CREAM, shade: '#d9a39f', shine: '#ffffff', ink: DEEP, width: 4, radius: 9, pitch: 12, tilt: 0.45, ...o });

/** 체리 판 — 바탕 + 종이결 + 가장자리 망점. 손뼉(2·4박)마다 판이 살짝 찍힌다 */
function plate(c: Ctx, K: Kit, t: number, color: string = BG) {
  const nb = K.beat().pos(t);
  const beat = Math.floor(nb);
  const inBar = ((beat % 4) + 4) % 4;
  const clap = inBar === 1 || inBar === 3 ? Math.exp(-(nb - beat) * 9) : 0;
  paper(c, color, DEEP, 0.08);
  c.save();
  c.translate(clap * 3, clap * 2);
  edgeDots(c, 'c1', DEEP, 13, 0.5 + 0.15 * clap);
  c.restore();
  return clap;
}

/** 아래 한국어 줄(장면이 영어 가사를 직접 그릴 때) */
function koLine(c: Ctx, K: Kit, text: string | undefined, alpha = 1) {
  if (!text) return;
  c.save();
  c.globalAlpha = alpha;
  c.textAlign = 'center';
  c.font = `700 20px ${K.fonts.ko}`;
  c.lineJoin = 'round';
  c.lineWidth = 6;
  c.strokeStyle = 'rgba(152,37,48,0.7)';
  c.fillStyle = CREAM;
  c.strokeText(text, W / 2, H - 38);
  c.fillText(text, W / 2, H - 38);
  c.restore();
}

/** 화면 폭을 넘치게 꽉 찬 한 단어(가장자리 잘림) — 크기는 폭·높이 중 작은 쪽에 맞춰 */
function bigWord(c: Ctx, font: string, text: string, k: number, clap: number, t: number) {
  c.save();
  c.font = `100px ${font}`;
  const w100 = c.measureText(text).width;
  const size = Math.min((W * 1.1 * 100) / w100, 860);
  const pop = lerp(1.2, 1, easeOut(clamp(k / 0.11)));
  c.translate(W / 2, H / 2 + size * 0.06);
  if (k < 0.35) shake(c, 10 * (1 - k / 0.35), t);
  c.scale(pop, pop);
  c.rotate(-0.04);
  printText(c, text, 0, 0, font, size, CREAM, DEEP, 0.028 + 0.01 * clap);
  c.restore();
}

export function scenesChorus1(K: Kit): Record<string, SceneFn> {
  const nb = (t: number) => K.beat().pos(t);

  // ── 14 SANTA / TELL / ME — 음절마다 한 단어가 화면을 채운다 ──────────────
  const s14: SceneFn = (c, f) => {
    const t = f.t;
    const clap = plate(c, K, t);
    const L = 10;
    const words: [string, number][] = [
      ['SANTA', K.chunk(L, 0)],
      ['TELL', K.chunk(L, 1)],
      ['ME', K.chunk(L, 2)],
    ];
    const ifT = K.chunk(L, 3);
    if (t < ifT) {
      let i = 0;
      for (let j = 0; j < words.length; j++) if (t >= words[j][1]) i = j;
      bigWord(c, K.fonts.display, words[i][0], t - words[i][1], clap, t);
    } else {
      // 포스터 — 왼쪽에 세 단어를 쌓고, 오른쪽에 손글씨 if you're really there, 전화선 밑줄이 그려진다
      const k = t - ifT;
      const settle = easeOut(clamp(k / 0.25));
      const stack: [string, number][] = [
        ['SANTA', 210],
        ['TELL', 380],
        ['ME', 548],
      ];
      stack.forEach(([w, y], i) => {
        const x0 = 70;
        c.save();
        c.translate(lerp(W / 2 - 200, x0, settle), lerp(H / 2, y, settle));
        const s = lerp(1.6, 1, settle);
        c.scale(s, s);
        c.font = `176px ${K.fonts.display}`;
        c.textBaseline = 'middle';
        c.fillStyle = DEEP;
        c.fillText(w, 6, 5 + 3 * Math.exp(-((nb(t) - Math.floor(nb(t))) * 8)) * (i === 1 ? 1 : 0));
        c.fillStyle = CREAM;
        c.fillText(w, 0, 0);
        c.restore();
      });
      // 손글씨 — 부르는 덩어리마다 왼쪽부터 드러난다
      const parts = ['if', "you're", 'really', 'there'];
      c.save();
      c.font = `76px ${K.fonts.script}`;
      c.textBaseline = 'alphabetic';
      const lineW = c.measureText(parts.join(' ')).width;
      const x0 = 1215 - lineW;
      let x = x0;
      const y = 372;
      parts.forEach((p, j) => {
        const at = K.chunk(L, 3 + j);
        const w = c.measureText(`${p} `).width;
        const r = clamp((t - at) / 0.32);
        if (r > 0) {
          c.save();
          c.beginPath();
          c.rect(x - 10, y - 100, (w + 20) * r, 150);
          c.clip();
          c.fillStyle = DEEP;
          c.fillText(p, x + 4, y + 4);
          c.fillStyle = CREAM;
          c.fillText(p, x, y);
          c.restore();
        }
        x += w;
      });
      c.restore();
      // 전화선 밑줄 — 손글씨 아래로 그려지며 끝에서 한 번 감긴다
      const U = line(through([[x0 - 20, 418], [x0 + lineW * 0.4, 436], [x0 + lineW * 0.8, 420], [1222, 402], [1246, 452], [1200, 470], [1180, 420], [1310, 380]], 16));
      const p = clamp((t - K.chunk(L, 3)) / Math.max(0.5, K.lineEnd(L) - K.chunk(L, 3)));
      drawCord(c, U, cordCream({ width: 3.6, radius: 7, pitch: 10, spin: -t * 0.7 }), 0, p * U.total);
    }
    koLine(c, K, K.lines()[L - 1]?.ko, clamp((t - K.chunk(L, 0)) * 4));
  };

  // ── 15 수화기 두 개가 서로를 향해 오다 비켜 간다(좌우 대칭) ──────────────
  const s15: SceneFn = (c, f) => {
    const t = f.t;
    plate(c, K, t);
    const b0 = nb(f.span.start);
    const b1 = nb(f.span.end);
    const u = clamp((beatFlow(nb(t) - b0, 0.4) + 0.2) / (b1 - b0 + 0.4));
    // 가운데에서 스칠 때 조금 느려지는 대신 위아래로 비껴 감(멈추지 않는다)
    // 첫 프레임부터 양쪽 끝에 반쯤 걸쳐 들어온다(빈 빨강 판으로 시작하지 않게)
    const xL = lerp(-70, 1350, u);
    const xR = lerp(1350, -70, u);
    const yL = 290 + 30 * Math.sin(u * Math.PI * 2);
    const yR = 430 - 30 * Math.sin(u * Math.PI * 2);
    const s = 300;
    const rotL = -0.16 + 0.1 * Math.sin(t * 2.2);
    const rotR = Math.PI + 0.16 + 0.1 * Math.sin(t * 2.2 + 1);
    // 선 — 각자 들어온 쪽 화면 밖으로 이어진다(먼저 그린다)
    const hL = handsetPoints(xL, yL, s, rotL);
    const hR = handsetPoints(xR, yR, s, rotR, -1);
    const LL = line(through([hL.plug, [hL.plug[0] - 120, hL.plug[1] + 110], [hL.plug[0] - 420, 560], [-200, 640]], 14));
    const LR = line(through([hR.plug, [hR.plug[0] + 120, hR.plug[1] - 110], [hR.plug[0] + 420, 160], [1480, 80]], 14));
    drawCord(c, LL, cordCream({ spin: -t * 0.8 }));
    drawCord(c, LR, cordCream({ spin: t * 0.8 }));
    handset(c, xL, yL, s, rotL, PRINT);
    handset(c, xR, yR, s, rotR, PRINT, -1);
    // 「hello?」 — 서로 닿지 않는 말
    const hello = (x: number, y: number, at: number, txt: string) => {
      const k = clamp((t - at) / 0.2);
      if (k <= 0) return;
      c.save();
      c.globalAlpha = k * (1 - span01(t, at + 1.6, at + 2.2));
      printText(c, txt, x, y - 10 * k, K.fonts.script, 56, CREAM, DEEP, 0.04);
      c.restore();
    };
    hello(xL + 40, yL - 130, f.span.start + 0.5, 'hello?');
    hello(xR - 40, yR + 150, f.span.start + 1.4, 'hello…?');
  };

  // ── 16 아야 전신 — 수화기를 귀에 대고 왼손으로 낱말마다 손짓(후렴 훅 춤) ───────────────
  const s16: SceneFn = (c, f) => {
    const t = f.t;
    plate(c, K, t);
    const b = nb(t);
    // 손짓 사이에 멈춰 보이지 않게 — 컷 내내 천천히 다가간다
    const zz = 1 + 0.014 * f.age;
    c.save();
    c.translate(640, 400);
    c.scale(zz, zz);
    c.translate(-640, -400);
    // 바닥의 크림 조명 타원
    c.save();
    c.fillStyle = CREAM;
    c.globalAlpha = 0.16;
    c.beginPath();
    c.ellipse(640, 662, 330, 46, 0, 0, TAU);
    c.fill();
    c.restore();
    // 반짝이 점(박마다)
    c.save();
    c.fillStyle = CREAM;
    for (let i = 0; i < 24; i++) {
      const x = 60 + hash(i * 3 + 1) * 1160;
      const y = 40 + hash(i * 7 + 2) * 520;
      const k = Math.exp(-(((b + hash(i) * 4) % 4) * 1.6));
      c.globalAlpha = 0.25 + 0.6 * k;
      c.beginPath();
      c.arc(x, y, 2.5 + 3 * k, 0, TAU);
      c.fill();
    }
    c.restore();
    const AX = 640;
    const AG = 662;
    const AH = 540;
    // 후렴 훅 춤(dance.ts) — 오른손은 수화기를 귀에 대고, 왼손으로만 낱말마다 손짓한다
    // (산타: 왼손으로 하늘 · 말해: 반대쪽 귀까지 막고 듣기 · 줘: 가슴 · 만약: 손바닥 펴기 · 그가: 옆 가리키기 · 정말: 가슴 · 아낀다면: 오른 어깨 감싸기).
    // 다리는 곧게 두고 몸통·고개로만 박을 탄다(무릎으로 튀기지 않는다)
    const face = DANCE_BASE.face ?? 0.25;
    const words = [0, 1, 2, 3, 4, 5, 6].map((i) => K.chunk(12, i));
    let pose: Pose = hookAt(HOOK, words, t, b, DANCE_BASE, { hand: 'l', phone: true });
    // 오른손 수화기 — 귀에서 턱으로 거의 세로(3번 컷과 같은 자세)
    const head = jointAt(AX, AG, AH, pose, 'head');
    const sk = 1 - 0.55 * face;
    const ear: Pt = [head[0] + 0.064 * sk * AH, head[1] + 0.014 * AH];
    const chin: Pt = [head[0] + (0.05 - 0.03 * face) * AH, head[1] + 0.092 * AH];
    const rot = Math.atan2(chin[1] - ear[1], chin[0] - ear[0]);
    const hs = 0.15 * AH;
    const cx = ear[0] + hs * (0.5 * Math.cos(rot) + 0.16 * Math.sin(rot));
    const cy = ear[1] + hs * (0.5 * Math.sin(rot) - 0.16 * Math.cos(rot));
    const hp = handsetPoints(cx, cy, hs, rot);
    pose = reach(pose, 'r', toBody(AX, AG, AH, hp.grip), -1);
    // 선 — 수화기에서 오른쪽 아래 화면 밖으로, 박마다 출렁
    const sw = 18 * Math.sin(b * Math.PI);
    const CL = line(through([hp.plug, [hp.plug[0] + 40, hp.plug[1] + 120], [AX + 230 + sw, 520], [AX + 420 - sw, 640], [1400, 700]], 14));
    drawAya(c, AX, AG, AH, pose, t, { pal: AYA_C1, offset: 4 });
    drawCord(c, CL, cordCream({ spin: -t }));
    handset(c, cx, cy, hs, rot, PRINT);
    fingers(c, hp.grip, rot, hs, AYA_C1.skin, DEEP, 1.6);
    c.restore();
  };

  // ── 17 선물 상자 리본이 풀려 전화선이 되어 떠난다 → 판이 회청으로 바랜다 ────────
  const s17: SceneFn = (c, f) => {
    const t = f.t;
    const fade = span01(t, K.bar(32), K.bar(32) + 2.2);
    const bg = mixHex(BG, COL.dawn, fade);
    paper(c, bg, mixHex(DEEP, COL.dawnDeep, fade), 0.08);
    edgeDots(c, fade < 0.5 ? 'c1' : 'd1', mixHex(DEEP, COL.dawnDeep, fade > 0.5 ? 1 : 0), 13, 0.5);
    const b = nb(t);
    const b0 = nb(f.span.start);
    const ink = mixHex(DEEP, COL.ink, fade);
    // 위에서 본 상자 — 천천히 돈다
    const C: Pt = [560, 380];
    const S = 300;
    const rot = -0.12 + 0.05 * (t - f.span.start);
    // 리본 풀림 진행: 0 묶임 → 1 매듭이 풀리고 끈 끝이 들려 감긴다 → 2 선이 떠남
    const u = clamp((b - b0 - 1) / 4);
    const leave = clamp((b - b0 - 5) / 3.5);
    // 끝까지 멈추지 않게 — 상자 쪽으로 천천히 다가가며(바랜 뒤에도) 눈이 내린다
    c.save();
    const zz = 1 + 0.025 * f.age;
    c.translate(C[0], C[1]);
    c.scale(zz, zz);
    c.translate(-C[0], -C[1]);
    c.save();
    c.translate(C[0], C[1]);
    c.rotate(rot);
    // 상자 그림자·뚜껑
    c.fillStyle = ink;
    c.globalAlpha = 0.25;
    c.fillRect(-S / 2 + 14, -S / 2 + 16, S, S);
    c.globalAlpha = 1;
    c.fillStyle = mixHex(CREAM, '#e9eef2', fade);
    c.strokeStyle = ink;
    c.lineWidth = 4;
    c.beginPath();
    c.rect(-S / 2, -S / 2, S, S);
    c.fill();
    c.stroke();
    // 뚜껑 무늬 — 작은 점(망점 한 줄씩)
    c.fillStyle = ink;
    c.globalAlpha = 0.18;
    for (let gy = -S / 2 + 20; gy < S / 2; gy += 28) {
      for (let gx = -S / 2 + 20 + ((gy / 28) % 2 ? 14 : 0); gx < S / 2; gx += 28) {
        c.beginPath();
        c.arc(gx, gy, 3.2, 0, TAU);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    // 리본 띠(풀릴수록 사라진다 — 띠가 선이 되어 빠져나가는 것처럼 한쪽 끝부터)
    const ribbon = mixHex(BG, COL.dawnDeep, fade);
    const band = 34;
    c.fillStyle = ribbon;
    c.strokeStyle = ink;
    c.lineWidth = 3;
    const vis = 1 - u;
    if (vis > 0.01) {
      c.beginPath();
      c.rect(-band / 2, -S / 2, band, S * vis);
      c.rect(-S / 2, -band / 2, S * vis, band);
      c.fill();
      c.stroke();
      // 나비 매듭 — 고리가 작아진다
      const loop = 1 - u;
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.ellipse(sx * 46 * loop, -8, 48 * loop, 30 * loop, sx * 0.4, 0, TAU);
        c.fill();
        c.stroke();
      }
      c.beginPath();
      c.arc(0, 0, 18, 0, TAU);
      c.fill();
      c.stroke();
    }
    c.restore();
    // 리본이 선이 된다 — 매듭 자리에서 오른쪽 위로 감기며 나간다
    if (u > 0) {
      const from: Pt = [C[0], C[1]];
      const path = line(through([from, [C[0] + 120, C[1] - 160], [C[0] + 360, C[1] - 230], [C[0] + 520, C[1] - 120], [C[0] + 760, C[1] - 300], [1500, -80]], 16));
      const head = clamp(u * 0.55 + leave * 0.6) * path.total;
      const tail = leave * leave * path.total * 0.9;
      drawCord(
        c,
        path,
        cordCream({
          color: mixHex(CREAM, '#eef2f5', fade),
          ink,
          shade: mixHex('#d9a39f', '#8fa1b3', fade),
          radius: (s) => 9 * clamp((s - tail) / 60) * clamp(u * 2),
          spin: -t * 0.8,
        }),
        tail,
        head,
      );
    }
    c.restore();
    if (fade > 0) snow(c, t, { n: 70, color: '#ffffff', speed: 24, size: 2.2, alpha: 0.8 * fade, seed: 57 });
  };

  return { '14': s14, '15': s15, '16': s16, '17': s17 };
}
