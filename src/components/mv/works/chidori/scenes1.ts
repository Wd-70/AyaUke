// 전주 · 1절 · 2절 · 프리 (장면 0~7) — 생성지 크림 + 쪽빛 선. 색을 아끼고 선화·타자 위주로.
import { TAU, clamp, easeInCubic, easeOutCubic, hash, lerp, setFont, smooth } from '../../engine';
import { pencil } from '../../paint';
import { type Pose, joints, walkPose } from '../odo/pose';
import { aya } from './figure';
import { backdrop, paper, plover } from './fx';
import { COL, type Ctx, H, type Kit, type SceneFn, W, cam, chunkT, screenLayer, span01, zoomAt } from './kit';

const STAND_SIDE: Pose = { lean: 0.02, air: 0, la: [-0.08, 0.05], ra: [0.1, 0.18], ll: [0.04, 0.02], rl: [-0.06, -0.04], head: -0.05, fold: 0, face: 1 };

type Pt = [number, number];

/** 그 순간까지 쓰인 글자 수 — 덩어리 시작부터 한 글자씩 */
function typed(chunks: { t: number; text: string }[], t: number, perChar = 0.11) {
  let out = '';
  for (const ch of chunks) {
    if (t < ch.t) break;
    const n = Math.min(ch.text.length, Math.floor((t - ch.t) / perChar) + 1);
    out += ch.text.slice(0, n);
  }
  return out;
}

