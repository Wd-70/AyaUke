// 千鳥 (ヨルシカ) — 아야 커버, 2026.09.08 클립 hHg1Ut4Sa1wv (다시보기 15104783, 29032~29283초)
// 시간은 모두 클립 시작 기준 초. 기획은 PLAN.md — 장면 번호·내용이 그 표와 같다.
// 가사 원문/번역은 SongDetail DB(= j-lyric 대조 완료), 타이밍은 음성 인식 단어 시각·4초 격자 초안 → 편집기에서 다듬어 lyrics.json에 둔다.
import type { MvCue, MvLyricLine, MvSection } from '../../types';
import { type LyricsDoc, toLines } from '../../lyrics-doc';
import lyricsDoc from './lyrics.json';
import cuesDoc from './cues.json';

/**
 * scripts/mv/analyze.py — 120 BPM, 한 마디 2초. 마디 첫 박 = 0.41 + 2n(킥이 1·3박, 구간마다 밴드가 8분음표 당겨 들어옴 — PLAN.md).
 * 가사 한 줄 ≈ 2마디. 가사가 없는 곳(전주·간주·아웃트로)의 장면은 마디에, 나머지는 가사 타이밍에 붙인다.
 */
export const BEAT_PERIOD = 0.50001;
export const BEAT_PHASE = 0.41;
export const BAR = BEAT_PERIOD * 4;
export const DURATION = 251;

/** 효과 시각 — cues.json (로컬 편집기 `/mv/[id]/edit`의 "효과" 탭으로 조정) */
export type Cues = Record<keyof typeof cuesDoc, number>;
export const CUES: Cues = cuesDoc;

/** 편집기에 보이는 이름 — 순서도 이대로 */
export const CUE_LABELS: Record<keyof Cues, string> = {
  beatOffset: '박 보정 — 장면 전환·박 연출 전체 (+ 늦게 / − 일찍)',
  titleIn: '제목 「千鳥」가 쓰임 (장면 0)',
  bandIn: '밴드가 들어오는 당김음 — 1절 구간 시작(커튼 장면은 첫 가사 「風が」에서 시작)',
  stop1: '프리 끝 반주 멈춤 — 점 하나만 숨 쉼',
  chorus1: '후렴1 당김음 — 하늘색으로 터짐 (장면 8)',
  stop2: '프리2 끝 반주 멈춤 — 꽃잎이 떠 있음',
  chorus2: '후렴2 당김음 — 흐린 하늘 (장면 24)',
  windBack: '간주2 끝 무음 — 등나무가 살짝 흔들림(바람이 돌아옴)',
  chorus3: '후렴3 당김음 — 등나무가 젖혀짐 (장면 32)',
  endTitle: '엔딩 타이틀',
  lastNote: '마지막 음 — 점이 한 번 깜빡',
  outro: '페이드 아웃',
};

const OFFSET_IDS: (keyof Cues)[] = ['beatOffset'];
const SECTION_IDS: (keyof Cues)[] = ['bandIn', 'chorus1', 'chorus2', 'chorus3'];

export const CUE_LIST: MvCue[] = (Object.keys(CUE_LABELS) as (keyof Cues)[]).map((id) => ({
  id,
  label: CUE_LABELS[id],
  t: CUES[id],
  ...(SECTION_IDS.includes(id) ? { section: true } : {}),
  ...(OFFSET_IDS.includes(id) ? { offset: true } : {}),
}));

/** 가사 타이밍 — lyrics.json (로컬 편집기 `/mv/[id]/edit`로 조정) */
export const LYRICS: MvLyricLine[] = toLines(lyricsDoc as LyricsDoc);

/** 마디 번호(0부터, 소수 가능) → 시각 */
export const barTime = (bar: number, c: Cues) => BEAT_PHASE + c.beatOffset + bar * BAR;
/** 시각 → 마디 위치(소수) */
export const barAt = (t: number, c: Cues) => (t - BEAT_PHASE - c.beatOffset) / BAR;

// ── 장면 ──────────────────────────────────────────

/** 표현 기법(PLAN.md 약호) */
export type Tech = '선화' | '타자' | '실루엣' | '입자' | '타이포' | '패럴랙스' | '영상' | '분할' | '여백' | '빛' | '반사' | '스미어' | '번짐';

