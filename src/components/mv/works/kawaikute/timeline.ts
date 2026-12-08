// 귀여워서 미안해 (HoneyWorks 「可愛くてごめん」) — 아야 커버, 2026.03.12 클립 GXLr5EfXsQSH (다시보기 12198177, 25152~25372초)
// 시간은 모두 클립 시작 기준 초. 기획은 PLAN.md — 컷 번호·내용이 그 '스토리보드' 표와 같다.
// 가사 글자는 공식 가사(UtaTen 대조 완료), 타이밍은 자동 정렬 초안 → 편집기에서 줄 시작 탭·박 보정 후 lyrics.json에 둔다.
import type { MvCue, MvLyricLine, MvSection } from '../../types';
import { type LyricsDoc, toLines } from '../../lyrics-doc';
import lyricsDoc from './lyrics.json';
import cuesDoc from './cues.json';

/**
 * 160 BPM 4/4 — 박 0.375초, 한 마디 1.5초. 마디 첫 박 = 0.48 + 1.5n
 * (반주가 멈췄다 다시 들어오는 70.98·139.98·174.48이 모두 같은 박, 그 박의 킥이 평균 가장 셈 — PLAN.md).
 */
export const BAR = 1.5;
export const BEAT_PERIOD = BAR / 4;
export const BEAT_PHASE = 0.48;
export const DURATION = 220;

/** 효과 시각 — cues.json (로컬 편집기 `/mv/[id]/edit`의 "효과" 탭으로 조정) */
export type Cues = Record<keyof typeof cuesDoc, number>;
export const CUES: Cues = cuesDoc;

export const CUE_LABELS: Record<keyof Cues, string> = {
  beatOffset: '박 보정 — 장면 전환·박 연출 전체 (+ 늦게 / − 일찍)',
  stop1: '전주 반주 멈춤 — 회색 알림 하나 (컷 6)',
  stop2: '후렴1 끝 반주 멈춤 — 「ざまあｗ」 정지 (컷 35)',
  stop3: '후렴2 끝 반주 멈춤 — 풀이 반까지 (컷 68)',
  stop4: '아웃트로 반주 멈춤 (컷 96)',
  hit: '아웃트로 마지막 한 방 — 마지막 포즈 (컷 97)',
  outro: '페이드 아웃',
};

const OFFSET_IDS: (keyof Cues)[] = ['beatOffset'];
const SECTION_IDS: (keyof Cues)[] = ['stop1', 'stop2', 'stop3', 'stop4', 'hit'];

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

// ── 컷 ──────────────────────────────────────────

/** 기법(PLAN.md '구간별 주 기법'·'새로 만들 기법') */
export type Tech =
  | '리소'
  | '인물'
  | '춤'
  | '3D하트'
  | '원본'
  | 'SNS'
  | '리플라이'
  | '게임UI'
  | '만화칸'
  | '가챠'
  | '도트게임'
  | '리듬게임'
  | '바탕화면'
  | '시대'
  | '잡지'
  | '손그림'
  | '큰글자'
  | '도장'
  | '풀'
  | '스티커'
  | '정지'
  | '전환';

/** 컷의 바탕 — 한 컷 = 바탕 하나 + 강조 하나(A안 핑크·블랙) */
export type Tone = 'paper' | 'soft' | 'hot' | 'black' | 'note';

/** 시안에서 확인한 그림(samples.ts) — 콘티 대신 그 그림을 미리 보기로 그린다 */
export type Preview = 'figure' | 'reply' | 'chorus' | 'booth' | 'gear' | 'mirror' | 'grass' | 'heart' | 'dance';

export interface SceneDef {
  id: string;
  /**
   * 시작: [가사 줄 번호(1부터), 덩어리 번호(0부터)] — 그 말이 시작하는 시각(사용자가 맞춘 가사 타이밍),
   * 마디 번호(소수 가능 — 가사가 없는 곳), 'start'(클립 시작), 효과 시각 이름
   */
  at: [number, number] | number | 'start' | keyof Cues;
  /** 무엇을 보여 주나 */
  what: string;
  /** 같은 화면에서 이어지는 변화(컷 아님 — 한 마디에 전체 화면 바꿈이 둘이 되지 않게) */
  also?: string;
  tech: Tech[];
  tone: Tone;
  preview?: Preview;
  /** 가사 놓는 법 — 기본은 아래 가운데. 'ko' = 장면이 일본어 가사를 디자인 글자로 직접 쓰므로 번역 줄만, 'none' = 자막 없음 */
  lyric?: 'none' | 'ko';
}

