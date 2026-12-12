import { beatGrid, decodeEnvelope, lineAt, sectionAt } from '../../engine';
import type { MvRenderer, MvWork } from '../../types';
import { ENVELOPE } from './envelope';
import { BEAT_PERIOD, BEAT_PHASE, CUES, CUE_LIST, DURATION, LYRICS, SCENES, scenesOf } from './timeline';

const envelope = decodeEnvelope(ENVELOPE);
const grid = (offset: number) => beatGrid(BEAT_PERIOD, BEAT_PHASE + offset);

// 편집용 콘티. 탭 전에도 컷 설명과 현재 가사 덩어리를 따로 확인할 수 있다.
function createRenderer(): MvRenderer {
  let lines = LYRICS;
  let spans = scenesOf();
  let beat = grid(CUES.beatOffset);

  return {
    setLyrics(next) {
      lines = next;
    },
    setCues({ beatOffset = CUES.beatOffset }) {
      beat = grid(beatOffset);
      spans = scenesOf(beatOffset);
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
      c.fillStyle = '#241c31';
      c.fillRect(0, 0, 1280, 720);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const label = (text: string, y: number, size: number, color: string) => {
        c.font = '600 ' + size + 'px system-ui, sans-serif';
        c.fillStyle = color;
        c.fillText(text, 640, y, 1170);
      };
      label('HoneyHeart♡    /    콘티 ' + (index + 1) + ' / ' + SCENES.length + '    /    ' + cut.cue, 78, 32, '#ffb580');
      label(cut.what, 211, 46, '#fff0db');
      label(cut.tech, 291, 30, '#bfb3ce');
      label(span.start.toFixed(2) + ' – ' + span.end.toFixed(2) + '초', 355, 25, '#bfb3ce');

      if (line) {
        c.font = '700 52px system-ui, sans-serif';
        c.textAlign = 'left';
        const widths = line.ja.map(chunk => c.measureText(chunk.text).width);
        const total = widths.reduce((sum, width) => sum + width, 0);
        c.save();
        c.translate(640, 486);
        c.scale(Math.min(1, 1170 / total), 1);
        let x = -total / 2;
        line.ja.forEach((chunk, j) => {
          c.fillStyle = chunk.t > t ? '#ac9fbb' : line.ja[j + 1]?.t <= t ? '#fff0db' : '#79e5d8';
          c.fillText(chunk.text, x, 0);
          x += widths[j];
        });
        c.restore();
      }
      c.textAlign = 'center';
      label(t.toFixed(2) + '초    ·    160 BPM    ·    ' + (count + 1) + '박', 594, 26, '#fff0db');
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i === count ? (i === 0 ? '#ffb580' : '#79e5d8') : '#564860';
        c.fillRect(464 + i * 92, 650, 76, i === count ? 8 + 13 * beat.pulse(t) : 8);
      }
      c.fillStyle = '#ffb580';
      c.fillRect(0, 714, 1280 * envelope('low', t), 6);
      c.restore();
    },
  };
}

const work: MvWork = {
  title: 'HoneyHeart♡',
  subtitle: '허니즈 · 아야 AyaUke cover',
  duration: DURATION,
  lyrics: LYRICS,
  cues: CUE_LIST,
  beat: { period: BEAT_PERIOD, phase: BEAT_PHASE },
  fonts: [],
  createRenderer,
};

export default work;