/** 장면의 바탕 — PLAN.md 색 규칙(한 장면 = 바탕 하나 + 강조 하나) */
export type Tone = 'paper' | 'sky' | 'reed' | 'cloudy' | 'wisteria' | 'deep' | 'room';

export interface SceneDef {
  id: string;
  /**
   * 시작: [가사 줄 번호(1부터), 덩어리 번호(0부터)] — 그 말이 시작하는 시각(사용자가 맞춘 가사 타이밍),
   * 마디 번호(소수 가능 — 가사가 없는 전주·간주·아웃트로), 'start'(클립 시작), 효과 시각 이름
   */
  at: [number, number] | number | 'start' | keyof Cues;
  /** 무엇을 보여 주나 */
  what: string;
  /** 구도 */
  shot: string;
  tech: Tech[];
  tone: Tone;
  /** 자막 글자색을 정할 바탕(자막 자리 색이 장면 바탕과 다를 때 — 예: 하늘 장면인데 아래는 크림색 언덕) */
  capTone?: Tone;
}

/** PLAN.md '장면 표'와 같은 순서·번호(0부터) */
export const SCENES: SceneDef[] = [
  // 전주 · 1절 · 2절 · 프리 — 생성지 크림 + 쪽빛 선
  { id: 'window', at: 'start', what: '어둑한 방, 밝은 창 · 커튼이 관악 프레이즈마다 부풂, 창턱에 쪽빛 점 · 3마디째 「千鳥」', shot: '방 안에서 창 정면', tech: ['실루엣'], tone: 'room' },
  { id: 'curtainType', at: [1, 0], what: '흰 커튼 면 위에 커서가 가사를 한 글자씩 · 「呼んでいる」 메아리', shot: '커튼 클로즈업', tech: ['타자'], tone: 'paper' },
  { id: 'seaCloth', at: [3, 0], what: '문간의 아야가 어깨의 물결 무늬(波千鳥) 천을 벗자 바람이 채어 감', shot: '전신, 옆', tech: ['선화'], tone: 'paper' },
  { id: 'noonShadows', at: [4, 0], what: '한낮의 짧은 그림자 둘 — 아야와 누군가의 그림자만', shot: '바로 위에서', tech: ['실루엣'], tone: 'paper' },
  { id: 'kazeBirds', at: [5, 0], what: '「風」 한 글자가 화면을 채워 잘리고, 획 사이로 물떼새 떼가 지그재그로 날아오름', shot: '정면, 글자 크게', tech: ['타이포', '입자'], tone: 'paper' },
  { id: 'walk330', at: [7, 0], what: '구석의 「15:30」이 세어 올라가고, 아야가 팔을 흔들며 걷는다(카메라가 따라감)', shot: '옆, 와이드', tech: ['선화'], tone: 'paper' },
  { id: 'mapDetour', at: [8, 0], what: '종이 지도 위 점이 지그재그로 돌며 선을 남김 · 손글씨 「回り道」', shot: '위에서', tech: ['선화'], tone: 'paper' },
  { id: 'alive', at: [10, 0], what: '텅 빈 크림 화면의 아주 작은 아야 · 반주가 멈춘 1초엔 점 하나만 숨 쉼', shot: '아주 멀리', tech: ['여백'], tone: 'paper' },
  // 후렴 1 — 처음으로 색이 터짐
  { id: 'windCalls', at: 'chorus1', what: '파란 하늘, 바람에 머리카락·스카프·치마가 한쪽으로 날림', shot: '낮은 각도, 올려다봄', tech: ['실루엣'], tone: 'sky', capTone: 'paper' },
  { id: 'birdsCall', at: [12, 0], what: '물떼새 떼가 지그재그로 하늘을 가로지름, 단어가 박마다 하나씩', shot: '와이드 하늘', tech: ['입자', '타이포'], tone: 'sky' },
  { id: 'heatHaze', at: [13, 0], what: '흰 눈부심 속 아지랑이 — 원본 아야 영상이 일렁임', shot: '영상 크게', tech: ['영상'], tone: 'sky', capTone: 'paper' },
  { id: 'tipsy', at: [14, 0], what: '화면이 천천히 기울고 아야가 빙그르 돌며 비틀', shot: '정면 전신, 기울어진 카메라', tech: ['선화'], tone: 'sky', capTone: 'paper' },
  { id: 'clouds', at: [15, 0], what: '뭉게구름을 선 하나가 그려 냄 · 「雲」 큰 글자', shot: '하늘 와이드', tech: ['선화', '타이포'], tone: 'sky' },
  { id: 'trees', at: [16, 0], what: '걷는 아야 앞뒤로 나무 줄이 겹겹이 흘러감', shot: '옆, 깊은 원근', tech: ['패럴랙스'], tone: 'sky', capTone: 'paper' },
  { id: 'downwind', at: [17, 0], what: '바람 부는 쪽으로 달리는 아야, 잔상', shot: '옆, 카메라 함께 달림', tech: ['스미어'], tone: 'sky', capTone: 'paper' },
  { id: 'dizzyMoon', at: [18, 0], what: '하늘이 하얗게 번지며(어지러움) 구석에 작은 낮달', shot: '아야 시점, 올려다봄', tech: ['번짐'], tone: 'sky' },
  // 간주 1 · 3절 · 4절 · 프리 2 — 마른 억새 베이지 + 청풍 한 획
  { id: 'train', at: 46, what: '완행열차 창가 — 창틀 고정, 바다 → 들 → 억새가 흘러감 · 창유리에 원본 아야 영상이 비침', shot: '기차 안, 창 정면', tech: ['패럴랙스', '영상', '반사'], tone: 'reed' },
  { id: 'susuki', at: [19, 0], what: '가까운 억새 줄기 몇 개를 아야 손이 스침 · 지평선 위 명조 가사가 한 단어씩', shot: '손·억새 클로즈업', tech: ['선화'], tone: 'reed' },
  { id: 'blueGust', at: [20, 0], what: '파란 붓 한 획이 가로지르고, 그 선이 그대로 구름 능선이 됨', shot: '와이드, 낮은 지평선', tech: ['선화'], tone: 'reed' },
  { id: 'lyingDown', at: [21, 0], what: '풀밭에 누운 아야를 바로 위에서, 풀만 바람에 살랑', shot: '바로 위', tech: ['여백'], tone: 'reed' },
  { id: 'windowOut', at: [22, 0], what: '0번의 창을 바깥에서 — 커튼이 밖으로 부풂', shot: '집 밖, 창 정면', tech: ['실루엣'], tone: 'reed' },
  { id: 'eastCloth', at: [24, 0], what: '2번과 거울 구도 — 봄 꽃무늬 천이 반대쪽으로 날아감', shot: '전신, 반대쪽 옆', tech: ['선화'], tone: 'reed' },
  { id: 'twoPaths', at: [25, 0], what: '내려다본 땅에 지그재그 선 두 개가 얽히며 가고, 흰 꽃보라가 덮음', shot: '높은 부감', tech: ['선화', '입자'], tone: 'reed' },
  { id: 'youAlive', at: [26, 0], what: '두 선이 나란히 · 반주가 멈춘 2초엔 꽃잎이 아주 천천히 떠 있음', shot: '위에서, 천천히 줌아웃', tech: ['입자'], tone: 'reed' },
  // 후렴 2 — 흐렸다 갬
  { id: 'windCalls2', at: 'chorus2', what: '8번과 같은 올려다보는 구도, 흐린 회청 하늘', shot: '낮은 각도', tech: ['실루엣'], tone: 'cloudy', capTone: 'paper' },
  { id: 'sunPatches', at: [28, 0], what: '구름 사이 빛 조각들이 땅에 떨어짐(줄 없이 둥근 빛 자국)', shot: '와이드', tech: ['빛'], tone: 'cloudy', capTone: 'paper' },
  { id: 'puddle', at: [29, 0], what: '물웅덩이에 원본 아야 영상, 빗방울 파문 · 최고음에 큰 빗방울', shot: '바로 위, 웅덩이', tech: ['영상', '반사'], tone: 'cloudy', capTone: 'paper' },
  { id: 'umbrella', at: [30, 0], what: '우산을 돌리며 빙그르 — 11번과 반대로 기울어지는 카메라', shot: '정면, 반대로 기울임', tech: ['선화'], tone: 'cloudy', capTone: 'paper' },
  { id: 'upsideDown', at: [31, 0], what: '웅덩이에 거꾸로 비친 구름과 나무', shot: '위에서, 거꾸로', tech: ['반사'], tone: 'cloudy' },
  { id: 'clearRun', at: [33, 0], what: '비 그침, 젖은 땅이 반짝이고 바람 쪽으로 달림', shot: '옆, 반대 방향', tech: ['스미어'], tone: 'sky', capTone: 'paper' },
  { id: 'orchidMoon', at: [34, 0], what: '흰 난초 꽃잎 하나가 선으로 그려지고 그 꽃잎이 낮달이 됨', shot: '클로즈업 → 하늘', tech: ['선화'], tone: 'sky' },
  // 간주 2 — 가장 고요
  { id: 'wisteria', at: 91, what: '등나무 보라 저녁빛, 늘어진 등나무 아래 쉬는 아야 · 무음 끝에 꽃송이가 살짝 흔들림', shot: '등나무 아래, 정면', tech: ['실루엣'], tone: 'wisteria' },
  // 후렴 3 — 전부
  { id: 'youCall', at: 'chorus3', what: '젖혀진 등나무 사이로 원본 아야 영상 크게, 바람 줄기가 둘레를 돎', shot: '영상 크게, 정면', tech: ['영상'], tone: 'deep' },
  { id: 'myWind', at: [36, 0], what: '왼쪽 그려진 아야 / 오른쪽 원본 영상, 바람이 건너감', shot: '좌우 분할', tech: ['분할'], tone: 'deep' },
  { id: 'whirl', at: [37, 0], what: '새·구름·꽃잎·빛이 한꺼번에 아야 둘레를 휘돎', shot: '정면, 카메라 돎', tech: ['입자'], tone: 'deep' },
  { id: 'ikou', at: [38, 0], what: '「行こう」 한 단어가 화면을 채우고, 그 뒤로 아야가 달려 나감', shot: '옆, 카메라 함께', tech: ['타이포', '스미어'], tone: 'deep' },
  { id: 'iCall', at: [39, 0], what: '뒤집히는 순간 — 손끝을 따라 지그재그 선이 그려지고 바람 띠가 되어 화면을 감쌈', shot: '전신, 약간 올려다봄', tech: ['선화'], tone: 'deep' },
  { id: 'sakebe', at: [40, 0], what: '나무들이 크게 휘고 잎이 터짐 · 「叫べ」 큰 글자가 떨림', shot: '와이드', tech: ['타이포', '입자'], tone: 'deep' },
  { id: 'mapWind', at: [41, 0], what: '6번의 종이 지도를 하늘 높이에서 — 돌아가던 길이 바람 띠로 땅 전체를 가로지름', shot: '아주 높은 부감', tech: ['선화'], tone: 'deep' },
  { id: 'farMoon', at: [42, 0], what: '바람이 잦아들고 파란 하늘에 작은 낮달, 멀리 걸어가는 작은 아야', shot: '와이드, 멀리', tech: ['여백'], tone: 'sky' },
  // 아웃트로
  { id: 'windowEnd', at: 115, what: '0번의 방으로 — 커튼이 가라앉고 쪽빛 점이 창턱에 내려앉음 · 크레딧 · 마지막 음에 점이 깜빡', shot: '방 안, 창 정면(0번과 같은 구도)', tech: ['실루엣'], tone: 'room' },
];

