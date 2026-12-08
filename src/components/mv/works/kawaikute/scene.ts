// 귀여워서 미안해 MV 렌더러 — 지금은 뼈대(콘티): 컷마다 바탕색·번호·설명·기법·마디 표시를 그리고,
// 시안에서 확인한 그림이 있는 컷(SceneDef.preview)은 그 그림을 미리 보기로 그린다. 장면을 만들면 컷 단위로 바꿔 끼운다.
// 음이 올라가는 「ご・め・ん」 세 박(GOMEN3)과 진짜 가사 자막은 모든 컷 위에 얹어 타이밍을 본다.
import type { MvClipContext, MvLyricLine, MvRenderer } from '../../types';
import { TAU, beatGrid, chunksShown, clamp, fitSize, lineAt, setFont } from '../../engine';
import {
  type Fonts,
  H,
  SCHEMES,
  W,
  sceneChorus,
  sceneDanceViews,
  sceneGear,
  sceneGrass,
  sceneHeart3d,
  sceneMirror,
  scenePhotoBooth,
  sceneReply,
  sheetFigure,
  withoutSubtitles,
} from './samples';
import {
  BEAT_PERIOD,
  BEAT_PHASE,
  CUES,
  type Cues,
  GOMEN3,
  LYRICS,
  type SceneSpan,
  type Tone,
  gomenBeats,
  scenesOf,
} from './timeline';

type Ctx = CanvasRenderingContext2D;
const A = SCHEMES[0];

/** 컷 바탕 — A안 핑크·블랙. text 글자색, halo 자막 테 */
const TONE: Record<Tone, { bg: string; accent: string; text: string; halo: string }> = {
  paper: { bg: '#fbf6f3', accent: A.ink, text: A.ink, halo: 'rgba(251,246,243,0.92)' },
  soft: { bg: A.soft, accent: A.main, text: A.ink, halo: 'rgba(255,230,238,0.92)' },
  hot: { bg: A.main, accent: '#ffffff', text: A.ink, halo: 'rgba(255,214,230,0.92)' },
  black: { bg: A.ink, accent: A.main, text: '#ffffff', halo: 'rgba(29,26,31,0.85)' },
  note: { bg: '#eceae6', accent: '#8d8a86', text: '#3a3836', halo: 'rgba(236,234,230,0.92)' },
};

