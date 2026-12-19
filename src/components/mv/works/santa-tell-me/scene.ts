// Santa Tell Me MV 렌더러 — A안 「산타 핫라인」(PLAN.md): 아야가 산타에게 전화를 건다. 답은 끝까지 오지 않지만,
// 꼬인 전화선이 곡 내내 다음 장면을 그려 나간다. 옛 크리스마스 카드 인쇄(크림 종이·망점·잉크 두 색).
// 컷은 timeline.ts SCENES(가사 덩어리·마디에 붙음 — 편집기에서 탭하면 함께 움직인다), 그림은 구간별 파일(s1~).
// 아직 그리지 않은 컷은 콘티(설명 글자)로 그린다.
import type { MvClipContext, MvLyricLine, MvRenderer } from '../../types';
import { beatGrid, chunksShown, clamp, fitSize, lineAt, setFont } from '../../engine';
import { CAP, COL, DEFAULT_FOOTAGE, type Fonts, H, type Kit, type SceneFn, type SceneFrame, type SceneSpan, TONE, type Tone, W, cropRect, paper, portrait, printText, setFrame } from './kit';
import { scenesIntro } from './s1-intro';
import { scenesVerse1 } from './s2-verse1';
import { scenesChorus1 } from './s3-chorus1';
import { scenesVerse2 } from './s4-verse2';
import { scenesChorus2 } from './s5-chorus2';
import { scenesBridge } from './s6-bridge';
import { scenesDrop } from './s7-drop';
import { scenesClaps } from './s8-claps';
import { drawThumb } from './thumb';
import { BAR, BEAT_PERIOD, BEAT_PHASE, CUES, DURATION, LYRICS, SCENES, barTime, scenesOf } from './timeline';