/** PLAN.md 스토리보드 — 「(같은 화면)」 줄은 앞 컷의 also로 합쳤다 */
export const SCENES: SceneDef[] = [
  // 전주 — 로딩·꾸미기
  { id: 'loading', at: 'start', what: '흰 종이에 도트 글자 「NOW LOADING… かわいさ」 막대가 찬다', tech: ['리소', '게임UI'], tone: 'paper' },
  { id: 'heartPop', at: 1, what: '반주 첫 박(말소리 구간은 음소거) — 막대 100% → 만화풍 3D 하트가 튀어나와 한 바퀴', tech: ['3D하트'], tone: 'soft', preview: 'heart' },
  { id: 'itemPanels', at: 3, what: '2×2 칸에 베레모·리본·통굽·양산이 박마다 하나씩', tech: ['만화칸'], tone: 'paper' },
  { id: 'dressUp', at: 4, what: '빈 실루엣 아야에게 아이템이 박마다 날아와 붙음(베레모→리본→핀→머리 색)', tech: ['인물', '스티커'], tone: 'soft', preview: 'figure' },
  { id: 'introDance', at: 5, what: '완성된 아야가 비스듬히 그루브, 분홍 망점', also: '9.48 춤추는 아야 위로 제목 「可愛くてごめん」이 박마다 한 글자씩 + 「아야 AyaUke cover」', tech: ['춤', '큰글자'], tone: 'soft', preview: 'dance' },
  { id: 'stop1', at: 'stop1', what: '정지 — 검정 바탕에 회색 알림 「リプライ 1件」 하나만 톡', tech: ['정지', '리플라이'], tone: 'black' },
  // 1절 A — SNS 입력창·회색 리플라이 vs Chu! 하트 방패
  { id: 'typing', lyric: 'ko', at: [1, 0], what: '글 쓰기 입력창에 한 글자씩 타이핑(커서 깜빡)', also: '「愛して」 「게시」 → 좋아요 하트가 3D로 톡', tech: ['SNS', '3D하트'], tone: 'paper' },
  { id: 'sassy', at: [2, 0], what: '아야 새침 포즈(허리에 손), 「？」 도장이 박마다', tech: ['인물', '도장'], tone: 'paper' },
  { id: 'peek', at: [2, 1], what: '회색 말풍선들이 화면 가장자리에서 빼꼼', tech: ['리플라이'], tone: 'paper' },
  { id: 'bounce1', at: [3, 0], what: '「痛い」 말풍선이 날아와 Chu! 하트 방패에 튕김', tech: ['리플라이', '3D하트'], tone: 'paper' },
  { id: 'bounce2', at: [3, 1], what: '「変わってる」도 반대 방향에서 튕김, 아야는 손 키스', tech: ['리플라이', '인물'], tone: 'soft' },
  { id: 'sendFail', at: [4, 0], what: '리플라이 「送信できませんでした ⚠」', tech: ['SNS', '리플라이'], tone: 'paper', preview: 'reply' },
  { id: 'mute', at: [4, 1], what: '「ミュート」 토글이 ON으로 미끄러짐 → 말풍선이 점으로 줄어듦', tech: ['SNS', '전환'], tone: 'paper' },
  // 1절 B — 옷 입히기 게임 → 여백 → 사진 부스
  { id: 'dressGame', at: [5, 0], what: '옷장 문이 열리며(가로 밀기) 옷 입히기 게임 — 옷걸이가 박마다 넘어가고 세일러 원피스 ✓', tech: ['게임UI', '인물', '전환'], tone: 'soft' },
  { id: 'makeup', at: [6, 0], what: '화장 팔레트 — 색칸을 박마다 톡, 아야 볼에 분홍 볼터치', tech: ['게임UI'], tone: 'soft' },
  { id: 'hairTie', at: [7, 0], what: '머리 확대(3/4) — 리본이 「キュッ」 묶이고 트윈테일이 튀어나옴', tech: ['인물'], tone: 'paper', preview: 'figure' },
  { id: 'curl', at: [7, 2], what: '트윈테일 끝이 돌돌 말리는 손그림 화살표', tech: ['손그림', '인물'], tone: 'paper' },
  { id: 'badge', at: [8, 0], what: '「おでかけ準備 100%」 배지가 반짝이며 열림', tech: ['게임UI'], tone: 'hot' },
  { id: 'parasol', at: [9, 0], what: '텅 빈 넓은 화면, 작은 아야가 양산 들고 옆모습으로 걸음(여백)', tech: ['인물'], tone: 'paper' },
  { id: 'happy', at: [10, 0], what: '줌 펀치 → 화면 가득 아야, 「幸せ」 큰 글자, 하트 몇 개', tech: ['인물', '큰글자'], tone: 'soft' },
  { id: 'countdown', at: 27.75, what: '사진 부스 화면 — 「3·2·1」 박마다', tech: ['스티커'], tone: 'soft', preview: 'booth' },
  // 후렴1
  { id: 'booth', at: [11, 0], what: '찰칵(사진 틀 안만 하얗게) → 사진 부스 + 원본 화면, 스티커 낙서가 박마다', also: '줄 끝 「ご・め・ん」 스티커 계단', tech: ['원본', '스티커'], tone: 'soft', preview: 'booth' },
  { id: 'bornTyping', lyric: 'ko', at: [12, 0], what: '입력창 타이핑 → 화면을 뚫는 큰 글자로', tech: ['SNS', '큰글자'], tone: 'black' },
  { id: 'stamp1', lyric: 'ko', at: [12, 1], what: '「ごめん」 도장 쾅', tech: ['도장'], tone: 'hot' },
  { id: 'azatoi', at: [13, 0], what: '아야 후렴 춤(비스듬), 손 키스에서 3D 하트가 날아감', also: '줄 끝 「あざとさ」 게이지 — 「ご・め・ん」 한 박에 한 칸씩 올라 MAX', tech: ['춤', '3D하트', '게임UI'], tone: 'soft', preview: 'heart' },
  { id: 'kidoku', at: [14, 0], what: '회색 말풍선에 「既読」이 박마다 늘어남', tech: ['SNS', '리플라이'], tone: 'paper' },
  { id: 'stamp2', lyric: 'ko', at: [14, 1], what: '도장 두 개째', tech: ['도장'], tone: 'hot' },
  { id: 'bigKawaii', lyric: 'ko', at: [15, 0], what: '화면을 꽉 채워 잘리는 「可愛くて」 + 「ご」「め」「ん」 도장이 대각선으로 올라감', tech: ['큰글자', '도장'], tone: 'hot', preview: 'chorus' },
  { id: 'effort', at: [16, 0], what: '만화 네 칸: 스킨케어·공부·스트레칭·앞머리 — 박마다 한 칸씩', tech: ['만화칸'], tone: 'paper' },
  { id: 'gacha', at: [17, 0], what: '캡슐 뽑기 — 손잡이 돌림 → 캡슐 톡', tech: ['가챠'], tone: 'soft' },
  { id: 'urCard', at: [17, 1], what: '「UR 아야」 카드 — 「ご・め・ん」 캡슐 셋이 한 박에 하나, 셋째가 UR(광택 하트 반짝)', tech: ['가챠', '3D하트'], tone: 'black' },
  { id: 'hexagon', at: [18, 0], what: '여자력 육각형 그래프가 틀 밖으로 넘침', tech: ['게임UI'], tone: 'paper' },
  { id: 'levelUp', lyric: 'ko', at: [18, 1], what: '「LEVEL UP!」 + 도장', tech: ['게임UI', '도장'], tone: 'hot' },
  { id: 'steam', at: [19, 0], what: '회색 말풍선들이 부들부들 김이 남', tech: ['리플라이'], tone: 'paper' },
  { id: 'stop2', lyric: 'ko', at: 'stop2', what: '정지 — 검정 바탕 분홍 「ざまあｗ」, 「ｗ」에서 풀 첫 싹', tech: ['정지', '풀'], tone: 'black', preview: 'grass' },
  { id: 'grassCover', at: 47, what: '반주가 돌아오는 박에 풀이 한꺼번에 자라 화면 아래를 덮음 → 도트 게임으로', tech: ['풀', '전환'], tone: 'soft' },
  // 간주 — 도트 미니 게임
  { id: 'pixelRun', at: 48, what: '「STAGE 2」 — 도트 아야가 달리며 회색 리플라이를 박마다 뛰어넘음', tech: ['도트게임'], tone: 'soft' },
  { id: 'pixelPower', at: 49.5, what: '(애드리브) 하트 아이템 획득 → 무적(깜빡이는 건 아야만)', tech: ['도트게임'], tone: 'soft' },
  { id: 'pixelScore', at: 51.5, what: '점수가 박마다 올라감, 말풍선이 하트에 부딪혀 터짐', tech: ['도트게임'], tone: 'soft' },
  { id: 'stageClear', at: 53.5, what: '「STAGE CLEAR」 → 화면이 폰 화면으로 줄어듦', tech: ['도트게임', '전환'], tone: 'hot' },
  // 2절 A — 셀카 화면(원본)
  { id: 'selfie', at: [20, 0], what: '셀카 앱(앞 카메라) 속 원본 아야, 옆으로 알림이 쌓임', tech: ['원본', 'SNS'], tone: 'paper' },
  { id: 'dnd', at: [21, 0], what: '「방해 금지」 켜짐 → 알림을 박마다 하나씩 밀어서 지움', tech: ['SNS'], tone: 'paper' },
  { id: 'flock', at: [22, 0], what: '회색 말풍선들이 새 떼처럼 무리 지어 날아감', also: '무리가 지나가는 동안 아야는 딴청 — 분홍 음료, 무리를 등짐(3/4)', tech: ['리플라이', '인물'], tone: 'soft' },
  { id: 'headphones', at: [23, 0], what: '아야가 분홍 헤드폰을 씀', tech: ['인물'], tone: 'soft' },
  { id: 'whisper', at: [23, 1], what: '속닥이는 말풍선이 음표로 바뀌어, 분홍·검정 망점으로 인쇄한 원본 화면 위로 흘러감', tech: ['리플라이', '원본', '리소'], tone: 'hot' },
  // 2절 B — 장비·무게·외출
  { id: 'boots', at: [24, 0], what: '「EQUIP」 창이 열리며 통굽 장착, 박마다 쿵쿵 화면 흔들림', tech: ['게임UI'], tone: 'soft', preview: 'gear' },
  { id: 'backpack', at: [25, 0], what: '가방 장착, 가방 칸에 소지품이 박마다 들어감', tech: ['게임UI'], tone: 'soft' },
  { id: 'fringe', at: [26, 0], what: '앞머리 확대 + 「앞머리 HP」 막대', also: '빗질 — 반짝이가 앞머리를 쓸고 지나감', tech: ['게임UI', '인물'], tone: 'paper' },
  { id: 'map', at: [27, 0], what: '지도 — 집 핀에서 점선 길이 박마다 늘어남', tech: ['게임UI'], tone: 'paper' },
  { id: 'karui', lyric: 'ko', at: [28, 0], what: '「軽い女？」 회색 말풍선이 앞을 막음', tech: ['리플라이'], tone: 'paper' },
  { id: 'kick', at: [28, 1], what: '아야 옆모습 발차기 → 말풍선이 화면 밖으로', tech: ['인물'], tone: 'hot' },
  { id: 'overweight', at: [29, 0], what: '무게 게이지 MAX·저울 바늘 빙글', tech: ['게임UI'], tone: 'soft', preview: 'gear' },
  { id: 'warnings', at: 73.5, what: '「重量オーバー」 경고 창이 겹쳐 뜸 → 바탕화면으로', tech: ['바탕화면', '전환'], tone: 'paper' },
  // 후렴2 — 바탕화면
  { id: 'dialogs', at: [30, 0], what: '파스텔 바탕화면에 「かわいくてごめん」 대화상자가 박마다 겹겹이', tech: ['바탕화면'], tone: 'soft' },
  { id: 'videoWindow', at: [30, 1], what: '창 하나는 원본 아야(영상 창), 이어서 「ご」「め」「ん」 창 셋이 계단처럼', tech: ['바탕화면', '원본'], tone: 'soft' },
  { id: 'crt', at: [31, 0], what: '브라운관 TV 속 아야(주사선)', tech: ['시대'], tone: 'black' },
  { id: 'flipPhone', at: [31, 1], what: '폴더폰 화면(도트 아야)', also: '「ごめん」에서 폴더폰이 펼쳐지듯 스마트폰으로 — 「ごめん」 도장', tech: ['시대', '도트게임', '도장'], tone: 'paper' },
  { id: 'standOut', at: [32, 0], what: '회색 말풍선 수십 개 사이 분홍 아야 하나 — 「ご・め・ん」 분홍 말풍선이 위로 차례로 켜짐', tech: ['리플라이', '인물'], tone: 'paper' },
  { id: 'turnHeads', at: [33, 0], what: '말풍선들이 아야 쪽으로 고개를 돌림(꼬리 방향)', tech: ['리플라이'], tone: 'paper' },
  { id: 'stamp3', lyric: 'ko', at: [33, 1], what: '도장', tech: ['도장'], tone: 'hot' },
  { id: 'magazine', at: [34, 0], what: '잡지 표지 — 원본 아야 두 색 인쇄 + 표제가 「ご・め・ん」 한 자씩 꽂힘', tech: ['잡지', '원본', '리소'], tone: 'hot' },
  { id: 'shine', at: [35, 0], what: '반짝 쓸기가 화면을 닦고 지나감', tech: ['전환'], tone: 'soft' },
  { id: 'mirrorTease', at: 85.35, what: '거울 앞 아야(아직 그림만)', tech: ['인물'], tone: 'paper' },
  { id: 'clones', at: [36, 0], what: '분신 아야 셋(정면·비스듬·옆)이 같은 춤, 「ご・め・ん」을 하나씩 외침 — 뒤에서 하트 셋이 박마다', tech: ['춤', '3D하트'], tone: 'soft', preview: 'dance' },
  { id: 'cloneKiss', at: 87.5, what: '셋이 동시에 손 키스 → 3D 하트 셋', tech: ['춤', '3D하트'], tone: 'soft', preview: 'heart' },
  { id: 'captive', at: [37, 0], what: '회색 말풍선이 하트에 닿는 대로 분홍으로 바뀜', also: '분홍이 된 말풍선들 위에 「ごめん」 도장', tech: ['리플라이', '도장'], tone: 'paper' },
  { id: 'zamaa2', at: [38, 0], what: '분홍이 된 말풍선들 사이로 「ざまあｗ」', tech: ['큰글자', '풀'], tone: 'hot' },
  { id: 'stop3', lyric: 'ko', at: 'stop3', what: '정지 — 풀이 화면 반까지 자람', tech: ['정지', '풀'], tone: 'black', preview: 'grass' },
  // 브릿지 — 공책(색 빼기)
  { id: 'hobby', at: [39, 0], what: '줄 공책 — 연필 낙서(리본·통굽·양산)', tech: ['손그림'], tone: 'note' },
  { id: 'kawarimono', lyric: 'ko', at: [40, 0], what: '「変わり者」를 쓰고 두 줄로 지움', tech: ['손그림'], tone: 'note', preview: 'mirror' },
  { id: 'baka', lyric: 'ko', at: [41, 0], what: '「バカ」 지우개로 박박 — 지우개 가루', tech: ['손그림'], tone: 'note' },
  { id: 'page1', at: 95.75, what: '공책 장이 넘어감', tech: ['손그림', '전환'], tone: 'note' },
  { id: 'straight', at: [42, 0], what: '자로 곧은 선 — 옆모습 아야가 꼿꼿이', tech: ['손그림', '인물'], tone: 'note' },
  { id: 'monster', at: [43, 0], what: '커다란 회색 낙서 괴물이 작은 아야 앞에서 쪼그라듦', tech: ['손그림'], tone: 'note' },
  { id: 'crumple', at: [44, 0], what: '회색 말풍선을 구겨 종이 공으로 → 휴지통', tech: ['손그림', '리플라이'], tone: 'note' },
  { id: 'page2', at: 99.75, what: '다음 장', tech: ['손그림', '전환'], tone: 'note' },
  { id: 'ally', at: [45, 0], what: '그린 아야 둘이 손을 잡음(연필 선)', tech: ['손그림', '인물'], tone: 'note' },
  { id: 'firstPink', at: [46, 0], what: '두 손에 든 하트 하나만 분홍(색이 처음 돌아옴)', tech: ['손그림', '3D하트'], tone: 'note' },
  { id: 'tape', at: [47, 0], what: '공책을 묶은 테이프가 박마다 하나씩 뜯김', tech: ['손그림'], tone: 'note' },
  { id: 'mirror', lyric: 'ko', at: [48, 0], what: '(에너지 최고) 공책 장이 찢어지며 「“それが私”」 거울 — 그린 아야가 보면 거울 속은 원본 아야, 분홍·검정이 돌아옴', tech: ['원본', '인물'], tone: 'note', preview: 'mirror' },
  // 드롭 — 리듬 게임
  { id: 'rhythm', at: 111, what: '리듬 게임 화면 — 하트 노트가 박마다 판정선으로, 「PERFECT」', tech: ['리듬게임'], tone: 'black' },
  { id: 'combo', at: 113, what: '콤보 숫자가 커지고, 뒤에서 아야가 춤(3/4)', tech: ['리듬게임', '춤'], tone: 'black' },
  { id: 'fullCombo', at: 114.67, what: '「FULL COMBO」 → 화면이 검정으로 줄어듦', tech: ['리듬게임', '전환'], tone: 'black' },
  // 후렴3 앞 — 목소리만(이 MV에서 가장 긴 컷)
  { id: 'voiceOnly', at: 116, what: '검정 바탕에 원본 아야 크게, 가사 한 줄만', tech: ['원본'], tone: 'black' },
  { id: 'voiceHeart', at: [51, 0], what: '같은 화면, 분홍 하트 하나가 아야 옆에', tech: ['원본', '3D하트'], tone: 'black' },
  { id: 'inflate', at: 121.93, what: '(184.1 D5 1.8초) 광택 3D 하트가 긴 음 동안 부풂', tech: ['3D하트'], tone: 'black', preview: 'heart' },
  { id: 'burst', at: [52, 0], what: '하트가 톡 터져 작은 하트·반짝이', tech: ['3D하트'], tone: 'black', preview: 'heart' },
  // 후렴3 — 몰아 보기
  { id: 'recap', at: [53, 0], what: '반주가 돌아옴 — 사진 부스·도장·큰 글자를 한 화면에', tech: ['원본', '도장', '큰글자'], tone: 'hot' },
  { id: 'fallingGomen', at: 127.25, what: '「ご・め・ん」 큰 글자가 한 박에 하나씩 떨어져 쌓임(계단) → 하트·도장도 쌓이기 시작', tech: ['스티커', '도장'], tone: 'soft' },
  { id: 'recapPanels', at: [54, 0], what: '만화 네 칸 다시', tech: ['만화칸'], tone: 'paper' },
  { id: 'recapPixel', at: 129.75, what: '도트 게임 한 마디', tech: ['도트게임'], tone: 'soft' },
  { id: 'recapGacha', at: [55, 0], what: '가챠 UR 카드 + 「ご・め・ん」 캡슐 셋', also: '198.48 마디부터 UR 카드 옆으로 육각형 그래프가 밀고 들어옴', tech: ['가챠', '게임UI'], tone: 'black' },
  { id: 'recapClones', at: 132.68, what: '분신 셋 춤, 스티커 더미가 화면 반', tech: ['춤', '스티커'], tone: 'soft', preview: 'dance' },
  { id: 'buried', at: [57, 0], what: '회색 말풍선이 스티커 더미에 파묻힘', tech: ['스티커', '리플라이'], tone: 'soft' },
  { id: 'grassAll', lyric: 'ko', at: [57, 1], what: '「ざまあｗ」 — 풀이 화면을 다 덮고 풀밭 위 아야', tech: ['풀', '인물'], tone: 'soft', preview: 'grass' },
  // 아웃트로
  { id: 'stop4', at: 'stop4', what: '정지 — 풀밭 사진처럼', tech: ['정지'], tone: 'soft', preview: 'grass' },
  { id: 'finalPose', at: 'hit', what: '마지막 포즈(머리 위 하트) + 만화풍 3D 하트 큼직', tech: ['인물', '3D하트'], tone: 'hot', preview: 'heart' },
  { id: 'title', at: 140.25, what: '제목 「可愛くてごめん」 · 「아야 AyaUke cover」', tech: ['큰글자'], tone: 'paper', lyric: 'none' },
  { id: 'peel', at: 142, what: '화면이 스티커처럼 귀퉁이부터 떼어지고 끝', tech: ['스티커', '전환'], tone: 'paper', lyric: 'none' },
];