export function scenes1(kit: Kit): Record<string, SceneFn> {
  const layer = screenLayer();

  /** 커튼 한 폭 — x0~x1, top~bottom. billow 0~1: 밑단이 들리며 바깥쪽으로 퍼짐, side -1 왼쪽 폭 / 1 오른쪽 폭 */
  function curtain(c: Ctx, x0: number, x1: number, top: number, bottom: number, billow: number, side: number, t: number) {
    const lift = billow * (bottom - top) * 0.32;
    const out = billow * 70 * side;
    const pts: Pt[] = [[x0, top], [x1, top]];
    const edge = (x: number, k: number, seed: number) => x + Math.sin(t * 1.6 + seed + k * 3) * (4 + 14 * billow) * k + out * k * k;
    for (let i = 1; i <= 8; i++) {
      const k = i / 8;
      pts.push([edge(x1, k, 1), top + (bottom - top - lift * k * k) * k]);
    }
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const x = lerp(edge(x1, 1, 1), edge(x0, 1, 4), u);
      const y = bottom - lift + Math.sin(u * TAU * 2 + t * 2.2) * (5 + 10 * billow) - lift * 0.25 * Math.sin(u * Math.PI);
      pts.push([x, y]);
    }
    for (let i = 8; i >= 1; i--) {
      const k = i / 8;
      pts.push([edge(x0, k, 4), top + (bottom - top - lift * k * k) * k]);
    }
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
    // 주름 — 세로로 흐르는 옅은 그늘
    c.save();
    c.clip();
    c.globalAlpha = 0.16;
    c.strokeStyle = '#8f9bb0';
    c.lineWidth = 10;
    for (let k = 1; k < 5; k++) {
      const fx = lerp(x0, x1, k / 5);
      c.beginPath();
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const y = top + (bottom - top) * u;
        const x = fx + Math.sin(t * 1.4 + k * 1.7 + u * 3) * 6 * u + out * u * u;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    c.restore();
  }

  /** 반주 음량을 0.6초쯤 고르게 — 커튼이 관악 프레이즈를 따라 천천히 부풀게 */
  const swell = (t: number) => {
    let s = 0;
    for (let i = 0; i < 6; i++) s += kit.env('rms', t - i * 0.1);
    return s / 6;
  };

  return {
    /** 0 전주 — 어둑한 방, 밝은 창. 커튼이 관악 프레이즈마다 부풀고, 창턱에 쪽빛 점. 3마디째 제목 */
    window(c: Ctx, f) {
      const { t } = f;
      const C = kit.cues();
      const WX = 420;
      const WY = 92;
      const WW = 440;
      const WH = 420;
      // 첫 가사 「風が」 1.2초 앞부터 커튼이 크게 부풀어, 가사가 시작하는 순간 다음 장면(커튼 가득·타자)으로 넘어간다
      const first = kit.lines()[0]?.t ?? C.bandIn;
      const surge = smooth(span01(t, first - 1.2, first));
      const billow = clamp(0.12 + 0.9 * smooth(clamp((swell(t) - 0.18) / 0.32)) * 0.7 + surge);
      c.fillStyle = COL.room;
      c.fillRect(0, 0, W, H);
      zoomAt(c, 1 + 0.09 * smooth(clamp(t / 20)) + 0.5 * easeInCubic(surge), 640, 300, () => {
        // 창밖 — 하얗게 바랜 한낮
        c.save();
        c.beginPath();
        c.rect(WX, WY, WW, WH);
        c.clip();
        backdrop(c, 'skyNoon', COL.skyPale, 1.3, 0.2 + t * 0.01, -0.4);
        c.fillStyle = 'rgba(251,250,246,0.55)';
        c.fillRect(WX, WY, WW, WH);
        c.restore();
        // 바닥에 떨어진 창 모양 빛
        c.save();
        c.globalAlpha = 0.1 + 0.04 * billow;
        c.fillStyle = COL.paper;
        c.beginPath();
        c.moveTo(WX + 10, 548);
        c.lineTo(WX + WW - 10, 548);
        c.lineTo(WX + WW + 160, H);
        c.lineTo(WX - 160, H);
        c.closePath();
        c.fill();
        c.restore();
        // 창틀·창살·창턱
        c.strokeStyle = '#4a4652';
        c.lineWidth = 10;
        c.strokeRect(WX, WY, WW, WH);
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(WX + WW / 2, WY);
        c.lineTo(WX + WW / 2, WY + WH);
        c.moveTo(WX, WY + WH * 0.45);
        c.lineTo(WX + WW, WY + WH * 0.45);
        c.stroke();
        c.fillStyle = '#56515f';
        c.fillRect(WX - 34, WY + WH + 4, WW + 68, 18);
        // 빛 속 먼지
        c.fillStyle = COL.paper;
        for (let i = 0; i < 34; i++) {
          const x = WX - 60 + hash(i * 3) * (WW + 120) + Math.sin(t * 0.3 + i) * 12;
          const y = 560 + ((hash(i * 7) * 200 - t * (6 + 6 * hash(i))) % 200 + 200) % 200 - 40;
          c.globalAlpha = 0.25 * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 2));
          c.beginPath();
          c.arc(x, y + 60, 1.4 + hash(i * 11) * 1.4, 0, TAU);
          c.fill();
        }
        c.globalAlpha = 1;
        // 창턱의 쪽빛 점 — 박마다 살짝 숨 쉼
        c.fillStyle = COL.ink;
        c.beginPath();
        c.arc(640, WY + WH, 6 + 1.5 * kit.beat().pulse(t, 4), 0, TAU);
        c.fill();
        // 커튼 두 폭(비치는 흰 천)
        c.fillStyle = 'rgba(251,250,246,0.8)';
        curtain(c, WX - 40, WX + WW * 0.36, WY - 26, WY + WH + 40, billow, -1, t);
        curtain(c, WX + WW * 0.64, WX + WW + 40, WY - 26, WY + WH + 40, billow * 0.9, 1, t + 0.7);
        c.fillStyle = '#3a3742';
        c.fillRect(WX - 70, WY - 34, WW + 140, 8);
      });
      // 제목 — 3마디째 창 안에 쓰이고, 노래 전에 사라짐
      const tIn = span01(t, C.titleIn, C.titleIn + 1.6);
      const tOut = 1 - span01(t, 15.5, 17.5);
      if (tIn > 0 && tOut > 0) {
        c.save();
        c.globalAlpha = tIn * tOut;
        c.textAlign = 'center';
        c.fillStyle = '#232a36';
        setFont(c, 112, kit.fonts.ja, 600);
        c.fillText('千鳥', 640, 300 + (1 - easeOutCubic(tIn)) * 10);
        setFont(c, 19, kit.fonts.ko, 600);
        c.fillStyle = 'rgba(35,42,54,0.75)';
        c.fillText(kit.dateLabel ? `ヨルシカ · AyaUke cover · ${kit.dateLabel}` : 'ヨルシカ · AyaUke cover', 640, 350);
        c.restore();
      }
      // 커튼이 화면을 덮으며 넘어감
      if (surge > 0.6) {
        c.fillStyle = `rgba(243,238,226,${smooth((surge - 0.6) / 0.4)})`;
        c.fillRect(0, 0, W, H);
      }
    },

    /** 40 아웃트로 — 0번의 방으로. 커튼이 가라앉고 물떼새가 날아 들어와 창턱의 점이 된다. 크레딧, 마지막 음에 점이 깜빡 */
    windowEnd(c: Ctx, f) {
      const { t, age, span } = f;
      const C = kit.cues();
      const WX = 420;
      const WY = 92;
      const WW = 440;
      const WH = 420;
      // 들어올 땐 바람이 아직 남아 커튼이 크게 부풀었다가 점점 가라앉는다
      const billow = 0.15 + 0.85 * Math.exp(-age * 0.35);
      c.fillStyle = COL.room;
      c.fillRect(0, 0, W, H);
      zoomAt(c, 1.12 - 0.08 * smooth(clamp(age / (span.end - span.start))), 640, 300, () => {
        c.save();
        c.beginPath();
        c.rect(WX, WY, WW, WH);
        c.clip();
        backdrop(c, 'skyNoon', COL.skyPale, 1.3, -0.2 - age * 0.01, -0.4);
        c.fillStyle = 'rgba(251,250,246,0.55)';
        c.fillRect(WX, WY, WW, WH);
        c.restore();
        c.save();
        c.globalAlpha = 0.1;
        c.fillStyle = COL.paper;
        c.beginPath();
        c.moveTo(WX + 10, 548);
        c.lineTo(WX + WW - 10, 548);
        c.lineTo(WX + WW + 160, H);
        c.lineTo(WX - 160, H);
        c.closePath();
        c.fill();
        c.restore();
        c.strokeStyle = '#4a4652';
        c.lineWidth = 10;
        c.strokeRect(WX, WY, WW, WH);
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(WX + WW / 2, WY);
        c.lineTo(WX + WW / 2, WY + WH);
        c.moveTo(WX, WY + WH * 0.45);
        c.lineTo(WX + WW, WY + WH * 0.45);
        c.stroke();
        c.fillStyle = '#56515f';
        c.fillRect(WX - 34, WY + WH + 4, WW + 68, 18);
        // 물떼새 — 창밖에서 날아와 창턱에 내려앉아 점이 된다(4~7초)
        const land = smooth(span01(age, 3.5, 7));
        const sill: Pt = [640, WY + WH];
        if (land < 1) {
          const bx = lerp(WX + WW + 260, sill[0], land);
          const by = lerp(WY + 60, sill[1] - 8, land) - Math.sin(land * Math.PI) * 60;
          plover(c, bx, by, lerp(44, 18, land), Math.PI + 0.15, Math.sin(t * 9) * (1 - land), COL.ink);
        }
        if (land > 0.9) {
          const blink = 1 + 0.6 * Math.exp(-Math.max(0, t - C.lastNote) * 4) * (t >= C.lastNote ? 1 : 0);
          c.fillStyle = COL.ink;
          c.beginPath();
          c.arc(sill[0], sill[1], 6 * blink * smooth((land - 0.9) / 0.1), 0, TAU);
          c.fill();
        }
        c.fillStyle = 'rgba(251,250,246,0.8)';
        curtain(c, WX - 40, WX + WW * 0.36, WY - 26, WY + WH + 40, billow, -1, t);
        curtain(c, WX + WW * 0.64, WX + WW + 40, WY - 26, WY + WH + 40, billow * 0.9, 1, t + 0.7);
        c.fillStyle = '#3a3742';
        c.fillRect(WX - 70, WY - 34, WW + 140, 8);
      });
      // 크레딧 — 노래가 끝난 뒤 창 안에
      const k = smooth(span01(t, C.endTitle, C.endTitle + 1.6));
      if (k > 0) {
        c.save();
        c.globalAlpha = k;
        c.textAlign = 'center';
        c.fillStyle = '#232a36';
        setFont(c, 84, kit.fonts.ja, 600);
        c.fillText('千鳥', 640, 268);
        setFont(c, 19, kit.fonts.ko, 600);
        c.fillStyle = 'rgba(35,42,54,0.78)';
        c.fillText('ヨルシカ', 640, 312);
        c.fillText(kit.dateLabel ? `cover · 아야 AyaUke · ${kit.dateLabel}` : 'cover · 아야 AyaUke', 640, 340);
        c.restore();
      }
    },

    /** 1 「風がおもてで呼んでいる / 呼んでいる」 — 커튼 면 위에 커서가 한 글자씩 */
    curtainType(c: Ctx, f) {
      const { t, span } = f;
      const lines = kit.lines();
      paper(c, '#f6f3ec', 0.35);
      // 뒤에서 비치는 창빛 + 주름 그늘(천천히 흔들림)
      const g = c.createRadialGradient(640, 300, 40, 640, 300, 700);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.save();
      c.strokeStyle = '#8f9bb0';
      for (let k = 0; k < 9; k++) {
        c.globalAlpha = 0.07 + 0.05 * hash(k);
        c.lineWidth = 40 + 50 * hash(k + 9);
        const fx = 40 + k * 150 + Math.sin(t * 0.9 + k) * 22;
        c.beginPath();
        c.moveTo(fx, -20);
        c.bezierCurveTo(fx + 30 * Math.sin(t + k), 240, fx - 30 * Math.sin(t * 1.2 + k), 480, fx + 20 * Math.sin(t * 0.7 + k), H + 20);
        c.stroke();
      }
      c.restore();
      // 타자
      const l1 = lines[0];
      const l2 = lines[1];
      const s1 = typed(l1.ja, t);
      const s2 = typed(l2.ja, t, 0.13);
      c.textBaseline = 'alphabetic';
      c.fillStyle = COL.ink;
      setFont(c, 76, kit.fonts.ja, 600);
      const full1 = l1.ja.map((x) => x.text).join('');
      const x1 = 640 - c.measureText(full1).width / 2;
      c.textAlign = 'left';
      c.fillText(s1, x1, 320);
      let cx = x1 + c.measureText(s1).width;
      let cy = 320;
      // 메아리 「呼んでいる」 — 작게, 옅게 두 번
      if (s2) {
        setFont(c, 52, kit.fonts.ja, 600);
        const w2 = c.measureText(l2.ja[0].text).width;
        c.globalAlpha = 0.75;
        c.fillText(s2, 760 - w2 / 2, 420);
        c.globalAlpha = 0.3 * span01(t, l2.t + 0.4, l2.t + 1);
        setFont(c, 36, kit.fonts.ja, 600);
        c.fillText(l2.ja[0].text, 860, 486);
        c.globalAlpha = 1;
        setFont(c, 52, kit.fonts.ja, 600);
        cx = 760 - w2 / 2 + c.measureText(s2).width;
        cy = 420;
      }
      // 커서 — 치는 동안 깜빡, 장면 끝 0.5초엔 선으로 늘어나 오른쪽 밖으로
      const out = span01(t, span.end - 0.5, span.end);
      c.fillStyle = COL.ink;
      if (out <= 0) {
        if (Math.floor(t * 2.4) % 2 === 0 || t - l1.t < 2.6) c.fillRect(cx + 6, cy - 58, 4, 66);
      } else {
        c.strokeStyle = COL.ink;
        c.lineWidth = 3;
        c.lineJoin = 'round';
        c.beginPath();
        const len = easeInCubic(out) * (W - cx + 200);
        for (let i = 0; i <= 14; i++) {
          const x = cx + 8 + (len * i) / 14;
          const y = cy - 24 + (i % 2 ? -12 : 12) * Math.min(1, out * 3);
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.stroke();
      }
    },

    /** 2 「さぁ行こう海を脱いで」 — 문간의 아야가 물결 무늬 천을 벗자 바람이 채어 감 */
    seaCloth(c: Ctx, f) {
      const { t, span } = f;
      paper(c, COL.paper, 0.5);
      const release = chunkT(kit.lines(), 3, 1); // 海を脱いで
      const wind = -0.55 - 0.15 * Math.sin(t * 1.3);
      // 문틀(선화) — 왼쪽은 집 안, 오른쪽은 바깥
      pencil(c, [[300, 120], [300, 612]], 1, { width: 3, color: COL.inkSoft, seed: 2 });
      pencil(c, [[300, 120], [470, 120], [470, 612]], 1, { width: 3, color: COL.inkSoft, seed: 3 });
      c.fillStyle = 'rgba(43,74,122,0.06)';
      c.fillRect(0, 0, 300, 612);
      pencil(c, [[0, 612], [W, 612]], 1, { width: 2.4, color: COL.ink, seed: 5 });
      for (let i = 0; i < 26; i++) {
        const x = 500 + i * 30 + ((i * 17) % 9);
        c.strokeStyle = COL.reedDeep;
        c.globalAlpha = 0.6;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(x, 612);
        c.quadraticCurveTo(x - 4, 602, x - 9 + Math.sin(t * 3 + i) * 2, 596 - (i % 3) * 3);
        c.stroke();
      }
      c.globalAlpha = 1;
      // 아야 — 「海を脱いで」에서 걸음을 떼어 바깥(오른쪽)으로
      const walk = Math.max(0, t - release + 0.2);
      const pose = walk > 0 ? walkPose(walk * Math.PI * 2) : STAND_SIDE;
      const ax = 400 + walk * 70;
      const h = 380;
      aya(c, ax, 612, h, pose, { t, wind });
      // 천 — 놓기 전엔 목에 묶어 등 뒤로 날리는 망토, 놓으면 바람에 들려 왼쪽 위로 날며 펼쳐지다 화면 앞을 덮는다
      const j = joints(pose, true);
      const neck: Pt = [ax + (j.neck[0] - 0.012) * h, 612 + (j.neck[1] + 0.02) * h];
      const fly = Math.max(0, t - release);
      const k = easeInCubic(clamp(fly / Math.max(0.5, span.end - release)));
      const lift = easeOutCubic(clamp(fly / 0.7));
      // 놓으면 목에서 떨어져 바람(왼쪽) 쪽 위로 날아가며 펼쳐지고 조금씩 다가온다 — 아야 위로 되넘어오지 않게
      const anchor: Pt = [neck[0] - lift * 150 - k * 420, neck[1] - lift * 150 - k * 160];
      const size = lerp(1, 2.6, k);
      drawWaveCloth(c, anchor, 0.13 * h * size * (1 + 1.2 * lift), 0.34 * h * size, lerp(0, 0.9, lift), -wind * 1.25 * (1 - 0.3 * lift), t, 0.5 + 0.5 * lift);
    },

    /** 3 「あなたと私 ちょうどいい昼間」 — 무릎 높이 카메라: 나란히 걷는 두 사람의 다리와 한낮의 짧은 그림자 */
    noonShadows(c: Ctx, f) {
      const { t, age } = f;
      paper(c, COL.paper, 0.55);
      const G = 560;
      const scroll = age * 120;
      // 땅 — 가는 선과 자갈·풀이 왼쪽으로 흐름(둘은 오른쪽으로 걷는다)
      pencil(c, [[-10, G], [W + 10, G]], 1, { width: 2, color: COL.ink, seed: 12, alpha: 0.7 });
      c.save();
      for (let i = 0; i < 46; i++) {
        const x = ((hash(i * 5) * (W + 100) - scroll * (0.8 + 0.4 * hash(i))) % (W + 100) + W + 100) % (W + 100) - 50;
        const y = G + 8 + hash(i * 9) * (H - G - 20);
        c.fillStyle = COL.reedDeep;
        c.globalAlpha = 0.2 + 0.15 * hash(i);
        c.beginPath();
        c.ellipse(x, y, 3 + hash(i * 2) * 6, 2 + hash(i * 4) * 2.5, 0, 0, TAU);
        c.fill();
      }
      for (let i = 0; i < 30; i++) {
        const x = ((i * 53 - scroll) % (W + 60) + W + 60) % (W + 60) - 30;
        c.strokeStyle = COL.reedDeep;
        c.globalAlpha = 0.5;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(x, G);
        c.lineTo(x - 4, G - 10 - (i % 3) * 4);
        c.moveTo(x + 3, G);
        c.lineTo(x + 6, G - 8 - (i % 2) * 4);
        c.stroke();
      }
      c.restore();
      const ph = kit.beat().pos(t) * Math.PI;
      // 한낮의 그림자 — 발밑에 짧게 고인다
      c.save();
      c.fillStyle = COL.ink;
      c.globalAlpha = 0.2;
      for (const [x, w] of [[470, 150], [770, 170]]) {
        c.beginPath();
        c.ellipse(x, G + 14, w, 16, 0, 0, TAU);
        c.fill();
      }
      c.restore();
      // 누군가(쪽빛 실루엣, 조금 큼)와 아야 — 화면 위쪽은 무릎에서 잘린다
      const other = walkPose(ph + 0.9);
      aya(c, 770, G, 1180, other, { t, wind: 0, silhouette: COL.inkSoft, outline: 0 });
      aya(c, 470, G, 1080, walkPose(ph), { t, wind: -0.2 });
      // 앞장서 깡충거리는 물떼새
      const hop = Math.abs(Math.sin(ph));
      plover(c, 1040 + Math.sin(age * 0.8) * 30, G - 16 - hop * 22, 40, 0, 0.3 * Math.sin(t * 5), COL.ink);
      // 반주만 흐르는 곳(32~35초): 새 떼의 그림자가 땅을 가로질러 간다 — 다음 장면 「飛んでいる」 예고
      const flock = span01(t, 32.6, 35.2);
      if (flock > 0 && flock < 1) {
        c.save();
        c.globalAlpha = 0.16;
        c.filter = 'blur(1.5px)';
        for (let i = 0; i < 9; i++) {
          const px = W + 120 - flock * (W + 400) + (i % 3) * 60 + Math.floor(i / 3) * 40;
          const py = G + 40 + (i % 3) * 30 + Math.floor(i / 3) * 18;
          c.save();
          c.translate(px, py);
          c.scale(1, 0.45);
          plover(c, 0, 0, 60, Math.PI, Math.sin(t * 7 + i), COL.ink);
          c.restore();
        }
        c.filter = 'none';
        c.restore();
      }
      // 손글씨 주석 — 정오
      c.save();
      c.globalAlpha = span01(age, 0.3, 0.9) * 0.8;
      c.fillStyle = COL.ink;
      c.textAlign = 'left';
      setFont(c, 30, kit.fonts.hand, 600);
      c.fillText('12:00', 1040, 120);
      c.strokeStyle = COL.ink;
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(1080, 110, 64, 30, -0.05, 0, TAU);
      c.stroke();
      c.restore();
    },

    /** 4 「風がおもてで呼んでいる / 飛んでいる」 — 「風」 한 글자가 화면을 채우고, 획 사이로 물떼새 떼 */
    kazeBirds(c: Ctx, f) {
      const { t, age } = f;
      paper(c, COL.paper, 0.5);
      const takeOff = chunkT(kit.lines(), 6, 0); // 飛んでいる
      const z = 1 + 0.06 * age / 5;
      // 새 떼 — 왼쪽 아래에서 지그재그로 날아 들어와 「飛んでいる」에서 위로 날아오른다
      const birds = (g: Ctx, color: string) => {
        for (let i = 0; i < 12; i++) {
          const lag = (i % 4) * 0.25 + Math.floor(i / 4) * 0.35;
          const u = Math.max(0, age - lag);
          const zig = Math.sin(u * 3.2 + i) * 50;
          let x = -160 + u * 260 + (i % 4) * 120 - Math.floor(i / 4) * 40;
          let y = 640 - u * 70 + zig + Math.floor(i / 4) * 90 - (i % 4) * 50;
          const up = Math.max(0, t - takeOff - lag * 0.5);
          x += up * 120;
          y -= up * up * 160;
          const dir = Math.atan2(-38 + 50 * 3.2 * Math.cos(u * 3.2 + i) * 0.25 - up * 160, 210 + up * 120);
          plover(g, x, y, 64 + (i % 3) * 10, dir, 0.4 * Math.sin(t * 6 + i * 1.3), color);
        }
      };
      zoomAt(c, z, 640, 380, () => birds(c, COL.ink));
      // 글자 층 — 글자는 쪽빛, 글자 안을 지나는 새는 종이색(획 사이로 날아가는 것처럼)
      const [cv, g] = layer(c);
      zoomAt(g, z, 640, 380, () => {
        g.fillStyle = COL.ink;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        setFont(g, 760, kit.fonts.display, 400);
        g.fillText('風', 640, 410);
        g.globalCompositeOperation = 'source-atop';
        birds(g, COL.paper);
      });
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(cv, 0, 0);
      c.restore();
    },

    /** 5 「三時半 腕を振って」 — 구석의 「15:30」이 세어 올라가고, 팔을 흔들며 걷는다(카메라가 따라감) */
    walk330(c: Ctx, f) {
      const { t, age } = f;
      paper(c, COL.paper, 0.5);
      const swing = chunkT(kit.lines(), 7, 1); // 腕を振って
      const scroll = age * 150;
      const G = 590;
      // 전봇대와 전선 — 왼쪽으로 흐름
      c.save();
      c.strokeStyle = COL.inkSoft;
      c.lineWidth = 3;
      const poleX = (k: number) => ((k * 520 - scroll) % (W + 520) + W + 520) % (W + 520) - 120;
      for (let k = 0; k < 4; k++) {
        const x = poleX(k);
        pencil(c, [[x, G], [x, 150]], 1, { width: 4, color: COL.inkSoft, seed: k });
        pencil(c, [[x - 34, 180], [x + 34, 180]], 1, { width: 3, color: COL.inkSoft, seed: k + 4 });
      }
      c.lineWidth = 1.2;
      c.globalAlpha = 0.7;
      for (const dy of [0, 16]) {
        c.beginPath();
        for (let x = -40; x <= W + 40; x += 20) {
          const ph = ((x + scroll) % 520 + 520) % 520 / 520;
          const y = 180 + dy + Math.sin(ph * Math.PI) * 26;
          if (x === -40) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.restore();
      pencil(c, [[-10, G], [W + 10, G]], 1, { width: 2.4, color: COL.ink, seed: 9 });
      for (let i = 0; i < 40; i++) {
        const x = ((i * 47 - scroll) % (W + 60) + W + 60) % (W + 60) - 30;
        c.strokeStyle = COL.reedDeep;
        c.globalAlpha = 0.55;
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(x, G);
        c.lineTo(x - 5, G - 8 - (i % 4) * 2);
        c.stroke();
      }
      c.globalAlpha = 1;
      // 걷는 아야 — 한 박에 한 걸음, 「腕を振って」부터 팔을 크게
      const ph = kit.beat().pos(t) * Math.PI;
      const p = walkPose(ph);
      const big = smooth(span01(t, swing - 0.1, swing + 0.4));
      const s = Math.sin(ph);
      p.la = [-s * (0.45 + 0.55 * big), -s * (0.45 + 0.55 * big) + 0.25 + 0.3 * big];
      p.ra = [s * (0.45 + 0.55 * big), s * (0.45 + 0.55 * big) + 0.25 + 0.3 * big];
      aya(c, 560, G, 360, p, { t, wind: -0.3 });
      // 「15:30」 — 15:00에서 세어 올라가 멈추고, 쌍점은 박마다 깜빡
      const m = Math.round(30 * easeOutCubic(span01(age, 0, 0.7)));
      c.save();
      c.fillStyle = COL.ink;
      c.textAlign = 'right';
      setFont(c, 58, kit.fonts.hand, 600);
      const colon = kit.beat().pulse(t, 3) > 0.4 ? ':' : ' ';
      c.fillText(`15${colon}${String(m).padStart(2, '0')}`, 1210, 110);
      c.globalAlpha = 0.6;
      setFont(c, 20, kit.fonts.hand, 600);
      c.fillText('三時半', 1206, 142);
      c.restore();
    },

    /** 6 「千鳥足の私 不確かに / 今日も回り道」 — 종이 지도 위 점이 지그재그로 돌며 선을 남김 */
    mapDetour(c: Ctx, f) {
      const { t, age, dur } = f;
      paper(c, COL.paper, 0.55);
      const note = chunkT(kit.lines(), 9, 0); // 今日も回り道
      const k = clamp(age / dur); // 끝까지 같은 빠르기(끝에서 멈추지 않게)
      // 비틀걸음 길 — 오른쪽 위로 가며 지그재그, 가운데에서 한 바퀴 돌아감
      const NP = 44;
      // u(0→1) 자리의 길 — zig=1이면 꼭짓점마다 ±13 비틀걸음(꼭짓점 사이는 곧게), 0이면 가운데 선
      const at = (u: number, zig = 1): Pt => {
        // 가운데쯤 크게 한 바퀴(回り道) — 원을 그리며 돌아 나온다
        const a = clamp((u - 0.45) / 0.2) * TAU;
        const loop = Math.sin(clamp((u - 0.45) / 0.2) * Math.PI);
        const q = (((u * NP) % 2) + 2) % 2;
        const tri = 2 * Math.abs(q - 1) - 1; // 짝수 꼭짓점 +1, 홀수 -1
        const x = lerp(170, 1100, u) + loop * Math.sin(a) * 120;
        const y = lerp(600, 150, u) + zig * tri * 13 * (1 - 0.6 * loop) - loop * (1 - Math.cos(a)) * 70;
        return [x, y];
      };
      const path: Pt[] = [];
      for (let i = 0; i <= NP; i++) path.push(at(i / NP));
      const tip = at(k);
      // 카메라는 점을 바짝 쫓지 않는다 — 지그재그를 뺀 가운데 선을 조금 늦게(지난 구간 평균) 따라가고,
      // 처음부터 지도 가운데 쪽으로 반쯤 물러나 있어 고리를 돌 때도 화면이 크게 휘둘리지 않는다
      let fx = 0;
      let fy = 0;
      for (let j = 0; j < 8; j++) {
        const p = at(Math.max(0, k - j * 0.025), 0);
        fx += p[0] / 8;
        fy += p[1] / 8;
      }
      const follow = 0.55 * (1 - smooth(k));
      const focus: Pt = [lerp(640, fx, follow), lerp(360, fy, follow)];
      cam(c, lerp(1.3, 1.0, k), focus[0], focus[1], () => {
        // 지도 — 옅은 격자, 강, 길, 집 블록, 나무
        c.save();
        c.strokeStyle = 'rgba(168,145,94,0.18)';
        c.lineWidth = 1;
        for (let x = -200; x <= W + 200; x += 48) {
          c.beginPath();
          c.moveTo(x, -200);
          c.lineTo(x, H + 200);
          c.stroke();
        }
        for (let y = -200; y <= H + 200; y += 48) {
          c.beginPath();
          c.moveTo(-200, y);
          c.lineTo(W + 200, y);
          c.stroke();
        }
        c.strokeStyle = COL.skyPale;
        c.lineWidth = 46;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-200, 200);
        c.bezierCurveTo(300, 120, 520, 420, 900, 360);
        c.bezierCurveTo(1100, 330, 1300, 520, 1500, 480);
        c.stroke();
        c.strokeStyle = 'rgba(217,201,163,0.75)';
        c.lineWidth = 20;
        for (const [a, b, d] of [
          [[-100, 520], [1400, 560], [600, 470]],
          [[380, -100], [460, 900], [300, 380]],
          [[880, -100], [820, 900], [1000, 420]],
        ] as [Pt, Pt, Pt][]) {
          c.beginPath();
          c.moveTo(a[0], a[1]);
          c.quadraticCurveTo(d[0], d[1], b[0], b[1]);
          c.stroke();
        }
        c.fillStyle = 'rgba(168,145,94,0.22)';
        for (let i = 0; i < 26; i++) {
          const bx = -100 + hash(i * 3) * 1500;
          const by = -100 + hash(i * 5) * 900;
          c.beginPath();
          c.roundRect(bx, by, 40 + hash(i) * 50, 30 + hash(i * 7) * 40, 6);
          c.fill();
        }
        c.fillStyle = 'rgba(122,140,90,0.3)';
        for (let i = 0; i < 40; i++) {
          c.beginPath();
          c.arc(-100 + hash(i * 13) * 1500, -100 + hash(i * 17) * 900, 7 + hash(i) * 6, 0, TAU);
          c.fill();
        }
        c.restore();
        // 지나온 길(쪽빛 연필) + 점
        pencil(c, path, k, { width: 3.2, color: COL.ink, seed: 7 });
        const wob = Math.sin(t * 7) * 3;
        c.fillStyle = COL.ink;
        c.beginPath();
        c.arc(tip[0] + wob, tip[1], 8, 0, TAU);
        c.fill();
        // 손글씨 「回り道」 — 돌아가는 고리에 화살표
        const nk = span01(t, note, note + 0.9);
        if (nk > 0) {
          const loopAt = path[Math.round(NP * 0.55)];
          c.save();
          c.globalAlpha = nk;
          c.fillStyle = COL.ink;
          setFont(c, 40, kit.fonts.hand, 600);
          c.textAlign = 'left';
          c.fillText('回り道', loopAt[0] + 150, loopAt[1] - 70);
          pencil(c, [[loopAt[0] + 145, loopAt[1] - 80], [loopAt[0] + 90, loopAt[1] - 40], [loopAt[0] + 40, loopAt[1] - 8]], nk, {
            width: 2,
            color: COL.ink,
            seed: 3,
          });
          c.restore();
        }
      });
    },

    /** 7 「たぶん私は生きている」 — 텅 빈 크림 화면의 아주 작은 아야. 반주가 멈춘 1초엔 점 하나만 숨 쉼 */
    alive(c: Ctx, f) {
      const { t, age } = f;
      const C = kit.cues();
      paper(c, COL.paper, 0.5);
      const hush = span01(t, C.stop1, C.stop1 + 0.3);
      const z = lerp(1.25, 1.0, clamp(age / f.dur));
      zoomAt(c, z, 640, 470, () => {
        // 지나온 비틀걸음 선이 아야 발밑에서 끝난다
        const pts: Pt[] = [];
        for (let i = 0; i <= 30; i++) pts.push([lerp(-40, 610, i / 30), 470 + (i % 2 ? -9 : 9) * (i === 30 ? 0 : 1)]);
        pencil(c, pts, 1, { width: 2.4, color: COL.ink, seed: 4, alpha: 0.7 });
        aya(c, 640, 476, 64, STAND_SIDE, { t, wind: -0.25 * (1 - hush), outline: 0.012 });
        // 물떼새 점 — 멈춘 동안 숨 쉬듯 커졌다 작아짐
        const breathe = hush * (0.5 + 0.5 * Math.sin((t - C.stop1) * 5));
        c.fillStyle = COL.ink;
        c.beginPath();
        c.arc(690, 468, 4 + 5 * breathe, 0, TAU);
        c.fill();
      });
    },
  };
}