export function createSantaRenderer(clip: MvClipContext, fonts: Fonts): MvRenderer {
  let lines = LYRICS;
  let offset = CUES.beatOffset;
  let spans: SceneSpan[] = [];
  let beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + offset);

  function derive() {
    spans = scenesOf(lines, offset).map((s, index) => ({ ...s, index, def: SCENES[index] }));
    // 쇼츠(세로)는 후렴1 첫 박(마디 25)에서 시작해 8마디 뒤 같은 자리로 되돌아간다 — 「SANTA」 판이 첫 프레임부터 서도록
    // 14번 컷을 그 마디 첫 박으로 당긴다(본편은 「Santa」를 부르는 순간 0.3초 뒤에 바뀐다)
    if (portrait()) {
      const at = Math.min(spans[13].start, barTime(25, offset));
      spans[12] = { ...spans[12], end: at };
      spans[13] = { ...spans[13], start: at };
    }
    beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + offset);
  }
  derive();

  const sceneAt = (t: number) => spans.find((s) => t >= s.start && t < s.end) ?? spans[spans.length - 1];
  const footageReady = (v: HTMLVideoElement | null): v is HTMLVideoElement => !!v && v.readyState >= 2 && v.videoWidth > 0;
  const region = clip.footage ?? DEFAULT_FOOTAGE;

  let toneNow: Tone | null = null;
  const K: Kit = {
    fonts,
    dateLabel: clip.sungDateLabel,
    lines: () => lines,
    beat: () => beat,
    bar: (n) => barTime(n, offset),
    chunk(line, i = 0) {
      const l = lines[line - 1];
      return l?.ja[Math.min(i, l.ja.length - 1)]?.t ?? 0;
    },
    lineEnd: (line) => lines[line - 1]?.end ?? 0,
    koTall: (c, text, tone, alpha = 1) => koTall(c, text, tone, alpha),
    setTone: (tone) => {
      toneNow = tone;
    },
    start: (n) => spans[n - 1]?.start ?? 0,
    footage(c, video, x, y, w, h, zoom = 1) {
      if (!footageReady(video)) {
        // 영상이 없을 때(정지 미리 보기·재생 전) — 라벤더 바탕 + '원본' 자리 표시
        const g = c.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#c9b6f2');
        g.addColorStop(1, '#f3e9ff');
        c.fillStyle = g;
        c.fillRect(x, y, w, h);
        return false;
      }
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const [sx, sy, sw, sh] = cropRect(vw * region.x, vw * region.w, vh, vw * region.faceX, vh * region.faceY, w / h, zoom);
      c.drawImage(video, sx, sy, sw, sh, x, y, w, h);
      return true;
    },
  };

  // 장면 그리기는 구간별 파일로 — 없으면 콘티
  const DRAW: Partial<Record<string, SceneFn>> = {
    ...scenesIntro(K),
    ...scenesVerse1(K),
    ...scenesChorus1(K),
    ...scenesVerse2(K),
    ...scenesChorus2(K),
    ...scenesBridge(K),
    ...scenesDrop(K),
    ...scenesClaps(K),
  };

  function drawScene(c: CanvasRenderingContext2D, span: SceneSpan, t: number, video: HTMLVideoElement | null) {
    const start = Math.max(0, span.start);
    const f: SceneFrame = { t, k: clamp((t - start) / Math.max(0.01, span.end - start)), age: t - start, dur: span.end - start, span, video };
    c.save();
    (DRAW[span.id] ?? storyboard)(c, f);
    c.restore();
  }

  // ── 콘티(아직 그리지 않은 컷) ──────────────────────

  function storyboard(c: CanvasRenderingContext2D, f: SceneFrame) {
    const { def, index } = f.span;
    const tone = TONE[def.tone];
    paper(c, tone.bg, tone.ink, 0.06);
    if (def.tech.includes('원본') || def.what.includes('원본')) {
      K.footage(c, f.video, W / 2 - 200, 210, 400, 225);
      c.strokeStyle = tone.ink;
      c.lineWidth = 3;
      c.strokeRect(W / 2 - 200, 210, 400, 225);
    }
    c.fillStyle = tone.text;
    c.textBaseline = 'top';
    setFont(c, 60, fonts.display);
    c.globalAlpha = 0.4;
    c.fillText(String(index + 1).padStart(2, '0'), 44, 30);
    c.globalAlpha = 1;
    setFont(c, 25, fonts.ko, 700);
    c.fillText(def.what, 160, 42, W - 220);
    setFont(c, 18, fonts.ko, 700);
    c.globalAlpha = 0.75;
    c.fillText(`${def.part}  ·  ${def.tech}`, 160, 82, W - 220);
    const inBar = ((beat.index(f.t) % 4) + 4) % 4;
    c.globalAlpha = 0.3 + 0.7 * beat.pulse(f.t, 5);
    c.beginPath();
    c.arc(W - 58, 44, inBar === 0 ? 12 : 6, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.textBaseline = 'alphabetic';
  }

  // ── 가사 ────────────────────────────────────────────

  /** 아래 가운데 자막 — 덩어리가 부르는 대로 하나씩 놓이고, 번역 줄은 작게 */
  function caption(c: CanvasRenderingContext2D, t: number, line: MvLyricLine, tone: Tone) {
    if (portrait()) return captionTall(c, t, line, tone);
    const T = TONE[tone];
    const out = clamp((line.end + 0.35 - t) / 0.35);
    c.save();
    c.lineJoin = 'round';
    c.textBaseline = 'alphabetic';
    const texts = line.ja.map((j) => j.text.replace(/　/g, ' '));
    const full = texts.join('').trim();
    const size = fitSize(c, full, fonts.cap, 36, 1120, 600);
    setFont(c, size, fonts.cap, 600);
    const shown = chunksShown(line, t);
    let x = W / 2 - c.measureText(full).width / 2;
    for (let i = 0; i < texts.length; i++) {
      const text = i === texts.length - 1 ? texts[i].trimEnd() : texts[i];
      const w = c.measureText(text).width;
      if (i < shown) {
        const k = clamp((t - line.ja[i].t) / 0.14);
        c.globalAlpha = out * k;
        const y = H - 74 + (1 - k) * 7;
        c.lineWidth = 7;
        c.strokeStyle = T.halo;
        c.strokeText(text, x, y);
        c.fillStyle = T.text;
        c.fillText(text, x, y);
      }
      x += w;
    }
    if (line.ko) {
      c.globalAlpha = out * clamp((t - line.t) * 5);
      c.textAlign = 'center';
      setFont(c, 20, fonts.ko, 700);
      c.lineWidth = 6;
      c.strokeStyle = T.halo;
      c.fillStyle = T.text;
      c.strokeText(line.ko, W / 2, H - 38);
      c.fillText(line.ko, W / 2, H - 38);
    }
    c.restore();
  }

  /**
   * 쇼츠 자막 — 세로 판은 폭이 좁아 영어를 낱말 단위로 두 줄까지 접는다(덩어리가 부르는 대로 하나씩 놓이는 건 같다).
   * 한국어도 너무 길면 쉼표에서 두 줄로.
   */
  function captionTall(c: CanvasRenderingContext2D, t: number, line: MvLyricLine, tone: Tone) {
    const T = TONE[tone];
    const P = CAP();
    const out = clamp((line.end + 0.35 - t) / 0.35);
    const shown = chunksShown(line, t);
    const words: { text: string; i: number }[] = [];
    line.ja.forEach((j, i) => {
      for (const w of j.text.replace(/　/g, ' ').trim().split(/\s+/)) if (w) words.push({ text: w, i });
    });
    c.save();
    c.lineJoin = 'round';
    c.textBaseline = 'alphabetic';
    let size = 40;
    let rows: (typeof words)[] = [];
    for (; size > 26; size -= 2) {
      setFont(c, size, fonts.cap, 600);
      const space = c.measureText(' ').width;
      rows = [[]];
      let w = 0;
      for (const word of words) {
        const ww = c.measureText(word.text).width;
        const row = rows[rows.length - 1];
        if (row.length && w + space + ww > P.maxW) {
          rows.push([word]);
          w = ww;
        } else {
          w += (row.length ? space : 0) + ww;
          row.push(word);
        }
      }
      if (rows.length <= 2) break;
    }
    const space = c.measureText(' ').width;
    const lh = size * 1.2;
    rows.forEach((row, r) => {
      const y0 = P.en - (rows.length - 1 - r) * lh;
      const rowW = row.reduce((a, w, k) => a + c.measureText(w.text).width + (k ? space : 0), 0);
      let x = W / 2 - rowW / 2;
      for (const w of row) {
        const ww = c.measureText(w.text).width;
        if (w.i < shown) {
          const k = clamp((t - line.ja[w.i].t) / 0.14);
          c.globalAlpha = out * k;
          const y = y0 + (1 - k) * 7;
          c.lineWidth = 8;
          c.strokeStyle = T.halo;
          c.strokeText(w.text, x, y);
          c.fillStyle = T.text;
          c.fillText(w.text, x, y);
        }
        x += ww + space;
      }
    });
    if (line.ko) koTall(c, line.ko, tone, out * clamp((t - line.t) * 5));
    c.restore();
  }

  /** 쇼츠 한국어 줄 — 판 폭을 넘으면 쉼표 뒤에서 두 줄로 */
  function koTall(c: CanvasRenderingContext2D, text: string, tone: Tone, alpha: number) {
    const T = TONE[tone];
    const P = CAP();
    c.save();
    c.globalAlpha = alpha;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.lineJoin = 'round';
    setFont(c, 24, fonts.ko, 700);
    let parts = [text];
    if (c.measureText(text).width > P.maxW + 40) {
      const cut = text.indexOf(', ');
      parts = cut > 0 ? [text.slice(0, cut + 1), text.slice(cut + 2)] : [text];
    }
    parts.forEach((s, i) => {
      const y = P.ko + i * 32;
      c.lineWidth = 7;
      c.strokeStyle = T.halo;
      c.fillStyle = T.text;
      c.strokeText(s, W / 2, y);
      c.fillText(s, W / 2, y);
    });
    c.restore();
  }

  /** 쇼츠 위쪽 제목(고정) — 쇼츠 위 버튼 줄 아래, 장면 바탕색에 맞춘 글자 */
  function shortsTitle(c: CanvasRenderingContext2D, tone: Tone) {
    const T = TONE[tone];
    c.save();
    printText(c, 'Santa Tell Me', W / 2, 166, fonts.display, 54, T.text, T.halo, 0.04);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = T.text;
    c.globalAlpha = 0.85;
    setFont(c, 15, fonts.cap, 600);
    (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '3px';
    c.fillText('ARIANA GRANDE  ·  AYA UKE LIVE COVER', W / 2, 214);
    c.restore();
  }

  /** 재생 전 표지 — 크림 카드에 제목 */
  function poster(c: CanvasRenderingContext2D) {
    paper(c, COL.cream);
    printText(c, 'Santa', W / 2, 250, fonts.display, 150, COL.cherry, COL.ink);
    printText(c, 'tell me', W / 2 + 150, 372, fonts.script, 96, COL.ink);
    c.save();
    c.textAlign = 'center';
    c.fillStyle = COL.ink;
    setFont(c, 26, fonts.cap, 600);
    c.fillText('Ariana Grande', W / 2, 470);
    setFont(c, 24, fonts.ko, 700);
    c.fillText(clip.sungDateLabel ? `아야 AyaUke cover · ${clip.sungDateLabel}` : '아야 AyaUke cover', W / 2, 512);
    setFont(c, 19, fonts.ko, 700);
    c.globalAlpha = 0.7;
    c.fillText('▶  아래 플레이어에서 재생하면 MV가 시작됩니다', W / 2, 640);
    c.restore();
  }

  // ── 메인 ────────────────────────────────────────────

  return {
    setLyrics(next) {
      lines = next;
      derive();
    },
    setCues({ beatOffset = CUES.beatOffset }) {
      offset = beatOffset;
      derive();
    },
    scenes: () => spans.map(({ id, start, end }) => ({ id, start, end })),
    thumbnail(main, portrait) {
      const s = main.canvas.width / W;
      main.setTransform(s, 0, 0, s, 0, 0);
      main.globalAlpha = 1;
      main.globalCompositeOperation = 'source-over';
      main.filter = 'none';
      drawThumb(main, fonts, portrait);
    },
    render(main, frame) {
      // 캔버스가 세로면 쇼츠 판(720×1280)으로
      const tall = main.canvas.height > main.canvas.width;
      if (tall !== portrait()) {
        setFrame(tall);
        derive();
      }
      const s = main.canvas.width / W;
      const reset = (c: CanvasRenderingContext2D) => {
        c.setTransform(s, 0, 0, s, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        c.shadowBlur = 0;
        c.shadowColor = 'transparent';
        c.filter = 'none';
        c.setLineDash([]);
        c.textAlign = 'left';
        c.textBaseline = 'alphabetic';
        c.imageSmoothingEnabled = true;
      };
      reset(main);
      if (frame.t === null) {
        poster(main);
        return;
      }
      const t = frame.t;
      const video = footageReady(frame.footage) ? frame.footage : null;
      const span = sceneAt(t);
      toneNow = null;
      main.save();
      main.beginPath();
      main.rect(0, 0, W, H);
      main.clip();
      drawScene(main, span, t, video);
      main.restore();
      reset(main);
      if (span.def.caption !== false) {
        const line = lineAt(lines, t);
        // 가사가 컷 전환 직전(반 박 안)에 먼저 시작하면 자막은 새 컷과 함께 띄운다
        const cut = line ? spans.find((x) => x.start > line.t && x.start - line.t <= BAR / 8) : undefined;
        if (line && !(cut && t < cut.start)) {
          const capSpan = cut && t >= cut.start ? sceneAt(Math.max(t, cut.start)) : span;
          if (capSpan.def.caption !== false) caption(main, t, line, capSpan === span && toneNow ? toneNow : capSpan.def.tone);
        }
      }
      if (portrait()) shortsTitle(main, toneNow ?? span.def.tone);
      // 끝 — 마지막 1초 검정으로
      const fade = clamp((t - (DURATION - 1)) / 1);
      if (fade > 0) {
        main.setTransform(1, 0, 0, 1, 0, 0);
        main.globalAlpha = fade;
        main.fillStyle = COL.black;
        main.fillRect(0, 0, main.canvas.width, main.canvas.height);
        main.globalAlpha = 1;
      }
    },
  };
}