export interface SceneSpan extends MvSection {
  /** SCENES 안 번호 = PLAN.md 장면 번호 */
  index: number;
  def: SceneDef;
}

function sceneStart(def: SceneDef, lines: MvLyricLine[], c: Cues) {
  if (def.at === 'start') return -1;
  if (Array.isArray(def.at)) {
    const line = lines[def.at[0] - 1];
    return line?.ja[Math.min(def.at[1], line.ja.length - 1)]?.t ?? 0;
  }
  return typeof def.at === 'number' ? barTime(def.at, c) : c[def.at];
}

/** 장면 경계 — 가사에 붙은 장면은 가사 타이밍을 고치면 같이 움직이고, 마디에 붙은 장면은 박 보정을 따른다 */
export function scenesOf(lines: MvLyricLine[], c: Cues): SceneSpan[] {
  const starts: number[] = [];
  SCENES.forEach((def, k) => {
    const s = sceneStart(def, lines, c);
    // 편집 중 순서가 뒤집혀도 장면이 사라지지 않게 최소 0.05초는 남긴다
    starts.push(k ? Math.max(s, starts[k - 1] + 0.05) : s);
  });
  return SCENES.map((def, k) => ({
    id: def.id,
    index: k,
    def,
    start: starts[k],
    end: k + 1 < starts.length ? starts[k + 1] : DURATION + 1,
  }));
}
