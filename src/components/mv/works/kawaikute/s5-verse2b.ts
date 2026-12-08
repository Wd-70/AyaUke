// 2절 B — 장비 창(통굽·가방)·앞머리 HP·지도 외출·「軽い女？」 발차기·무게 초과 → 경고 창 (스토리보드 55~63)
import { TAU, clamp, lerp, setFont } from '../../engine';
import { KICK, SASSY, STAND, drawAya, jointAt, walk } from './aya';
import {
  BEAT,
  COL,
  type Ctx,
  H,
  type Kit,
  type SceneFn,
  type SceneFrame,
  W,
  boot,
  bow,
  bubble,
  button,
  corner,
  easeIn,
  easeOut,
  heart,
  kick,
  misText,
  paper,
  popIn,
  shake,
  sparkle,
  star,
  stickerText,
  win,
} from './kit';

/** 파스텔 바탕화면(후렴2) — 위쪽 메뉴 막대 + 아이콘 */
export function desktop(c: Ctx, K: Kit, t: number) {
  const F = K.fonts;
  paper(c, COL.soft, { key: 'desk', color: COL.white, step: 22, k: (x, y) => 0.2 + 0.25 * Math.sin(x / 90) * Math.sin(y / 90) });
  c.fillStyle = COL.white;
  c.fillRect(0, 0, W, 40);
  c.fillStyle = COL.ink;
  c.fillRect(0, 40, W, 3);
  setFont(c, 20, F.dot);
  c.fillText('♡  ファイル  へんしゅう  ひょうじ', 20, 28);
  c.textAlign = 'right';
  const beats = Math.floor((t - K.phase()) / BEAT);
  c.fillText(`AYA OS  ${String(12 + (Math.floor(beats / 160) % 12)).padStart(2, '0')}:${String(beats % 60).padStart(2, '0')}`, W - 20, 28);
  c.textAlign = 'left';
  const icons: [number, number, string][] = [
    [70, 110, 'かわいい'],
    [70, 230, 'ごめん'],
    [70, 350, 'Chu!'],
  ];
  for (const [x, y, label] of icons) {
    c.fillStyle = COL.pink;
    c.strokeStyle = COL.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(x - 30, y - 30, 60, 48, 8);
    c.fill();
    c.stroke();
    heart(c, x, y - 6, 10, COL.white);
    setFont(c, 16, F.dot);
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    c.fillText(label, x, y + 44);
    c.textAlign = 'left';
  }
}

