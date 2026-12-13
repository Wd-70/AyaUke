import { Dela_Gothic_One, Gowun_Batang, Jua, Shrikhand } from 'next/font/google';
import { CHANNEL_TAG } from '../../thumb-portrait';
import type { MvWork } from '../../types';
import { drawHeart3d } from '../kawaikute/heart3d';
import { pink, surface } from './kit';
import { createHoneyHeart } from './scene';
import { BEAT_PERIOD, BEAT_PHASE, CUE_LIST, DURATION, LYRICS } from './timeline';

const book = Gowun_Batang({ weight: '700', subsets: ['latin'], preload: false });
const type = Jua({ weight: '400', subsets: ['latin'], preload: false });
const display = Shrikhand({ weight: '400', subsets: ['latin'], preload: false });
const channel = Dela_Gothic_One({ weight: '400', subsets: ['latin'], preload: false });
const fonts = { type: type.style.fontFamily, display: display.style.fontFamily, book: book.style.fontFamily };
const text = LYRICS.flatMap(l => l.ja.map(ch => ch.text)).join('') + 'HoneyHeart허니즈 · 아야 AyaUke cover';

// 첫 안무에 WebGL 컨텍스트와 셰이더를 만드는 비용을 넘기지 않는다.
let ready: Promise<void> | undefined;
function preload() {
  return ready ??= Promise.resolve().then(() => {
    if (typeof document === 'undefined') return;
    const c = surface(12, 12);
    for (const style of ['toon', 'gloss'] as const) drawHeart3d(c, 6, 6, 8, { style, color: pink });
  });
}

const work: MvWork = {
  title: 'HoneyHeart♡',
  subtitle: '허니즈 · 아야 AyaUke cover',
  duration: DURATION,
  lyrics: LYRICS,
  cues: CUE_LIST,
  beat: { period: BEAT_PERIOD, phase: BEAT_PHASE },
  fonts: [
    ...Object.values(fonts).map(family => ({ family, text })),
    { family: channel.style.fontFamily, text: CHANNEL_TAG },
  ],
  preload,
  createRenderer: clip => createHoneyHeart(clip, fonts, channel.style.fontFamily),
};

export default work;
