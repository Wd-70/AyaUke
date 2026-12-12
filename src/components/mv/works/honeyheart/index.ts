import { Gowun_Batang, Jua, Shrikhand } from 'next/font/google';
import type { MvWork } from '../../types';
import { prepareDance } from './dance';
import { createHoneyHeart } from './scene';
import { BEAT_PERIOD, BEAT_PHASE, CUE_LIST, DURATION, LYRICS } from './timeline';

const book = Gowun_Batang({ weight: '700', subsets: ['latin'], preload: false });
const type = Jua({ weight: '400', subsets: ['latin'], preload: false });
const display = Shrikhand({ weight: '400', subsets: ['latin'], preload: false });
const fonts = { type: type.style.fontFamily, display: display.style.fontFamily, book: book.style.fontFamily };
const text = LYRICS.flatMap(l => l.ja.map(ch => ch.text)).join('') + 'HoneyHeart허니즈 · 아야 AyaUke cover';

const work: MvWork = {
  title: 'HoneyHeart♡',
  subtitle: '허니즈 · 아야 AyaUke cover',
  duration: DURATION,
  lyrics: LYRICS,
  cues: CUE_LIST,
  beat: { period: BEAT_PERIOD, phase: BEAT_PHASE },
  fonts: Object.values(fonts).map(family => ({ family, text })),
  preload: prepareDance,
  createRenderer: clip => createHoneyHeart(clip, fonts),
};

export default work;
