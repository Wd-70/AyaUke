import { clamp, decodeEnvelope, lineAt, sectionAt, TAU } from '../../engine';
import type { MvClipContext, MvRenderer } from '../../types';
import { decodeVoice } from '../../voice';
import { ENVELOPE } from './envelope';
import { paper, type Fonts, type Shot } from './kit';
import { BEAT_PERIOD, BEAT_PHASE, CUES, LYRICS, scenesOf } from './timeline';
import { VOICE } from './voice';
import { foil } from './foil';
import { panels } from './panels';
import { hook } from './hook';
import { sunset } from './sunset';
import { morning } from './morning';
import { finale } from './finale';
import { bridge } from './bridge';
import { answer, call } from './call';
import { intro, title } from './intro';
import { drawThumb } from './thumb';

const volume = decodeEnvelope(ENVELOPE);
const voice = decodeVoice(VOICE);

function draw(f: Shot) {
  const { n } = f;
  if (n <= 6) intro(f);
  else if (n <= 14) morning(f);
  else if (n <= 18) panels(f);
  else if (n <= 26) hook(f);
  else if (n <= 31) call(f);
  else if (n <= 39) sunset(f);
  else if (n <= 47) foil(f);
  else if (n <= 52) bridge(f);
  else if (n <= 60) finale(f);
  else answer(f);
}

export function createHoneyHeart(clip: MvClipContext, fonts: Fonts, tagFont: string): MvRenderer {
  let lines = LYRICS;
  let offset = CUES.beatOffset;
  let spans = scenesOf(offset, lines);
  const region = clip.footage ?? { x: 0.35, w: 0.43, faceX: 0.60, faceY: 0.45 };
  const at = (row: number, chunk = 0) => lines[row - 1]?.ja[chunk]?.t ?? lines[row - 1]?.t ?? 0;
  return {
    setLyrics(next) {
      lines = next;
      spans = scenesOf(offset, lines);
    },
    setCues({ beatOffset = CUES.beatOffset }) {
      offset = beatOffset;
      spans = scenesOf(offset, lines);
    },
    scenes: () => spans,
    thumbnail(c, portrait) {
      drawThumb(c, portrait, fonts, tagFont);
    },
    render(c, frame) {
      const t = frame.t ?? 0;
      const span = sectionAt(spans, t);
      const age = t - span.start;
      const phase = BEAT_PHASE + offset;
      const beat = (t - phase) / BEAT_PERIOD;
      const f: Shot = {
        c, t, phase, beat, lines, at, fonts, region, video: frame.footage, line: lineAt(lines, t),
        n: spans.indexOf(span) + 1, age, left: span.end - t, u: clamp(age / (span.end - span.start)),
        pulse: (0.5 + 0.5 * Math.cos(beat * TAU)) ** 3,
        voice: voice.levelSmooth(t, 0.13), bass: volume('low', t), hit: volume('onset', t),
      };
      c.save();
      c.setTransform(c.canvas.width / 1280, 0, 0, c.canvas.height / 720, 0, 0);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.save();
      if (frame.t === null) title({ ...f, age: 0.64, t: 8.94 });
      else draw(f);
      c.restore();
      paper(c, frame.footage && (f.n === 64 || f.n === 27 || f.n === 28 || f.n >= 48 && f.n <= 50 || f.n === 57 || f.n === 58) ? 0.42 : 1);
      c.restore();
    },
  };
}