export function scenesVerse2B(K: Kit): Record<string, SceneFn> {
  const F = K.fonts;

  /** 장비 창 + 왼쪽 아야 — 창 안 영역 */
  function equip(c: Ctx, f: SceneFrame, title: string, openAt: number): [number, number, number, number] | null {
    const s = popIn((f.t - openAt) / 0.25);
    if (s <= 0) return null;
    c.save();
    c.translate(910, 330);
    c.scale(s, s);
    c.translate(-910, -330);
    const r = win(c, F, 640, 80, 560, 500, title, { bar: COL.ink, barInk: COL.white, size: 24 });
    c.restore();
    return s >= 0.99 ? r : null;
  }

  function slot(c: Ctx, x: number, y: number, size = 84, fill: string = COL.soft) {
    c.fillStyle = fill;
    c.strokeStyle = COL.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(x, y, size, size, 14);
    c.fill();
    c.stroke();
  }

  function weightBar(c: Ctx, x: number, y: number, w: number, v: number, t: number) {
    setFont(c, 22, F.dot);
    c.fillStyle = COL.ink;
    c.fillText('重さ', x, y + 22);
    c.strokeStyle = COL.ink;
    c.lineWidth = 4;
    c.strokeRect(x + 66, y, w - 66, 30);
    const over = v > 1 ? 1 + 0.05 * Math.sin(t * 30) : v;
    c.fillStyle = v > 1 ? COL.hot : COL.pink;
    c.fillRect(x + 68, y + 2, (w - 70) * Math.min(over, 1.12), 26);
  }

  /** 통굽 장착 — 박마다 쿵쿵 */
  const boots: SceneFn = (c, f) => {
    const gotT = K.chunk(24, 1);
    const nb = f.t >= gotT ? Math.floor((f.t - gotT) / BEAT) : -1;
    const dt = nb >= 0 ? f.t - gotT - nb * BEAT : 99;
    c.save();
    shake(c, nb >= 0 ? 10 * kick(dt, 0.08) : 0, f.t);
    paper(c, COL.soft, { key: 'gear', color: COL.white, step: 20, k: () => 0.5 });
    corner(c, F, COL.ink, '05 — VERSE 2B', 'EQUIP');
    c.fillStyle = COL.white;
    c.beginPath();
    c.ellipse(320, 662, 190, 32, 0, 0, TAU);
    c.fill();
    const pose = SASSY;
    drawAya(c, K, 320, 660, 540, pose, f.t);
    if (f.t >= gotT) {
      const u = easeOut((f.t - gotT) / 0.2);
      for (const w of ['lf', 'rf'] as const) {
        const p = jointAt(K, 320, 660, 540, pose, f.t, w);
        boot(c, p[0] - 8, lerp(p[1] - 120, p[1] + 6, u), 46, COL.ink, COL.pink);
      }
      if (dt < 0.25) {
        c.save();
        c.globalAlpha = 1 - dt / 0.25;
        stickerText(c, 'ズン', 470, 540, 54, F.pop, COL.ink, COL.white);
        c.restore();
      }
    }
    const r = equip(c, f, 'EQUIP ▸ おでかけ', f.span.start);
    if (r) {
      const [x, y] = r;
      const rows: [string, string, number][] = [
        ['厚底ブーツ', '重さ +40', gotT],
        ['リュック', '— —', 999],
        ['くし', '— —', 999],
      ];
      rows.forEach(([name, val, at], i) => {
        const yy = y + 30 + i * 100;
        slot(c, x + 24, yy);
        if (f.t >= at) {
          const s = popIn((f.t - at) / 0.18);
          c.save();
          c.translate(x + 66, yy + 60);
          c.scale(s, s);
          boot(c, -12, 10, 46, COL.ink, COL.pink);
          c.restore();
        }
        setFont(c, 30, F.pop);
        c.fillStyle = f.t >= at ? COL.ink : COL.gray;
        c.fillText(name, x + 130, yy + 54);
        setFont(c, 20, F.dot);
        c.fillText(val, x + 390, yy + 54);
      });
      weightBar(c, x + 24, y + 340, 500, f.t >= gotT ? 0.45 : 0.05, f.t);
    }
    c.restore();
  };

  const ITEM_DRAW: ((c: Ctx, x: number, y: number) => void)[] = [
    (c, x, y) => {
      c.fillStyle = COL.ink;
      c.fillRect(x - 24, y - 6, 48, 10);
      for (let k = 0; k < 7; k++) c.fillRect(x - 22 + k * 7, y + 4, 3, 14);
    },
    (c, x, y) => {
      c.fillStyle = COL.ink;
      c.fillRect(x - 9, y - 2, 18, 22);
      c.fillStyle = COL.hot;
      c.beginPath();
      c.roundRect(x - 7, y - 22, 14, 22, [6, 6, 0, 0]);
      c.fill();
    },
    (c, x, y) => {
      c.fillStyle = COL.pink;
      c.beginPath();
      c.arc(x, y, 22, 0, TAU);
      c.fill();
      c.fillStyle = '#e8f4ff';
      c.beginPath();
      c.arc(x, y, 15, 0, TAU);
      c.fill();
    },
    (c, x, y) => {
      c.fillStyle = COL.lav;
      c.beginPath();
      c.arc(x, y, 14, 0, TAU);
      c.fill();
      c.fillStyle = COL.lav;
      c.beginPath();
      c.moveTo(x - 14, y);
      c.lineTo(x - 28, y - 10);
      c.lineTo(x - 28, y + 10);
      c.moveTo(x + 14, y);
      c.lineTo(x + 28, y - 10);
      c.lineTo(x + 28, y + 10);
      c.fill();
    },
    (c, x, y) => heart(c, x, y, 20, COL.hot),
    (c, x, y) => {
      c.fillStyle = COL.ink;
      c.beginPath();
      c.roundRect(x - 13, y - 22, 26, 44, 5);
      c.fill();
      c.fillStyle = COL.soft;
      c.fillRect(x - 9, y - 17, 18, 32);
    },
    (c, x, y) => bow(c, x, y, 22, COL.ink),
    (c, x, y) => star(c, x, y, 20, COL.yellow),
  ];

  /** 가방 장착 — 가방 칸에 소지품이 박마다 */
  const backpack: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'gear', color: COL.white, step: 20, k: () => 0.5 });
    corner(c, F, COL.ink, '05 — VERSE 2B', 'INVENTORY');
    const gotT = K.chunk(25, 1);
    const n = f.t >= gotT ? Math.min(8, 1 + Math.floor((f.t - gotT) / (BEAT / 1))) : 0;
    // 큰 가방
    const bulge = 1 + 0.03 * n + 0.05 * kick(f.t - gotT - (n - 1) * BEAT, 0.1);
    c.save();
    c.translate(320, 380);
    c.scale(bulge, bulge);
    c.strokeStyle = COL.ink;
    c.lineWidth = 14;
    c.beginPath();
    c.arc(0, -170, 70, Math.PI, TAU);
    c.stroke();
    c.fillStyle = COL.pink;
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(-170, -180, 340, 360, 90);
    c.fill();
    c.stroke();
    c.fillStyle = COL.hot;
    c.beginPath();
    c.roundRect(-120, 30, 240, 120, 40);
    c.fill();
    c.stroke();
    heart(c, 0, -60, 46, COL.white, 0, COL.ink, 4);
    c.restore();
    setFont(c, 28, F.pop);
    c.fillStyle = COL.ink;
    c.fillText('リュック', 250, 620);
    // 칸 4×2
    // 무게 막대까지 창 안에(사용자 지적 99.7초 — 아래 글자가 잘리고 막대가 창 밖으로)
    const [x, y] = win(c, F, 640, 90, 560, 450, 'もちもの', { bar: COL.ink, barInk: COL.white, size: 24 });
    for (let i = 0; i < 8; i++) {
      const sx = x + 26 + (i % 4) * 130;
      const sy = y + 34 + Math.floor(i / 4) * 150;
      slot(c, sx, sy, 110, i < n ? COL.cream : COL.soft);
      if (i < n) {
        const dt = f.t - gotT - i * BEAT;
        const s = popIn(dt / 0.16);
        c.save();
        c.translate(sx + 55, sy + 55 - 30 * (1 - easeOut(dt / 0.16)));
        c.scale(s * 1.4, s * 1.4);
        ITEM_DRAW[i](c, 0, 0);
        c.restore();
      }
    }
    weightBar(c, x + 26, y + 340, 500, 0.45 + 0.05 * n, f.t);
  };

  /** 앞머리 확대 + 「前髪HP」 — 바람에도 안 무너짐, 「くしでといて」에서 빗질 반짝 */
  const fringe: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'fringe', color: COL.soft, k: (x, y) => 0.2 + 0.5 * clamp(Math.hypot(x - 640, y - 260) / 700) });
    corner(c, F, COL.ink, '05 — VERSE 2B', '前髪HP');
    const x = 640;
    const ground = 2250;
    const h = 2150;
    const pose = { ...STAND, head: 0 };
    const head = jointAt(K, x, ground, h, pose, f.t, 'head', { groove: 0.25 });
    const combT = K.chunk(26, 1);
    // 바람 휙 — 박마다(빗질 전까지)
    const nb = Math.floor(f.age / BEAT);
    const gdt = f.age - nb * BEAT;
    const gust = f.t < combT ? kick(gdt, 0.15) : 0;
    c.save();
    c.translate(gust * 6, 0);
    drawAya(c, K, x, ground, h, pose, f.t, { groove: 0.25 });
    c.restore();
    if (f.t < combT) {
      c.strokeStyle = COL.gray;
      c.lineWidth = 6;
      c.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const u = clamp(gdt / 0.3);
        const yy = 140 + i * 60;
        c.globalAlpha = 1 - u;
        c.beginPath();
        c.moveTo(lerp(-40, 500, u), yy);
        c.quadraticCurveTo(lerp(60, 600, u), yy - 20, lerp(140, 700, u), yy + 4);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    // 빗질 — 두 박마다 왼쪽에서 오른쪽으로 쓸고, 반짝이가 따라감
    if (f.t >= combT) {
      const u = ((f.t - combT) / (2 * BEAT)) % 1;
      const cx = lerp(head[0] - 300, head[0] + 300, easeOut(u));
      const cy = head[1] - 60 + Math.sin(u * Math.PI) * 30;
      for (let k = 0; k < 6; k++) {
        const tu = u - k * 0.05;
        if (tu < 0) continue;
        sparkle(c, lerp(head[0] - 300, head[0] + 300, easeOut(tu)), cy + 30 + (k % 2) * 30, 22 * (1 - k / 6), k % 2 ? COL.hot : COL.white);
      }
      c.save();
      c.translate(cx, cy);
      c.rotate(0.15);
      c.fillStyle = COL.pink;
      c.strokeStyle = COL.ink;
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(-110, -30, 220, 40, 14);
      c.fill();
      c.stroke();
      c.fillStyle = COL.ink;
      for (let k = 0; k < 16; k++) c.fillRect(-100 + k * 13, 10, 5, 34);
      c.restore();
    }
    // HP 막대
    const hp = f.t < combT ? 0.92 - 0.08 * gust : 1;
    c.fillStyle = COL.white;
    c.strokeStyle = COL.ink;
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(860, 70, 360, 56, 14);
    c.fill();
    c.stroke();
    setFont(c, 22, F.dot);
    c.fillStyle = COL.ink;
    c.fillText('前髪 HP', 876, 106);
    c.fillStyle = hp >= 1 ? COL.hot : COL.pink;
    c.fillRect(976, 84, 230 * hp, 28);
    if (f.t >= combT) {
      const s = popIn((f.t - combT - 0.2) / 0.2);
      c.save();
      c.translate(1100, 170);
      c.scale(s, s);
      stickerText(c, 'MAX!', -60, 16, 48, F.pop, COL.hot, COL.white);
      c.restore();
    }
  };

  /** 지도 — 집 핀에서 점선 길이 박마다 늘어남 */
  const map: SceneFn = (c, f) => {
    paper(c, '#fff0f5');
    corner(c, F, COL.ink, '05 — VERSE 2B', 'MAP');
    // 블록
    c.fillStyle = COL.white;
    for (let by = 0; by < 5; by++) {
      for (let bx = 0; bx < 8; bx++) {
        c.beginPath();
        c.roundRect(30 + bx * 160 + (by % 2) * 30, 70 + by * 130, 130, 100, 16);
        c.fill();
      }
    }
    c.fillStyle = '#ffe1ec';
    c.beginPath();
    c.ellipse(900, 520, 160, 70, 0.2, 0, TAU);
    c.fill();
    const path: [number, number][] = [
      [180, 450],
      [340, 450],
      [340, 320],
      [560, 320],
      [560, 190],
      [820, 190],
      [820, 320],
      [1080, 320],
    ];
    const lens = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
    const total = lens.reduce((a, b) => a + b, 0);
    const steps = 8;
    const nb = f.age / BEAT;
    const p = clamp((Math.floor(nb) + easeOut((nb % 1) / 0.3)) / steps);
    let rem = p * total;
    c.strokeStyle = COL.hot;
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.setLineDash([2, 22]);
    c.beginPath();
    c.moveTo(path[0][0], path[0][1]);
    let head: [number, number] = path[0];
    let dir: [number, number] = [1, 0];
    for (let i = 0; i < lens.length && rem > 0; i++) {
      const k = Math.min(1, rem / lens[i]);
      head = [lerp(path[i][0], path[i + 1][0], k), lerp(path[i][1], path[i + 1][1], k)];
      dir = [Math.sign(path[i + 1][0] - path[i][0]), Math.sign(path[i + 1][1] - path[i][1])];
      c.lineTo(head[0], head[1]);
      rem -= lens[i];
    }
    c.stroke();
    c.setLineDash([]);
    // 집
    c.fillStyle = COL.ink;
    c.beginPath();
    c.moveTo(130, 450);
    c.lineTo(180, 400);
    c.lineTo(230, 450);
    c.fill();
    c.fillRect(145, 450, 70, 50);
    heart(c, 180, 475, 12, COL.pink);
    // 도착 핀(하트)
    const pinY = 250 + 8 * Math.sin(f.t * 4);
    heart(c, 1080, pinY, 40, COL.hot, 0, COL.ink, 5);
    c.strokeStyle = COL.ink;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(1080, pinY + 40);
    c.lineTo(1080, 320);
    c.stroke();
    // 작은 아야가 길 끝에서 걸음(가는 방향을 본다)
    const ph = (f.age / (2 * BEAT)) * TAU;
    drawAya(c, K, head[0], head[1] + 6, 120, walk(ph), f.t, { groove: 0, flip: dir[0] < 0 });
    setFont(c, 26, F.dot);
    c.fillStyle = COL.ink;
    c.fillText(`おでかけ ${Math.round(p * 100)}%`, 900, 640);
  };

  /** 「軽い女？」 회색 말풍선이 앞을 막음 */
  const karui: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'karui', color: COL.grayPale, k: (_x, y) => 0.2 + 0.3 * (y / H) });
    corner(c, F, COL.ink, '05 — VERSE 2B', '？');
    drawAya(c, K, 640, 700, 560, { ...SASSY, head: 0.1 }, f.t, { groove: 0.5 });
    const text = K.lines()[27]?.ja[0]?.text.trim() ?? '';
    const s = popIn(f.age / 0.22) * (1 + 0.02 * Math.sin(f.t * 10));
    c.save();
    c.translate(600, 330);
    c.rotate(-0.04 + 0.02 * Math.sin(f.t * 5));
    c.scale(s, s);
    bubble(c, F, 0, 0, text, { size: 96, tail: 1, font: F.pop });
    c.restore();
  };

  /** 옆모습 발차기 → 말풍선이 화면 밖으로 */
  const kickScene: SceneFn = (c, f) => {
    paper(c, COL.pink, { key: 'kick', color: COL.hot, step: 14, k: (x) => 0.1 + 0.5 * clamp(x / W) });
    corner(c, F, COL.ink, '05 — VERSE 2B', 'KICK!');
    const kt = f.span.start + 0.22;
    const dt = f.t - kt;
    const wind = clamp(f.age / 0.2);
    const pose = dt < 0 ? { ...STAND, face: 1, lean: 0.1 * wind, rl: [-0.6 * wind, -0.5 * wind] as [number, number], la: [-0.6, -0.3] as [number, number], ra: [0.8, 0.6] as [number, number] } : KICK;
    drawAya(c, K, 430, 690, 560, pose, f.t, { groove: 0 });
    let bx = 790;
    let by = 330;
    let rot = 0;
    if (dt >= 0) {
      bx += dt * 1600;
      by -= dt * 900 - dt * dt * 300;
      rot = dt * 10;
      // 평행한 속도선
      c.strokeStyle = COL.white;
      c.lineWidth = 8;
      c.lineCap = 'round';
      c.globalAlpha = 1 - clamp(dt / 0.6);
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(560, 300 + i * 40);
        c.lineTo(560 + 260 * easeOut(dt / 0.2), 300 + i * 40 - 120 * easeOut(dt / 0.2));
        c.stroke();
      }
      c.globalAlpha = 1;
      const s = popIn(dt / 0.15);
      c.save();
      c.translate(700, 520);
      c.rotate(-0.15);
      c.scale(s, s);
      stickerText(c, 'ドカッ', -100, 0, 80, F.pop, COL.ink, COL.white);
      c.restore();
    }
    if (bx < W + 300) {
      c.save();
      c.translate(bx, by);
      c.rotate(rot);
      bubble(c, F, 0, 0, '軽い女？', { size: 48, tail: -1 });
      c.restore();
    }
  };

  /** 무게 게이지 MAX — 저울 바늘이 빙글빙글 */
  const overweight: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'gear', color: COL.white, step: 20, k: () => 0.5 });
    corner(c, F, COL.ink, '05 — VERSE 2B', 'OVER!!');
    // 체중계 위의 아야(통굽·가방)
    const sx = 400;
    c.fillStyle = COL.white;
    c.strokeStyle = COL.ink;
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(sx - 190, 610, 380, 70, 26);
    c.fill();
    c.stroke();
    const pose = { ...SASSY, head: -0.3 };
    drawAya(c, K, sx, 615, 520, pose, f.t);
    for (const w of ['lf', 'rf'] as const) {
      const p = jointAt(K, sx, 615, 520, pose, f.t, w);
      boot(c, p[0] - 8, p[1] + 6, 44, COL.ink, COL.pink);
    }
    // 다이얼
    const dx = 900;
    const dy = 300;
    c.fillStyle = COL.white;
    c.beginPath();
    c.arc(dx, dy, 200, 0, TAU);
    c.fill();
    c.lineWidth = 8;
    c.stroke();
    c.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      c.beginPath();
      c.moveTo(dx + Math.cos(a) * 170, dy + Math.sin(a) * 170);
      c.lineTo(dx + Math.cos(a) * 186, dy + Math.sin(a) * 186);
      c.stroke();
    }
    setFont(c, 26, F.dot);
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    c.fillText('おもさ', dx, dy + 90);
    c.textAlign = 'left';
    const a = -Math.PI / 2 + f.age * 9 + 2 * Math.sin(f.age * 3);
    c.strokeStyle = COL.hot;
    c.lineWidth = 10;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(dx, dy);
    c.lineTo(dx + Math.cos(a) * 150, dy + Math.sin(a) * 150);
    c.stroke();
    c.fillStyle = COL.ink;
    c.beginPath();
    c.arc(dx, dy, 16, 0, TAU);
    c.fill();
    weightBar(c, 680, 540, 460, 1.2, f.t);
    const s = popIn(f.age / 0.2);
    c.save();
    c.translate(1040, 520);
    c.rotate(-0.1 + 0.05 * Math.sin(f.t * 20));
    c.scale(s, s);
    misText(c, 'MAX!!', -70, 0, 60, F.pop, COL.ink, COL.pink, 4);
    c.restore();
  };

  /** 「重量オーバー」 경고 창이 박마다 겹쳐 뜸 → 마지막에 접혀 바탕화면으로 */
  const warnings: SceneFn = (c, f) => {
    const fold = easeIn((f.age - (f.dur - 0.45)) / 0.4);
    desktop(c, K, f.t);
    if (fold < 1) {
      for (let i = 0; i < 6; i++) {
        const dt = f.age - i * BEAT;
        if (dt < 0) continue;
        const s = popIn(dt / 0.15) * (1 - fold);
        if (s <= 0.01) continue;
        const x = 200 + i * 70;
        const y = 90 + i * 48;
        c.save();
        c.translate(x + 230, y + 110);
        c.scale(s, s);
        c.translate(-x - 230, -y - 110);
        const [ix, iy] = win(c, F, x, y, 460, 220, '⚠ 警告', { bar: COL.hot, size: 22 });
        setFont(c, 34, F.pop);
        c.fillStyle = COL.ink;
        c.fillText('重量オーバー', ix + 30, iy + 70);
        setFont(c, 20, F.dot);
        c.fillStyle = COL.grayDeep;
        c.fillText('かわいさも オーバーです', ix + 32, iy + 110);
        button(c, F, ix + 300, iy + 128, 120, 44, 'OK', COL.soft);
        c.restore();
      }
    }
    for (let i = 0; i < 4; i++) sparkle(c, 1000 + 60 * i, 560 + 20 * Math.sin(f.t * 4 + i), 14, COL.white);
  };

  return { boots, backpack, fringe, map, karui, kick: kickScene, overweight, warnings };
}