/**
 * 음이 올라가는 「ご・め・ん」(Chu! 줄 끝) — 「ん」이 떨어지는 마디 위치. ご·め는 그 한 박 반·한 박 앞(gomenBeats).
 * voice.py 음높이(D4 → F#4 → B4~C#5)로 찾음. 목소리만 남는 후렴3 앞(49·51줄)은 넣지 않는다(사용자 2026-12-08).
 * 사용자 탭(2026-12-08) 뒤 확인: 열 곳 모두 그 줄 「Chu!」 약 2초(1.9~2.3) 뒤에 「ん」, 다음 줄 전 — 후렴3은 마디 안 위치만 두 박 다르다(Chu!가 다른 박에서 들어옴).
 */
export const GOMEN3: { line: number; nBar: number }[] = [
  { line: 11, nBar: 30.25 },
  { line: 13, nBar: 34.25 },
  { line: 15, nBar: 38.25 },
  { line: 17, nBar: 42.25 },
  { line: 30, nBar: 76.25 },
  { line: 32, nBar: 80.25 },
  { line: 34, nBar: 84.25 },
  { line: 36, nBar: 88.25 },
  { line: 53, nBar: 127.75 },
  { line: 55, nBar: 131.75 },
];

/**
 * 「ご・め・ん」 세 글자 시각 [ご, め, ん] — 박 보정을 따른다.
 * 음높이로 다시 재 보니(2026-12-08 사용자: 「한 박씩 빠르다」) 열 곳 모두 ご는 め보다 8분음표(반 박) 앞,
 * め·ん은 박보다 약 0.06초 늦게 들어온다(ご n−0.51, め n−0.32, ん n+0.07 — 곳마다 ±0.04). 그래서 ご를 한 박 반 앞에 두고 셋 다 0.06 늦춘다.
 */