/**
 * 물결 무늬(波千鳥) 천 — 윗변 가운데(anchor)에 매달린 w×h 천. rot 천 전체 기울기, bend 바람에 휘는 각(라디안, 끝으로 갈수록 더),
 * flutter 0~1 펄럭임. 머리카락처럼 매단 곳에서 멀수록 더 휘고 물결이 끝으로 흘러간다.
 */
function drawWaveCloth(c: Ctx, anchor: Pt, w: number, h: number, rot: number, bend: number, t: number, flutter: number) {
  const at = (u: number, v: number): Pt => {
    const a = rot + bend * Math.pow(v, 1.15) + flutter * 0.28 * v * Math.sin(t * 4.2 - v * 4 + u * 1.5);
    const x = u * (w / 2) * (1 + 0.25 * v);
    const y = v * h;
    return [anchor[0] + x * Math.cos(a) - y * Math.sin(a), anchor[1] + x * Math.sin(a) + y * Math.cos(a)];
  };
  const N = 10;
  const edge: Pt[] = [];
  for (let i = 0; i <= N; i++) edge.push(at(-1 + (2 * i) / N, 0));
  for (let i = 1; i <= N; i++) edge.push(at(1, i / N));
  for (let i = N - 1; i >= 0; i--) edge.push(at(-1 + (2 * i) / N, 1));
  for (let i = N - 1; i >= 1; i--) edge.push(at(-1, i / N));
  c.save();
  c.beginPath();
  edge.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = '#d7e9f5';
  c.fill();
  c.save();
  c.clip();
  // 무늬는 천 가운데 방향에 맞춰 깐다(휘는 것까지 따라가진 않음)
  const mid = at(0, 0.5);
  c.translate(mid[0], mid[1]);
  c.rotate(rot + bend * 0.45);
  const sc = Math.max(0.4, w / 120);
  c.scale(sc, sc);
  c.strokeStyle = COL.ink;
  c.lineWidth = 1.6;
  c.globalAlpha = 0.55;
  const span = Math.ceil((Math.max(w, h) / sc) / 30) + 2;
  for (let row = -span; row <= span; row++) {
    for (let col = -span; col <= span; col++) {
      const x = col * 34 + (row % 2 ? 17 : 0);
      const y = row * 18;
      for (const r of [15, 10, 5]) {
        c.beginPath();
        c.arc(x, y, r, Math.PI, TAU);
        c.stroke();
      }
    }
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 6; i++) plover(c, -60 + (i % 3) * 52, -50 + Math.floor(i / 3) * 70 + (i % 2) * 20, 22, -0.2 + (i % 2) * 0.3, 0.4 * Math.sin(t * 6 + i), COL.ink);
  c.restore();
  c.strokeStyle = COL.ink;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}