export function createKawaikuteRenderer(_clip: MvClipContext, fonts: Fonts): MvRenderer {
  let lines = LYRICS;
  let C: Cues = CUES;
  let scenes = scenesOf(lines, C);
  let beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + C.beatOffset);
  let gomen = GOMEN3.map((g) => gomenBeats(g, C));

  function derive() {
    scenes = scenesOf(lines, C);
    beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + C.beatOffset);
    gomen = GOMEN3.map((g) => gomenBeats(g, C));
  }

  const sceneAt = (t: number) => scenes.find((s) => t >= s.start && t < s.end) ?? scenes[scenes.length - 1];
  const footageReady = (v: HTMLVideoElement | null): v is HTMLVideoElement => !!v && v.readyState >= 2 && v.videoWidth > 0;

  // ── 콘티 ────────────────────────────────────────────

  /** 마디 진행 막대 + 박 점 네 개 — 박 느낌을 본다 */
  function barMeter(c: Ctx, t: number, color: string) {
    const pos = beat.pos(t);
    const p = pos / 4 - Math.floor(pos / 4);
    const x0 = 140;
    const x1 = W - 140;
    const y = H * 0.56;
    c.save();
    c.fillStyle = color;
    c.globalAlpha = 0.22;
    c.fillRect(x0, y - 3, x1 - x0, 6);
    c.globalAlpha = 0.6;
    c.fillRect(x0, y - 3, (x1 - x0) * p, 6);
    const inBar = Math.floor(p * 4);
    for (let i = 0; i < 4; i++) {
      c.globalAlpha = i === inBar ? 0.4 + 0.6 * beat.pulse(t, 5) : 0.25;
      c.beginPath();
      c.arc(x0 + ((x1 - x0) * (i + 0.5)) / 4, y - 34, i === 0 ? 14 : 9, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  /** 긴 설명을 maxLines 줄까지 접어 쓴다(한국어는 띄어쓰기 단위) */
  function wrap(c: Ctx, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
    const words = text.split(' ');
    let line = '';
    let n = 0;
    for (let i = 0; i < words.length; i++) {
      const next = line ? `${line} ${words[i]}` : words[i];
      if (c.measureText(next).width > maxW && line) {
        c.fillText(line, x, y + n * lh, maxW);
        n++;
        if (n >= maxLines - 1) {
          line = words.slice(i).join(' ');
          break;
        }
        line = words[i];
      } else line = next;
    }
    c.fillText(line, x, y + n * lh, maxW);
    return n + 1;
  }

  /** 오른쪽 위 마디·박 */
  function beatMark(c: Ctx, t: number, color: string) {
    const idx = beat.index(t);
    const inBar = ((idx % 4) + 4) % 4;
    c.save();
    c.fillStyle = color;
    c.textBaseline = 'top';
    c.textAlign = 'right';
    setFont(c, 17, fonts.ko);
    c.globalAlpha = 0.85;
    c.fillText(`마디 ${Math.floor(idx / 4)} · 박 ${inBar + 1}`, W - 84, 30);
    c.globalAlpha = 0.3 + 0.7 * beat.pulse(t, 5);
    c.beginPath();
    c.arc(W - 58, 40, inBar === 0 ? 12 : 6, 0, TAU);
    c.fill();
    c.restore();
  }

  function storyboard(c: Ctx, span: SceneSpan, t: number, video: HTMLVideoElement | null) {
    const { def, index } = span;
    const tone = TONE[def.tone];
    c.fillStyle = tone.bg;
    c.fillRect(0, 0, W, H);
    barMeter(c, t, tone.accent);
    // 원본 화면이 들어가는 컷은 그 자리를 미리 보여 준다
    if (def.tech.includes('원본')) {
      const w = 360;
      const h = 202;
      const x = W / 2 - w / 2;
      const y = 196;
      if (video) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        // 이 방송의 아바타 자리(x 0.33~0.80)
        const sx = vw * 0.33;
        const sw = vw * 0.47;
        const sh = Math.min(vh, (sw * h) / w);
        c.drawImage(video, sx, (vh - sh) * 0.3, sw, sh, x, y, w, h);
      } else {
        c.fillStyle = 'rgba(128,128,128,0.25)';
        c.fillRect(x, y, w, h);
      }
      c.strokeStyle = tone.accent;
      c.lineWidth = 3;
      c.strokeRect(x, y, w, h);
    }
    c.fillStyle = tone.text;
    c.textBaseline = 'top';
    setFont(c, 64, fonts.pop);
    c.globalAlpha = 0.35;
    c.fillText(String(index + 1).padStart(3, '0'), 40, 34);
    c.globalAlpha = 1;
    setFont(c, 24, fonts.ko);
    const n = wrap(c, def.what, 196, 40, W - 440, 32, 2);
    setFont(c, 17, fonts.ko);
    c.globalAlpha = 0.75;
    c.fillText(`${def.tech.join(' + ')}  ·  ${def.tone}  ·  ${def.id}`, 196, 48 + n * 32, W - 440);
    if (def.also) {
      c.globalAlpha = 0.9;
      wrap(c, `＋ ${def.also}`, 196, 76 + n * 32, W - 440, 24, 2);
    }
    c.globalAlpha = 1;
    beatMark(c, t, tone.text);
  }

  /** 시안 그림 위의 작은 컷 표시 */
  function previewLabel(c: Ctx, span: SceneSpan, t: number) {
    const { def, index } = span;
    c.save();
    c.textBaseline = 'top';
    setFont(c, 15, fonts.ko);
    const head = `${String(index + 1).padStart(3, '0')}  ${def.what}`;
    const sub = def.also ? `＋ ${def.also}` : '(시안 그림 — 제작 때 이 컷에 맞춰 다시 그림)';
    const w = Math.min(W - 260, Math.max(c.measureText(head).width, c.measureText(sub).width) + 20);
    c.fillStyle = 'rgba(20,18,22,0.6)';
    c.fillRect(12, 12, w, 48);
    c.fillStyle = '#fff';
    c.fillText(head, 22, 18, w - 20);
    c.fillStyle = '#ffc6da';
    c.fillText(sub, 22, 38, w - 20);
    c.fillStyle = 'rgba(20,18,22,0.6)';
    c.fillRect(W - 230, 18, 210, 44);
    c.restore();
    beatMark(c, t, '#ffffff');
  }

  /** 시안 그림 — 그 컷 안의 시각(lt)으로 그린다. 시안 자막은 끄고 진짜 가사 자막을 따로 얹는다 */
  function preview(c: Ctx, span: SceneSpan, t: number, video: HTMLVideoElement | null) {
    const lt = t - span.start;
    withoutSubtitles(() => {
      switch (span.def.preview) {
        case 'figure':
          sheetFigure(c, A, fonts, lt);
          break;
        case 'reply':
          sceneReply(c, A, fonts, lt);
          break;
        case 'chorus':
          sceneChorus(c, A, fonts, lt);
          break;
        case 'booth':
          scenePhotoBooth(c, A, fonts, lt, video);
          break;
        case 'gear':
          sceneGear(c, A, fonts, lt);
          break;
        case 'mirror':
          sceneMirror(c, SCHEMES[1], fonts, lt, video);
          break;
        case 'grass':
          sceneGrass(c, A, fonts, lt);
          break;
        case 'heart':
          sceneHeart3d(c, A, fonts, lt % 8, span.def.id === 'inflate' || span.def.id === 'burst' ? 'gloss' : 'toon');
          break;
        case 'dance':
          sceneDanceViews(c, A, fonts, lt);
          break;
      }
    });
  }

  // ── 「ご・め・ん」 세 박 ─────────────────────────────

  /** 음높이처럼 계단으로 올라가며 커지는 세 글자 — 박마다 하나씩 톡(살짝 지나쳤다 돌아옴) */
  function gomen3(c: Ctx, t: number) {
    for (const g of gomen) {
      if (t < g[0] - 0.05 || t > g[2] + 0.9) continue;
      const out = clamp((g[2] + 0.9 - t) / 0.25);
      const chars = ['ご', 'め', 'ん'];
      const xs = [430, 640, 870];
      const ys = [430, 350, 260];
      const sizes = [74, 100, 136];
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      for (let i = 0; i < 3; i++) {
        const k = clamp((t - g[i]) / 0.12);
        if (k <= 0) continue;
        const pop = k < 1 ? 0.4 + 0.75 * k : 1 + 0.12 * Math.exp(-(t - g[i] - 0.12) * 10);
        c.globalAlpha = out;
        setFont(c, sizes[i] * pop, fonts.pop);
        c.lineWidth = 12;
        c.strokeStyle = '#ffffff';
        c.strokeText(chars[i], xs[i], ys[i]);
        c.fillStyle = i === 2 ? A.main : A.ink;
        c.fillText(chars[i], xs[i], ys[i]);
      }
      c.restore();
    }
  }

  // ── 가사 ────────────────────────────────────────────

  /** 아래 가운데 자막 — 덩어리가 순서대로 나오고, 번역 줄은 작게 */
  function caption(c: Ctx, t: number, line: MvLyricLine, tone: (typeof TONE)[Tone]) {
    const shown = chunksShown(line, t);
    const full = line.ja.map((j) => j.text).join('');
    const out = clamp((line.end + 0.3 - t) / 0.3);
    c.save();
    const size = fitSize(c, full, fonts.pop, 40, 1100);
    setFont(c, size, fonts.pop);
    c.lineJoin = 'round';
    let x = W / 2 - c.measureText(full).width / 2;
    for (let i = 0; i < line.ja.length; i++) {
      const text = line.ja[i].text;
      const w = c.measureText(text).width;
      if (i < shown) {
        c.globalAlpha = out * clamp((t - line.ja[i].t) / 0.12);
        c.lineWidth = 10;
        c.strokeStyle = tone.halo;
        c.strokeText(text, x, H - 70);
        c.fillStyle = tone.text;
        c.fillText(text, x, H - 70);
      }
      x += w;
    }
    if (line.ko) {
      c.globalAlpha = out;
      c.textAlign = 'center';
      setFont(c, 21, fonts.ko);
      c.lineWidth = 7;
      c.strokeText(line.ko, W / 2, H - 36);
      c.fillText(line.ko, W / 2, H - 36);
    }
    c.restore();
  }

  // ── 메인 ────────────────────────────────────────────

  return {
    setLyrics(next) {
      lines = next;
      derive();
    },
    setCues(next) {
      C = { ...C, ...next };
      derive();
    },
    scenes: () => scenes.map(({ id, start, end }) => ({ id, start, end })),
    render(main, frame) {
      const s = main.canvas.width / W;
      main.setTransform(s, 0, 0, s, 0, 0);
      main.globalAlpha = 1;
      main.globalCompositeOperation = 'source-over';
      main.filter = 'none';
      main.textAlign = 'left';
      main.textBaseline = 'alphabetic';
      const t = frame.t ?? 0;
      const video = footageReady(frame.footage) ? frame.footage : null;
      const span = sceneAt(t);
      main.save();
      main.beginPath();
      main.rect(0, 0, W, H);
      main.clip();
      if (span.def.preview) {
        preview(main, span, t, video);
        main.restore();
        main.save();
        previewLabel(main, span, t);
      } else storyboard(main, span, t, video);
      main.restore();
      main.textAlign = 'left';
      main.textBaseline = 'alphabetic';
      gomen3(main, t);
      if (span.def.lyric !== 'none') {
        const line = lineAt(lines, t);
        if (line) caption(main, t, line, TONE[span.def.tone]);
      }
      // 시작/끝 페이드
      const fade = Math.max(1 - clamp(t / 0.3), clamp((t - C.outro) / 1.5));
      if (fade > 0) {
        main.globalAlpha = fade;
        main.fillStyle = TONE.paper.bg;
        main.fillRect(0, 0, W, H);
        main.globalAlpha = 1;
      }
    },
  };
}