export const GOMEN_LAG = 0.06;
export const gomenBeats = (g: { nBar: number }, c: Cues): [number, number, number] => {
  const n = barTime(g.nBar, c) + GOMEN_LAG;
  const go = n - 1.5 * BEAT_PERIOD;
  // め는 ご와 ん의 딱 가운데(사용자 2차 검수: 처음·끝은 맞는데 가운데 글자가 어긋난다 — 음높이 시작점보다 귀로 듣는 쪽이 가운데)
  return [go, (go + n) / 2, n];
};

export interface SceneSpan extends MvSection {
  /** SCENES 안 번호(0부터) — 콘티에는 +1 해서 '컷 번호'로 쓴다. PLAN.md 스토리보드 번호와는 다르다(같은 화면 줄을 앞 컷에 합쳤다) */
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

/** 컷 경계 — 가사에 붙은 컷은 가사 타이밍을 고치면 같이 움직이고, 마디에 붙은 컷은 박 보정을 따른다 */
export function scenesOf(lines: MvLyricLine[], c: Cues): SceneSpan[] {
  const starts: number[] = [];
  SCENES.forEach((def, k) => {
    const s = sceneStart(def, lines, c);
    // 편집 중 순서가 뒤집혀도 컷이 사라지지 않게 최소 0.05초는 남긴다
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
