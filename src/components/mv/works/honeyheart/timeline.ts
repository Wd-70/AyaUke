import { toLines } from '../../lyrics-doc';
import type { MvCue, MvSection } from '../../types';
import cues from './cues.json';
import lyrics from './lyrics.json';

export const DURATION = 186;
export const BEAT_PHASE = 0.855;
export const BEAT_PERIOD = 60 / 160;
export const LYRICS = toLines(lyrics);
export const CUES = cues;
export const CUE_LIST: MvCue[] = [
  { id: 'beatOffset', label: '박 보정 — 무대·안무·킥 (+ 늦게 / − 일찍)', offset: true, t: CUES.beatOffset },
];

// 숫자는 방송 자체의 사건(입장단, 벨 등). 가사는 [줄(1부터), 덩어리(0부터)].
type Anchor = number | { bar: number } | [number, number];
export const SCENES: { at: Anchor; cue: string; what: string; tech: string }[] = [
  { at: 0.00, cue: '앞말 꼬리', what: '빈 탁자에 이미 눌린 여섯 자국. 하나에만 물기', tech: 'paperGrain·wash → 물기 쪽 전진' },
  { at: { bar: 2 }, cue: '신스', what: '측면에서 포개진 컵 하나가 살짝 들린다', tech: 'pencil → 밑면 둘레를 따라감' },
  { at: 3.70, cue: '아 아 빠', what: '위에서 세 번 찍히는 종이 바닥, 세 번째엔 점이 실 구멍이 됨', tech: '압인·voice → 구멍 안으로' },
  { at: 7.80, cue: '작은 장단', what: '구멍 반대편에서 매듭이 짧게 세 번 튄다', tech: '실·envelope → 실 길게 당김' },
  { at: { bar: 6 }, cue: '전주 킥', what: '제목 HoneyHeart♡의 긴 획에 작은 아야가 매달림', tech: '키네틱 타이포·A → 대소 반전' },
  { at: 9.60, cue: '빠빠 연타', what: '탁자 모서리를 따라 새 컵 여섯이 차례로 흔들림', tech: '압인·voice, 음절 수를 여섯으로 강제하지 않음 → 마지막 컵 확대' },
  { at: [1, 0], cue: '아침', what: '컵 안 종이 이음매 사이로 가느다란 빛', tech: 'pencil → 수직선이 커튼처럼 열림' },
  { at: [2, 0], cue: '발걸음·yeah', what: '옆모습 아야가 실 위를 걷고 짧은 두 답에 뒤꿈치 들기', tech: 'A.walk·pose → 발밑 아래로' },
  { at: [3, 0], cue: '어떤 일', what: '아래에서 보니 실은 긴 오선이 아닌 한 줄 다리', tech: '실·선화 → 옆으로 이동' },
  { at: [4, 0], cue: '상상', what: '앞머리 넘어 빈 말풍선 대신 컵 입구가 뜬다', tech: 'A 흉상·pencil → 테두리 닦기' },
  { at: [5, 0], cue: '봄바람·구름', what: '한 컵의 젖은 자국 위로 분홍 물감이 번짐', tech: 'washSprite → 안료 가장자리 따라감' },
  { at: [6, 0], cue: '오후', what: '컵 가장자리에서 접힌 분홍 종이 스프링이 실을 타고 올라간다', tech: '종이 스프링·마스크 → 접힌 끝 추적' },
  { at: [7, 0], cue: '못 말리는 날', what: '33.70 고음에 주름이 확 펴져 작은 하트 모양 종잇조각이 튄다', tech: 'voice·blurStack → 앞 조각만 선명' },
  { at: [8, 0], cue: '콩닥', what: '마이크 쥔 손의 엄지 아래로 종이 하트가 두 번 튄다', tech: '실·압인 → 종이 접선이 칸을 가름' },
  { at: [9, 0], cue: '꾹꾹·몰라', what: '왼손이 컵을 누르면 오른칸 아야가 두 손을 든다', tech: '만화 칸·A → 경계선 흔들림' },
  { at: [10, 0], cue: '우당탕', what: '칸이 기울면서 인물만 수직을 지키려 무릎 굽힘', tech: 'pose·분할 → 칸이 포개짐' },
  { at: [11, 0], cue: '꽃가루', what: '납작해진 칸 사이에서 가루가 수평으로 새어 나옴', tech: 'petalBurst 제한된 옆바람 → 빈 획으로' },
  { at: [12, 0], cue: '전해·응답', what: '수신자 자리에서 컵 밑을 내미는 팔을 본다', tech: 'A·도장 → I got ya!에 바닥 압인' },
  { at: [13, 0], cue: 'Oh·슝·팡', what: '두꺼운 슝이 왼쪽에서 실을 밀고 팡에서 옆으로 납작', tech: '키네틱 타이포 → 획 끝이 테두리' },
  { at: [14, 0], cue: '어?·하트', what: '양손을 앞으로 내밀었다 볼로 모으는 공식 3박, 컵 테가 하트가 됨', tech: 'A·pose·heart3d toon → 얇은 옆면' },
  { at: [15, 0], cue: '쏙', what: '가느다란 틈으로 아야가 고개와 어깨를 내밂', tech: 'A·가리개 → 카메라가 뒤로 빠짐' },
  { at: [16, 0], cue: '말해줘', what: '먼 곳의 빈 컵, 앞에는 건네는 팔 한쪽만', tech: '컵·A → 실이 화면을 가로지름' },
  { at: [17, 0], cue: 'My·Hurry', what: '무대 한 자리만 보여 주는 독무. 손을 귀에서 가슴으로', tech: 'A·pose → 무릎 반동에 아래로' },
  { at: [18, 0], cue: 'click·점핑', what: '마디에 앞서 도착하는 세 글자 덩어리가 바닥 접점에 닿음', tech: '리듬게임 접점·압인 → 마지막 것만 도약' },
  { at: [19, 0], cue: 'Your·Sunny', what: '반대쪽에서 손을 펴 받아 머리 위로 든다', tech: 'A HEART_UP → 팔 사이로 접근' },
  { at: [20, 0], cue: '빠져', what: '73.00 최대 에너지에 컵 안으로 화면이 빨려 들어감', tech: '컵·envelope → 검은 테만 남김' },
  { at: [21, 0], cue: '쿵·want', what: 'V① 길쭉한 컵 속 얼굴. 첫 음은 들어가고 두 번째는 옆 테가 떤다', tech: 'footage·실 → 좁은 대역을 세로로' },
  { at: [22, 0], cue: 'A to Z', what: '같은 창을 왼쪽으로 옮겨 오른쪽 수신 끝이 비었음을 보임', tech: 'V①·분할 → 79.55 창 닫기' },
  { at: 79.55, cue: '반주 틈', what: '처진 실의 가장 낮은 점에서 매듭 하나만 툭', tech: '실·envelope → 반대편으로 튐' },
  { at: [23, 0], cue: '날개', what: '반대쪽 컵 양옆이 펴지면서 종이 귀가 됨', tech: '컵 단면·선화 → 파동 두 줄로' },
  { at: [24, 0], cue: '찌르르·쿵쾅', what: '매듭을 옆에서 따라가면 당겨진 실이 수평선이 됨', tech: '실·voice → 들숨에 노을 번짐' },
  { at: [25, 0], cue: '햇살·노을', what: '같은 여섯 자국에 긴 그림자가 들어온다', tech: 'washBackdrop·paperGrain → 좌향 팬' },
  { at: [26, 0], cue: '몸짓', what: '오른쪽에서 왼쪽으로 돌아 걷는 아야, 리본 끝이 늦게 따라옴', tech: 'A.walk·katappo 역광 테 → 그림자 확대' },
  { at: [27, 0], cue: '못 말리는 날', what: '93.70에 발이 아닌 그림자가 먼저 탁자 턱을 넘는다', tech: 'A 실루엣·dust → 면 겹침' },
  { at: [28, 0], cue: '두근', what: '두 그림자가 컵의 투명 띠에 닿자 살구·분홍 테가 어긋남', tech: 'wash·색 필름 → 겹친 점 확대' },
  { at: [29, 0], cue: '꾹꾹·그래', what: '손가락으로 두 겹을 누르면 색이 겹치며 하트가 맞는다', tech: '색 필름·마스크 → 손을 놓아 분리' },
  { at: [30, 0], cue: '우당탕', what: '컵을 둘렀던 띠가 탁 풀려 화면의 칸을 반대 순서로 밀어냄', tech: '분할·필름 말림 → 한 줄만 남김' },
  { at: [31, 0], cue: '꽃향기', what: '실은 그대로인데 투명 띠를 통과한 부분만 출렁여 향이 지나간다', tech: '색 필름·부분 굴절 → 손으로 전달' },
  { at: [32, 0], cue: '말해·응답', what: '그림자 너머의 손이 실 끝을 카메라에 넘김', tech: 'A·역광 → 식별점 한 방울' },
  { at: [33, 0], cue: 'Oh·슝·팡', what: '실을 타는 작은 코팅 하트가 렌즈를 스친다', tech: 'heart3d gloss → 반사광 따라 이동' },
  { at: [34, 0], cue: '어?·하트', what: '하트는 멀리 작아지고 앞쪽 종이 조각에만 초점', tech: 'blurStack·depthPetals → 전후 반전' },
  { at: [35, 0], cue: '쏙', what: '두 컵 사이에 시점을 놓고 한쪽 몸통에 안긴다', tech: '컵·깊이 가림 → 안쪽의 인쇄면' },
  { at: [36, 0], cue: '말해줘', what: '두 색 잡지 지면처럼 빈 곳 절반에 손 그림자', tech: '두 색 인쇄·A → 중앙 접선' },
  { at: [37, 0], cue: 'My·Hurry', what: '당긴 접선이 글자 앞뒤를 갈라 너와 나의 색을 옮김', tech: '분할 활자 → 비어 있는 세 점' },
  { at: [38, 0], cue: 'click·점핑', what: '이번엔 멀리서 가까이 세 개의 지문이 튄다', tech: '압인·blurStack → 마지막 지문 통과' },
  { at: [39, 0], cue: 'Your·Sunny', what: '길게 겹친 두 그림자 중 한쪽이 손을 흔듦', tech: 'A·스티커 외곽 → 한 장 걷기' },
  { at: [40, 0], cue: '빠져', what: '인쇄면이 빠지고 허공에 팽팽한 실 하나', tech: '가리개·실 → 134.20 저역과 함께 축소' },
  { at: [41, 0], cue: '난·첫 사르르르', what: 'V② 작은 창 속 감기는 눈, D5에 실의 폭만 커짐', tech: 'voice.level·footage → 들숨에 폭 수축' },
  { at: [41, 2], cue: '두 번째 사르르르', what: '같은 얼굴을 조금 물려 양갈래까지, 실의 떨림 세 번이 반대편으로', tech: 'V②·실 → 기울어진 어깨를 따라감' },
  { at: [41, 3], cue: '지금이 좋아', what: '아래로 내린 턱 옆을 지나 창 밖으로 실이 나감', tech: 'V② → 139.90부터 매듭 한 점 추적' },
  { at: [42, 0], cue: '너의 곁을·round', what: '매듭 뒤로 시점을 올리며 두 컵 사이를 통과. 뒤에 더 있는 발판 발견', tech: '회전 무대·3D 카메라 첫 90도 → 앞뒤 역전' },
  { at: [43, 0], cue: 'call me', what: '나머지 90도에서 다섯 그림자와 비어 있는 여섯 번째 컵이 한 줄로 연결', tech: '회전 무대·실 → 빈 컵으로 하강' },
  { at: [44, 0], cue: 'Oh·슝·팡', what: '바닥 하나와 아주 작은 아야만 남겨 목소리가 공간을 다시 민다', tech: 'A·키네틱 타이포 → 옆으로 긴 잔상' },
  { at: [45, 0], cue: '어?·하트', what: '방금 빈 컵에 손자국이 번짐. 150.86 뒤쪽부터 발판 상승', tech: '압인·envelope → 깊이 열기' },
  { at: [46, 0], cue: '쏙', what: '여섯째 착지, 동시에 한 손을 눈높이로 들어 볼 옆에서 앞아래로 푸는 공식 3박', tech: 'pose·춤 캐시·회전 무대 → 컵을 귀로' },
  { at: [47, 0], cue: '말해줘', what: '객석 높이에서 보는 단 한 번의 동시 손하트. 아래에 손만 든 관객', tech: 'people.drawFan·춤 캐시 → 검은 전경 가림' },
  { at: [48, 0], cue: 'My·Hurry', what: 'V③ 앞줄 한 자리를 실제 아야로 교체, 나머지 다섯은 작은 종이 그림자', tech: 'footage·실루엣 → 웃음과 함께 확대' },
  { at: [49, 0], cue: 'click·점핑', what: '창은 고정, 세 번마다 카메라 바깥의 실 세 쌍이 팽팽해진다', tech: 'V③·접점 → 164.10 창에서 멀어짐' },
  { at: [50, 0], cue: 'Your·Sunny', what: '정상에서 본 여섯 자리. 실이 만든 육각형과 처음의 젖은 자국이 겹침', tech: '회전 무대·춤 캐시 → 정면으로 낮춤' },
  { at: [51, 0], cue: '빠져', what: '168.00–169.00 긴 끝음에 여섯 팔을 한 줄로 겹쳐 한 손만 남김', tech: '깊이 정렬·A → 손에 걸린 실 확대' },
  { at: [52, 0], cue: '쿵·want', what: '수신자의 귀 뒤로 컵을 대자 건너편의 같은 검은 리본이 보임', tech: '컵·A 옆모습 → 되받는 매듭' },
  { at: [53, 0], cue: 'A to Z', what: '실을 따라 거꾸로 돌아오며 컵이 둘씩 포개진다', tech: '실·선화 → 반주 틈에 한 번 처짐' },
  { at: [54, 0], cue: '날개·찌르르', what: '뒤집힌 컵의 접힘이 날개처럼 닫히고 181.70에 한 컵만 남음', tech: 'pencil·voice → 벨에 테두리만 열기' },
  { at: 182.35, cue: '벨·긴 숨', what: 'V④ 가장 큰 세로 창. 턱이 들리는 순간 실이 툭 처지고 185.20 탄식에 종이 가장자리만 떨림', tech: 'footage·실 → 186.00 원음 그대로 종료' },
];

export function scenesOf(offset = CUES.beatOffset, lines = LYRICS): MvSection[] {
  const bar = (n: number) => BEAT_PHASE + offset + (n - 1) * BEAT_PERIOD * 4;
  const starts: number[] = [];
  SCENES.forEach(({ at }, i) => {
    let t: number;
    if (typeof at === 'number') t = at;
    else if (Array.isArray(at)) {
      const line = lines[at[0] - 1];
      t = line?.ja[at[1]]?.t ?? line?.t ?? LYRICS[at[0] - 1].ja[at[1]].t;
      // 착지 첫 박 전에 가사가 들어오거나, 반대로 첫 박이 먼저 올 수 있다.
      if (i === 54) t = Math.min(t, bar(102));
    } else t = bar(at.bar);
    // 편집 중 순서가 잠깐 역전되어도 장면 길이는 양수로 둔다.
    starts.push(i === 0 ? 0 : Math.min(DURATION - (SCENES.length - i) * 0.05, Math.max(starts[i - 1] + 0.05, t)));
  });
  return starts.map((start, i) => ({
    id: 'cut-' + String(i + 1).padStart(2, '0'),
    start,
    end: starts[i + 1] ?? DURATION,
  }));
}
