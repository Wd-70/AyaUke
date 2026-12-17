import { Dela_Gothic_One, Fraunces, Gowun_Batang, Shrikhand, Yellowtail } from 'next/font/google';
import { CHANNEL_TAG } from '../../thumb-portrait';
import type { MvWork } from '../../types';
import { createSantaRenderer } from './scene';
import { BEAT_PERIOD, BEAT_PHASE, CUE_LIST, DURATION, LYRICS } from './timeline';

// 캔버스 전용 폰트 — preload 없이 렌더 전에 document.fonts.load로 받는다(PLAN.md '글꼴 짝')
const display = Shrikhand({ weight: '400', subsets: ['latin'], preload: false });
const script = Yellowtail({ weight: '400', subsets: ['latin'], preload: false });
const cap = Fraunces({ weight: '600', subsets: ['latin'], preload: false });
const ko = Gowun_Batang({ weight: '700', subsets: ['latin'], preload: false });
// 썸네일 채널 꼬리표 전용(MV 화면엔 안 쓴다) — 다른 작품 썸네일과 같은 글꼴
const tag = Dela_Gothic_One({ weight: '400', subsets: ['latin'], preload: false });

const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?.,:;\'’"-–—()&/ ';
const koText = LYRICS.map((l) => l.ko ?? '').join('');
/** 장면·콘티에 쓰는 한국어(가사 밖) — 장면 파일의 글자에서 모았다 */
const extraKo =
  '아야원본래플레이어에서재생하면가시작됩니다앞전주훅절후렴브릿지정지드롭마지막손뼉끝남색밤불켜진창하나아주멀리안탁자위수화기꼬인선바닥까지늘어져있다' +
  '뒷옆모습든다이얼돌아간밝은진짜밖은하늘꼬불길을그린굴뚝올라산타집쪽가랜드전구줄로바뀌며씩크림종이파티룸벽기대태연한척그사람의실루엣방을가로지르고' +
  '고개따라라디오글자튀어나오귀막는천장겨우살이피줄기이어진다손목에번감긴빨강바탕단어그림두개서로비켜간전신들고바퀴선물상자리본풀려눈덮인발자국' +
  '새해아침빈베개끊어꺼진성냥작은불씨주황점둘갈라졌새벽회청화면가르는세로띠민트분할칸마다각도잇는합쳐지춤짙은난로의자윤곽일어나젓는반주검정떨린' +
  '하트활짝웃는체리판바뀌걸린거리걷지붕내려다봄가장큰동작금박꺼지다시도장귀에대고창가앉내려놓망점색인쇄첫제목원곡자계속물러남와이드검정에서천천히' +
  '다가감미디엄원정면그려지는팬클로즈업찍힘옆으로트래킹키네틱박튐위에서걸음꽉찬가장자리잘림좌우대칭투영비스듬바램만느린이동여백역광벌어짐' +
  '연기낮은훅꺼짐빈하나만감김한마디얼굴운데';

const work: MvWork = {
  title: 'Santa Tell Me',
  subtitle: 'Ariana Grande · 아야 AyaUke cover',
  duration: DURATION,
  lyrics: LYRICS,
  cues: CUE_LIST,
  beat: { period: BEAT_PERIOD, phase: BEAT_PHASE },
  fonts: [
    { family: display.style.fontFamily, text: `${latin}` },
    { family: script.style.fontFamily, text: latin },
    { family: cap.style.fontFamily, text: latin },
    { family: ko.style.fontFamily, text: `${koText}${extraKo}${latin}·` },
    { family: tag.style.fontFamily, text: CHANNEL_TAG },
  ],
  // 노래 앞 4.5~5.4초 "이걸로 갈게요"(반주 위 말소리) — 사이트는 그동안 음소거, 영상판은 말소리를 지운 음원을 쓴다(PLAN.md)
  mute: [[4.45, 5.45]],
  createRenderer: (clip) =>
    createSantaRenderer(clip, {
      display: display.style.fontFamily,
      script: script.style.fontFamily,
      cap: cap.style.fontFamily,
      ko: ko.style.fontFamily,
      tag: tag.style.fontFamily,
    }),
};

export default work;
