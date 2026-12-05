import { Dela_Gothic_One, Klee_One, Zen_Old_Mincho } from 'next/font/google';
import { CHANNEL_TAG } from '../../thumb-portrait';
import type { MvWork } from '../../types';
import { preloadArt } from './art';
import { createChidoriRenderer } from './scene';
import { BEAT_PERIOD, BEAT_PHASE, CUE_LIST, DURATION, LYRICS } from './timeline';

// 캔버스 전용 폰트 — CSS에 노출되지 않으므로 preload 없이 렌더 전에 document.fonts.load로 받는다.
// 굵기는 하나씩만 — 편집기/무대가 기본 굵기로 load해도 같은 글꼴 파일이 잡히게.
const mincho = Zen_Old_Mincho({ weight: '600', subsets: ['latin'], preload: false });
const display = Dela_Gothic_One({ weight: '400', subsets: ['latin'], preload: false });
const hand = Klee_One({ weight: '600', subsets: ['latin'], preload: false });

const lyricText = LYRICS.flatMap((l) => l.ja.map((c) => c.text)).join('');
/** 화면을 채우는 한 단어·손글씨 주석에 쓰는 글자(장면을 그리며 늘린다) */
const displayText = `風鳥雲木々叫べ行こう千鳥${CHANNEL_TAG}`;
const handText = '回り道15:30千鳥';

const work: MvWork = {
  duration: DURATION,
  lyrics: LYRICS,
  title: '千鳥',
  subtitle: 'ヨルシカ · AyaUke cover',
  cues: CUE_LIST,
  beat: { period: BEAT_PERIOD, phase: BEAT_PHASE },
  fonts: [
    { family: mincho.style.fontFamily, text: `${lyricText}千鳥ヨルシカ` },
    { family: display.style.fontFamily, text: displayText },
    { family: hand.style.fontFamily, text: handText },
  ],
  preload: preloadArt,
  createRenderer: (clip) =>
    createChidoriRenderer(clip, {
      ja: mincho.style.fontFamily,
      ko: "'Pretendard Variable', Pretendard, sans-serif",
      display: display.style.fontFamily,
      hand: hand.style.fontFamily,
    }),
};

export default work;
