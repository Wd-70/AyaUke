// 후렴 1 (장면 8~15) — 처음으로 색이 터진다. 한낮 하늘 파랑 + 흰색, 금색은 아야 옷에만.
import { TAU, clamp, easeOutCubic, hash, lerp, setFont, smooth } from '../../engine';
import { pencil } from '../../paint';
import { aya } from './figure';
import { backdrop, plover, windStreaks } from './fx';
import { COL, type Ctx, H, type Kit, type SceneFn, W, blitLayer, cam, chunkT, screenLayer, span01 } from './kit';
import { type Pose, runPose, walkPose } from '../odo/pose';

/** 바람을 맞으며 서서 고개를 든 자세 — 팔은 몸에서 살짝 떨어져 바람을 받는다 */
const FACE_WIND: Pose = {
  lean: -0.05,
  air: 0,
  la: [-0.2, -0.1],
  ra: [0.3, 0.5],
  ll: [-0.08, -0.05],
  rl: [0.09, 0.06],
  head: -0.28,
  fold: 0,
};

export function scenes2(kit: Kit): Record<string, SceneFn> {
  const hazeLayer = screenLayer();
  /** 아지랑이용 — 영상 한 프레임을 화면 해상도 그대로 옮겨 둘 캔버스(얇은 띠를 영상에서 바로 여러 번 자르지 않으려고) */
  let hazeFrame: HTMLCanvasElement | null = null;
  return {
    /** 8 「風が私を呼んでいる」 — 파란 하늘을 올려다보는 구도, 바람에 머리카락·스카프·치마가 한쪽으로 */
    windCalls(c: Ctx, f) {
      const { t, age } = f;
      const e = kit.env('rms', t);
      // 하늘은 바람 쪽(오른쪽)으로 천천히 흐르고, 카메라는 아주 조금씩 다가간다(멈추지 않게)
      backdrop(c, 'skyNoon', COL.sky, 1.14 + (0.02 * age) / 4, -0.9 + age * 0.06, -0.3);
      const gust = 0.72 + 0.28 * Math.sin(t * 1.7) * Math.sin(t * 0.6 + 1);
      windStreaks(c, t, { count: 16, dir: 1, speed: 520 + 380 * e, color: '#ffffff', alpha: 0.5, y0: 40, y1: 560, seed: 8, len: 300 });
      // 언덕 마루 — 아래에서 올려다본 낮은 지평선(종이처럼 흰 크림, 바람에 풀끝이 눕는다)
      const crest = (x: number) => 618 - 40 * Math.exp(-(((x - 430) / 420) ** 2)) + 4 * Math.sin(x * 0.03);
      c.fillStyle = COL.paper;
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 16) c.lineTo(x, crest(x));
      c.lineTo(W, H);
      c.closePath();
      c.fill();
      c.strokeStyle = COL.reedDeep;
      c.lineWidth = 1.6;
      c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = (i / 90) * W + ((i * 37) % 11);
        const y = crest(x) + 2;
        const lean = 10 + 8 * gust + 4 * Math.sin(t * 6 + i);
        c.moveTo(x, y);
        c.quadraticCurveTo(x + lean * 0.4, y - 9, x + lean, y - 14 - (i % 3) * 3);
      }
      c.stroke();
      // 지난 장면의 쪽빛 지그재그 선 — 펴지며 바람에 실려 오른쪽으로 날아간다(처음 1초)
      const fly = clamp(age / 1.0);
      if (fly < 1) {
        const straighten = easeOutCubic(fly);
        c.save();
        c.strokeStyle = COL.ink;
        c.lineWidth = 3;
        c.lineJoin = 'round';
        c.globalAlpha = 0.9 * (1 - smooth(fly));
        c.beginPath();
        for (let i = 0; i <= 12; i++) {
          const x = 140 + i * 42 + straighten * 900;
          const y = 430 + (i % 2 ? -18 : 18) * (1 - straighten);
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.stroke();
        c.restore();
      }
      // 아야 — 언덕 마루에 선 전신, 화면 왼쪽. 머리카락이 빈 하늘(오른쪽)로 흐른다
      // 바람이 셀 때 몸이 살짝 밀렸다 돌아온다(멈춰 서 있지 않게)
      const pose = { ...FACE_WIND, lean: FACE_WIND.lean + 0.035 * (gust - 0.72), head: FACE_WIND.head + 0.05 * Math.sin(t * 0.9) };
      aya(c, 430, crest(430) + 8, 500, pose, { t, wind: gust });
      windStreaks(c, t + 3, { count: 6, dir: 1, speed: 760, color: '#ffffff', alpha: 0.65, y0: 160, y1: 600, seed: 41, len: 380, width: 3 });
    },
    /** 9 「鳥が私を呼んでいる」 — 흰 물떼새 떼가 지그재그로 하늘을 가로지르고, 단어가 말마다 하늘에 놓인다 */
    birdsCall(c: Ctx, f) {
      const { t, age } = f;
      backdrop(c, 'skyNoon', COL.sky, 1.35, 0.6 - age * 0.05, -0.9);
      windStreaks(c, t, { count: 10, dir: 1, speed: 480, color: '#ffffff', alpha: 0.4, y0: 40, y1: 680, seed: 19, len: 260 });
      // 떼 — 왼쪽 아래에서 오른쪽 위로, 무리 전체가 지그재그(千鳥)로 방향을 튼다
      for (let i = 0; i < 22; i++) {
        const lag = (i % 6) * 0.11 + Math.floor(i / 6) * 0.18;
        const u = Math.max(0, age - lag);
        const zig = Math.sin(u * 2.4) * 90;
        const x = -100 + u * 330 + (i % 6) * 36 - Math.floor(i / 6) * 44;
        const y = 600 - u * 120 + zig + Math.floor(i / 6) * 40 + (i % 2) * 18;
        const dir = Math.atan2(-120 + 90 * 2.4 * Math.cos(u * 2.4), 330);
        plover(c, x, y, 46 + (i % 3) * 6, dir, 0.5 * Math.sin(t * 6 + i * 1.7), '#ffffff');
      }
      // 가사 — 말이 나올 때마다 하늘의 다른 자리에 크게 놓인다
      const line = kit.lines()[11];
      const spots: [number, number, number][] = [[330, 220, 82], [760, 360, 96]];
      line.ja.forEach((ch, i) => {
        const k = span01(t, ch.t - 0.05, ch.t + 0.35);
        if (k <= 0) return;
        const [x, y, size] = spots[i] ?? spots[0];
        c.save();
        c.globalAlpha = k;
        c.fillStyle = '#ffffff';
        c.shadowColor = 'rgba(24,58,98,0.35)';
        c.shadowBlur = 18;
        c.textAlign = 'center';
        setFont(c, size, kit.fonts.ja, 600);
        c.fillText(ch.text.trim(), x, y + (1 - easeOutCubic(k)) * 16);
        c.restore();
      });
    },

    /** 10 「ふざけた晴れの炎天」 — 흰 눈부심 속 아지랑이: 원본 아야 영상이 일렁인다 */
    heatHaze(c: Ctx, f) {
      const { t, video } = f;
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#e9f3fb');
      g.addColorStop(1, '#fbfaf6');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      // 영상 — 가로 띠마다 조금씩 어긋나게(아지랑이). 위쪽은 덜, 아래쪽(뜨거운 땅 쪽)은 더 일렁인다
      const bw = 720;
      const bh = 520;
      const bx = (W - bw) / 2;
      const by = 70;
      // 띠를 2px로 잘게 나눠 어긋남이 매끈한 물결로 이어지게(계단 없이), 가장자리는 둥글게 흐려 지운다
      const src = kit.footageSrc(video, bw / bh, 1.05);
      if (video && src) {
        const [sx, sy, sw, sh] = src;
        const ds = Math.max(1, c.getTransform().a); // 화면 배율(논리 1px = 실제 ds px)
        const fw = Math.round(bw * ds);
        const fh = Math.round(bh * ds);
        if (!hazeFrame || hazeFrame.width !== fw || hazeFrame.height !== fh) {
          hazeFrame = document.createElement('canvas');
          hazeFrame.width = fw;
          hazeFrame.height = fh;
        }
        hazeFrame.getContext('2d')!.drawImage(video, sx, sy, sw, sh, 0, 0, fw, fh);
        const [hcv, hg] = hazeLayer(c);
        const strips = Math.round(bh / 2);
        for (let i = 0; i < strips; i++) {
          const v = i / strips;
          const amp = 3 + 12 * v * v;
          const off = Math.sin(t * 5.5 + v * 26) * amp + Math.sin(t * 3.1 + v * 11) * amp * 0.5;
          // 띠 높이를 살짝 겹쳐(+0.6px) 이음매가 비치지 않게
          hg.drawImage(hazeFrame, 0, (fh * i) / strips, fw, fh / strips + ds * 0.6, bx + off, by + bh * v, bw, bh / strips + 0.6);
        }
        hg.globalCompositeOperation = 'destination-in';
        hg.save();
        hg.translate(W / 2, by + bh / 2);
        hg.scale(bw / 2, bh / 2);
        const soft = hg.createRadialGradient(0, 0, 0, 0, 0, 1);
        soft.addColorStop(0, 'rgba(0,0,0,1)');
        soft.addColorStop(0.55, 'rgba(0,0,0,1)');
        soft.addColorStop(0.85, 'rgba(0,0,0,0.5)');
        soft.addColorStop(1, 'rgba(0,0,0,0)');
        hg.fillStyle = soft;
        hg.fillRect(-1.2, -1.2, 2.4, 2.4);
        hg.restore();
        blitLayer(c, hcv);
      }
      // 가장자리는 하얗게 바래 들어간다(사각 테두리 없이)
      const edge = c.createRadialGradient(W / 2, by + bh * 0.45, 280, W / 2, by + bh * 0.45, 600);
      edge.addColorStop(0, 'rgba(251,250,246,0)');
      edge.addColorStop(1, 'rgba(251,250,246,1)');
      c.fillStyle = edge;
      c.fillRect(0, 0, W, H);
      // 고음(69.3) 근처에서 눈부심이 한 번 차오름 — 화면 전체 점멸이 아니라 천천히
      const glare = 0.12 + 0.35 * smooth(span01(t, 68.6, 69.4)) * (1 - smooth(span01(t, 69.4, 70.2)));
      c.fillStyle = `rgba(255,255,255,${glare})`;
      c.fillRect(0, 0, W, H);
    },

    /** 11 「ただ私は酔いに酔った振り」 — 화면이 천천히 기울고, 아야가 빙그르 돌며 비틀 */
    tipsy(c: Ctx, f) {
      const { t, age } = f;
      const spinAt = chunkT(kit.lines(), 14, 1); // 酔いに酔った振り
      const tilt = 0.06 * Math.sin(age * 1.6) + 0.03 * Math.sin(age * 0.7);
      cam(c, 1.06, 640, 360, () => {
        backdrop(c, 'skyNoon', COL.sky, 1.2, -0.2, 0.1);
        const crest = (x: number) => 600 + 14 * Math.sin(x * 0.004 + 1);
        c.fillStyle = COL.paper;
        c.beginPath();
        c.moveTo(-200, H + 200);
        for (let x = -200; x <= W + 200; x += 20) c.lineTo(x, crest(x));
        c.lineTo(W + 200, H + 200);
        c.closePath();
        c.fill();
        // 한 바퀴 — 정면 → 옆(오른쪽) → 뒤집힌 옆(왼쪽) → 정면. 도는 동안 치마가 퍼진다
        const k = smooth(span01(t, spinAt, spinAt + 1.4));
        const th = k * TAU;
        const sway = 0.1 * Math.sin(age * 2.2);
        const pose: Pose = {
          ...FACE_WIND,
          head: -0.1 + 0.08 * Math.sin(age * 2.2 + 1),
          lean: sway,
          la: [-0.5 - 0.6 * Math.sin(th / 2), -0.3],
          ra: [0.5 + 0.6 * Math.sin(th / 2), 0.3],
          face: Math.abs(Math.sin(th)),
          dip: 0.025 * Math.sin(th / 2),
        };
        aya(c, 640 + 30 * Math.sin(age * 1.1), crest(640) + 6, 470, pose, {
          t,
          wind: 0.45 * Math.sin(th + 0.5) + 0.25,
          flip: Math.cos(th) < 0 && Math.sin(th) < 0,
        });
      }, tilt);
    },

    /** 12 「雲が私を呼んでいる」 — 뭉게구름을 흰 선 하나가 그려 내고, 「雲」 큰 글자 */
    clouds(c: Ctx, f) {
      const { t, age, dur } = f;
      backdrop(c, 'skyNoon', COL.sky, 1.5, -1, -1 + age * 0.12);
      // 「雲」 — 왼쪽에 크게, 가장자리에서 잘림
      c.save();
      c.globalAlpha = 0.9 * span01(age, 0.1, 0.6);
      c.fillStyle = '#ffffff';
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      setFont(c, 620, kit.fonts.display, 400);
      c.fillText('雲', 230 - age * 10, 400);
      c.restore();
      // 구름 윤곽 — 둥근 뭉치들을 잇는 한 줄의 흰 선이 그려지고, 그 안이 흰색으로 차오른다
      const lumps: [number, number, number][] = [[700, 430, 90], [790, 350, 110], [910, 300, 130], [1030, 350, 100], [1110, 430, 80]];
      const pts: [number, number][] = [[640, 470]];
      for (const [x, y, r] of lumps) for (let a = Math.PI; a <= TAU; a += 0.2) pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9]);
      pts.push([1180, 470], [640, 470]);
      const draw = clamp(age / (dur * 0.55));
      const fill = smooth(span01(age, dur * 0.45, dur * 0.8));
      pencil(c, pts, draw, { width: 5, color: '#ffffff', seed: 5, passes: 2 });
      if (fill > 0) {
        c.save();
        c.globalAlpha = fill * 0.92;
        // 아래쪽에 옅은 하늘색 그늘 — 납작한 흰 덩어리로 보이지 않게
        const cg = c.createLinearGradient(0, 200, 0, 470);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.6, '#f7fbfe');
        cg.addColorStop(1, '#cfe3f3');
        c.fillStyle = cg;
        // 뭉치(원)들의 합집합으로 칠해 안쪽 선을 덮는다(밑선 아래로 삐져나온 원은 자른다)
        c.beginPath();
        c.rect(0, 0, W, 472);
        c.clip();
        c.beginPath();
        for (const [x, y, r] of lumps) {
          c.moveTo(x + r, y);
          c.ellipse(x, y, r, r * 0.9, 0, 0, TAU);
        }
        c.rect(640, 400, 540, 70);
        c.fill();
        c.restore();
      }
      windStreaks(c, t, { count: 6, dir: 1, speed: 380, color: '#ffffff', alpha: 0.4, y0: 520, y1: 680, seed: 3 });
    },

    /** 13 「木々が私を呼んでいる」 — 걷는 아야 앞뒤로 나무 줄이 겹겹이 흘러감(패럴랙스) */
    trees(c: Ctx, f) {
      const { t, age } = f;
      backdrop(c, 'skyNoon', COL.sky, 1.15, 0.4, -0.6);
      const G = 600;
      const row = (speed: number, gap: number, size: number, color: string, ground: number, seed: number) => {
        c.fillStyle = color;
        for (let i = -1; i < W / gap + 2; i++) {
          const x = ((i * gap - age * speed) % (W + gap) + W + gap) % (W + gap) - gap / 2;
          const r = size * (0.75 + 0.5 * hash(i + seed));
          const sway = Math.sin(t * 1.8 + i + seed) * r * 0.05;
          c.fillRect(x - r * 0.06, ground - r * 1.1, r * 0.12, r * 1.1);
          c.beginPath();
          c.arc(x + sway, ground - r * 1.35, r * 0.62, 0, TAU);
          c.arc(x - r * 0.4 + sway, ground - r * 1.05, r * 0.45, 0, TAU);
          c.arc(x + r * 0.42 + sway, ground - r * 1.08, r * 0.48, 0, TAU);
          c.fill();
        }
      };
      row(40, 210, 120, COL.skyPale, G - 40, 3);
      row(90, 260, 170, '#8ec3ea', G - 10, 7);
      c.fillStyle = COL.paper;
      c.fillRect(0, G, W, H - G);
      const ph = kit.beat().pos(t) * Math.PI;
      aya(c, 560, G + 4, 330, walkPose(ph), { t, wind: -0.45 });
      // 앞 줄 — 화면 앞을 빠르게 스치는 짙은 나무(쪽빛)
      // 앞을 빠르게 스치는 가는 풀줄기(쪽빛 선) — 자막·아야를 가리지 않게 가늘게
      c.save();
      c.strokeStyle = COL.ink;
      c.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const x = ((i * 173 - age * 420) % (W + 200) + W + 200) % (W + 200) - 100;
        const hgt = 160 + hash(i * 3) * 160;
        c.globalAlpha = 0.75;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x, H + 10);
        c.quadraticCurveTo(x + 10, H - hgt * 0.5, x - 18 + Math.sin(t * 2 + i) * 8, H - hgt);
        c.stroke();
      }
      c.restore();
      // 날리는 잎
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 18; i++) {
        const x = ((hash(i) * W - age * (260 + 120 * hash(i * 3))) % W + W) % W;
        const y = 120 + hash(i * 7) * 420 + Math.sin(t * 3 + i) * 20;
        c.save();
        c.translate(x, y);
        c.rotate(t * 4 + i);
        c.beginPath();
        c.ellipse(0, 0, 7, 3, 0, 0, TAU);
        c.fill();
        c.restore();
      }
    },

    /** 14 「風下からり炎天」 — 바람 부는 쪽으로 달리는 아야, 잔상 */
    downwind(c: Ctx, f) {
      const { t, age } = f;
      backdrop(c, 'skyNoon', COL.sky, 1.3, -0.5 + age * 0.08, -0.2);
      windStreaks(c, t, { count: 22, dir: 1, speed: 900, color: '#ffffff', alpha: 0.55, y0: 40, y1: 600, seed: 23, len: 340 });
      const G = 600;
      c.fillStyle = COL.paper;
      c.fillRect(0, G, W, H - G);
      for (let i = 0; i < 50; i++) {
        const x = ((i * 31 - age * 620) % (W + 40) + W + 40) % (W + 40) - 20;
        c.strokeStyle = COL.reedDeep;
        c.globalAlpha = 0.5;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(x, G);
        c.lineTo(x + 7, G - 9 - (i % 3) * 3);
        c.stroke();
      }
      c.globalAlpha = 1;
      // 잔상 — 조금 전 자세를 옅게 뒤에(스미어)
      const ph = (t * 2.2) * Math.PI;
      for (const [lag, a] of [[0.12, 0.18], [0.06, 0.32]] as const) {
        aya(c, 600 - lag * 600, G + 4, 360, runPose(ph - lag * 2.2 * Math.PI), { t: t - lag, wind: 0.85, silhouette: COL.white, alpha: a });
      }
      aya(c, 600, G + 4, 360, runPose(ph), { t, wind: 0.85 });
    },

    /** 15 「目眩晴れ 薄い今日の月」 — 하늘이 하얗게 번지며(어지러움) 구석에 작은 낮달 */
    dizzyMoon(c: Ctx, f) {
      const { t, age, dur } = f;
      const moonAt = chunkT(kit.lines(), 18, 1); // 薄い今日の月
      cam(c, 1.12 + 0.05 * age / dur, 640, 360, () => {
        backdrop(c, 'skyNoon', COL.sky, 1.2, 0.8, -1);
      }, age * 0.05);
      // 어지러움 — 가장자리부터 하얗게 번져 들어옴
      const blur = smooth(clamp(age / dur));
      const g = c.createRadialGradient(W / 2, H / 2, lerp(520, 120, blur), W / 2, H / 2, 760);
      g.addColorStop(0, 'rgba(251,250,246,0)');
      g.addColorStop(1, `rgba(251,250,246,${0.5 + 0.5 * blur})`);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      // 낮달 — 작게, 옅게(공식 MV처럼 억새 너머 크게 두지 않는다)
      const mk = smooth(span01(t, moonAt - 0.2, moonAt + 1.2));
      if (mk > 0) {
        c.save();
        c.globalAlpha = 0.75 * mk;
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(250, 170, 30, 0, TAU);
        c.fill();
        c.globalAlpha = 0.18 * mk;
        c.fillStyle = COL.skyPale;
        for (const [dx, dy, r] of [[-8, -6, 7], [9, 5, 5], [-3, 11, 4]]) {
          c.beginPath();
          c.arc(250 + dx, 170 + dy, r, 0, TAU);
          c.fill();
        }
        c.restore();
      }
      // 끝으로 갈수록 화면 전체가 크림색으로 녹아 다음(간주)으로
      const out = smooth(span01(age, dur - 1.4, dur));
      if (out > 0) {
        c.fillStyle = `rgba(243,238,226,${out})`;
        c.fillRect(0, 0, W, H);
      }
    },
  };
}
