import { beatGrid, decodeEnvelope, lineAt, sectionAt } from '../../engine';
import type { MvRenderer, MvWork } from '../../types';
import { ENVELOPE } from './envelope';
import { BEAT_PERIOD, BEAT_PHASE, CUES, CUE_LIST, DURATION, LYRICS, SCENES, scenesOf } from './timeline';

const envelope = decodeEnvelope(ENVELOPE);
const grid = (offset: number) => beatGrid(BEAT_PERIOD, BEAT_PHASE + offset);

// 편집용 콘티(뼈대). 컷 설명·지금 가사 덩어리·박을 보여 준다 — 장면은 탭 뒤에 그린다.
function createRenderer(): MvRenderer {
  let lines = LYRICS;
  let offset = CUES.beatOffset;
  let spans = scenesOf(lines, offset);
  let beat = grid(offset);

  return {
    setLyrics(next) {
      lines = next;
      spans = scenesOf(lines, offset);
    },
    setCues({ beatOffset = CUES.beatOffset }) {
      offset = beatOffset;
      beat = grid(offset);
      spans = scenesOf(lines, offset);
    },
    scenes: () => spans,
    render(c, frame) {
      const t = frame.t ?? 0;
      const span = sectionAt(spans, t);
      const index = spans.indexOf(span);
      const cut = SCENES[index];
      const line = lineAt(lines, t);
      const count = ((beat.index(t) % 4) + 4) % 4;
      c.save();
      c.setTransform(c.canvas.width / 1280, 0, 0, c.canvas.height / 720, 0, 0);
      c.fillStyle = '#1d2238';
      c.fillRect(0, 0, 1280, 720);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const label = (text: string, y: number, size: number, color: string) => {
        c.font = `600 ${size}px system-ui, sans-serif`;
        c.fillStyle = color;
        c.fillText(text, 640, y, 1170);
      };
      label(`Santa Tell Me    /    콘티 ${index + 1} / ${SCENES.length}    /    ${cut.part}`, 78, 32, '#ff8a8a');
      label(cut.what, 211, 42, '#fff4e6');
      label(cut.tech, 291, 30, '#b9c2dc');
      label(`${span.start.toFixed(2)} – ${span.end.toFixed(2)}초`, 355, 25, '#b9c2dc');

      if (line) {
        c.font = '700 46px system-ui, sans-serif';
        c.textAlign = 'left';
        const texts = line.ja.map((chunk) => chunk.text.replace(/　/g, ' '));
        const widths = texts.map((s) => c.measureText(s).width);
        const total = widths.reduce((sum, w) => sum + w, 0);
        c.save();
        c.translate(640, 470);
        c.scale(Math.min(1, 1170 / total), 1);
        let x = -total / 2;
        line.ja.forEach((chunk, j) => {
          c.fillStyle = chunk.t > t ? '#7f88a6' : line.ja[j + 1]?.t <= t ? '#fff4e6' : '#8ee6cf';
          c.fillText(texts[j], x, 0);
          x += widths[j];
        });
        c.restore();
        c.textAlign = 'center';
        if (line.ko) label(line.ko, 530, 26, '#b9c2dc');
      }
      c.textAlign = 'center';
      label(`${t.toFixed(2)}초    ·    96 BPM    ·    ${count + 1}박`, 600, 26, '#fff4e6');
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i === count ? (i === 0 ? '#ff8a8a' : '#8ee6cf') : '#3c4462';
        c.fillRect(464 + i * 92, 650, 76, i === count ? 8 + 13 * beat.pulse(t) : 8);
      }
      c.fillStyle = '#ff8a8a';
      c.fillRect(0, 714, 1280 * envelope('low', t), 6);
      c.restore();
    },
  };
}

const work: MvWork = {
  title: 'Santa Tell Me',
  subtitle: 'Ariana Grande · 아야 AyaUke cover',
  duration: DURATION,
  lyrics: LYRICS,
  cues: CUE_LIST,
  beat: { period: BEAT_PERIOD, phase: BEAT_PHASE },
  fonts: [],
  createRenderer,
};

export default work;
